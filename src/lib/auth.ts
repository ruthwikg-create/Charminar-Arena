import { auth, currentUser } from "@clerk/nextjs/server";
import { notFound } from "next/navigation";
import { NextResponse } from "next/server";
import {
  getAdminClerkUserIds,
  getServerEnv,
  isClerkServerConfigured,
  isSupabaseConfigured,
} from "@/lib/env";
import { renderSecurityAlertEmailHtml, sendSingleEmail } from "@/lib/email";
import {
  buildFullPermissionsMatrix,
  evaluateSubAdminPermission,
  isStaffConfigCurrentlyActive,
  type PermissionAction,
  type PermissionArea,
  type PermissionMatrix,
  type StaffPermissionsConfig,
} from "@/lib/permissions";
import { getAndSyncPlayerSuspension } from "@/lib/suspensions";
import { getServiceSupabase } from "@/lib/supabase";
import { DEFAULT_ADMIN_TITLE } from "@/lib/titles";
import { formatIST } from "@/lib/utils";
import type { PlayerRole } from "@/lib/types";

export interface SessionActor {
  clerkUserId: string;
  playerId: string | null;
  playerHandle?: string | null;
  role: PlayerRole;
  displayName: string;
  email: string | null;
  avatarUrl: string | null;
  twoFactorEnabled: boolean;
  suspended: boolean;
  suspensionReason: string | null;
  suspendedUntil: string | null;
  staffConfig?: StaffPermissionsConfig | null;
}

export function isStaffRole(role: PlayerRole | null | undefined): boolean {
  return role === "admin" || role === "sub_admin";
}

export function isSuperAdminRole(role: PlayerRole | null | undefined): boolean {
  return role === "admin";
}

/**
 * Resolves the signed-in Clerk user strictly on the server.
 * Single source of truth for elevated access:
 *   1. `ADMIN_CLERK_USER_IDS` env allowlist -> Super Admin ("admin")
 *   2. Clerk `publicMetadata.role === "admin"` -> Super Admin ("admin")
 *   3. Clerk `publicMetadata.role === "sub_admin"` -> Sub-Admin ("sub_admin")
 */
export function resolveRoleFromClerk(
  clerkUserId: string,
  publicMetadataRole: string | undefined,
): PlayerRole {
  const adminAllowlist = getAdminClerkUserIds();
  if (adminAllowlist.has(clerkUserId) || publicMetadataRole === "admin") {
    return "admin";
  }
  if (publicMetadataRole === "sub_admin") {
    return "sub_admin";
  }
  return "player";
}

export async function getStaffPermissionsFromDb(
  clerkUserId: string,
): Promise<StaffPermissionsConfig | null> {
  if (!isSupabaseConfigured()) return null;
  const sb = getServiceSupabase();
  const { data, error } = await sb
    .from("staff_permissions")
    .select("*")
    .eq("clerk_user_id", clerkUserId)
    .maybeSingle();

  if (error || !data) return null;
  return {
    clerk_user_id: String(data.clerk_user_id),
    is_active: Boolean(data.is_active),
    expires_at: data.expires_at ? String(data.expires_at) : null,
    permissions: (data.permissions ?? {}) as PermissionMatrix,
    allowed_tournament_ids: Array.isArray(data.allowed_tournament_ids)
      ? (data.allowed_tournament_ids as string[])
      : null,
    allowed_game_ids: Array.isArray(data.allowed_game_ids)
      ? (data.allowed_game_ids as string[])
      : null,
    notes: String(data.notes ?? ""),
    updated_by_clerk_id: data.updated_by_clerk_id ? String(data.updated_by_clerk_id) : null,
    updated_at: data.updated_at ? String(data.updated_at) : null,
  };
}

