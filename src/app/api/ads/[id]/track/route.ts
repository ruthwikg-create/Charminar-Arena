import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/env";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
  verifyCsrfOrigin,
} from "@/lib/security";
import { getServiceSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const trackSchema = z.object({
  type: z.enum(["impression", "click"]),
});

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }

  const { id } = await context.params;
  if (!UUID_RE.test(id)) {
    return NextResponse.json({ error: "Invalid ad ID." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = trackSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid tracking event type." }, { status: 400 });
  }

  const ip = getClientIp(request);
  const isClick = parsed.data.type === "click";
  const rl = await checkRateLimit({
    key: `api:ads:${parsed.data.type}:${ip}`,
    limit: isClick ? 20 : 60,
    windowSeconds: 60,
  });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ ok: true, skipped: true }, { status: 200 });
  }

  const sb = getServiceSupabase();
  const rpcName = isClick ? "increment_sponsor_ad_click" : "increment_sponsor_ad_impression";
  const { error } = await sb.rpc(rpcName, { p_ad_id: id });
  if (error) {
    // Gracefully fail without leaking schema internals; client UX never blocks on metrics
    return NextResponse.json({ ok: false }, { status: 202 });
  }

  return NextResponse.json({ ok: true }, { status: 200 });
}
