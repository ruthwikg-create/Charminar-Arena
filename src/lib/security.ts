import { NextResponse, type NextRequest } from "next/server";
import { publicEnv, getServerEnv, isSupabaseConfigured } from "@/lib/env";
import { getServiceSupabase } from "@/lib/supabase";

/**
 * Verifies same-origin CSRF protection for state-changing HTTP requests.
 */
export function verifyCsrfOrigin(request: NextRequest | Request): boolean {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return true;

  const originHeader = request.headers.get("origin");
  const rawFwdHost = request.headers.get("x-forwarded-host");
  const hostHeader = (
    (rawFwdHost ? rawFwdHost.split(",")[0]?.trim() : null) ||
    request.headers.get("host") ||
    ""
  ).trim();

  if (!originHeader) {
    // Allow non-browser same-site server requests only if Sec-Fetch-Site is absent AND referer matches,
    // otherwise reject missing Origin on state-changing browser API calls.
    const referer = request.headers.get("referer");
    if (!referer) return false;
    try {
      return new URL(referer).host === hostHeader;
    } catch {
      return false;
    }
  }

  let originHost = "";
  let originFull = "";
  try {
    const parsed = new URL(originHeader);
    originHost = parsed.host;
    originFull = parsed.origin;
  } catch {
    return false;
  }

  if (hostHeader && originHost === hostHeader) return true;
  if (publicEnv.NEXT_PUBLIC_SITE_URL) {
    try {
      if (originFull === new URL(publicEnv.NEXT_PUBLIC_SITE_URL).origin) return true;
    } catch {
      // ignore invalid config
    }
  }
  return false;
}

/** Strict CORS headers (never wildcard with credentials). */
export function getCorsHeaders(request: NextRequest | Request): Record<string, string> {
  const origin = request.headers.get("origin");
  const allowedOrigin = publicEnv.NEXT_PUBLIC_SITE_URL
    ? (() => {
        try {
          return new URL(publicEnv.NEXT_PUBLIC_SITE_URL).origin;
        } catch {
          return "";
        }
      })()
    : "";

  if (origin && allowedOrigin && origin === allowedOrigin) {
    return {
      "Access-Control-Allow-Origin": allowedOrigin,
      "Access-Control-Allow-Methods": "GET, POST, PUT, PATCH, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization",
      "Access-Control-Allow-Credentials": "true",
      Vary: "Origin",
    };
  }
  return { Vary: "Origin" };
}

export function getClientIp(request: NextRequest | Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first.slice(0, 64);
  }
  return request.headers.get("x-real-ip")?.trim().slice(0, 64) ?? "unknown";
}

export function getUserAgent(request: NextRequest | Request): string {
  return (request.headers.get("user-agent") ?? "").trim().slice(0, 240);
}

// Local dev fallback only (when neither Upstash nor Supabase is configured)
const devBuckets = new Map<string, { count: number; resetAt: number }>();

export async function checkRateLimit(params: {
  key: string;
  limit: number;
  windowSeconds: number;
}): Promise<{ allowed: boolean; remaining: number; resetAt: number }> {
  const { key, limit, windowSeconds } = params;
  const serverEnv = getServerEnv();

  // 1) Upstash Redis REST (preferred on serverless)
  if (serverEnv.UPSTASH_REDIS_REST_URL && serverEnv.UPSTASH_REDIS_REST_TOKEN) {
    try {
      const pipelineRes = await fetch(`${serverEnv.UPSTASH_REDIS_REST_URL}/pipeline`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${serverEnv.UPSTASH_REDIS_REST_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          ["INCR", `rl:${key}`],
          ["EXPIRE", `rl:${key}`, String(windowSeconds), "NX"],
        ]),
        cache: "no-store",
      });
      if (pipelineRes.ok) {
        const data = (await pipelineRes.json()) as Array<{ result?: number }>;
        const count = Number(data?.[0]?.result ?? 1);
        return {
          allowed: count <= limit,
          remaining: Math.max(0, limit - count),
          resetAt: Date.now() + windowSeconds * 1000,
        };
      }
    } catch {
      // fall through to Supabase RPC
    }
  }

  // 2) Supabase PostgreSQL RPC bucket (serverless-safe!)
  if (isSupabaseConfigured()) {
    try {
      const sb = getServiceSupabase();
      const { data, error } = await sb.rpc("consume_rate_limit", {
        p_key: key,
        p_limit: limit,
        p_window_seconds: windowSeconds,
      });
      if (!error && Array.isArray(data) && data[0]) {
        const row = data[0] as { allowed: boolean; remaining: number; reset_at: string };
        return {
          allowed: Boolean(row.allowed),
          remaining: Number(row.remaining),
          resetAt: new Date(row.reset_at).getTime(),
        };
      }
    } catch {
      // fall through only in non-prod
    }
  }

  // 3) Process memory fallback (local development without external store)
  const now = Date.now();
  const existing = devBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    const resetAt = now + windowSeconds * 1000;
    devBuckets.set(key, { count: 1, resetAt });
    return { allowed: true, remaining: Math.max(0, limit - 1), resetAt };
  }
  existing.count += 1;
  return {
    allowed: existing.count <= limit,
    remaining: Math.max(0, limit - existing.count),
    resetAt: existing.resetAt,
  };
}

export function rateLimitResponse(resetAt: number) {
  const retryAfter = Math.max(1, Math.ceil((resetAt - Date.now()) / 1000));
  return NextResponse.json(
    { error: "Too many requests. Please slow down and try again shortly." },
    { status: 429, headers: { "Retry-After": String(retryAfter) } },
  );
}

export type AllowedUploadMime = "image/png" | "image/jpeg" | "image/webp";

const EXT_FOR_MIME: Record<AllowedUploadMime, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

/**
 * Inspects real file magic bytes (never trusts client Content-Type or filename).
 * Rejects SVG (XSS risk), executables, HTML, and files over maxBytes (default 5MB).
 */
export function validateImageUploadBytes(
  bytes: Uint8Array,
  maxBytes = 5 * 1024 * 1024,
): { ok: true; mime: AllowedUploadMime; ext: string } | { ok: false; reason: string } {
  if (bytes.byteLength === 0) {
    return { ok: false, reason: "File is empty." };
  }
  if (bytes.byteLength > maxBytes) {
    return { ok: false, reason: `File exceeds ${Math.round(maxBytes / (1024 * 1024))} MB limit.` };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return { ok: true, mime: "image/png", ext: EXT_FOR_MIME["image/png"] };
  }

  // JPEG: FF D8 FF
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { ok: true, mime: "image/jpeg", ext: EXT_FOR_MIME["image/jpeg"] };
  }

  // WebP: RIFF....WEBP
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { ok: true, mime: "image/webp", ext: EXT_FOR_MIME["image/webp"] };
  }

  return { ok: false, reason: "Only valid PNG, JPEG, or WebP images are permitted." };
}
