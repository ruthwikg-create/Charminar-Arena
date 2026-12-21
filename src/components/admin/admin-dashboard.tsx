"use client";

import { useCallback, useEffect, useState } from "react";
import { KeyRound, Plus, Trash2, Upload, ShieldCheck, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/arch-frame";
import { formatIST } from "@/lib/utils";

type TabKey =
  | "tournaments"
  | "registrations"
  | "matches"
  | "scores"
  | "points_rules"
  | "games"
  | "teams"
  | "players"
  | "news"
  | "gallery"
  | "page_content"
  | "contact_messages"
  | "deletion_requests"
  | "audit_logs";

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: "tournaments", label: "Tournaments" },
  { key: "registrations", label: "Registrations" },
  { key: "matches", label: "Matches & Rooms" },
  { key: "scores", label: "Scores" },
  { key: "points_rules", label: "Points Rules" },
  { key: "games", label: "Games" },
  { key: "teams", label: "Teams" },
  { key: "players", label: "Players" },
  { key: "news", label: "News" },
  { key: "gallery", label: "Gallery" },
  { key: "page_content", label: "Page Content" },
  { key: "contact_messages", label: "Inbox" },
  { key: "deletion_requests", label: "Deletions" },
  { key: "audit_logs", label: "Audit Log" },
];

type GenericRow = Record<string, unknown> & { id: string };

const DELETABLE = new Set<TabKey>([
  "tournaments",
  "matches",
  "scores",
  "points_rules",
  "games",
  "teams",
  "news",
  "gallery",
  "contact_messages",
]);

const CREATABLE_TEMPLATES: Partial<Record<TabKey, string>> = {
  tournaments: JSON.stringify(
    {
      slug: "new-hyderabad-cup",
      title: "Hyderabad Cup — Squad",
      game_id: "10000000-0000-4000-8000-000000000001",
      mode: "squad",
      status: "draft",
      format: "battle_royale",
      description: "Describe the tournament.",
      rules_md: "- Fair play only.",
      eligibility_md: "- Free entry. Guardian consent required under 18.",
      prize_pool_text: "₹10,000",
      entry_fee: 0,
      venue_type: "online",
      venue_area: "Hyderabad (Online)",
      max_slots: 16,
      starts_at: new Date(Date.now() + 7 * 86400000).toISOString(),
    },
    null,
    2,
  ),
  games: JSON.stringify(
    {
      slug: "new-game",
      name: "New Title",
      short_name: "NEW",
      description: "Game description.",
      minaret_index: 0,
      accent_color: "#12A594",
      modes: ["solo", "duo", "squad"],
      active: true,
      sort_order: 5,
    },
    null,
    2,
  ),
  matches: JSON.stringify(
    {
      tournament_id: "50000000-0000-4000-8000-000000000001",
      title: "Lobby Alpha — Match 3",
      stage: "Finals",
      round_number: 1,
      match_number: 3,
      map_name: "Sanhok",
      mode: "squad",
      status: "scheduled",
      starts_at: new Date(Date.now() + 5 * 86400000).toISOString(),
    },
    null,
    2,
  ),
  scores: JSON.stringify(
    {
      tournament_id: "50000000-0000-4000-8000-000000000001",
      match_id: "60000000-0000-4000-8000-000000000001",
      team_id: "40000000-0000-4000-8000-000000000001",
      placement: 1,
      kills: 8,
      bonus_points: 0,
      penalty_points: 0,
    },
    null,
    2,
  ),
  points_rules: JSON.stringify(
    {
      name: "Custom Squad Rule",
      placement_points: { "1": 10, "2": 6, "3": 5, "4": 4, "5": 3, "6": 2, "7": 1, "8": 1 },
      kill_points: 1,
      tie_break_order: ["total_points", "wins", "placement_points", "kills", "best_placement"],
      is_default: false,
    },
    null,
    2,
  ),
  teams: JSON.stringify(
    {
      slug: "new-squad",
      name: "New Squad",
      tag: "NSQ",
      region: "Hyderabad",
      bio: "Competitive team.",
    },
    null,
    2,
  ),
  news: JSON.stringify(
    {
      slug: "new-announcement",
      title: "Tournament Announcement",
      excerpt: "Short summary.",
      body_md: "Full article content.",
      category: "Announcement",
      published: false,
      author_name: "Charminar Arena Desk",
    },
    null,
    2,
  ),
  gallery: JSON.stringify(
    {
      album_slug: "season-1",
      album_title: "Season 1",
      title: "Stage Photo",
      caption: "Finals showcase",
      image_url: "/gallery/arch-night.svg",
      alt_text: "Arena stage graphic",
      sort_order: 10,
    },
    null,
    2,
  ),
  page_content: JSON.stringify(
    {
      page_key: "home",
      title: "CHARMINAR ARENA",
      subtitle: "HYDERABAD'S NIGHT CIRCUIT",
      body: { tagline: "Four minarets. Four titles. Zero entry fee." },
    },
    null,
    2,
  ),
};

