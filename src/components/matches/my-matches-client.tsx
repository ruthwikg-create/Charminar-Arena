"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Check, Copy, Eye, EyeOff, KeyRound, Lock, RefreshCw } from "lucide-react";
import { formatIST } from "@/lib/utils";
import { StatusBadge } from "@/components/ui/arch-frame";
import { Button } from "@/components/ui/button";
import { playSfx } from "@/lib/sound";

interface MyRegistrationItem {
  id: string;
  tournament_id: string;
  team_name: string;
  status: string;
  created_at: string;
  review_note: string | null;
  tournament?: {
    id: string;
    slug: string;
    title: string;
    mode: string;
    status: string;
    starts_at: string;
    venue_area: string;
  };
}

interface RoomMatchRow {
  id: string;
  tournament_id: string;
  title: string;
  map_name: string | null;
  starts_at: string;
  status: string;
  room_released: boolean;
}

interface RoomCredentials {
  room_id: string;
  room_password: string;
  revision: number;
  rules_reminder?: string;
  updatedLive?: boolean;
}

interface StatusSnapshot {
  suspended: boolean;
  reason?: string | null;
  until?: string | null;
  tournaments: Array<{
    tournament_id: string;
    title: string;
    released: boolean;
    revision: number;
  }>;
  matches: Array<{
    match_id: string;
    tournament_id: string;
    title: string;
    released: boolean;
    revision: number;
  }>;
}

