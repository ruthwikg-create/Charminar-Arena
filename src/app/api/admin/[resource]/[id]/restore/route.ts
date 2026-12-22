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

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ resource: string; id: string }> },
) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:restore:${ip}`, limit: 40, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const { resource, id } = await context.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }
  const area = resourceToPermissionArea(resource);
  if (!area) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const authRes = await authorizeAdminApi({ area, action: "delete" });
  if (!authRes.ok) return authRes.response;
  const { actor } = authRes;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }

  const sb = getServiceSupabase();
  const { data: before } = await sb.from(resource).select("*").eq("id", id).maybeSingle();
  if (!before) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const { data: restored, error } = await sb
    .from(resource)
    .update({ deleted_at: null, deleted_by: null })
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    const fmt = formatDbError(error, resource);
    return NextResponse.json({ error: fmt.message, code: fmt.code }, { status: fmt.status });
  }

  const restoredRow = restored as Record<string, unknown>;
  revalidateForResource(resource, typeof restoredRow.slug === "string" ? restoredRow.slug : null);

  await logAdminAudit({
    actor,
    action: "restore",
    entityType: resource,
    entityId: id,
    beforeState: before as Record<string, unknown>,
    afterState: restoredRow,
    ipAddress: ip,
    userAgent: getUserAgent(request),
    summary: `Restored soft-deleted ${resource} record`,
  });

  return NextResponse.json({ ok: true, data: restoredRow }, { status: 200 });
}