export async function getSessionActor(): Promise<SessionActor | null> {
  if (!isClerkServerConfigured()) {
    return null;
  }

  const session = await auth();
  if (!session.userId) {
    return null;
  }

  const user = await currentUser();
  if (!user) {
    return null;
  }

  const metadataRole = (user.publicMetadata as { role?: string } | undefined)?.role;
  const role = resolveRoleFromClerk(user.id, metadataRole);
  const dbRole: "player" | "admin" = role === "admin" ? "admin" : "player";

  const displayName =
    [user.firstName, user.lastName].filter(Boolean).join(" ").trim() ||
    user.username ||
    "Player";
  const primaryEmail =
    user.emailAddresses.find((e) => e.id === user.primaryEmailAddressId)?.emailAddress ??
    user.emailAddresses[0]?.emailAddress ??
    null;

  let playerId: string | null = null;
  let playerHandle: string | null = null;
  let suspended = false;
  let suspensionReason: string | null = null;
  let suspendedUntil: string | null = null;

  if (isSupabaseConfigured()) {
    const sb = getServiceSupabase();
    const { data: existing } = await sb
      .from("players")
      .select("id, handle, role, display_name, deleted_at")
      .eq("clerk_user_id", user.id)
      .maybeSingle();

    if (existing && !existing.deleted_at) {
      playerId = existing.id as string;
      playerHandle = (existing.handle as string | null) ?? null;
      if (existing.role !== dbRole) {
        await sb.from("players").update({ role: dbRole }).eq("id", playerId);
      }
      const susp = await getAndSyncPlayerSuspension(playerId);
      suspended = susp.suspended;
      suspensionReason = susp.reason;
      suspendedUntil = susp.until;
    } else if (!existing) {
      const baseHandle = (user.username ?? `player-${user.id.slice(-8)}`)
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, "")
        .slice(0, 32);
      const uniqueHandle = `${baseHandle || "player"}-${user.id.slice(-4).toLowerCase()}`;
      const baseInsert = {
        clerk_user_id: user.id,
        handle: uniqueHandle,
        display_name: displayName,
        avatar_url: user.imageUrl ?? null,
        email_private: primaryEmail,
        role: dbRole,
      };
      const firstInsert = await sb
        .from("players")
        .insert({ ...baseInsert, title: dbRole === "admin" ? DEFAULT_ADMIN_TITLE : null })
        .select("id")
        .maybeSingle();
      let inserted = firstInsert.data;
      // Graceful fallback until migration 0011 (title column) is applied.
      if (
        firstInsert.error &&
        (firstInsert.error.code === "PGRST204" || firstInsert.error.code === "42703")
      ) {
        inserted = (await sb.from("players").insert(baseInsert).select("id").maybeSingle()).data;
      }
      playerId = (inserted?.id as string | undefined) ?? null;
      if (playerId) playerHandle = uniqueHandle;
    }
  }

  return {
    clerkUserId: user.id,
    playerId,
    playerHandle,
    role,
    displayName,
    email: primaryEmail,
    avatarUrl: user.imageUrl ?? null,
    twoFactorEnabled: Boolean(user.twoFactorEnabled),
    suspended,
    suspensionReason,
    suspendedUntil,
  };
}

/**
 * Use inside Admin server pages.
 * - Unauthenticated / regular players -> 404 Not Found.
 * - Staff (admin / sub_admin) -> returns actor + live effective permission matrix + 2FA/active status.
 */
