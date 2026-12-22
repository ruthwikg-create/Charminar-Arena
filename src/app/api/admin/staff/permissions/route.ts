import { NextResponse, type NextRequest } from "next/server";
import { authorizeAdminApi, logAdminAudit } from "@/lib/auth";
import { formatDbError } from "@/lib/db-errors";
import { isSupabaseConfigured } from "@/lib/env";
import { sanitizePermissionMatrix } from "@/lib/permissions";
import {
  checkRateLimit,
  getClientIp,
  getUserAgent,
  rateLimitResponse,
  verifyCsrfOrigin,
} from "@/lib/security";
import { getServiceSupabase } from "@/lib/supabase";
import { staffPermissionsUpdateSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function PUT(request: NextRequest) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:staffperm:${ip}`, limit: 40, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  // Strictly SUPER ADMIN only — sub-admins can NEVER modify permissions or grant themselves access!
  const authRes = await authorizeAdminApi({ superAdminOnly: true });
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

  const parsed = staffPermissionsUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed.", details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const cleanPerms = sanitizePermissionMatrix(parsed.data.permissions);
  const expiresAtIso =
    parsed.data.expires_at && !Number.isNaN(new Date(parsed.data.expires_at).getTime())
      ? new Date(parsed.data.expires_at).toISOString()
      : null;

  const sb = getServiceSupabase();
  const { data: before } = await sb
    .from("staff_permissions")
    .select("*")
    .eq("clerk_user_id", parsed.data.user_id)
    .maybeSingle();

  const { data, error } = await sb
    .from("staff_permissions")
    .upsert(
      {
        clerk_user_id: parsed.data.user_id,
        is_active: parsed.data.is_active,
        expires_at: expiresAtIso,
        permissions: cleanPerms,
        allowed_tournament_ids:
          parsed.data.allowed_tournament_ids && parsed.data.allowed_tournament_ids.length > 0
            ? parsed.data.allowed_tournament_ids
            : null,
        allowed_game_ids:
          parsed.data.allowed_game_ids && parsed.data.allowed_game_ids.length > 0
            ? parsed.data.allowed_game_ids
            : null,
        notes: parsed.data.notes ?? "",
        updated_by_clerk_id: actor.clerkUserId,
      },
      { onConflict: "clerk_user_id" },
    )
    .select("*")
    .single();

  if (error) {
    const fmt = formatDbError(error, "staff_permissions");
    return NextResponse.json({ error: fmt.message, code: fmt.code }, { status: fmt.status });
  }

  await logAdminAudit({
    actor,
    action: !parsed.data.is_active ? "staff_disabled" : "staff_permissions_change",
    entityType: "staff_permissions",
    entityId: parsed.data.user_id,
    beforeState: before as Record<string, unknown> | null,
    afterState: data as Record<string, unknown>,
    ipAddress: ip,
    userAgent: getUserAgent(request),
    summary: !parsed.data.is_active
      ? `Switched off sub-admin ${parsed.data.user_id}`
      : `Updated granular permissions for sub-admin ${parsed.data.user_id}`,
    sensitive: true,
  });

  return NextResponse.json({ ok: true, data }, { status: 200 });
}