export function MyMatchesClient({
  matches,
  signedIn,
  clerkEnabled,
  supabaseEnabled,
}: {
  matches: RoomMatchRow[];
  signedIn: boolean;
  clerkEnabled: boolean;
  supabaseEnabled: boolean;
}) {
  const [regs, setRegs] = useState<MyRegistrationItem[]>([]);
  const [loading, setLoading] = useState(signedIn && supabaseEnabled);
  const [rooms, setRooms] = useState<Record<string, RoomCredentials>>({});
  const [tournamentRooms, setTournamentRooms] = useState<Record<string, RoomCredentials>>({});
  const [roomError, setRoomError] = useState<Record<string, string>>({});
  const [showPass, setShowPass] = useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [statusSnap, setStatusSnap] = useState<StatusSnapshot | null>(null);
  const [liveNotice, setLiveNotice] = useState<string | null>(null);

  const matchRevRef = useRef<Record<string, number>>({});
  const tournRevRef = useRef<Record<string, number>>({});

  useEffect(() => {
    if (!signedIn || !supabaseEnabled) return;
    let active = true;
    void fetch("/api/registrations", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { data: [] }))
      .then((json: { data?: MyRegistrationItem[] }) => {
        if (active) setRegs(json.data ?? []);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [signedIn, supabaseEnabled]);

  const revealMatchRoom = useCallback(async (matchId: string, isLiveRefresh = false) => {
    setRoomError((prev) => ({ ...prev, [matchId]: "" }));
    const res = await fetch(`/api/matches/${matchId}/room`, { cache: "no-store" });
    const json = (await res.json()) as {
      error?: string;
      room_id?: string;
      room_password?: string;
      revision?: number;
      rules_reminder?: string;
    };
    if (!res.ok || !json.room_id || !json.room_password) {
      setRoomError((prev) => ({
        ...prev,
        [matchId]: json.error || "Unable to unlock room credentials.",
      }));
      if (!isLiveRefresh) void playSfx("error");
      return;
    }
    const rev = Number(json.revision ?? 1);
    setRooms((prev) => ({
      ...prev,
      [matchId]: {
        room_id: json.room_id!,
        room_password: json.room_password!,
        revision: rev,
        rules_reminder: json.rules_reminder,
        updatedLive: isLiveRefresh,
      },
    }));
    if (isLiveRefresh) {
      setLiveNotice("Room details were updated live by an admin! Please use the latest ID & Password.");
    } else {
      void playSfx("success");
    }
  }, []);

  const revealTournamentRoom = useCallback(async (tournamentId: string, isLiveRefresh = false) => {
    setRoomError((prev) => ({ ...prev, [`t:${tournamentId}`]: "" }));
    const res = await fetch(`/api/tournaments/${tournamentId}/room`, { cache: "no-store" });
    const json = (await res.json()) as {
      error?: string;
      room_id?: string;
      room_password?: string;
      revision?: number;
      rules_reminder?: string;
    };
    if (!res.ok || !json.room_id || !json.room_password) {
      setRoomError((prev) => ({
        ...prev,
        [`t:${tournamentId}`]: json.error || "Unable to unlock tournament room credentials.",
      }));
      return;
    }
    const rev = Number(json.revision ?? 1);
    setTournamentRooms((prev) => ({
      ...prev,
      [tournamentId]: {
        room_id: json.room_id!,
        room_password: json.room_password!,
        revision: rev,
        rules_reminder: json.rules_reminder,
        updatedLive: isLiveRefresh,
      },
    }));
    if (isLiveRefresh) {
      setLiveNotice("Tournament room details were updated live by an admin!");
    }
  }, []);

  // Sync ref mirrors in effects so render callbacks never touch refs directly
  useEffect(() => {
    const map: Record<string, number> = {};
    for (const [k, v] of Object.entries(rooms)) map[k] = v.revision;
    matchRevRef.current = map;
  }, [rooms]);

  useEffect(() => {
    const map: Record<string, number> = {};
    for (const [k, v] of Object.entries(tournamentRooms)) map[k] = v.revision;
    tournRevRef.current = map;
  }, [tournamentRooms]);

  // Safe visibility-aware live polling of NON-SECRET revision numbers (never broadcasts passwords on realtime channels!)
  useEffect(() => {
    if (!signedIn || !supabaseEnabled) return;
    let active = true;

    const pollStatus = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch("/api/my-matches/room-status", { cache: "no-store" });
        if (!res.ok) return;
        const snap = (await res.json()) as StatusSnapshot;
        if (!active) return;
        setStatusSnap(snap);

        // If a previously revealed room changed revision, re-fetch privately right away
        for (const m of snap.matches ?? []) {
          const prevRev = matchRevRef.current[m.match_id];
          if (m.released && prevRev !== undefined && m.revision > prevRev) {
            void revealMatchRoom(m.match_id, true);
          }
        }
        for (const t of snap.tournaments ?? []) {
          const prevRev = tournRevRef.current[t.tournament_id];
          if (t.released && prevRev !== undefined && t.revision > prevRev) {
            void revealTournamentRoom(t.tournament_id, true);
          }
        }
      } catch {
        // Silent retry on next poll tick
      }
    };

    void pollStatus();
    const timer = setInterval(() => void pollStatus(), 15000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [signedIn, supabaseEnabled, revealMatchRoom, revealTournamentRoom]);

  const copyText = async (value: string, key: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedKey(key);
    void playSfx("click");
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const withdraw = async (id: string) => {
    if (!window.confirm("Withdraw this registration? Your slot will be released.")) return;
    const res = await fetch(`/api/registrations/${id}/withdraw`, { method: "POST" });
    if (res.ok) {
      setRegs((prev) => prev.map((r) => (r.id === id ? { ...r, status: "withdrawn" } : r)));
      void playSfx("success");
    }
  };

  if (!clerkEnabled || !supabaseEnabled) {
    return (
      <div className="chamfer border brass-hairline bg-night-elevated/90 p-8 space-y-4">
        <Lock className="h-8 w-8 text-brass" />
        <h2 className="font-display text-xl text-ivory">Sign-In &amp; Room Vault Unavailable</h2>
        <p className="text-sm text-ivory-muted max-w-xl">
          Encrypted Room IDs, passwords, and personal registration statuses are temporarily offline.
          Room credentials are never shown to visitors or unapproved players.
        </p>
        <Button asChild variant="brass">
          <Link href="/tournaments">Browse Tournaments</Link>
        </Button>
      </div>
    );
  }

  if (!signedIn) {
    return (
      <div className="chamfer border brass-hairline bg-night-elevated/90 p-8 space-y-4 text-center">
        <Lock className="mx-auto h-9 w-9 text-brass" />
        <h2 className="font-display text-2xl text-ivory">Sign in to view your matches</h2>
        <p className="text-sm text-ivory-muted">
          Track team approvals, match start times (IST), and copy released Room IDs safely.
        </p>
        <Button asChild variant="primary">
          <Link href="/sign-in?redirect_url=/my-matches">Sign In</Link>
        </Button>
      </div>
    );
  }

  if (loading) {
    return <div className="h-40 border brass-hairline bg-night-elevated/60 animate-pulse" />;
  }

  const approvedTournamentIds = new Set(
    regs.filter((r) => r.status === "approved").map((r) => r.tournament_id),
  );
  const relevantMatches = matches.filter((m) => approvedTournamentIds.has(m.tournament_id));
  const releasedTournaments = (statusSnap?.tournaments ?? []).filter((t) => t.released);
  const matchReleasedMap = new Map(
    (statusSnap?.matches ?? []).map((m) => [m.match_id, m.released]),
  );

  const renderCredGrid = (
    keyPrefix: string,
    creds: RoomCredentials,
    onRefresh: () => void,
  ) => {
    const visible = Boolean(showPass[keyPrefix]);
    return (
      <div className="space-y-3">
        {creds.updatedLive ? (
          <div className="border border-brass bg-[#faf6ec] px-3 py-2 text-xs text-brass font-semibold">
            Updated live — use these latest room credentials (rev {creds.revision}).
          </div>
        ) : null}
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="flex items-center justify-between border border-teal/50 bg-night px-3 py-2">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-teal-bright">Room ID</div>
              <div className="font-mono text-sm text-ivory select-all">{creds.room_id}</div>
            </div>
            <button
              type="button"
              onClick={() => void copyText(creds.room_id, `${keyPrefix}-id`)}
              aria-label="Copy Room ID"
              className="p-2 text-brass hover:text-ivory cursor-pointer"
            >
              {copiedKey === `${keyPrefix}-id` ? (
                <Check className="h-4 w-4 text-teal-bright" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </button>
          </div>
          <div className="flex items-center justify-between border border-fg/40 bg-night px-3 py-2">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-brass">Password</div>
              <div className="font-mono text-sm text-ivory select-all">
                {visible ? creds.room_password : "••••••••"}
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowPass((p) => ({ ...p, [keyPrefix]: !visible }))}
                aria-label={visible ? "Hide Password" : "Show Password"}
                className="p-2 text-ivory-muted hover:text-ivory cursor-pointer"
              >
                {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => void copyText(creds.room_password, `${keyPrefix}-pw`)}
                aria-label="Copy Room Password"
                className="p-2 text-brass hover:text-ivory cursor-pointer"
              >
                {copiedKey === `${keyPrefix}-pw` ? (
                  <Check className="h-4 w-4 text-teal-bright" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>
        </div>
        {creds.rules_reminder ? (
          <p className="text-xs text-ivory-muted border-l-2 border-teal pl-3">
            {creds.rules_reminder}
          </p>
        ) : null}
        <div className="flex items-center justify-between text-[11px] text-ivory-muted">
          <span>Do not share outside your approved roster.</span>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-1 text-brass hover:underline cursor-pointer"
          >
            <RefreshCw className="h-3 w-3" /> Check update
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-10">
      {statusSnap?.suspended ? (
        <div className="border-2 border-danger bg-danger-bg p-5 space-y-2 text-[#842029]">
          <div className="flex items-center gap-2 font-display text-lg">
            <AlertTriangle className="h-5 w-5" /> Account Suspended
          </div>
          <p className="text-sm">
            Room credentials and new registrations are blocked while your account is suspended.
            {statusSnap.reason ? ` Reason: ${statusSnap.reason}` : ""}
            {statusSnap.until ? ` Ends: ${formatIST(statusSnap.until)}` : ""}
          </p>
        </div>
      ) : null}

      {liveNotice ? (
        <div className="border border-brass bg-[#faf6ec] px-4 py-3 text-sm text-brass flex items-center justify-between gap-3">
          <span>{liveNotice}</span>
          <button
            type="button"
            onClick={() => setLiveNotice(null)}
            className="font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>
      ) : null}

      <section className="space-y-4">
        <h2 className="font-display text-xl text-ivory">My Registrations</h2>
        {regs.length === 0 ? (
          <div className="border brass-hairline bg-night-elevated/80 p-8 text-center space-y-3">
            <p className="text-sm text-ivory-muted">
              You have not registered for any tournament yet.
            </p>
            <Button asChild variant="primary" size="sm">
              <Link href="/tournaments">Find a Tournament</Link>
            </Button>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {regs.map((r) => (
              <div
                key={r.id}
                className="chamfer-sm border brass-hairline bg-night-elevated/90 p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs text-brass uppercase tracking-wider">
                      {r.tournament?.mode ?? "squad"}
                    </div>
                    <h3 className="font-display text-lg text-ivory">{r.team_name}</h3>
                    <div className="text-sm text-ivory-muted">{r.tournament?.title}</div>
                  </div>
                  <StatusBadge status={r.status} />
                </div>
                {r.review_note ? (
                  <p className="text-xs text-ivory-muted border-l-2 border-brass pl-3">
                    Admin note: {r.review_note}
                  </p>
                ) : null}
                <div className="flex items-center justify-between pt-2 border-t border-line text-xs">
                  <span className="text-ivory-muted">{formatIST(r.tournament?.starts_at)}</span>
                  {r.status === "pending" || r.status === "approved" ? (
                    <button
                      type="button"
                      onClick={() => void withdraw(r.id)}
                      className="text-danger hover:underline cursor-pointer"
                    >
                      Withdraw
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {releasedTournaments.length > 0 ? (
        <section className="space-y-4">
          <h2 className="font-display text-xl text-ivory flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-brass" /> Tournament Lobby Rooms
          </h2>
          <div className="space-y-3">
            {releasedTournaments.map((t) => {
              const creds = tournamentRooms[t.tournament_id];
              return (
                <div
                  key={t.tournament_id}
                  className="chamfer-sm border brass-hairline bg-night-elevated/90 p-5 space-y-3"
                >
                  <div className="font-semibold text-ivory">{t.title}</div>
                  {creds ? (
                    renderCredGrid(`t:${t.tournament_id}`, creds, () =>
                      void revealTournamentRoom(t.tournament_id),
                    )
                  ) : (
                    <div className="flex flex-wrap items-center gap-3">
                      <Button
                        variant="teal"
                        size="sm"
                        onClick={() => void revealTournamentRoom(t.tournament_id)}
                      >
                        Unlock Room ID &amp; Password
                      </Button>
                      {roomError[`t:${t.tournament_id}`] ? (
                        <span className="text-xs text-danger">
                          {roomError[`t:${t.tournament_id}`]}
                        </span>
                      ) : null}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      <section className="space-y-4">
        <h2 className="font-display text-xl text-ivory flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-brass" /> Match Rooms (Approved Squads)
        </h2>
        {relevantMatches.length === 0 ? (
          <p className="text-sm text-ivory-muted border brass-hairline bg-night-elevated/70 p-6">
            Room ID &amp; Password appear here only after your registration is approved, your
            account is not suspended, and admins release the lobby credentials.
          </p>
        ) : (
          <div className="space-y-4">
            {relevantMatches.map((m) => {
              const creds = rooms[m.id];
              const isReleased = matchReleasedMap.has(m.id)
                ? Boolean(matchReleasedMap.get(m.id))
                : m.room_released;
              return (
                <div
                  key={m.id}
                  className="chamfer-sm border brass-hairline bg-night-elevated/90 p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-ivory">{m.title}</div>
                      <div className="text-xs text-ivory-muted">
                        {m.map_name ? `${m.map_name} · ` : ""}
                        {formatIST(m.starts_at)}
                      </div>
                    </div>
                    <StatusBadge status={m.status} />
                  </div>

                  {!isReleased ? (
                    <div className="text-xs text-ivory-muted flex items-center gap-2">
                      <Lock className="h-3.5 w-3.5 text-brass" /> Room details not released yet.
                    </div>
                  ) : creds ? (
                    renderCredGrid(m.id, creds, () => void revealMatchRoom(m.id))
                  ) : (
                    <div className="flex flex-wrap items-center gap-3">
                      <Button variant="teal" size="sm" onClick={() => void revealMatchRoom(m.id)}>
                        Unlock Room ID &amp; Password
                      </Button>
                      {roomError[m.id] ? (
                        <span className="text-xs text-danger">{roomError[m.id]}</span>
                      ) : null}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
