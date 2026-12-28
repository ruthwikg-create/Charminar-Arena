import crypto from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getSessionActor } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";
import {
  checkRateLimit,
  getClientIp,
  getImageDimensions,
  isSquareAspectRatio,
  rateLimitResponse,
  validateImageUploadBytes,
  verifyCsrfOrigin,
} from "@/lib/security";
import { revalidateForResource } from "@/lib/revalidate";
import { getServiceSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

/**
 * Authenticated player avatar upload.
 * - Magic-byte validated PNG/JPEG/WebP only (blocks SVG/HTML).
 * - Max 5 MB.
 * - Random UUID filename under `avatars/` in `arena-media`.
 * - Updates strictly the signed-in caller's own `players.avatar_url`.
 */
export async function POST(request: NextRequest) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:avatar:${ip}`, limit: 10, windowSeconds: 300 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const actor = await getSessionActor();
  if (!actor || !actor.playerId) {
    return NextResponse.json({ error: "Please sign in to upload your profile photo." }, { status: 401 });
  }
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Storage is not configured." }, { status: 503 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid multipart upload." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Please choose an image file." }, { status: 400 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const checked = validateImageUploadBytes(bytes, 5 * 1024 * 1024);
  if (!checked.ok) {
    return NextResponse.json({ error: checked.reason }, { status: 400 });
  }

  const dims = getImageDimensions(bytes, checked.mime);
  if (!dims || !isSquareAspectRatio(dims.width, dims.height)) {
    const label = dims ? `${dims.width}×${dims.height}` : "unknown dimensions";
    return NextResponse.json(
      {
        error: `Profile photo must be a 1:1 square ratio (uploaded image is ${label}). Please crop your image to 1:1 before uploading.`,
        code: "NON_SQUARE_AVATAR",
        dimensions: dims,
      },
      { status: 400 },
    );
  }

  const objectPath = `avatars/${crypto.randomUUID()}.${checked.ext}`;
  const sb = getServiceSupabase();
  const { error: uploadErr } = await sb.storage.from("arena-media").upload(objectPath, bytes, {
    contentType: checked.mime,
    upsert: false,
    cacheControl: "31536000",
  });

  if (uploadErr) {
    return NextResponse.json({ error: "Upload failed. Please try again." }, { status: 500 });
  }

  const { data: pub } = sb.storage.from("arena-media").getPublicUrl(objectPath);
  const { error: dbErr } = await sb
    .from("players")
    .update({ avatar_url: pub.publicUrl })
    .eq("id", actor.playerId);

  if (dbErr) {
    return NextResponse.json({ error: "Failed to save avatar URL." }, { status: 500 });
  }

  revalidateForResource("players");
  return NextResponse.json({ avatar_url: pub.publicUrl }, { status: 201 });
}
