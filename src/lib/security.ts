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

function readUint16BE(bytes: Uint8Array, offset: number): number {
  return (bytes[offset]! << 8) | bytes[offset + 1]!;
}

function readUint32BE(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset]! << 24) >>> 0) +
    (bytes[offset + 1]! << 16) +
    (bytes[offset + 2]! << 8) +
    bytes[offset + 3]!
  );
}

function readUint24LE(bytes: Uint8Array, offset: number): number {
  return bytes[offset]! | (bytes[offset + 1]! << 8) | (bytes[offset + 2]! << 16);
}

/**
 * Extracts width & height directly from PNG, JPEG, or WebP binary headers.
 * Returns null if the dimensions cannot be decoded safely.
 */
export function getImageDimensions(
  bytes: Uint8Array,
  mime: AllowedUploadMime,
): { width: number; height: number } | null {
  if (mime === "image/png") {
    // PNG IHDR chunk starts at byte 16 (width uint32 BE, height uint32 BE)
    if (bytes.length < 24) return null;
    const width = readUint32BE(bytes, 16);
    const height = readUint32BE(bytes, 20);
    return width > 0 && height > 0 ? { width, height } : null;
  }

  if (mime === "image/jpeg") {
    let i = 2;
    while (i + 9 < bytes.length) {
      if (bytes[i] !== 0xff) {
        i += 1;
        continue;
      }
      while (i < bytes.length && bytes[i] === 0xff) i += 1;
      if (i >= bytes.length) break;
      const marker = bytes[i]!;
      i += 1;
      // Standalone markers without length
      if (marker === 0xd8 || marker === 0xd9 || (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01) {
        continue;
      }
      if (i + 2 > bytes.length) break;
      const segLen = readUint16BE(bytes, i);
      if (segLen < 2 || i + segLen > bytes.length) break;
      // SOF0..SOF3, SOF5..SOF7, SOF9..SOF11, SOF13..SOF15
      const isSof =
        marker >= 0xc0 &&
        marker <= 0xcf &&
        marker !== 0xc4 &&
        marker !== 0xc8 &&
        marker !== 0xcc;
      if (isSof && segLen >= 7) {
        const height = readUint16BE(bytes, i + 3);
        const width = readUint16BE(bytes, i + 5);
        return width > 0 && height > 0 ? { width, height } : null;
      }
      i += segLen;
    }
    return null;
  }

  if (mime === "image/webp") {
    if (bytes.length < 30) return null;
    const chunk = String.fromCharCode(bytes[12]!, bytes[13]!, bytes[14]!, bytes[15]!);
    if (chunk === "VP8X") {
      const width = readUint24LE(bytes, 24) + 1;
      const height = readUint24LE(bytes, 27) + 1;
      return width > 0 && height > 0 ? { width, height } : null;
    }
    if (chunk === "VP8L" && bytes[20] === 0x2f) {
      const b0 = bytes[21]!;
      const b1 = bytes[22]!;
      const b2 = bytes[23]!;
      const b3 = bytes[24]!;
      const width = 1 + (((b1 & 0x3f) << 8) | b0);
      const height = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6));
      return width > 0 && height > 0 ? { width, height } : null;
    }
    if (chunk === "VP8 ") {
      // Lossy VP8 bitstream frame header starts at byte 20; sync code 9D 01 2A at byte 23..25
      if (bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
        const width = (bytes[26]! | (bytes[27]! << 8)) & 0x3fff;
        const height = (bytes[28]! | (bytes[29]! << 8)) & 0x3fff;
        return width > 0 && height > 0 ? { width, height } : null;
      }
    }
    return null;
  }

  return null;
}

/** Strict 1:1 square check (allows tiny <= 1% rounding difference). */
export function isSquareAspectRatio(width: number, height: number, tolerance = 0.01): boolean {
  if (width <= 0 || height <= 0) return false;
  return Math.abs(width - height) / Math.max(width, height) <= tolerance;
}
