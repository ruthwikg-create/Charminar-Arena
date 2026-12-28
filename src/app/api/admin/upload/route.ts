import crypto from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { authorizeAdminApi, logAdminAudit } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";
import {
  checkRateLimit,
  getClientIp,
  getImageDimensions,
  getUserAgent,
  isSquareAspectRatio,
  rateLimitResponse,
  validateImageUploadBytes,
  verifyCsrfOrigin,
} from "@/lib/security";
import { getServiceSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const ALLOWED_FOLDERS = new Set([
  "gallery",
  "banners",
  "logos",
  "news",
  "tournaments",
  "players",
]);

export async function POST(request: NextRequest) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:upload:${ip}`, limit: 15, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid multipart form data." }, { status: 400 });
  }

  const rawFolder = String(formData.get("folder") ?? "gallery").trim().toLowerCase();
  const folder = ALLOWED_FOLDERS.has(rawFolder) ? rawFolder : "gallery";

  // Allow scoped sub-admins to upload images for the area they manage (super admins pass all).
  const targetArea =
    folder === "players" ? "players" : folder === "logos" ? "teams" : "content";
  let authRes = await authorizeAdminApi({ area: targetArea, action: "edit" });
  if (!authRes.ok && targetArea !== "content") {
    authRes = await authorizeAdminApi({ area: "content", action: "edit" });
  }
  if (!authRes.ok) return authRes.response;
  const { actor } = authRes;

  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase Storage is not configured." }, { status: 503 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Missing image file." }, { status: 400 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const checked = validateImageUploadBytes(bytes, 5 * 1024 * 1024);
  if (!checked.ok) {
    return NextResponse.json({ error: checked.reason }, { status: 400 });
  }

  const requireSquare = String(formData.get("require_square") ?? "") === "1";
  if (requireSquare) {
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
  }

  // Always rename files randomly to prevent path traversal or name collisions
  const objectPath = `${folder}/${crypto.randomUUID()}.${checked.ext}`;
  const sb = getServiceSupabase();
  const { error } = await sb.storage.from("arena-media").upload(objectPath, bytes, {
    contentType: checked.mime,
    upsert: false,
    cacheControl: "31536000",
  });

  if (error) {
    return NextResponse.json(
      { error: "Upload failed. Verify Supabase bucket 'arena-media' exists." },
      { status: 500 },
    );
  }

  const { data: publicData } = sb.storage.from("arena-media").getPublicUrl(objectPath);

  await logAdminAudit({
    actor,
    action: "upload_media",
    entityType: folder,
    entityId: objectPath,
    afterState: { mime: checked.mime, size: bytes.byteLength },
    ipAddress: ip,
    userAgent: getUserAgent(request),
    summary: `Uploaded ${checked.mime} (${bytes.byteLength} bytes) to ${folder}/`,
  });

  return NextResponse.json(
    { url: publicData.publicUrl, mime: checked.mime, size: bytes.byteLength },
    { status: 201 },
  );
}