export function AdminDashboard({
  adminName,
  supabaseEnabled,
  roomEncryptionReady,
}: {
  adminName: string;
  supabaseEnabled: boolean;
  roomEncryptionReady: boolean;
}) {
  const [tab, setTab] = useState<TabKey>("tournaments");
  const [rows, setRows] = useState<GenericRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [jsonDraft, setJsonDraft] = useState<string>(CREATABLE_TEMPLATES.tournaments ?? "{}");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [roomMatchId, setRoomMatchId] = useState<string | null>(null);
  const [roomIdVal, setRoomIdVal] = useState("");
  const [roomPassVal, setRoomPassVal] = useState("");
  const [bracketTournamentId, setBracketTournamentId] = useState("");
  const [bracketTeamIds, setBracketTeamIds] = useState("");

  const loadTab = useCallback(
    async (target: TabKey) => {
      if (!supabaseEnabled) {
        return;
      }
      setLoading(true);
      setNotice(null);
      try {
        const res = await fetch(`/api/admin/${target}`, { cache: "no-store" });
        const json = (await res.json()) as { data?: GenericRow[]; error?: string };
        if (!res.ok) {
          setNotice({ kind: "err", text: json.error || "Failed to load records." });
          setRows([]);
        } else {
          setRows(json.data ?? []);
        }
      } catch {
        setNotice({ kind: "err", text: "Network error loading admin data." });
      } finally {
        setLoading(false);
      }
    },
    [supabaseEnabled],
  );

  const selectTab = (next: TabKey) => {
    setTab(next);
    setEditingId(null);
    setJsonDraft(CREATABLE_TEMPLATES[next] ?? "{}");
  };

  useEffect(() => {
    if (!supabaseEnabled) return;
    let active = true;
    void fetch(`/api/admin/${tab}`, { cache: "no-store" })
      .then((res) => res.json().then((json: { data?: GenericRow[]; error?: string }) => ({ ok: res.ok, json })))
      .then(({ ok, json }) => {
        if (!active) return;
        if (!ok) {
          setNotice({ kind: "err", text: json.error || "Failed to load records." });
          setRows([]);
        } else {
          setRows(json.data ?? []);
        }
      })
      .catch(() => {
        if (active) setNotice({ kind: "err", text: "Network error loading admin data." });
      });
    return () => {
      active = false;
    };
  }, [tab, supabaseEnabled]);

  const handleSave = async () => {
    setNotice(null);
    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(jsonDraft) as Record<string, unknown>;
    } catch {
      setNotice({ kind: "err", text: "Invalid JSON syntax." });
      return;
    }

    const url = editingId ? `/api/admin/${tab}/${editingId}` : `/api/admin/${tab}`;
    const method = editingId ? "PATCH" : "POST";
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setNotice({ kind: "err", text: json.error || "Save failed." });
      return;
    }
    setNotice({ kind: "ok", text: editingId ? "Record updated." : "Record created." });
    setEditingId(null);
    await loadTab(tab);
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Permanently delete this record? This action is logged.")) return;
    const res = await fetch(`/api/admin/${tab}/${id}`, { method: "DELETE" });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setNotice({ kind: "err", text: json.error || "Delete failed." });
      return;
    }
    setNotice({ kind: "ok", text: "Record deleted." });
    await loadTab(tab);
  };

  const handleRegistrationStatus = async (
    id: string,
    status: "approved" | "rejected" | "waitlisted",
  ) => {
    const res = await fetch(`/api/admin/registrations/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setNotice({ kind: "err", text: json.error || "Status change failed." });
      return;
    }
    setNotice({ kind: "ok", text: `Registration marked ${status}.` });
    await loadTab("registrations");
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomMatchId) return;
    const res = await fetch(`/api/admin/matches/${roomMatchId}/room`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ room_id: roomIdVal, room_password: roomPassVal, release: true }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setNotice({ kind: "err", text: json.error || "Room encryption failed." });
      return;
    }
    setRoomIdVal("");
    setRoomPassVal("");
    setRoomMatchId(null);
    setNotice({ kind: "ok", text: "Room credentials encrypted (AES-256-GCM) and released." });
    await loadTab("matches");
  };

  const handleGenerateBracket = async () => {
    const ids = bracketTeamIds
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const res = await fetch(`/api/admin/tournaments/${bracketTournamentId}/bracket`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ team_ids: ids, starts_at: new Date(Date.now() + 86400000).toISOString() }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) setNotice({ kind: "err", text: json.error || "Bracket generation failed." });
    else {
      setNotice({ kind: "ok", text: "Single-elimination bracket generated." });
      setBracketTeamIds("");
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
    const json = (await res.json()) as { url?: string; error?: string };
    if (!res.ok || !json.url) {
      setNotice({ kind: "err", text: json.error || "Upload failed." });
      return;
    }
    setNotice({ kind: "ok", text: `Uploaded securely: ${json.url}` });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 border-b brass-hairline pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.22em] text-lac-bright">
            <ShieldCheck className="h-4 w-4" /> Protected Operations Desk
          </div>
          <h1 className="font-display text-2xl sm:text-3xl text-ivory mt-1">Admin Panel</h1>
          <p className="text-xs text-ivory-muted">
            Signed in as {adminName}. Every mutation is written to the append-only audit log.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void loadTab(tab)}>
          <RefreshCw className="h-3.5 w-3.5" /> Refresh
        </Button>
      </div>

      {!supabaseEnabled ? (
        <div className="border border-brass/50 bg-brass/10 p-4 text-sm text-ivory">
          Configure Supabase keys in <code className="font-mono text-brass">.env.local</code> to
          read and edit live database tables.
        </div>
      ) : null}

      {!roomEncryptionReady ? (
        <div className="border border-lac/50 bg-lac/10 p-4 text-xs text-[#ff9aa7]">
          Set a 32-byte base64 <code className="font-mono">ROOM_SECRET_ENCRYPTION_KEY</code> on
          the server before saving/releasing encrypted Room IDs & Passwords.
        </div>
      ) : null}

      {/* Mobile-friendly horizontal tab bar */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => selectTab(t.key)}
            className={`shrink-0 border px-3 py-2 text-xs font-semibold uppercase tracking-wider cursor-pointer ${
              tab === t.key
                ? "border-brass bg-brass text-night"
                : "border-brass/30 bg-night-elevated text-ivory-muted hover:border-brass"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {notice ? (
        <div
          className={`border px-4 py-3 text-sm ${
            notice.kind === "ok"
              ? "border-teal/60 bg-teal/15 text-teal-bright"
              : "border-lac bg-lac/15 text-[#ff9aa7]"
          }`}
        >
          {notice.text}
        </div>
      ) : null}

      {/* Room release modal/card */}
      {roomMatchId ? (
        <form
          onSubmit={handleSaveRoom}
          className="border border-teal/60 bg-night-elevated p-5 space-y-3"
        >
          <div className="flex items-center gap-2 font-display text-lg text-ivory">
            <KeyRound className="h-5 w-5 text-teal-bright" /> Encrypt & Release Room Credentials
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              required
              placeholder="Room ID"
              value={roomIdVal}
              onChange={(e) => setRoomIdVal(e.target.value)}
              className="h-10 border border-brass/30 bg-night px-3 text-sm text-ivory"
            />
            <input
              required
              type="password"
              placeholder="Room Password"
              value={roomPassVal}
              onChange={(e) => setRoomPassVal(e.target.value)}
              className="h-10 border border-brass/30 bg-night px-3 text-sm text-ivory"
            />
          </div>
          <div className="flex gap-2">
            <Button type="submit" variant="teal" size="sm">
              Encrypt & Release
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setRoomMatchId(null)}>
              Cancel
            </Button>
          </div>
        </form>
      ) : null}

      {/* Create / Edit panel */}
      {CREATABLE_TEMPLATES[tab] ? (
        <div className="border brass-hairline bg-night-elevated/90 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base text-ivory flex items-center gap-2">
              <Plus className="h-4 w-4 text-brass" />
              {editingId ? `Edit ${tab} (${editingId.slice(0, 8)})` : `Create / Upsert ${tab}`}
            </h2>
            {tab === "gallery" ? (
              <label className="inline-flex items-center gap-2 border border-brass/50 px-3 py-1.5 text-xs text-ivory cursor-pointer hover:border-brass">
                <Upload className="h-3.5 w-3.5 text-brass" /> Upload Image (PNG/JPEG/WebP ≤5MB)
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => void handleUpload(e)}
                  className="hidden"
                />
              </label>
            ) : null}
          </div>
          <textarea
            rows={8}
            value={jsonDraft}
            onChange={(e) => setJsonDraft(e.target.value)}
            aria-label="Record JSON payload"
            className="w-full border border-brass/30 bg-night p-3 font-mono text-xs text-ivory"
          />
          <div className="flex gap-2">
            <Button variant="brass" size="sm" onClick={() => void handleSave()}>
              {editingId ? "Save Changes" : "Create Record"}
            </Button>
            {editingId ? (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setEditingId(null);
                  setJsonDraft(CREATABLE_TEMPLATES[tab] ?? "{}");
                }}
              >
                Cancel Edit
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Bracket generator shortcut on Tournaments tab */}
      {tab === "tournaments" ? (
        <div className="border brass-hairline bg-night-elevated/90 p-5 space-y-3">
          <h2 className="font-display text-base text-ivory">Generate Single-Elimination Bracket</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              placeholder="Tournament UUID"
              value={bracketTournamentId}
              onChange={(e) => setBracketTournamentId(e.target.value)}
              className="h-10 border border-brass/30 bg-night px-3 text-xs font-mono text-ivory"
            />
            <input
              placeholder="Seeded Team UUIDs (comma-separated)"
              value={bracketTeamIds}
              onChange={(e) => setBracketTeamIds(e.target.value)}
              className="h-10 border border-brass/30 bg-night px-3 text-xs font-mono text-ivory"
            />
          </div>
          <Button variant="teal" size="sm" onClick={() => void handleGenerateBracket()}>
            Build Bracket Matches
          </Button>
        </div>
      ) : null}

      {/* Records List (fast mobile cards / table) */}
      <div className="space-y-3">
        {loading ? (
          <div className="h-28 border brass-hairline bg-night-elevated/50 animate-pulse" />
        ) : rows.length === 0 ? (
          <div className="border brass-hairline bg-night-elevated/70 p-8 text-center text-sm text-ivory-muted">
            No records loaded in {tab}.
          </div>
        ) : (
          <div className="grid gap-3">
            {rows.map((row) => (
              <div
                key={row.id}
                className="border brass-hairline bg-night-elevated/90 p-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="min-w-0 space-y-1 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-ivory break-all">
                      {String(
                        row.title ??
                          row.name ??
                          row.team_name ??
                          row.display_name ??
                          row.page_key ??
                          row.action ??
                          row.subject ??
                          row.id,
                      )}
                    </span>
                    {row.status ? <StatusBadge status={String(row.status)} /> : null}
                  </div>
                  <div className="font-mono text-[11px] text-ivory-muted break-all">
                    ID: {row.id}
                    {row.created_at ? ` · ${formatIST(String(row.created_at))}` : ""}
                  </div>
                  {tab === "registrations" ? (
                    <div className="text-ivory-muted">
                      Captain: {String(row.captain_ign ?? "")} ({String(row.captain_in_game_id ?? "")})
                    </div>
                  ) : null}
                  {tab === "audit_logs" ? (
                    <div className="text-ivory-muted">
                      {String(row.entity_type)} · actor {String(row.actor_clerk_id)}
                    </div>
                  ) : null}
                  {tab === "contact_messages" ? (
                    <p className="text-ivory/85 pt-1">{String(row.message ?? "")}</p>
                  ) : null}
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  {tab === "registrations" ? (
                    <>
                      <Button
                        size="sm"
                        variant="teal"
                        onClick={() => void handleRegistrationStatus(row.id, "approved")}
                      >
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => void handleRegistrationStatus(row.id, "waitlisted")}
                      >
                        Waitlist
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => void handleRegistrationStatus(row.id, "rejected")}
                      >
                        Reject
                      </Button>
                    </>
                  ) : null}

                  {tab === "matches" ? (
                    <Button
                      size="sm"
                      variant="teal"
                      onClick={() => setRoomMatchId(row.id)}
                    >
                      <KeyRound className="h-3.5 w-3.5" /> Room
                    </Button>
                  ) : null}

                  {CREATABLE_TEMPLATES[tab] ? (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditingId(row.id);
                        setJsonDraft(JSON.stringify(row, null, 2));
                      }}
                    >
                      Edit
                    </Button>
                  ) : null}

                  {DELETABLE.has(tab) ? (
                    <Button
                      size="sm"
                      variant="danger"
                      aria-label={`Delete ${row.id}`}
                      onClick={() => void handleDelete(row.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