export async function requireAdminOrNotFound(): Promise<{
  actor: SessionActor;
  mfaRequired: boolean;
  accessDisabledReason: string | null;
  effectivePermissions: PermissionMatrix;
  allowedTournamentIds: string[] | null;
  allowedGameIds: string[] | null;
}> {
  const actor = await getSessionActor();
  if (!actor || !isStaffRole(actor.role)) {
    notFound();
  }

  if (!actor.twoFactorEnabled) {
    return {
      actor,
      mfaRequired: true,
      accessDisabledReason: null,
      effectivePermissions: {},
      allowedTournamentIds: null,
      allowedGameIds: null,
    };
  }

  if (actor.role === "admin") {
    return {
      actor,
      mfaRequired: false,
      accessDisabledReason: null,
      effectivePermissions: buildFullPermissionsMatrix(),
      allowedTournamentIds: null,
      allowedGameIds: null,
    };
  }

  // Sub-admin: fetch fresh live permission switches from DB on every request
  const config = await getStaffPermissionsFromDb(actor.clerkUserId);
  if (!config) {
    return {
      actor,
      mfaRequired: false,
      accessDisabledReason:
        "Your sub-admin permissions have not been configured yet. Ask a Super Admin to turn on your switches.",
      effectivePermissions: {},
      allowedTournamentIds: null,
      allowedGameIds: null,
    };
  }
  if (!isStaffConfigCurrentlyActive(config)) {
    return {
      actor,
      mfaRequired: false,
      accessDisabledReason: !config.is_active
        ? "Your sub-admin access has been switched off by a Super Admin."
        : "Your sub-admin access has expired.",
      effectivePermissions: {},
      allowedTournamentIds: null,
      allowedGameIds: null,
    };
  }

  return {
    actor: { ...actor, staffConfig: config },
    mfaRequired: false,
    accessDisabledReason: null,
    effectivePermissions: config.permissions ?? {},
    allowedTournamentIds: config.allowed_tournament_ids,
    allowedGameIds: config.allowed_game_ids,
  };
}

/**
 * Use inside Admin API routes and server actions accessible to Super Admins and Sub-Admins.
 * Enforces staff role AND live two-factor authentication check!
 */
export async function requireAdminActor(): Promise<SessionActor | null> {
  const actor = await getSessionActor();
  if (!actor || !isStaffRole(actor.role)) {
    return null;
  }
  return actor;
}

export async function requireSuperAdminActor(): Promise<SessionActor | null> {
  const actor = await getSessionActor();
  if (!actor || !isSuperAdminRole(actor.role)) {
    return null;
  }
  return actor;
}

export type AdminAuthResult =
  | { ok: true; actor: SessionActor; config: StaffPermissionsConfig | null }
  | { ok: false; response: NextResponse };

/**
 * Strict API guard enforcing:
 *   1. Authenticated staff role (returns 404 to hide admin surface from non-staff)
 *   2. Mandatory Two-Factor Authentication (returns 403 MFA_REQUIRED if off)
 *   3. Optional Super-Admin-only check
 *   4. Granular live sub-admin permission switch + instant kill switch + expiry + tournament/game scope
 */
export async function authorizeAdminApi(params: {
  area?: PermissionArea;
  action?: PermissionAction;
  superAdminOnly?: boolean;
  tournamentId?: string | null;
  gameId?: string | null;
}): Promise<AdminAuthResult> {
  const actor = await getSessionActor();
  if (!actor || !isStaffRole(actor.role)) {
    return { ok: false, response: NextResponse.json({ error: "Not found." }, { status: 404 }) };
  }

  if (!actor.twoFactorEnabled) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error:
            "Two-factor authentication (2FA) is required for all admin and sub-admin accounts. Enable 2FA in your account settings and try again.",
          code: "MFA_REQUIRED",
        },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      ),
    };
  }

  if (params.superAdminOnly && !isSuperAdminRole(actor.role)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Only a Super Admin can perform this action." },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      ),
    };
  }

  if (actor.role === "admin") {
    return { ok: true, actor, config: null };
  }

  // Sub-admin: read fresh permissions directly from DB on EVERY request
  const config = await getStaffPermissionsFromDb(actor.clerkUserId);
  if (!config || !isStaffConfigCurrentlyActive(config)) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          error: !config
            ? "Your sub-admin permissions have not been configured yet."
            : !config.is_active
              ? "Your sub-admin access has been switched off."
              : "Your sub-admin access has expired.",
          code: "SUB_ADMIN_DISABLED",
        },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      ),
    };
  }

  if (params.area && params.action) {
    const check = evaluateSubAdminPermission({
      config,
      area: params.area,
      action: params.action,
      tournamentId: params.tournamentId,
      gameId: params.gameId,
    });
    if (!check.allowed) {
      return {
        ok: false,
        response: NextResponse.json(
          { error: check.reason ?? "Permission denied.", code: "PERMISSION_DENIED" },
          { status: 403, headers: { "Cache-Control": "no-store" } },
        ),
      };
    }
  }

  return { ok: true, actor: { ...actor, staffConfig: config }, config };
}

