import { describe, expect, it } from "vitest";
import { GET as healthGet } from "@/app/api/health/route";
import { GET as adminGet, POST as adminPost } from "@/app/api/admin/[resource]/route";
import { GET as staffGet, PATCH as staffPatch } from "@/app/api/admin/staff/route";
import { PUT as adminRoomPut } from "@/app/api/admin/matches/[id]/room/route";
import { GET as roomGet } from "@/app/api/matches/[id]/room/route";
import { isStaffRole, isSuperAdminRole, resolveRoleFromClerk } from "@/lib/auth";
import { roomReleaseSchema } from "@/lib/validation";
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

  it("returns 404 on /api/admin/staff for unauthenticated callers and 403 for cross-origin PATCH", async () => {
    const getRes = await staffGet(new NextRequest("http://localhost:3000/api/admin/staff"));
    expect(getRes.status).toBe(404);

    const patchRes = await staffPatch(
      new NextRequest("http://localhost:3000/api/admin/staff", {
        method: "PATCH",
        headers: { origin: "https://evil.example", host: "localhost:3000" },
        body: JSON.stringify({ user_id: "user_abc123", role: "sub_admin" }),
      }),
    );
    expect(patchRes.status).toBe(403);
  });

  it("resolves Super Admin, Sub-Admin, and Player roles strictly from Clerk metadata & allowlist", () => {
    expect(resolveRoleFromClerk("user_someone", undefined)).toBe("player");
    expect(resolveRoleFromClerk("user_someone", "sub_admin")).toBe("sub_admin");
    expect(resolveRoleFromClerk("user_someone", "admin")).toBe("admin");
    expect(isStaffRole("sub_admin")).toBe(true);
    expect(isSuperAdminRole("sub_admin")).toBe(false);
    expect(isSuperAdminRole("admin")).toBe(true);
    expect(isStaffRole("player")).toBe(false);
  });

  it("protects admin room release API and validates email recipient scope safely", async () => {
    const crossOrigin = await adminRoomPut(
      new NextRequest("http://localhost:3000/api/admin/matches/60000000-0000-4000-8000-000000000001/room", {
        method: "PUT",
        headers: { origin: "https://evil.example", host: "localhost:3000" },
        body: JSON.stringify({ room_id: "123456", room_password: "secret" }),
      }),
      { params: Promise.resolve({ id: "60000000-0000-4000-8000-000000000001" }) },
    );
    expect(crossOrigin.status).toBe(403);

    const unauth = await adminRoomPut(
      new NextRequest("http://localhost:3000/api/admin/matches/60000000-0000-4000-8000-000000000001/room", {
        method: "PUT",
        headers: { origin: "http://localhost:3000", host: "localhost:3000" },
        body: JSON.stringify({ room_id: "123456", room_password: "secret" }),
      }),
      { params: Promise.resolve({ id: "60000000-0000-4000-8000-000000000001" }) },
    );
    expect(unauth.status).toBe(404);

    const parsed = roomReleaseSchema.parse({ room_id: "ROOM42", room_password: "PASS" });
    expect(parsed.send_email).toBe(true);
    expect(parsed.recipient_scope).toBe("approved");
    expect(
      roomReleaseSchema.safeParse({
        room_id: "ROOM42",
        room_password: "PASS",
        recipient_scope: "rejected",
      }).success,
    ).toBe(false);
  });
});
