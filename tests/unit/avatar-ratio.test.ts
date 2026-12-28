import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { getImageDimensions, isSquareAspectRatio } from "@/lib/security";
import { formatAspectRatioLabel, isSquareImageRatio } from "@/lib/image-crop";

function makePngBytes(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(24);
  // PNG signature
  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  // IHDR length = 13 + "IHDR"
  bytes.set([0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52], 8);
  const view = new DataView(bytes.buffer);
  view.setUint32(16, width, false);
  view.setUint32(20, height, false);
  return bytes;
}

function makeJpegBytes(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array([
    0xff, 0xd8, // SOI
    0xff, 0xc0, // SOF0
    0x00, 0x0b, // length
    0x08, // precision
    (height >> 8) & 0xff,
    height & 0xff,
    (width >> 8) & 0xff,
    width & 0xff,
    0x03, // components
    0x01, 0x11, 0x00,
    0xff, 0xd9, // EOI
  ]);
  return bytes;
}

function makeWebpVp8xBytes(width: number, height: number): Uint8Array {
  const bytes = new Uint8Array(30);
  // RIFF....WEBP
  bytes.set([0x52, 0x49, 0x46, 0x46, 0x16, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50], 0);
  // VP8X
  bytes.set([0x56, 0x50, 0x38, 0x58, 0x0a, 0x00, 0x00, 0x00], 12);
  const wMinus1 = width - 1;
  const hMinus1 = height - 1;
  bytes[24] = wMinus1 & 0xff;
  bytes[25] = (wMinus1 >> 8) & 0xff;
  bytes[26] = (wMinus1 >> 16) & 0xff;
  bytes[27] = hMinus1 & 0xff;
  bytes[28] = (hMinus1 >> 8) & 0xff;
  bytes[29] = (hMinus1 >> 16) & 0xff;
  return bytes;
}

describe("1:1 profile photo dimension validation", () => {
  const PLAYER_ID = "30000000-0000-4000-8000-000000000099";

  beforeEach(() => {
    vi.resetModules();
    vi.doMock("@/lib/env", async (orig) => {
      const actual = await orig<typeof import("@/lib/env")>();
      return {
        ...actual,
        isClerkServerConfigured: () => true,
        isSupabaseConfigured: () => true,
        getAdminClerkUserIds: () => new Set<string>(),
      };
    });
    vi.doMock("@clerk/nextjs/server", () => ({
      auth: async () => ({ userId: "user_avatar_test" }),
      currentUser: async () => ({
        id: "user_avatar_test",
        firstName: "Test",
        lastName: "User",
        username: "testuser",
        imageUrl: null,
        primaryEmailAddressId: "e1",
        emailAddresses: [{ id: "e1", emailAddress: "t@example.com" }],
        publicMetadata: { role: "admin" },
        twoFactorEnabled: true,
      }),
      clerkClient: async () => ({}),
    }));
    vi.doMock("@/lib/supabase", () => ({
      getServiceSupabase: () => ({
        storage: {
          from: () => ({
            upload: async () => ({ error: null }),
            getPublicUrl: (p: string) => ({
              data: { publicUrl: `https://example.supabase.co/storage/v1/object/public/arena-media/${p}` },
            }),
          }),
        },
        from: () => {
          const chain: Record<string, unknown> = {
            select: () => chain,
            eq: () => chain,
            is: () => chain,
            insert: async () => ({ error: null }),
            update: () => chain,
            maybeSingle: async () => ({ data: { id: PLAYER_ID, role: "admin", deleted_at: null }, error: null }),
            then: (resolve: (v: unknown) => void) => resolve({ error: null }),
          };
          return chain;
        },
        rpc: async () => ({
          data: [{ allowed: true, remaining: 99, reset_at: new Date(Date.now() + 60000).toISOString() }],
          error: null,
        }),
      }),
    }));
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("extracts dimensions from PNG, JPEG, and WebP headers", () => {
    expect(getImageDimensions(makePngBytes(512, 512), "image/png")).toEqual({ width: 512, height: 512 });
    expect(getImageDimensions(makePngBytes(1600, 900), "image/png")).toEqual({ width: 1600, height: 900 });
    expect(getImageDimensions(makeJpegBytes(800, 800), "image/jpeg")).toEqual({ width: 800, height: 800 });
    expect(getImageDimensions(makeJpegBytes(1280, 720), "image/jpeg")).toEqual({ width: 1280, height: 720 });
    expect(getImageDimensions(makeWebpVp8xBytes(600, 600), "image/webp")).toEqual({ width: 600, height: 600 });
    expect(getImageDimensions(makeWebpVp8xBytes(1000, 600), "image/webp")).toEqual({ width: 1000, height: 600 });
  });

  it("validates 1:1 ratio and formats human-readable aspect labels", () => {
    expect(isSquareAspectRatio(512, 512)).toBe(true);
    expect(isSquareImageRatio(512, 512)).toBe(true);
    expect(isSquareAspectRatio(1600, 900)).toBe(false);
    expect(isSquareAspectRatio(900, 1600)).toBe(false);
    expect(formatAspectRatioLabel(1600, 900)).toBe("16:9");
    expect(formatAspectRatioLabel(900, 1600)).toBe("9:16");
    expect(formatAspectRatioLabel(512, 512)).toBe("1:1");
  });

  it("rejects non-square avatars and accepts 1:1 avatars on POST /api/profile/avatar", async () => {
    const { POST } = await import("@/app/api/profile/avatar/route");

    const badFd = new FormData();
    badFd.append("file", new File([new Uint8Array(makePngBytes(1600, 900))], "wide.png", { type: "image/png" }));
    const badRes = await POST(
      new NextRequest("http://localhost:3000/api/profile/avatar", {
        method: "POST",
        headers: { origin: "http://localhost:3000", host: "localhost:3000" },
        body: badFd,
      }),
    );
    expect(badRes.status).toBe(400);
    const badJson = (await badRes.json()) as { code?: string };
    expect(badJson.code).toBe("NON_SQUARE_AVATAR");

    const okFd = new FormData();
    okFd.append("file", new File([new Uint8Array(makePngBytes(512, 512))], "square.png", { type: "image/png" }));
    const okRes = await POST(
      new NextRequest("http://localhost:3000/api/profile/avatar", {
        method: "POST",
        headers: { origin: "http://localhost:3000", host: "localhost:3000" },
        body: okFd,
      }),
    );
    expect(okRes.status).toBe(201);
  });

  it("enforces 1:1 on /api/admin/upload only when require_square=1", async () => {
    const { POST } = await import("@/app/api/admin/upload/route");

    const badFd = new FormData();
    badFd.append("folder", "players");
    badFd.append("require_square", "1");
    badFd.append("file", new File([new Uint8Array(makePngBytes(1200, 800))], "avatar.png", { type: "image/png" }));
    const badRes = await POST(
      new NextRequest("http://localhost:3000/api/admin/upload", {
        method: "POST",
        headers: { origin: "http://localhost:3000", host: "localhost:3000" },
        body: badFd,
      }),
    );
    expect(badRes.status).toBe(400);

    const sigFd = new FormData();
    sigFd.append("folder", "players");
    sigFd.append("file", new File([new Uint8Array(makePngBytes(800, 240))], "signature.png", { type: "image/png" }));
    const sigRes = await POST(
      new NextRequest("http://localhost:3000/api/admin/upload", {
        method: "POST",
        headers: { origin: "http://localhost:3000", host: "localhost:3000" },
        body: sigFd,
      }),
    );
    expect(sigRes.status).toBe(201);
  });
});
