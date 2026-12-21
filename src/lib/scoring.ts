export type TieBreakKey =
  | "total_points"
  | "wins"
  | "placement_points"
  | "kills"
  | "best_placement";

export const DEFAULT_TIE_BREAK_ORDER: TieBreakKey[] = [
  "total_points",
  "wins",
  "placement_points",
  "kills",
  "best_placement",
];

export const DEFAULT_PLACEMENT_POINTS: Record<string, number> = {
  "1": 10,
  "2": 6,
  "3": 5,
  "4": 4,
  "5": 3,
  "6": 2,
  "7": 1,
  "8": 1,
};

export interface ScoreInput {
  placement: number;
  kills: number;
  bonusPoints?: number;
  penaltyPoints?: number;
}

export interface ComputedScore {
  placementPoints: number;
  killPoints: number;
  totalPoints: number;
}

export function calculateMatchScore(
  input: ScoreInput,
  placementPointsMap: Record<string, number> = DEFAULT_PLACEMENT_POINTS,
  killMultiplier = 1,
): ComputedScore {
  if (!Number.isInteger(input.placement) || input.placement < 1) {
    throw new Error("Placement must be an integer >= 1.");
  }
  if (!Number.isInteger(input.kills) || input.kills < 0) {
    throw new Error("Kills must be an integer >= 0.");
  }
  if (killMultiplier < 0) {
    throw new Error("Kill multiplier cannot be negative.");
  }
  const bonus = Number(input.bonusPoints ?? 0);
  const penalty = Number(input.penaltyPoints ?? 0);
  if (penalty < 0) {
    throw new Error("Penalty points cannot be negative.");
  }

  const placementPoints = Number(placementPointsMap[String(input.placement)] ?? 0);
  const killPoints = round2(input.kills * killMultiplier);
  const totalPoints = round2(placementPoints + killPoints + bonus - penalty);
  return { placementPoints, killPoints, totalPoints };
}

export interface RawScoreRow {
  team_id: string;
  team_name: string;
  team_tag: string;
  placement: number;
  kills: number;
  placement_points: number;
  kill_points: number;
  total_points: number;
}

export interface LeaderboardRow {
  rank: number;
  team_id: string;
  team_name: string;
  team_tag: string;
  matches_played: number;
  wins: number;
  placement_points: number;
  kills: number;
  kill_points: number;
  total_points: number;
  best_placement: number;
}

export function aggregateLeaderboard(
  rows: RawScoreRow[],
  tieBreakOrder: TieBreakKey[] = DEFAULT_TIE_BREAK_ORDER,
): LeaderboardRow[] {
  const byTeam = new Map<string, LeaderboardRow>();

  for (const row of rows) {
    const existing = byTeam.get(row.team_id);
    if (!existing) {
      byTeam.set(row.team_id, {
        rank: 0,
        team_id: row.team_id,
        team_name: row.team_name,
        team_tag: row.team_tag,
        matches_played: 1,
        wins: row.placement === 1 ? 1 : 0,
        placement_points: Number(row.placement_points),
        kills: Number(row.kills),
        kill_points: Number(row.kill_points),
        total_points: Number(row.total_points),
        best_placement: row.placement,
      });
    } else {
      existing.matches_played += 1;
      existing.wins += row.placement === 1 ? 1 : 0;
      existing.placement_points = round2(existing.placement_points + Number(row.placement_points));
      existing.kills += Number(row.kills);
      existing.kill_points = round2(existing.kill_points + Number(row.kill_points));
      existing.total_points = round2(existing.total_points + Number(row.total_points));
      existing.best_placement = Math.min(existing.best_placement, row.placement);
    }
  }

  const order = tieBreakOrder.length > 0 ? tieBreakOrder : DEFAULT_TIE_BREAK_ORDER;
  const sorted = Array.from(byTeam.values()).sort((a, b) => {
    for (const key of order) {
      if (key === "best_placement") {
        if (a.best_placement !== b.best_placement) return a.best_placement - b.best_placement;
      } else {
        const diff = b[key] - a[key];
        if (diff !== 0) return diff;
      }
    }
    return a.team_name.localeCompare(b.team_name);
  });

  return sorted.map((entry, idx) => ({ ...entry, rank: idx + 1 }));
}

export function getRegistrationEligibility(tournament: {
  status: string;
  max_slots: number;
  used_slots: number;
  registration_opens_at?: string | null;
  registration_closes_at?: string | null;
  closed_reason?: string | null;
}, now: Date = new Date()): { canRegister: boolean; reason: string | null } {
  if (tournament.status === "draft") {
    return { canRegister: false, reason: "This tournament has not been published yet." };
  }
  if (tournament.status === "cancelled") {
    return {
      canRegister: false,
      reason: tournament.closed_reason || "This tournament has been cancelled.",
    };
  }
  if (tournament.status === "completed") {
    return { canRegister: false, reason: "This tournament has already concluded." };
  }
  if (tournament.status === "live") {
    return { canRegister: false, reason: "Matches are currently live. Registration is closed." };
  }
  if (tournament.status === "closed") {
    return {
      canRegister: false,
      reason: tournament.closed_reason || "Registration has been closed by administrators.",
    };
  }
  if (
    tournament.registration_opens_at &&
    now.getTime() < new Date(tournament.registration_opens_at).getTime()
  ) {
    return { canRegister: false, reason: "Registration window has not opened yet." };
  }
  if (
    tournament.registration_closes_at &&
    now.getTime() > new Date(tournament.registration_closes_at).getTime()
  ) {
    return { canRegister: false, reason: "The registration deadline has passed." };
  }
  if (tournament.used_slots >= tournament.max_slots) {
    return { canRegister: false, reason: "All tournament slots are currently filled." };
  }
  return { canRegister: true, reason: null };
}

export interface BracketSeedSlot {
  round_number: number;
  match_number: number;
  stage: string;
  team_a_id: string | null;
  team_b_id: string | null;
  next_match_round: number | null;
  next_match_number: number | null;
  next_match_slot: "a" | "b" | null;
}

/** Generates a standard single-elimination bracket skeleton for 2..64 seeded teams. */
export function buildSingleEliminationSkeleton(teamIds: string[]): BracketSeedSlot[] {
  const count = teamIds.length;
  if (count < 2 || count > 64) {
    throw new Error("Single-elimination bracket supports between 2 and 64 teams.");
  }
  const size = 2 ** Math.ceil(Math.log2(count));
  const totalRounds = Math.log2(size);
  const slots: BracketSeedSlot[] = [];

  for (let round = 1; round <= totalRounds; round++) {
    const matchesInRound = size / 2 ** round;
    const stage =
      round === totalRounds
        ? "Grand Final"
        : round === totalRounds - 1
          ? "Semifinals"
          : round === totalRounds - 2
            ? "Quarterfinals"
            : `Round ${round}`;

    for (let m = 1; m <= matchesInRound; m++) {
      const teamA = round === 1 ? (teamIds[(m - 1) * 2] ?? null) : null;
      const teamB = round === 1 ? (teamIds[(m - 1) * 2 + 1] ?? null) : null;
      slots.push({
        round_number: round,
        match_number: m,
        stage,
        team_a_id: teamA,
        team_b_id: teamB,
        next_match_round: round < totalRounds ? round + 1 : null,
        next_match_number: round < totalRounds ? Math.ceil(m / 2) : null,
        next_match_slot: round < totalRounds ? (m % 2 === 1 ? "a" : "b") : null,
      });
    }
  }
  return slots;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