const SENSITIVE_AUDIT_ACTIONS = new Set([
  "staff_role_change",
  "staff_permissions_change",
  "staff_created",
  "staff_disabled",
  "bulk_delete",
  "player_permanent_ban",
  "security_settings_change",
  "team_merge",
  "room_release",
  "room_update",
]);

/**
 * Records an append-only audit entry for privileged admin changes.
 * Strips obvious sensitive fields (room IDs/passwords, phones, secrets) before storage.
 * Automatically emails ADMIN_NOTIFICATION_EMAIL on sensitive actions.
 */
export async function logAdminAudit(params: {
  actor: SessionActor;
  action: string;
  entityType: string;
  entityId?: string | null;
  beforeState?: Record<string, unknown> | null;
  afterState?: Record<string, unknown> | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  summary?: string | null;
  sensitive?: boolean;
}): Promise<void> {
  if (!isSupabaseConfigured()) return;
  const isSensitive = params.sensitive ?? SENSITIVE_AUDIT_ACTIONS.has(params.action);
  const beforeClean = params.beforeState ? redactSecrets(params.beforeState) : null;
  const afterClean = params.afterState ? redactSecrets(params.afterState) : null;

  try {
    const sb = getServiceSupabase();
    const fullInsert = {
      actor_clerk_id: params.actor.clerkUserId,
      actor_player_id: params.actor.playerId,
      actor_role: params.actor.role,
      action: params.action,
      entity_type: params.entityType,
      entity_id: params.entityId ?? null,
      before_state: beforeClean,
      after_state: afterClean,
      ip_address: params.ipAddress ?? null,
      user_agent: params.userAgent ? params.userAgent.slice(0, 240) : null,
      is_sensitive: isSensitive,
      summary: params.summary ? params.summary.slice(0, 300) : null,
    };

    const { error } = await sb.from("audit_logs").insert(fullInsert);
    // Graceful fallback if migration 0005 columns aren't applied yet
    if (error && (error.code === "PGRST204" || error.code === "42703")) {
      await sb.from("audit_logs").insert({
        actor_clerk_id: params.actor.clerkUserId,
        actor_player_id: params.actor.playerId,
        action: params.action,
        entity_type: params.entityType,
        entity_id: params.entityId ?? null,
        before_state: beforeClean,
        after_state: afterClean,
      });
    }
  } catch (err) {
    console.error("Failed to record audit log:", err instanceof Error ? err.message : "unknown");
  }

  // Send sensitive action security alert (fire-and-forget, never logs secrets)
  if (isSensitive) {
    const env = getServerEnv();
    const alertTo = env.ADMIN_NOTIFICATION_EMAIL;
    if (alertTo && alertTo.includes("@") && alertTo !== "admin@example.com") {
      void sendSingleEmail({
        to: alertTo,
        subject: `[Charminar Arena Security Alert] ${params.action}`,
        html: renderSecurityAlertEmailHtml({
          action: params.action,
          actorName: params.actor.displayName,
          actorRole: params.actor.role,
          summary:
            params.summary ??
            `${params.action} on ${params.entityType}${params.entityId ? ` (${params.entityId})` : ""}`,
          ipAddress: params.ipAddress ?? "unknown",
          timestampIST: formatIST(new Date().toISOString()),
        }),
      });
    }
  }
}

const REDACTED_KEYS = new Set([
  "room_id",
  "roomid",
  "room_password",
  "roompassword",
  "room_password_encrypted",
  "room_id_encrypted",
  "password",
  "secret",
  "token",
  "captain_phone_private",
  "phone_private",
]);

export function redactSecrets(input: Record<string, unknown>): Record<string, unknown> {
  const output: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input)) {
    if (REDACTED_KEYS.has(k.toLowerCase())) {
      output[k] = "[REDACTED]";
    } else if (v && typeof v === "object" && !Array.isArray(v)) {
      output[k] = redactSecrets(v as Record<string, unknown>);
    } else {
      output[k] = v;
    }
  }
  return output;
}
