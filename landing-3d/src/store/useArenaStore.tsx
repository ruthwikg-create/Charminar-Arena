import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import {
  BRACKET_UPPER,
  FEATURED_TEAMS,
  STANDINGS_COLLEGIATE,
  STANDINGS_OVERALL,
  STANDINGS_QUALIFIER,
  TOURNAMENTS,
  type ArenaDataState,
  type BracketMatch,
  type CampusEntry,
  type PlayerSlot,
  type RegistrationEntry,
  type StandingRow,
  type StandingsDivision,
  type TeamRoster,
  type TournamentItem,
} from "../data/tournament";

const STORAGE_KEY = "ca_arena_state_v1";

function cloneDefaults(): ArenaDataState {
  return {
    tournaments: TOURNAMENTS.map((t) => ({ ...t })),
    standings: {
      overall: STANDINGS_OVERALL.map((r) => ({ ...r })),
      qualifier: STANDINGS_QUALIFIER.map((r) => ({ ...r })),
      collegiate: STANDINGS_COLLEGIATE.map((r) => ({ ...r })),
    },
    bracket: {
      quarters: BRACKET_UPPER.quarters.map((m) => ({ ...m })),
      semis: BRACKET_UPPER.semis.map((m) => ({ ...m })),
      final: { ...BRACKET_UPPER.final },
    },
    teams: FEATURED_TEAMS.map((t) => ({ ...t, roster: t.roster.map((p) => ({ ...p })) })),
    registrations: [],
    campusRequests: [],
  };
}

function rerankRows(rows: StandingRow[]): StandingRow[] {
  return [...rows]
    .map((r) => ({ ...r, totalPts: r.placementPts + r.elims }))
    .sort((a, b) => b.totalPts - a.totalPts || b.elims - a.elims)
    .map((r, idx) => ({ ...r, rank: idx + 1 }));
}

function loadState(): ArenaDataState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return cloneDefaults();
    const parsed = JSON.parse(raw) as Partial<ArenaDataState>;
    const defaults = cloneDefaults();
    return {
      tournaments: Array.isArray(parsed.tournaments) ? parsed.tournaments : defaults.tournaments,
      standings: parsed.standings
        ? {
            overall: Array.isArray(parsed.standings.overall) ? rerankRows(parsed.standings.overall) : defaults.standings.overall,
            qualifier: Array.isArray(parsed.standings.qualifier) ? rerankRows(parsed.standings.qualifier) : defaults.standings.qualifier,
            collegiate: Array.isArray(parsed.standings.collegiate) ? rerankRows(parsed.standings.collegiate) : defaults.standings.collegiate,
          }
        : defaults.standings,
      bracket: parsed.bracket && Array.isArray(parsed.bracket.quarters) && Array.isArray(parsed.bracket.semis) && parsed.bracket.final
        ? parsed.bracket
        : defaults.bracket,
      teams: Array.isArray(parsed.teams) ? parsed.teams : defaults.teams,
      registrations: Array.isArray(parsed.registrations) ? parsed.registrations : [],
      campusRequests: Array.isArray(parsed.campusRequests) ? parsed.campusRequests : [],
    };
  } catch {
    return cloneDefaults();
  }
}

interface ArenaStoreValue {
  state: ArenaDataState;
  // Teams & players
  addTeam: (team: TeamRoster) => void;
  updateTeam: (oldTag: string, patch: Partial<TeamRoster>) => void;
  deleteTeam: (tag: string) => void;
  addPlayer: (tag: string, player: PlayerSlot) => void;
  removePlayer: (tag: string, playerIndex: number) => void;
  // Standings
  upsertStanding: (div: StandingsDivision, row: StandingRow, originalTag?: string) => void;
  deleteStanding: (div: StandingsDivision, tag: string) => void;
  // Bracket
  updateMatch: (roundKey: "quarters" | "semis" | "final", matchId: string, patch: Partial<BracketMatch>) => void;
  // Tournaments / Events
  addTournament: (item: TournamentItem) => void;
  updateTournament: (id: string, patch: Partial<TournamentItem>) => void;
  deleteTournament: (id: string) => void;
  // Submissions logged from public forms
  logRegistration: (entry: Omit<RegistrationEntry, "createdAt" | "status">) => void;
  setRegistrationStatus: (id: string, status: RegistrationEntry["status"]) => void;
  deleteRegistration: (id: string) => void;
  logCampusRequest: (entry: Omit<CampusEntry, "id" | "createdAt" | "status">) => void;
  setCampusStatus: (id: string, status: CampusEntry["status"]) => void;
  deleteCampusRequest: (id: string) => void;
  // Backup / reset
  exportJson: () => string;
  importJson: (raw: string) => { ok: boolean; error?: string };
  resetAll: () => void;
}

const ArenaContext = createContext<ArenaStoreValue | null>(null);

