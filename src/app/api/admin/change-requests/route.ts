import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { authorizeAdminApi, logAdminAudit } from "@/lib/auth";
import { formatDbError } from "@/lib/db-errors";
import { isSupabaseConfigured } from "@/lib/env";
import { revalidateForResource } from "@/lib/revalidate";
import {
  checkRateLimit,
  getClientIp,
  getUserAgent,
  rateLimitResponse,
  verifyCsrfOrigin,
} from "@/lib/security";
import { getServiceSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const PREFIX = "[Change Request]";

interface ParsedChangeRequestPayload {
  version?: number;
  player_id?: string;
  display_name?: string;
  handle?: string;
  field?: string;
  field_label?: string;
  current_value?: string;
  requested_value?: string;
  reason?: string;
}

function parsePayload(raw: unknown): ParsedChangeRequestPayload | null {
  if (typeof raw !== "string") return null;
  try {
    const obj = JSON.parse(raw) as ParsedChangeRequestPayload;
    return obj && typeof obj === "object" ? obj : null;
  } catch {
    return null;
  }
}

const actionSchema = z.object({
  id: z.string().uuid(),
  action: z.enum(["approve", "reject"]),
});

export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:chreq:get:${ip}`, limit: 90, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const authRes = await authorizeAdminApi({ area: "players", action: "view" });
  if (!authRes.ok) return authRes.response;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ data: [] }, { status: 200 });
  }

  const sb = getServiceSupabase();
  const { data, error } = await sb
    .from("contact_messages")
    .select("*")
    .ilike("subject", `${PREFIX}%`)
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) {
    const fmt = formatDbError(error, "contact_messages");
    return NextResponse.json({ error: fmt.message, code: fmt.code }, { status: fmt.status });
  }

  const items = ((data ?? []) as Array<Record<string, unknown>>).map((row) => {
    const payload = parsePayload(row.message);
    return {
      id: String(row.id),
      subject: String(row.subject ?? ""),
      status: String(row.status ?? "new"),
      created_at: String(row.created_at ?? ""),
      player_name: payload?.display_name ?? String(row.name ?? ""),
      player_handle: payload?.handle ?? "",
      player_id: payload?.player_id ?? null,
      field: payload?.field ?? "other",
      field_label: payload?.field_label ?? payload?.field ?? "Change",
      current_value: payload?.current_value ?? "",
      requested_value: payload?.requested_value ?? "",
      reason: payload?.reason ?? String(row.message ?? ""),
    };
  });

  return NextResponse.json({ data: items }, { status: 200, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:chreq:post:${ip}`, limit: 60, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const authRes = await authorizeAdminApi({ area: "players", action: "edit" });
  if (!authRes.ok) return authRes.response;
  const { actor } = authRes;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }

  const sb = getServiceSupabase();
  const { data: msgRow } = await sb
    .from("contact_messages")
    .select("*")
    .eq("id", parsed.data.id)
    .maybeSingle();

  if (!msgRow || !String(msgRow.subject ?? "").startsWith(PREFIX)) {
    return NextResponse.json({ error: "Change request not found." }, { status: 404 });
  }
  if (msgRow.status === "replied" || msgRow.status === "archived") {
    return NextResponse.json(
      { error: "This change request has already been processed." },
      { status: 409 },
    );
  }

  if (parsed.data.action === "reject") {
    const { error } = await sb
      .from("contact_messages")
      .update({ status: "archived" })
      .eq("id", parsed.data.id);
    if (error) {
      const fmt = formatDbError(error, "contact_messages");
      return NextResponse.json({ error: fmt.message, code: fmt.code }, { status: fmt.status });
    }
    await logAdminAudit({
      actor,
      action: "player_change_request_rejected",
      entityType: "contact_messages",
      entityId: parsed.data.id,
      ipAddress: ip,
      userAgent: getUserAgent(request),
      summary: `Rejected change request: ${String(msgRow.subject)}`,
    });
    return NextResponse.json({ ok: true, status: "archived" }, { status: 200 });
  }

  // Approve & apply directly for supported fields
  const reqData = parsePayload(msgRow.message);
  let applied = false;
  let oldHandle: string | null = null;
  let newHandle: string | null = null;

  if (reqData?.player_id && reqData.field && reqData.requested_value) {
    const val = reqData.requested_value.trim();
    let patch: Record<string, unknown> | null = null;

    if (reqData.field === "display_name" && val.length >= 2 && val.length <= 60) {
      patch = { display_name: val };
    } else if (reqData.field === "handle") {
      const slug = val.toLowerCase().replace(/^@/, "");
      if (!/^[a-z0-9_-]{3,32}$/.test(slug)) {
        return NextResponse.json(
          { error: "Requested handle must be 3–32 lowercase letters, numbers, hyphens, or underscores." },
          { status: 400 },
        );
      }
      oldHandle = reqData.handle ?? null;
      newHandle = slug;
      patch = { handle: slug };
    } else if (reqData.field === "in_game_id" && val.length <= 40) {
      patch = { in_game_id: val };
    } else if (reqData.field === "in_game_name" && val.length <= 40) {
      patch = { in_game_name: val };
    }

    if (patch) {
      const { data: currentPlayer } = await sb
        .from("players")
        .select("handle")
        .eq("id", reqData.player_id)
        .maybeSingle();
      oldHandle = (currentPlayer?.handle as string | undefined) ?? oldHandle;

      const { error: updErr } = await sb
        .from("players")
        .update(patch)
        .eq("id", reqData.player_id);
      if (updErr) {
        const fmt = formatDbError(updErr, "players");
        return NextResponse.json({ error: fmt.message, code: fmt.code }, { status: fmt.status });
      }
      applied = true;
      if (oldHandle && oldHandle !== newHandle) {
        revalidateForResource("players", oldHandle);
      }
      revalidateForResource("players", newHandle ?? reqData.handle ?? null);
    }
  }

  const { error: closeErr } = await sb
    .from("contact_messages")
    .update({ status: "replied" })
    .eq("id", parsed.data.id);
  if (closeErr) {
    const fmt = formatDbError(closeErr, "contact_messages");
    return NextResponse.json({ error: fmt.message, code: fmt.code }, { status: fmt.status });
  }

  await logAdminAudit({
    actor,
    action: "player_change_request_approved",
    entityType: "players",
    entityId: reqData?.player_id ?? parsed.data.id,
    afterState: { field: reqData?.field, requested_value: reqData?.requested_value, applied },
    ipAddress: ip,
    userAgent: getUserAgent(request),
    summary: applied
      ? `Approved & applied ${reqData?.field_label ?? reqData?.field} → ${reqData?.requested_value}`
      : `Marked change request complete: ${String(msgRow.subject)}`,
  });

  return NextResponse.json({ ok: true, status: "replied", applied }, { status: 200 });
}
