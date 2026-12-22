import { getStaffPermissionsFromDb, type SessionActor } from "@/lib/auth";
import { evaluateSubAdminPermission } from "@/lib/permissions";
import { getServiceSupabase } from "@/lib/supabase";

/**
 * Pure check for whether a room is effectively released right now.
 * Scheduled future `release_at` timestamps keep the room locked until reached.
 */
export function isRoomReleasedNow(params: {
  roomReleased: boolean;
  releaseAt?: string | null;
  now?: Date;
}): boolean {
  if (!params.roomReleased) return false;
  if (!params.releaseAt) return true;
  const target = new Date(params.releaseAt);
  if (Number.isNaN(target.getTime())) return false;
  return target.getTime() <= (params.now ?? new Date()).getTime();
}

/**
 * Checks whether an authenticated actor can view room credentials for a
 * tournament or match strictly on the server.
 *
 * Rules:
 *   1. Super Admin (with 2FA enabled) -> allowed.
 *   2. Sub-Admin (with 2FA enabled, active, unexpired, `rooms.view`, scoped to tournament/game) -> allowed.
 *   3. Otherwise (player or unauthorized staff):
 *        - Must NOT be suspended or banned.
 *        - Room must be released AND past `release_at`.
 *        - Must have an `approved` registration in that tournament (captain OR active roster member).
 *        - If a specific bracket match has team_a_id / team_b_id set, caller's approved registration
 *          must match one of those two teams.
 */
export async function checkRoomViewerAccess(params: {
  actor: SessionActor;
  tournamentId: string;
  gameId?: string | null;
  roomReleased: boolean;
  releaseAt?: string | null;
  teamAId?: string | null;
  teamBId?: string | null;
}): Promise<{ allowed: boolean; status: number; reason?: string; isStaffPreview?: boolean }> {
  const { actor, tournamentId, gameId, roomReleased, releaseAt, teamAId, teamBId } = params;

  if (actor.role === "admin" && actor.twoFactorEnabled) {
    return { allowed: true, status: 200, isStaffPreview: true };
  }

  if (actor.role === "sub_admin" && actor.twoFactorEnabled) {
    const config = await getStaffPermissionsFromDb(actor.clerkUserId);
    const perm = evaluateSubAdminPermission({
      config,
      area: "rooms",
      action: "view",
      tournamentId,
      gameId,
    });
    if (perm.allowed) {
      return { allowed: true, status: 200, isStaffPreview: true };
    }
    // Fall through: if a sub-admin is also a regular approved player in this tournament,
    // allow ONLY under the normal player rules (never bypasses suspension or release gate!).
  }

  // Player / non-room-staff rules:
  if (actor.suspended) {
    return {
      allowed: false,
      status: 403,
      reason: "Your account is currently suspended and cannot view room credentials.",
    };
  }

  if (!isRoomReleasedNow({ roomReleased, releaseAt })) {
    return {
      allowed: false,
      status: 403,
      reason: "Room credentials have not been released yet.",
    };
  }

  if (!actor.playerId) {
    return { allowed: false, status: 403, reason: "Access denied." };
  }

  const sb = getServiceSupabase();
  const hasTeamRestriction = Boolean(teamAId || teamBId);
  const allowedTeamIds = new Set([teamAId, teamBId].filter((v): v is string => Boolean(v)));

  const [{ data: capRegs }, { data: rosterRows }] = await Promise.all([
    sb
      .from("registrations")
      .select("id, team_id, status, deleted_at")
      .eq("tournament_id", tournamentId)
      .eq("captain_player_id", actor.playerId)
      .eq("status", "approved"),
    sb
      .from("registration_players")
      .select("registration_id, registration:registrations!inner(id, team_id, status, tournament_id, deleted_at)")
      .eq("player_id", actor.playerId)
      .eq("tournament_id", tournamentId)
      .eq("is_active", true),
  ]);

  const approvedRegs: Array<{ team_id: string | null }> = [];
  for (const r of capRegs ?? []) {
    if (!r.deleted_at && r.status === "approved") {
      approvedRegs.push({ team_id: r.team_id ? String(r.team_id) : null });
    }
  }
  for (const row of rosterRows ?? []) {
    const reg = (row as unknown as {
      registration?: { status?: string; team_id?: string | null; deleted_at?: string | null };
    }).registration;
    if (reg && reg.status === "approved" && !reg.deleted_at) {
      approvedRegs.push({ team_id: reg.team_id ? String(reg.team_id) : null });
    }
  }

  if (approvedRegs.length === 0) {
    return {
      allowed: false,
      status: 403,
      reason: "Only approved participants of this tournament can view room credentials.",
    };
  }

  if (hasTeamRestriction) {
    const inBracketMatch = approvedRegs.some((r) => r.team_id && allowedTeamIds.has(r.team_id));
    if (!inBracketMatch) {
      return {
        allowed: false,
        status: 403,
        reason: "Room details for this match are restricted to the competing teams.",
      };
    }
  }

  return { allowed: true, status: 200, isStaffPreview: false };
}
