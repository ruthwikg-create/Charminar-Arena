import { clerkClient } from "@clerk/nextjs/server";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { authorizeAdminApi, logAdminAudit, resolveRoleFromClerk } from "@/lib/auth";
import { getAdminClerkUserIds, isClerkServerConfigured, isSupabaseConfigured } from "@/lib/env";
import { buildDefaultSubAdminPermissions } from "@/lib/permissions";
import {
  checkRateLimit,
  getClientIp,
  getUserAgent,
  rateLimitResponse,
  verifyCsrfOrigin,
} from "@/lib/security";
import { getServiceSupabase } from "@/lib/supabase";
import type { StaffMember } from "@/lib/types";

export const dynamic = "force-dynamic";

const staffUpdateSchema = z.object({
  user_id: z.string().trim().min(5).max(80).regex(/^user_[A-Za-z0-9]+$/),
  role: z.enum(["player", "sub_admin", "admin"]),
});

export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:staff:get:${ip}`, limit: 60, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const authRes = await authorizeAdminApi({ superAdminOnly: true });
  if (!authRes.ok) return authRes.response;
  const { actor } = authRes;

  if (!isClerkServerConfigured()) {
    return NextResponse.json({ data: [], configured: false }, { status: 200 });
  }

  try {
    const client = await clerkClient();
    const envAdmins = getAdminClerkUserIds();
    const list = await client.users.getUserList({ limit: 100, orderBy: "-created_at" });

    // Load live sub-admin permission configs if table exists
    const permMap = new Map<string, Record<string, unknown>>();
    if (isSupabaseConfigured()) {
      const sb = getServiceSupabase();
      const { data: permRows } = await sb.from("staff_permissions").select("*");
      for (const r of permRows ?? []) {
        permMap.set(String(r.clerk_user_id), r as Record<string, unknown>);
      }
    }

    const staff: Array<StaffMember & { staffPermissions?: Record<string, unknown> | null }> =
      list.data.map((u) => {
        const primaryEmail =
          u.emailAddresses.find((e) => e.id === u.primaryEmailAddressId)?.emailAddress ??
          u.emailAddresses[0]?.emailAddress ??
          "";
        const metadataRole = (u.publicMetadata as { role?: string } | undefined)?.role;
        const emailVerified = u.emailAddresses.some((e) => e.verification?.status === "verified");
        return {
          id: u.id,
          email: primaryEmail,
          displayName:
            [u.firstName, u.lastName].filter(Boolean).join(" ").trim() || u.username || "Player",
          username: u.username ?? null,
          imageUrl: u.imageUrl ?? null,
          role: resolveRoleFromClerk(u.id, metadataRole),
          isEnvAdmin: envAdmins.has(u.id),
          emailVerified,
          twoFactorEnabled: Boolean(u.twoFactorEnabled),
          lastSignInAt: u.lastSignInAt ?? null,
          createdAt: u.createdAt,
          staffPermissions: permMap.get(u.id) ?? null,
        };
      });

    return NextResponse.json(
      { data: staff, currentUserId: actor.clerkUserId },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json({ error: "Failed to load Clerk users." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Forbidden cross-origin request." }, { status: 403 });
  }
  const ip = getClientIp(request);
  const rl = await checkRateLimit({ key: `api:admin:staff:patch:${ip}`, limit: 30, windowSeconds: 60 });
  if (!rl.allowed) return rateLimitResponse(rl.resetAt);

  const authRes = await authorizeAdminApi({ superAdminOnly: true });
  if (!authRes.ok) return authRes.response;
  const { actor } = authRes;

  if (!isClerkServerConfigured()) {
    return NextResponse.json({ error: "Clerk server keys not configured." }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = staffUpdateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid user ID or role." }, { status: 400 });
  }

  const { user_id: targetUserId, role: nextRole } = parsed.data;
  const envAdmins = getAdminClerkUserIds();

  if (envAdmins.has(targetUserId) && nextRole !== "admin") {
    return NextResponse.json(
      {
        error:
          "This account is protected by ADMIN_CLERK_USER_IDS. Edit that environment variable to demote it.",
      },
      { status: 400 },
    );
  }
  if (targetUserId === actor.clerkUserId && nextRole !== "admin") {
    return NextResponse.json(
      { error: "You cannot remove your own Super Admin role." },
      { status: 400 },
    );
  }

  try {
    const client = await clerkClient();
    const targetUser = await client.users.getUser(targetUserId);
    const verified = targetUser.emailAddresses.some((e) => e.verification?.status === "verified");
    if (nextRole !== "player" && !verified) {
      return NextResponse.json(
        { error: "Only accounts with a verified email address can become staff or admin." },
        { status: 400 },
      );
    }

    const beforeMeta = (targetUser.publicMetadata ?? {}) as Record<string, unknown>;
    const beforeRole = resolveRoleFromClerk(
      targetUser.id,
      typeof beforeMeta.role === "string" ? beforeMeta.role : undefined,
    );

    const updatedMeta: Record<string, unknown> = { ...beforeMeta };
    if (nextRole === "player") {
      delete updatedMeta.role;
    } else {
      updatedMeta.role = nextRole;
    }

    await client.users.updateUserMetadata(targetUserId, {
      publicMetadata: updatedMeta,
    });

    if (isSupabaseConfigured()) {
      const sb = getServiceSupabase();
      const dbRole: "player" | "admin" = nextRole === "admin" ? "admin" : "player";
      await sb.from("players").update({ role: dbRole }).eq("clerk_user_id", targetUserId);

      // Initialize conservative least-privilege switches for new sub-admin
      if (nextRole === "sub_admin") {
        await sb.from("staff_permissions").upsert(
          {
            clerk_user_id: targetUserId,
            is_active: true,
            permissions: buildDefaultSubAdminPermissions(),
            updated_by_clerk_id: actor.clerkUserId,
          },
          { onConflict: "clerk_user_id", ignoreDuplicates: true },
        );
      } else if (nextRole === "player") {
        // Immediately disable sub-admin access row on demotion
        await sb
          .from("staff_permissions")
          .update({ is_active: false, updated_by_clerk_id: actor.clerkUserId })
          .eq("clerk_user_id", targetUserId);
      }
    }

    await logAdminAudit({
      actor,
      action:
        beforeRole === "player" && nextRole === "sub_admin"
          ? "staff_created"
          : "staff_role_change",
      entityType: "players",
      entityId: targetUserId,
      beforeState: { role: beforeRole },
      afterState: { role: nextRole },
      ipAddress: ip,
      userAgent: getUserAgent(request),
      summary: `Changed role of ${targetUserId} from ${beforeRole} to ${nextRole}`,
      sensitive: true,
    });

    return NextResponse.json(
      { ok: true, user_id: targetUserId, role: nextRole },
      { status: 200, headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json({ error: "Failed to update account role." }, { status: 500 });
  }
}
