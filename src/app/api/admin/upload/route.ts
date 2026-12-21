import crypto from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { logAdminAudit, requireAdminActor } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";
import {
  checkRateLimit,
  getClientIp,
  rateLimitResponse,
  validateImageUploadBytes,
  verifyCsrfOrigin,
} from "@/lib/security";
import { getServiceSupabase } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:upload:${ip}`, limit: 15, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const actor = await requireAdminActor();
  if (!actor) return NextResponse.json({ error: "Not found." }, { status: 404 });
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase Storage is not configured." }, { status: 503 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid multipart form data." }, { status: 400 });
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

  // Always rename files randomly to prevent path traversal or name collisions
  const objectPath = `gallery/${crypto.randomUUID()}.${checked.ext}`;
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
    entityType: "gallery",
    entityId: objectPath,
    afterState: { mime: checked.mime, size: bytes.byteLength },
  });

  return NextResponse.json(
    { url: publicData.publicUrl, mime: checked.mime, size: bytes.byteLength },
    { status: 201 },
  );
}
