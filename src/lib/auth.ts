import { auth, currentUser } from "@clerk/nextjs/server";
import { notFound } from "next/navigation";
import {
  getAdminClerkUserIds,
  isClerkServerConfigured,
  isSupabaseConfigured,
} from "@/lib/env";
import { getServiceSupabase } from "@/lib/supabase";
import type { PlayerRole } from "@/lib/types";

export interface SessionActor {
  clerkUserId: string;
  playerId: string | null;
  role: PlayerRole;
  displayName: string;
  email: string | null;
  avatarUrl: string | null;
}

/**
 * Resolves the signed-in Clerk user strictly on the server.
 * Returns null if unauthenticated or Clerk is not configured.
 */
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
  const adminAllowlist = getAdminClerkUserIds();
  let role: PlayerRole =
    metadataRole === "admin" || adminAllowlist.has(user.id) ? "admin" : "player";

  const displayName =
    [user.firstName, user.lastName].filter(Boolean).join(" ").trim() ||
    user.username ||
    "Player";
  const primaryEmail =
    user.emailAddresses.find((e) => e.id === user.primaryEmailAddressId)?.emailAddress ??
    user.emailAddresses[0]?.emailAddress ??
    null;

  let playerId: string | null = null;

  if (isSupabaseConfigured()) {
    const sb = getServiceSupabase();
    const { data: existing } = await sb
      .from("players")
      .select("id, role, display_name, deleted_at")
      .eq("clerk_user_id", user.id)
      .maybeSingle();

    if (existing && !existing.deleted_at) {
      playerId = existing.id as string;
      if (existing.role === "admin") {
        role = "admin";
      }
    } else if (!existing) {
      const baseHandle = (user.username ?? `player-${user.id.slice(-8)}`)
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, "")
        .slice(0, 32);
      const uniqueHandle = `${baseHandle || "player"}-${user.id.slice(-4).toLowerCase()}`;
      const { data: inserted } = await sb
        .from("players")
        .insert({
          clerk_user_id: user.id,
          handle: uniqueHandle,
          display_name: displayName,
          avatar_url: user.imageUrl ?? null,
          email_private: primaryEmail,
          role,
        })
        .select("id")
        .maybeSingle();
      playerId = (inserted?.id as string | undefined) ?? null;
    }
  }

  return {
    clerkUserId: user.id,
    playerId,
    role,
    displayName,
    email: primaryEmail,
    avatarUrl: user.imageUrl ?? null,
  };
}

/**
 * Use inside Admin server pages. Returns 404 ("not found") to unauthenticated
 * visitors and non-admin players so admin surface is never revealed.
 */
export async function requireAdminOrNotFound(): Promise<SessionActor> {
  const actor = await getSessionActor();
  if (!actor || actor.role !== "admin") {
    notFound();
  }
  return actor;
}

/**
 * Use inside Admin API routes and server actions.
 */
export async function requireAdminActor(): Promise<SessionActor | null> {
  const actor = await getSessionActor();
  if (!actor || actor.role !== "admin") {
    return null;
  }
  return actor;
}

/**
 * Records an append-only audit entry for privileged admin changes.
 * Strips obvious sensitive fields (room passwords, phones, secrets) before storage.
 */
export async function logAdminAudit(params: {
  actor: SessionActor;
  action: string;
  entityType: string;
  entityId?: string | null;
  beforeState?: Record<string, unknown> | null;
  afterState?: Record<string, unknown> | null;
}): Promise<void> {
  if (!isSupabaseConfigured()) return;
  try {
    const sb = getServiceSupabase();
    await sb.from("audit_logs").insert({
      actor_clerk_id: params.actor.clerkUserId,
      actor_player_id: params.actor.playerId,
      action: params.action,
      entity_type: params.entityType,
      entity_id: params.entityId ?? null,
      before_state: params.beforeState ? redactSecrets(params.beforeState) : null,
      after_state: params.afterState ? redactSecrets(params.afterState) : null,
    });
  } catch (err) {
    console.error("Failed to record audit log:", err instanceof Error ? err.message : "unknown");
  }
}

const REDACTED_KEYS = new Set([
  "room_password",
  "room_password_encrypted",
  "room_id_encrypted",
  "password",
  "secret",
  "token",
  "captain_phone_private",
  "phone_private",
]);

function redactSecrets(input: Record<string, unknown>): Record<string, unknown> {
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
