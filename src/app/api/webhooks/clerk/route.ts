import { NextResponse, type NextRequest } from "next/server";
import { Webhook } from "svix";
import { getAdminClerkUserIds, getServerEnv, isSupabaseConfigured } from "@/lib/env";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/security";
import { getServiceSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

interface ClerkWebhookEvent {
  type: string;
  data: {
    id: string;
    username?: string | null;
    first_name?: string | null;
    last_name?: string | null;
    image_url?: string | null;
    email_addresses?: Array<{ id: string; email_address: string }>;
    primary_email_address_id?: string | null;
    public_metadata?: { role?: string };
  };
}

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `webhook:clerk:${ip}`, limit: 120, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const env = getServerEnv();
  const secret = env.CLERK_WEBHOOK_SIGNING_SECRET;
  if (!secret || secret.includes("replace_me")) {
    return NextResponse.json({ error: "Webhook secret not configured." }, { status: 503 });
  }

  const svixId = request.headers.get("svix-id");
  const svixTimestamp = request.headers.get("svix-timestamp");
  const svixSignature = request.headers.get("svix-signature");
  if (!svixId || !svixTimestamp || !svixSignature) {
    return NextResponse.json({ error: "Missing webhook signature headers." }, { status: 400 });
  }

  const rawBody = await request.text();
  let event: ClerkWebhookEvent;
  try {
    const wh = new Webhook(secret);
    event = wh.verify(rawBody, {
      "svix-id": svixId,
      "svix-timestamp": svixTimestamp,
      "svix-signature": svixSignature,
    }) as unknown as ClerkWebhookEvent;
  } catch {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 400 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: true, skipped: "supabase_not_configured" }, { status: 200 });
  }

  const sb = getServiceSupabase();
  if (event.type === "user.created" || event.type === "user.updated") {
    const u = event.data;
    const email =
      u.email_addresses?.find((e) => e.id === u.primary_email_address_id)?.email_address ??
      u.email_addresses?.[0]?.email_address ??
      null;
    const displayName =
      [u.first_name, u.last_name].filter(Boolean).join(" ").trim() || u.username || "Player";
    const handleBase = (u.username ?? `player-${u.id.slice(-8)}`)
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, "")
      .slice(0, 32);
    const uniqueHandle = `${handleBase || "player"}-${u.id.slice(-4).toLowerCase()}`;

    const envAdmins = getAdminClerkUserIds();
    const dbRole =
      u.public_metadata?.role === "admin" || envAdmins.has(u.id) ? "admin" : "player";

    await sb.from("players").upsert(
      {
        clerk_user_id: u.id,
        handle: uniqueHandle,
        display_name: displayName,
        avatar_url: u.image_url ?? null,
        email_private: email,
        role: dbRole,
      },
      { onConflict: "clerk_user_id" },
    );
  } else if (event.type === "user.deleted") {
    // Anonymize PII while keeping non-personal historical tournament stats intact
    await sb
      .from("players")
      .update({
        display_name: "Deleted Player",
        avatar_url: null,
        email_private: null,
        phone_private: null,
        guardian_name: null,
        bio: "",
        deleted_at: new Date().toISOString(),
      })
      .eq("clerk_user_id", event.data.id);
  }

  return NextResponse.json({ ok: true }, { status: 200 });
}