export function ArenaStoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ArenaDataState>(() => loadState());

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage quota full (e.g. too many large logos)
    }
  }, [state]);

  const addTeam = useCallback((team: TeamRoster) => {
    setState((prev) => ({
      ...prev,
      teams: [...prev.teams.filter((t) => t.tag.toUpperCase() !== team.tag.toUpperCase()), team],
    }));
  }, []);

  const updateTeam = useCallback((oldTag: string, patch: Partial<TeamRoster>) => {
    setState((prev) => ({
      ...prev,
      teams: prev.teams.map((t) => (t.tag === oldTag ? { ...t, ...patch } : t)),
    }));
  }, []);

  const deleteTeam = useCallback((tag: string) => {
    setState((prev) => ({
      ...prev,
      teams: prev.teams.filter((t) => t.tag !== tag),
    }));
  }, []);

  const addPlayer = useCallback((tag: string, player: PlayerSlot) => {
    setState((prev) => ({
      ...prev,
      teams: prev.teams.map((t) =>
        t.tag === tag ? { ...t, roster: [...t.roster, player] } : t,
      ),
    }));
  }, []);

  const removePlayer = useCallback((tag: string, playerIndex: number) => {
    setState((prev) => ({
      ...prev,
      teams: prev.teams.map((t) =>
        t.tag === tag
          ? { ...t, roster: t.roster.filter((_, idx) => idx !== playerIndex) }
          : t,
      ),
    }));
  }, []);

  const upsertStanding = useCallback(
    (div: StandingsDivision, row: StandingRow, originalTag?: string) => {
      setState((prev) => {
        const list = prev.standings[div].filter(
          (r) => r.tag !== (originalTag ?? row.tag),
        );
        return {
          ...prev,
          standings: {
            ...prev.standings,
            [div]: rerankRows([...list, row]),
          },
        };
      });
    },
    [],
  );

  const deleteStanding = useCallback((div: StandingsDivision, tag: string) => {
    setState((prev) => ({
      ...prev,
      standings: {
        ...prev.standings,
        [div]: rerankRows(prev.standings[div].filter((r) => r.tag !== tag)),
      },
    }));
  }, []);

  const updateMatch = useCallback(
    (roundKey: "quarters" | "semis" | "final", matchId: string, patch: Partial<BracketMatch>) => {
      setState((prev) => {
        if (roundKey === "final") {
          return {
            ...prev,
            bracket: { ...prev.bracket, final: { ...prev.bracket.final, ...patch } },
          };
        }
        return {
          ...prev,
          bracket: {
            ...prev.bracket,
            [roundKey]: prev.bracket[roundKey].map((m) =>
              m.id === matchId ? { ...m, ...patch } : m,
            ),
          },
        };
      });
    },
    [],
  );

  const addTournament = useCallback((item: TournamentItem) => {
    setState((prev) => ({
      ...prev,
      tournaments: item.featured
        ? [item, ...prev.tournaments.map((t) => ({ ...t, featured: false }))]
        : [...prev.tournaments, item],
    }));
  }, []);

  const updateTournament = useCallback((id: string, patch: Partial<TournamentItem>) => {
    setState((prev) => ({
      ...prev,
      tournaments: prev.tournaments.map((t) => {
        if (t.id === id) return { ...t, ...patch };
        if (patch.featured) return { ...t, featured: false };
        return t;
      }),
    }));
  }, []);

  const deleteTournament = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      tournaments: prev.tournaments.filter((t) => t.id !== id),
    }));
  }, []);

  const logRegistration = useCallback((entry: Omit<RegistrationEntry, "createdAt" | "status">) => {
    setState((prev) => ({
      ...prev,
      registrations: [
        { ...entry, createdAt: new Date().toISOString(), status: "PENDING" },
        ...prev.registrations,
      ],
    }));
  }, []);

  const setRegistrationStatus = useCallback((id: string, status: RegistrationEntry["status"]) => {
    setState((prev) => ({
      ...prev,
      registrations: prev.registrations.map((r) => (r.id === id ? { ...r, status } : r)),
    }));
  }, []);

  const deleteRegistration = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      registrations: prev.registrations.filter((r) => r.id !== id),
    }));
  }, []);

  const logCampusRequest = useCallback((entry: Omit<CampusEntry, "id" | "createdAt" | "status">) => {
    setState((prev) => ({
      ...prev,
      campusRequests: [
        {
          ...entry,
          id: `CMP-${Date.now().toString(36).toUpperCase()}`,
          createdAt: new Date().toISOString(),
          status: "PENDING",
        },
        ...prev.campusRequests,
      ],
    }));
  }, []);

  const setCampusStatus = useCallback((id: string, status: CampusEntry["status"]) => {
    setState((prev) => ({
      ...prev,
      campusRequests: prev.campusRequests.map((c) => (c.id === id ? { ...c, status } : c)),
    }));
  }, []);

  const deleteCampusRequest = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      campusRequests: prev.campusRequests.filter((c) => c.id !== id),
    }));
  }, []);

  const exportJson = useCallback(() => JSON.stringify(state, null, 2), [state]);

  const importJson = useCallback((raw: string) => {
    try {
      const parsed = JSON.parse(raw) as Partial<ArenaDataState>;
      if (!Array.isArray(parsed.teams) || !Array.isArray(parsed.tournaments)) {
        return { ok: false, error: "JSON must contain teams and tournaments arrays." };
      }
      const next = { ...cloneDefaults(), ...parsed } as ArenaDataState;
      setState(next);
      return { ok: true };
    } catch {
      return { ok: false, error: "Invalid JSON file." };
    }
  }, []);

  const resetAll = useCallback(() => {
    setState(cloneDefaults());
  }, []);

  return (
    <ArenaContext.Provider
      value={{
        state,
        addTeam,
        updateTeam,
        deleteTeam,
        addPlayer,
        removePlayer,
        upsertStanding,
        deleteStanding,
        updateMatch,
        addTournament,
        updateTournament,
        deleteTournament,
        logRegistration,
        setRegistrationStatus,
        deleteRegistration,
        logCampusRequest,
        setCampusStatus,
        deleteCampusRequest,
        exportJson,
        importJson,
        resetAll,
      }}
    >
      {children}
    </ArenaContext.Provider>
  );
}

export function useArenaStore() {
  const ctx = useContext(ArenaContext);
  if (!ctx) throw new Error("useArenaStore must be used inside ArenaStoreProvider");
  return ctx;
}
