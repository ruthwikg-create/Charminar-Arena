import { NextResponse, type NextRequest } from "next/server";
import { getTournaments } from "@/lib/data";
import { checkRateLimit, getClientIp, getCorsHeaders, rateLimitResponse } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function OPTIONS(request: NextRequest) {
  return new NextResponse(null, { status: 204, headers: getCorsHeaders(request) });
}

export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:tournaments:${ip}`, limit: 90, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  try {
    const sp = request.nextUrl.searchParams;
    const { data, meta } = await getTournaments({
      game: sp.get("game")?.trim() || undefined,
      mode: sp.get("mode")?.trim() || undefined,
      status: sp.get("status")?.trim() || undefined,
      q: sp.get("q")?.trim().slice(0, 80) || undefined,
    });
    return NextResponse.json(
      { data, is_sample_mode: meta.isSampleMode },
      { status: 200, headers: { ...getCorsHeaders(request), "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json({ error: "Unable to load tournaments." }, { status: 500 });
  }
}
