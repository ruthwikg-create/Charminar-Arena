import { describe, expect, it } from "vitest";
import { GET as healthGet } from "@/app/api/health/route";
import { GET as adminGet, POST as adminPost } from "@/app/api/admin/[resource]/route";
import { GET as roomGet } from "@/app/api/matches/[id]/room/route";
import { NextRequest } from "next/server";

describe("Admin Access & Room Privacy API Guards", () => {
  it("health check returns ok without secrets", async () => {
    const res = await healthGet();
    expect(res.status).toBe(200);
    const json = (await res.json()) as Record<string, unknown>;
    expect(json.ok).toBe(true);
    expect(JSON.stringify(json)).not.toMatch(/CLERK_SECRET|SUPABASE_SERVICE|ROOM_SECRET/);
  });

  it("returns 404 Not Found on /api/admin/* for unauthenticated visitors", async () => {
    const req = new NextRequest("http://localhost:3000/api/admin/tournaments");
    const res = await adminGet(req, { params: Promise.resolve({ resource: "tournaments" }) });
    expect(res.status).toBe(404);
  });

  it("rejects cross-origin POST on /api/admin/* via CSRF check", async () => {
    const req = new NextRequest("http://localhost:3000/api/admin/tournaments", {
      method: "POST",
      headers: { origin: "https://evil.example", host: "localhost:3000" },
      body: JSON.stringify({}),
    });
    const res = await adminPost(req, { params: Promise.resolve({ resource: "tournaments" }) });
    expect(res.status).toBe(403);
  });

  it("denies room credentials to unauthenticated callers", async () => {
    const req = new NextRequest(
      "http://localhost:3000/api/matches/60000000-0000-4000-8000-000000000001/room",
    );
    const res = await roomGet(req, {
      params: Promise.resolve({ id: "60000000-0000-4000-8000-000000000001" }),
    });
    expect(res.status).toBe(401);
  });
});
