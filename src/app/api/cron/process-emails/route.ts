import crypto from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { processEmailQueue } from "@/lib/email-queue";

export const dynamic = "force-dynamic";

function timingSafeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Authenticated cron worker endpoint for retrying queued email jobs.
 * Configure CRON_SECRET in server env and pass `Authorization: Bearer <CRON_SECRET>`.
 */
export async function POST(request: NextRequest) {
  const secret = process.env.CRON_SECRET?.trim() ?? "";
  if (!secret || secret.length < 16) {
    return NextResponse.json({ error: "CRON_SECRET not configured." }, { status: 503 });
  }
  const authHeader = request.headers.get("authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token || !timingSafeEquals(token, secret)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const result = await processEmailQueue({ limit: 50 });
  return NextResponse.json({ ok: true, result }, { status: 200 });
}
