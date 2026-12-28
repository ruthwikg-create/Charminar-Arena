import { NextResponse, type NextRequest } from "next/server";
import { getSessionActor, isStaffRole } from "@/lib/auth";
import { publicEnv } from "@/lib/env";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
  validateImageUploadBytes,
} from "@/lib/security";

export const dynamic = "force-dynamic";

const MAX_BYTES = 6 * 1024 * 1024;
const ALLOWED_PATH_PREFIX = "/storage/v1/object/public/arena-media/";

function isAllowedStorageUrl(rawUrl: string): URL | null {
  let target: URL;
  try {
    target = new URL(rawUrl);
  } catch {
    return null;
  }
  if (target.protocol !== "https:") return null;
  if (!target.pathname.startsWith(ALLOWED_PATH_PREFIX)) return null;

  // Strictly pin to our configured Supabase Storage project origin (zero SSRF).
  const configured = publicEnv.NEXT_PUBLIC_SUPABASE_URL;
  if (!configured) return null;
  try {
    const supabaseOrigin = new URL(configured).origin;
    if (target.origin !== supabaseOrigin) return null;
  } catch {
    return null;
  }
  return target;
}

/**
 * Same-origin authenticated image proxy strictly allowlisted to our Supabase
 * `arena-media` public bucket so HTML5 Canvas PNG export never hits CORS tainting.
 */
export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:pcard:img:${ip}`, limit: 90, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const actor = await getSessionActor();
  if (!actor || (!actor.playerId && !isStaffRole(actor.role))) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const rawUrl = request.nextUrl.searchParams.get("url")?.trim() ?? "";
  const target = isAllowedStorageUrl(rawUrl);
  if (!target) {
    return NextResponse.json({ error: "Image URL is not permitted." }, { status: 400 });
  }

  let upstream: Response;
  try {
    upstream = await fetch(target.toString(), {
      method: "GET",
      redirect: "error",
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ error: "Failed to fetch image." }, { status: 502 });
  }

  if (!upstream.ok) {
    return NextResponse.json({ error: "Image not found." }, { status: 404 });
  }

  const buf = new Uint8Array(await upstream.arrayBuffer());
  const checked = validateImageUploadBytes(buf, MAX_BYTES);
  if (!checked.ok) {
    return NextResponse.json({ error: "Unsupported image format." }, { status: 415 });
  }

  return new NextResponse(buf, {
    status: 200,
    headers: {
      "Content-Type": checked.mime,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, max-age=300",
    },
  });
}
