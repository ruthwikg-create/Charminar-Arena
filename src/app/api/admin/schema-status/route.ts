import fs from "node:fs";
import path from "node:path";
import { NextResponse, type NextRequest } from "next/server";
import { authorizeAdminApi } from "@/lib/auth";
import { checkSupabaseSchema } from "@/lib/schema-check";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:schema:${ip}`, limit: 40, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const authRes = await authorizeAdminApi({});
  if (!authRes.ok) return authRes.response;

  const report = await checkSupabaseSchema();
  const wantsSql =
    request.nextUrl.searchParams.get("include_sql") === "1" &&
    authRes.actor.role === "admin";

  let sql: string | null = null;
  if (wantsSql) {
    try {
      const sqlPath = path.join(process.cwd(), "supabase", "migrations", "ALL_IN_ONE_SETUP.sql");
      sql = fs.readFileSync(sqlPath, "utf8");
    } catch {
      sql = null;
    }
  }

  return NextResponse.json(
    { ...report, sql },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
