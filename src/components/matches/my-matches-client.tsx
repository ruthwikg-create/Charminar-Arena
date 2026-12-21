"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Copy, KeyRound, Lock } from "lucide-react";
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
  const [rooms, setRooms] = useState<Record<string, { room_id: string; room_password: string }>>({});
  const [roomError, setRoomError] = useState<Record<string, string>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!signedIn || !supabaseEnabled) return;
    let active = true;
    void fetch("/api/registrations")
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

  const revealRoom = async (matchId: string) => {
    setRoomError((prev) => ({ ...prev, [matchId]: "" }));
    const res = await fetch(`/api/matches/${matchId}/room`, { cache: "no-store" });
    const json = (await res.json()) as {
      error?: string;
      room_id?: string;
      room_password?: string;
    };
    if (!res.ok || !json.room_id || !json.room_password) {
      setRoomError((prev) => ({
        ...prev,
        [matchId]: json.error || "Unable to unlock room credentials.",
      }));
      void playSfx("error");
      return;
    }
    setRooms((prev) => ({
      ...prev,
      [matchId]: { room_id: json.room_id!, room_password: json.room_password! },
    }));
    void playSfx("success");
  };

  const copyText = async (value: string, key: string) => {
    await navigator.clipboard.writeText(value);
    setCopiedKey(key);
    void playSfx("click");
    setTimeout(() => setCopiedKey(null), 1600);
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
        <h2 className="font-display text-xl text-ivory">Sign-In & Room Vault Standby</h2>
        <p className="text-sm text-ivory-muted max-w-xl">
          Encrypted Room IDs, passwords, and personal registration statuses activate once Clerk
          and Supabase keys are added to <code className="font-mono text-brass">.env.local</code>.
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

  return (
    <div className="space-y-10">
      <section className="space-y-4">
        <h2 className="font-display text-xl text-ivory">My Registrations</h2>
        {regs.length === 0 ? (
          <div className="border brass-hairline bg-night-elevated/80 p-8 text-center space-y-3">
            <p className="text-sm text-ivory-muted">You have not registered for any tournament yet.</p>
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
                <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
                  <span className="text-ivory-muted">{formatIST(r.tournament?.starts_at)}</span>
                  {(r.status === "pending" || r.status === "approved") ? (
                    <button
                      type="button"
                      onClick={() => void withdraw(r.id)}
                      className="text-[#ff8796] hover:underline cursor-pointer"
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

      <section className="space-y-4">
        <h2 className="font-display text-xl text-ivory flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-brass" /> Match Rooms (Approved Squads)
        </h2>
        {relevantMatches.length === 0 ? (
          <p className="text-sm text-ivory-muted border brass-hairline bg-night-elevated/70 p-6">
            Room ID & Password appear here only after your registration is approved and admins
            release the lobby credentials.
          </p>
        ) : (
          <div className="space-y-4">
            {relevantMatches.map((m) => {
              const creds = rooms[m.id];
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

                  {!m.room_released ? (
                    <div className="text-xs text-ivory-muted flex items-center gap-2">
                      <Lock className="h-3.5 w-3.5 text-brass" /> Room details not released yet.
                    </div>
                  ) : creds ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="flex items-center justify-between border border-teal/50 bg-night px-3 py-2">
                        <div>
                          <div className="text-[10px] uppercase tracking-wider text-teal-bright">
                            Room ID
                          </div>
                          <div className="font-mono text-sm text-ivory">{creds.room_id}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void copyText(creds.room_id, `${m.id}-id`)}
                          aria-label="Copy Room ID"
                          className="p-2 text-brass hover:text-ivory cursor-pointer"
                        >
                          {copiedKey === `${m.id}-id` ? (
                            <Check className="h-4 w-4 text-teal-bright" />
                          ) : (
                            <Copy className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                      <div className="flex items-center justify-between border border-brass/50 bg-night px-3 py-2">
                        <div>
                          <div className="text-[10px] uppercase tracking-wider text-brass">
                            Password
                          </div>
                          <div className="font-mono text-sm text-ivory">{creds.room_password}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void copyText(creds.room_password, `${m.id}-pw`)}
                          aria-label="Copy Room Password"
                          className="p-2 text-brass hover:text-ivory cursor-pointer"
                        >
                          {copiedKey === `${m.id}-pw` ? (
                            <Check className="h-4 w-4 text-teal-bright" />
                          ) : (
                            <Copy className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-3">
                      <Button variant="teal" size="sm" onClick={() => void revealRoom(m.id)}>
                        Unlock Room ID & Password
                      </Button>
                      {roomError[m.id] ? (
                        <span className="text-xs text-[#ff8796]">{roomError[m.id]}</span>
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
