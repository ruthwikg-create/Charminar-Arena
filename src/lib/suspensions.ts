import { isSupabaseConfigured } from "@/lib/env";
import { getServiceSupabase } from "@/lib/supabase";

export interface SuspensionRow {
  is_suspended?: boolean | null;
  is_permanent_ban?: boolean | null;
  suspended_until?: string | null;
  suspension_reason?: string | null;
}

export interface SuspensionState {
  suspended: boolean;
  isPermanent: boolean;
  until: string | null;
  reason: string | null;
  autoUnsuspended: boolean;
}

/**
 * Pure helper to determine if a suspension record is active right now
 * and whether a timed suspension has expired (eligible for auto-unsuspend).
 */
export function evaluateSuspensionState(
  row: SuspensionRow | null | undefined,
  now = new Date(),
): { active: boolean; expired: boolean; isPermanent: boolean; until: string | null; reason: string | null } {
  if (!row) {
    return { active: false, expired: false, isPermanent: false, until: null, reason: null };
  }
  if (row.is_permanent_ban) {
    return {
      active: true,
      expired: false,
      isPermanent: true,
      until: null,
      reason: row.suspension_reason ?? "Permanently banned.",
    };
  }
  if (!row.is_suspended) {
    return { active: false, expired: false, isPermanent: false, until: null, reason: null };
  }
  if (row.suspended_until) {
    const end = new Date(row.suspended_until);
    if (!Number.isNaN(end.getTime()) && end.getTime() <= now.getTime()) {
      return { active: false, expired: true, isPermanent: false, until: null, reason: null };
    }
    return {
      active: true,
      expired: false,
      isPermanent: false,
      until: row.suspended_until,
      reason: row.suspension_reason ?? "Temporarily suspended.",
    };
  }
  // Suspended with no end date counts as active until lifted
  return {
    active: true,
    expired: false,
    isPermanent: false,
    until: null,
    reason: row.suspension_reason ?? "Account suspended.",
  };
}

/**
 * Checks a player's suspension status in DB and automatically lifts expired
 * timed suspensions so players seamlessly regain access when time ends.
 * Gracefully degrades if migration 0005 columns have not been applied yet.
 */
export async function getAndSyncPlayerSuspension(playerId: string | null): Promise<SuspensionState> {
  if (!playerId || !isSupabaseConfigured()) {
    return { suspended: false, isPermanent: false, until: null, reason: null, autoUnsuspended: false };
  }
  const sb = getServiceSupabase();
  const { data, error } = await sb
    .from("players")
    .select("id, is_suspended, is_permanent_ban, suspended_until, suspension_reason")
    .eq("id", playerId)
    .maybeSingle();

  if (error || !data) {
    return { suspended: false, isPermanent: false, until: null, reason: null, autoUnsuspended: false };
  }

  const state = evaluateSuspensionState(data as SuspensionRow);
  if (state.expired) {
    await sb
      .from("players")
      .update({
        is_suspended: false,
        suspended_until: null,
        suspension_reason: null,
      })
      .eq("id", playerId);
    // Mark open timed suspension history entries as lifted
    await sb
      .from("player_suspensions")
      .update({
        lifted_at: new Date().toISOString(),
        lift_reason: "Auto-unsuspended (timed suspension expired).",
      })
      .eq("player_id", playerId)
      .eq("is_permanent", false)
      .is("lifted_at", null);
    return { suspended: false, isPermanent: false, until: null, reason: null, autoUnsuspended: true };
  }

  return {
    suspended: state.active,
    isPermanent: state.isPermanent,
    until: state.until,
    reason: state.reason,
    autoUnsuspended: false,
  };
}
