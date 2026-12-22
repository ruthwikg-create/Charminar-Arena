"use client";

import { useCallback, useEffect, useState } from "react";
import { Lock, Save, ShieldAlert, ShieldCheck, SlidersHorizontal, UserCheck, UserMinus } from "lucide-react";
import {
  PERMISSION_ACTION_LABELS,
  PERMISSION_AREA_CATALOG,
  buildDefaultSubAdminPermissions,
  type PermissionAction,
  type PermissionArea,
  type PermissionMatrix,
} from "@/lib/permissions";
import type { PlayerRole, StaffMember } from "@/lib/types";
import { formatIST } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { safeFetchJson } from "@/components/admin/admin-http";

interface StaffPermissionsRow {
  clerk_user_id: string;
  is_active: boolean;
  expires_at: string | null;
  permissions: PermissionMatrix;
  allowed_tournament_ids: string[] | null;
  allowed_game_ids: string[] | null;
  notes: string;
}

type ExtendedStaffMember = StaffMember & {
  staffPermissions?: StaffPermissionsRow | null;
};

export function StaffAccessPanel() {
  const [members, setMembers] = useState<ExtendedStaffMember[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const [tournaments, setTournaments] = useState<Array<{ id: string; title: string }>>([]);
  const [games, setGames] = useState<Array<{ id: string; name: string }>>([]);
  const [editingMember, setEditingMember] = useState<ExtendedStaffMember | null>(null);
  const [draftActive, setDraftActive] = useState(true);
  const [draftExpires, setDraftExpires] = useState("");
  const [draftPerms, setDraftPerms] = useState<PermissionMatrix>({});
  const [draftTournaments, setDraftTournaments] = useState<string[]>([]);
  const [draftGames, setDraftGames] = useState<string[]>([]);
  const [draftNotes, setDraftNotes] = useState("");
  const [savingPerms, setSavingPerms] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const res = await safeFetchJson<{ data?: ExtendedStaffMember[]; currentUserId?: string }>(
      "/api/admin/staff",
    );
    if (!res.ok) {
      setNotice({ kind: "err", text: res.error ?? "Failed to load accounts." });
    } else {
      setMembers(res.data?.data ?? []);
      setCurrentUserId(res.data?.currentUserId ?? "");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    void Promise.all([
      safeFetchJson<{ data?: ExtendedStaffMember[]; currentUserId?: string }>("/api/admin/staff"),
      safeFetchJson<{ data?: Array<{ id: string; title: string }> }>("/api/admin/tournaments"),
      safeFetchJson<{ data?: Array<{ id: string; name: string }> }>("/api/admin/games"),
    ]).then(([sRes, tRes, gRes]) => {
      if (!active) return;
      if (!sRes.ok) {
        setNotice({ kind: "err", text: sRes.error ?? "Failed to load accounts." });
      } else {
        setMembers(sRes.data?.data ?? []);
        setCurrentUserId(sRes.data?.currentUserId ?? "");
      }
      if (tRes.ok) setTournaments(tRes.data?.data ?? []);
      if (gRes.ok) setGames(gRes.data?.data ?? []);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const setRole = async (member: ExtendedStaffMember, role: PlayerRole) => {
    const label =
      role === "admin" ? "Super Admin" : role === "sub_admin" ? "Sub-Admin" : "regular Player";
    if (
      !window.confirm(`Change ${member.email || member.displayName} to ${label}? This is audit logged and alerts admin.`)
    ) {
      return;
    }
    setUpdatingId(member.id);
    setNotice(null);
    const res = await safeFetchJson("/api/admin/staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user_id: member.id, role }),
    });
    if (!res.ok) {
      setNotice({ kind: "err", text: res.error ?? "Role update failed." });
    } else {
      setNotice({
        kind: "ok",
        text: `${member.email || member.displayName} updated to ${label}.`,
      });
      await load();
    }
    setUpdatingId(null);
  };

  const openPermissionEditor = (member: ExtendedStaffMember) => {
    const cfg = member.staffPermissions;
    setEditingMember(member);
    setDraftActive(cfg ? Boolean(cfg.is_active) : true);
    setDraftExpires(cfg?.expires_at ? cfg.expires_at.slice(0, 16) : "");
    setDraftPerms(cfg?.permissions ? JSON.parse(JSON.stringify(cfg.permissions)) : buildDefaultSubAdminPermissions());
    setDraftTournaments(cfg?.allowed_tournament_ids ?? []);
    setDraftGames(cfg?.allowed_game_ids ?? []);
    setDraftNotes(cfg?.notes ?? "");
  };

  const toggleSwitch = (area: PermissionArea, action: PermissionAction) => {
    setDraftPerms((cur) => {
      const next = { ...cur };
      const areaObj = { ...(next[area] ?? {}) };
      areaObj[action] = !areaObj[action];
      next[area] = areaObj;
      return next;
    });
  };

  const savePermissions = async () => {
    if (!editingMember) return;
    setSavingPerms(true);
    setNotice(null);
    const res = await safeFetchJson("/api/admin/staff/permissions", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        user_id: editingMember.id,
        is_active: draftActive,
        expires_at: draftExpires ? new Date(draftExpires).toISOString() : null,
        permissions: draftPerms,
        allowed_tournament_ids: draftTournaments.length > 0 ? draftTournaments : null,
        allowed_game_ids: draftGames.length > 0 ? draftGames : null,
        notes: draftNotes,
      }),
    });
    setSavingPerms(false);
    if (!res.ok) {
      setNotice({ kind: "err", text: res.error ?? "Failed to save permissions." });
      return;
    }
    setNotice({
      kind: "ok",
      text: `Saved live permissions for ${editingMember.displayName}. Changes apply on their very next request.`,
    });
    setEditingMember(null);
    await load();
  };

  return (
    <div className="space-y-5">
      <div className="panel-ds p-5 space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-brass">
          <ShieldCheck className="h-4 w-4" /> Super Admin &amp; Sub-Admin Switches
        </div>
        <p className="text-xs text-ivory-muted">
          Every permission is checked <strong>on the server for every request</strong>. Switch a
          sub-admin off to block them instantly. All staff accounts must enable{" "}
          <strong>Two-Factor Authentication (2FA)</strong> before opening the Admin Desk.
        </p>
        <p className="text-xs text-ivory-muted">
          <strong className="text-ivory">To add a sub-admin:</strong> Have them sign up at{" "}
          <code className="font-mono text-brass">/sign-up</code>, verify email, and turn on 2FA.
          Then click <strong className="text-teal-bright">Make Sub-Admin</strong> and click{" "}
          <strong>Permissions</strong> to flip their switches.
        </p>
      </div>

      {notice ? (
        <div
          className={`border px-4 py-3 text-sm ${
            notice.kind === "ok"
              ? "border-teal/60 bg-success-bg text-teal-bright"
              : "border-danger bg-danger-bg text-danger"
          }`}
        >
          {notice.text}
        </div>
      ) : null}

      {editingMember ? (
        <div className="panel-ds border-2 border-brass p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b brass-hairline pb-3">
            <div>
              <h3 className="font-display text-lg text-ivory">
                Permission Switches: {editingMember.displayName}
              </h3>
              <p className="text-xs text-ivory-muted">{editingMember.email}</p>
            </div>
            <label className="flex items-center gap-2 border border-fg bg-night px-3 py-2 text-xs font-bold uppercase cursor-pointer">
              <input
                type="checkbox"
                checked={draftActive}
                onChange={(e) => setDraftActive(e.target.checked)}
                className="h-4 w-4 accent-teal"
              />
              <span>{draftActive ? "Account Active (ON)" : "Switched OFF (Blocked)"}</span>
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-brass">
                Expiry Date (Optional)
              </label>
              <input
                type="datetime-local"
                value={draftExpires}
                onChange={(e) => setDraftExpires(e.target.value)}
                className="input-ds"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-bold uppercase tracking-wider text-brass">
                Notes
              </label>
              <input
                type="text"
                placeholder="e.g. Weekend BGMI moderator"
                value={draftNotes}
                onChange={(e) => setDraftNotes(e.target.value)}
                className="input-ds"
              />
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-1.5 border brass-hairline bg-night p-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-brass">
                Limit to Tournaments (empty = all)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {tournaments.map((t) => {
                  const active = draftTournaments.includes(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() =>
                        setDraftTournaments((cur) =>
                          active ? cur.filter((id) => id !== t.id) : [...cur, t.id],
                        )
                      }
                      className={`border px-2 py-1 text-[11px] cursor-pointer ${
                        active ? "border-teal bg-success-bg text-teal-bright" : "border-line-strong"
                      }`}
                    >
                      {t.title}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1.5 border brass-hairline bg-night p-3">
              <div className="text-[10px] font-bold uppercase tracking-wider text-brass">
                Limit to Games (empty = all)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {games.map((g) => {
                  const active = draftGames.includes(g.id);
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() =>
                        setDraftGames((cur) =>
                          active ? cur.filter((id) => id !== g.id) : [...cur, g.id],
                        )
                      }
                      className={`border px-2 py-1 text-[11px] cursor-pointer ${
                        active ? "border-teal bg-success-bg text-teal-bright" : "border-line-strong"
                      }`}
                    >
                      {g.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-brass">
              Per-Area &amp; Per-Action Switches
            </div>
            <div className="grid gap-2.5 md:grid-cols-2">
              {PERMISSION_AREA_CATALOG.map((meta) => (
                <div key={meta.area} className="border brass-hairline bg-night p-3 space-y-2">
                  <div>
                    <div className="font-semibold text-xs text-ivory">{meta.label}</div>
                    <div className="text-[11px] text-ivory-muted">{meta.description}</div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {meta.actions.map((act) => {
                      const on = Boolean(draftPerms[meta.area]?.[act]);
                      return (
                        <button
                          key={act}
                          type="button"
                          aria-pressed={on}
                          onClick={() => toggleSwitch(meta.area, act)}
                          className={`border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider cursor-pointer ${
                            on
                              ? "border-teal bg-success-bg text-teal-bright"
                              : "border-line-strong bg-surface-card text-ivory-muted"
                          }`}
                        >
                          {PERMISSION_ACTION_LABELS[act]}: {on ? "ON" : "OFF"}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <Button variant="brass" size="sm" disabled={savingPerms} onClick={() => void savePermissions()}>
              <Save className="h-3.5 w-3.5" /> {savingPerms ? "Saving..." : "Save Permissions"}
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setEditingMember(null)}>
              Cancel
            </Button>
          </div>
        </div>
      ) : null}

      {loading ? (
        <div className="h-32 panel-ds animate-pulse" />
      ) : members.length === 0 ? (
        <div className="panel-ds p-8 text-center text-sm text-ivory-muted">
          No Clerk users found or Clerk server keys are not configured.
        </div>
      ) : (
        <div className="space-y-3">
          {members.map((m) => {
            const isSelf = m.id === currentUserId;
            const cfg = m.staffPermissions;
            const isDisabled = m.role === "sub_admin" && cfg && !cfg.is_active;
            return (
              <div
                key={m.id}
                className="panel-ds p-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-base text-ivory">{m.displayName}</span>
                    <span
                      className={`border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                        m.role === "admin"
                          ? "border-danger bg-danger-bg text-danger"
                          : m.role === "sub_admin"
                            ? isDisabled
                              ? "border-danger bg-danger-bg text-danger"
                              : "border-teal bg-success-bg text-teal-bright"
                            : "border-line bg-night text-ivory-muted"
                      }`}
                    >
                      {m.role === "admin"
                        ? "Super Admin"
                        : m.role === "sub_admin"
                          ? isDisabled
                            ? "Sub-Admin (OFF)"
                            : "Sub-Admin"
                          : "Player"}
                    </span>
                    {m.isEnvAdmin ? (
                      <span className="inline-flex items-center gap-1 border border-fg/40 bg-[#f0a02c]/35 px-1.5 py-0.5 text-[10px] font-bold uppercase text-brass">
                        <Lock className="h-2.5 w-2.5" /> ENV
                      </span>
                    ) : null}
                    {isSelf ? (
                      <span className="border border-line px-1.5 py-0.5 text-[10px] uppercase text-ivory-muted">
                        You
                      </span>
                    ) : null}
                    {!m.twoFactorEnabled && m.role !== "player" ? (
                      <span className="inline-flex items-center gap-1 border border-danger bg-danger-bg px-1.5 py-0.5 text-[10px] text-danger">
                        <ShieldAlert className="h-2.5 w-2.5" /> 2FA Required
                      </span>
                    ) : null}
                    {cfg?.expires_at ? (
                      <span className="border border-brass bg-[#f0a02c]/20 px-1.5 py-0.5 text-[10px] text-brass">
                        Expires: {formatIST(cfg.expires_at)}
                      </span>
                    ) : null}
                  </div>
                  <div className="text-xs text-ivory/85 break-all">
                    {m.email || "(no email)"}{" "}
                    <span className={m.emailVerified ? "text-teal-bright" : "text-danger"}>
                      ({m.emailVerified ? "Verified" : "Unverified"})
                    </span>
                  </div>
                  <div className="font-mono text-[10px] text-ivory-muted break-all">
                    {m.id}
                    {m.lastSignInAt
                      ? ` · Last sign-in: ${formatIST(new Date(m.lastSignInAt).toISOString())}`
                      : ""}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 shrink-0">
                  {m.role === "sub_admin" ? (
                    <Button
                      size="sm"
                      variant="brass"
                      onClick={() => openPermissionEditor(m)}
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" /> Permissions
                    </Button>
                  ) : null}
                  {m.role !== "sub_admin" && !m.isEnvAdmin && !isSelf ? (
                    <Button
                      size="sm"
                      variant="teal"
                      disabled={updatingId === m.id || !m.emailVerified}
                      onClick={() => void setRole(m, "sub_admin")}
                    >
                      <UserCheck className="h-3.5 w-3.5" /> Make Sub-Admin
                    </Button>
                  ) : null}
                  {m.role !== "admin" ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={updatingId === m.id || !m.emailVerified}
                      onClick={() => void setRole(m, "admin")}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" /> Make Super Admin
                    </Button>
                  ) : null}
                  {m.role !== "player" && !m.isEnvAdmin && !isSelf ? (
                    <Button
                      size="sm"
                      variant="danger"
                      disabled={updatingId === m.id}
                      onClick={() => void setRole(m, "player")}
                    >
                      <UserMinus className="h-3.5 w-3.5" /> Remove Access
                    </Button>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
