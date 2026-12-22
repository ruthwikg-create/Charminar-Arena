import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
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

const REORDERABLE = new Set([
  "games",
  "seasons",
  "home_banners",
  "home_sections",
  "partners",
  "sponsor_ads",
  "season_standings",
  "media_videos",
  "social_links",
  "social_posts",
  "site_navigation",
  "legal_pages",
  "news",
  "gallery",
  "tournaments",
]);

const reorderSchema = z.object({
  resource: z.string(),
  ordered_ids: z.array(z.string().uuid()).min(1).max(200),
});

export async function POST(request: NextRequest) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:reorder:${ip}`, limit: 60, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = reorderSchema.safeParse(body);
  if (!parsed.success || !REORDERABLE.has(parsed.data.resource)) {
    return NextResponse.json({ error: "Invalid reorder request." }, { status: 400 });
  }

  const area = resourceToPermissionArea(parsed.data.resource) ?? "content";
  const authRes = await authorizeAdminApi({ area, action: "edit" });
  if (!authRes.ok) return authRes.response;
  const { actor } = authRes;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }

  const sb = getServiceSupabase();
  for (let i = 0; i < parsed.data.ordered_ids.length; i++) {
    const id = parsed.data.ordered_ids[i]!;
    const { error } = await sb
      .from(parsed.data.resource)
      .update({ sort_order: i + 1 })
      .eq("id", id);
    if (error) {
      const fmt = formatDbError(error, parsed.data.resource);
      return NextResponse.json({ error: fmt.message, code: fmt.code }, { status: fmt.status });
    }
  }

  revalidateForResource(parsed.data.resource);
  await logAdminAudit({
    actor,
    action: "reorder",
    entityType: parsed.data.resource,
    afterState: { count: parsed.data.ordered_ids.length },
    ipAddress: ip,
    userAgent: getUserAgent(request),
    summary: `Reordered ${parsed.data.ordered_ids.length} item(s) in ${parsed.data.resource}`,
  });

  return NextResponse.json({ ok: true }, { status: 200 });
}
