import { NextResponse, type NextRequest } from "next/server";
import { authorizeAdminApi, logAdminAudit } from "@/lib/auth";
import { formatDbError } from "@/lib/db-errors";
import { isSupabaseConfigured } from "@/lib/env";
import { resourceToPermissionArea } from "@/lib/permissions";
import { revalidateForResource } from "@/lib/revalidate";
import {
  checkRateLimit,
  getClientIp,
  getUserAgent,
  rateLimitResponse,
  verifyCsrfOrigin,
} from "@/lib/security";
import { getServiceSupabase } from "@/lib/supabase";
import { bulkDeleteSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ resource: string }> },
) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:bulkdel:${ip}`, limit: 15, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const { resource } = await context.params;
  const area = resourceToPermissionArea(resource);
  if (!area) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const authRes = await authorizeAdminApi({ area, action: "delete" });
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
  const parsed = bulkDeleteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Provide 1 to 100 valid record IDs.", details: parsed.error.flatten().fieldErrors },
      { status: 400 },
    );
  }

  const sb = getServiceSupabase();
  const { data, error } = await sb
    .from(resource)
    .update({ deleted_at: new Date().toISOString(), deleted_by: actor.clerkUserId })
    .in("id", parsed.data.ids)
    .is("deleted_at", null)
    .select("id");

  if (error) {
    const fmt = formatDbError(error, resource);
    return NextResponse.json({ error: fmt.message, code: fmt.code }, { status: fmt.status });
  }

  const affected = (data ?? []).length;
  revalidateForResource(resource);

  // Sensitive action -> automatically alerts ADMIN_NOTIFICATION_EMAIL
  await logAdminAudit({
    actor,
    action: "bulk_delete",
    entityType: resource,
    afterState: { count: affected, ids: parsed.data.ids, reason: parsed.data.reason },
    ipAddress: ip,
    userAgent: getUserAgent(request),
    summary: `Bulk soft-deleted ${affected} ${resource} record(s). Reason: ${parsed.data.reason || "none"}`,
    sensitive: true,
  });

  return NextResponse.json({ ok: true, affected }, { status: 200 });
}
