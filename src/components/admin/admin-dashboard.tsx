"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowUp,
  Ban,
  CheckCircle2,
  Copy,
  CreditCard,
  Database,
  ExternalLink,
  Eye,
  EyeOff,
  FileCheck2,
  FilePenLine,
  KeyRound,
  Lock,
  Merge,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Undo2,
  Unlock,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/arch-frame";
import { CharminarLogo } from "@/components/ui/charminar-logo";
import {
  resourceToPermissionArea,
  type PermissionAction,
  type PermissionArea,
  type PermissionMatrix,
} from "@/lib/permissions";
import { formatIST } from "@/lib/utils";
import { formatKdRatio } from "@/lib/player-meta";
import { resolvePlayerTitle } from "@/lib/titles";
import type { PlayerRole } from "@/lib/types";
import {
  AdminRecordForm,
  type RelationOption,
  type RelationOptionsMap,
} from "@/components/admin/admin-record-form";
import {
  ADMIN_FIELD_SCHEMAS,
  buildDefaultRecord,
} from "@/components/admin/admin-schemas";
import { StaffAccessPanel } from "@/components/admin/staff-access-panel";
import { FeatureTogglesPanel } from "@/components/admin/feature-toggles-panel";
import { SiteBrandingPanel } from "@/components/admin/site-branding-panel";
import { DatabaseSetupPanel } from "@/components/admin/database-setup-panel";
import { EmailQueuePanel } from "@/components/admin/email-queue-panel";
import { ReportsPanel } from "@/components/admin/reports-panel";
import { ChangeRequestsPanel } from "@/components/admin/change-requests-panel";
import { PlayerCardStudio } from "@/components/admin/player-card-studio";
import { safeFetchJson } from "@/components/admin/admin-http";
import {
  broadcastSiteUpdate,
  SITE_SYNC_CHANNEL,
  SITE_SYNC_STORAGE_KEY,
} from "@/components/providers/live-refresh";
import type { SchemaStatusReport } from "@/lib/schema-check";

type TabKey =
  | "database"
  | "reports"
  | "emails"
  | "branding"
  | "features"
  | "home_banners"
  | "home_sections"
  | "seasons"
  | "partners"
  | "sponsor_ads"
  | "season_standings"
  | "media_videos"
  | "social_links"
  | "social_posts"
  | "site_navigation"
  | "legal_pages"
  | "news"
  | "gallery"
  | "page_content"
  | "tournaments"
  | "registrations"
  | "matches"
  | "scores"
  | "points_rules"
  | "games"
  | "teams"
  | "players"
  | "player_cards"
  | "change_requests"
  | "trophies"
  | "badges"
  | "player_badges"
  | "contact_messages"
  | "deletion_requests"
  | "audit_logs"
  | "staff";

type NavItemDef = {
  key: TabKey;
  label: string;
  area?: PermissionArea;
  action?: PermissionAction;
  superOnly?: boolean;
};

const SIDEBAR_GROUPS: Array<{ title: string; items: NavItemDef[] }> = [
  {
    title: "Setup & Global Theme",
    items: [
      { key: "database", label: "Database Setup" },
      { key: "branding", label: "Site Branding & Text", area: "settings", action: "view" },
      { key: "features", label: "Hide / Show Features", area: "settings", action: "view" },
      { key: "site_navigation", label: "Menu & Footer", area: "content" },
    ],
  },
  {
    title: "Home & Content CMS",
    items: [
      { key: "home_banners", label: "Hero Banners", area: "content" },
      { key: "home_sections", label: "Home Sections", area: "content" },
      { key: "seasons", label: "Seasons", area: "content" },
      { key: "news", label: "News", area: "content" },
      { key: "media_videos", label: "Media (YouTube)", area: "content" },
      { key: "social_links", label: "Social Links", area: "content" },
      { key: "social_posts", label: "Social Posts", area: "content" },
      { key: "partners", label: "Partners & Sponsors", area: "content" },
      { key: "sponsor_ads", label: "Sponsor Ads Strip", area: "content" },
      { key: "gallery", label: "Gallery", area: "content" },
      { key: "legal_pages", label: "Legal Pages", area: "content" },
      { key: "page_content", label: "Page Copy & Contact", area: "content" },
    ],
  },
  {
    title: "Competitions & Rooms",
    items: [
      { key: "tournaments", label: "Tournaments", area: "tournaments" },
      { key: "registrations", label: "Registrations", area: "registrations" },
      { key: "matches", label: "Matches & Rooms", area: "matches" },
      { key: "scores", label: "Scores", area: "scores" },
      { key: "season_standings", label: "Season Standings", area: "scores" },
      { key: "points_rules", label: "Points Rules", area: "scores" },
      { key: "games", label: "Games", area: "content" },
      { key: "teams", label: "Teams", area: "teams" },
      { key: "players", label: "Players & Bans", area: "players" },
      { key: "player_cards", label: "Player Cards", area: "players" },
      { key: "change_requests", label: "Change Requests", area: "players" },
      { key: "trophies", label: "Trophies & Awards", area: "players" },
      { key: "badges", label: "Badges & Roles", area: "players" },
      { key: "player_badges", label: "Grant Badges", area: "players" },
    ],
  },
  {
    title: "Operations & Access",
    items: [
      { key: "reports", label: "Reports & CSV", area: "reports" },
      { key: "emails", label: "Email Logs & Blast", area: "emails" },
      { key: "contact_messages", label: "Inbox", area: "contact_messages" },
      { key: "deletion_requests", label: "Deletions", superOnly: true },
      { key: "audit_logs", label: "Audit Log", superOnly: true },
      { key: "staff", label: "Sub-Admins & Switches", superOnly: true },
    ],
  },
];

const SPECIAL_TABS = new Set<TabKey>([
  "database",
  "branding",
  "features",
  "staff",
  "emails",
  "reports",
  "change_requests",
  "player_cards",
]);

type GenericRow = Record<string, unknown> & { id: string };

const SOFT_DELETABLE = new Set<TabKey>([
  "home_banners",
  "home_sections",
  "seasons",
  "partners",
  "sponsor_ads",
  "season_standings",
  "media_videos",
  "social_links",
  "social_posts",
  "site_navigation",
  "legal_pages",
  "tournaments",
  "matches",
  "scores",
  "points_rules",
  "games",
  "teams",
  "players",
  "trophies",
  "badges",
  "player_badges",
  "news",
  "gallery",
  "contact_messages",
]);

const REORDERABLE = new Set<TabKey>([
  "home_banners",
  "home_sections",
  "seasons",
  "partners",
  "sponsor_ads",
  "season_standings",
  "media_videos",
  "social_links",
  "social_posts",
  "site_navigation",
  "legal_pages",
  "news",
  "gallery",
  "games",
  "tournaments",
  "trophies",
  "badges",
  "player_badges",
]);

const PUBLISHABLE_CMS = new Set<TabKey>([
  "home_banners",
  "home_sections",
  "seasons",
  "partners",
  "season_standings",
  "media_videos",
  "social_links",
  "social_posts",
  "site_navigation",
  "legal_pages",
  "news",
]);

const READONLY_EDIT_KEYS = new Set([
  "id",
  "created_at",
  "updated_at",
  "deleted_at",
  "deleted_by",
  "youtube_video_id",
  "impressions",
  "clicks",
  "total_points",
  "placement_points",
  "kill_points",
  "published_at",
  "room_released",
  "room_released_at",
  "room_release_at",
  "room_revision",
  "room_rules_reminder",
  "is_suspended",
  "is_permanent_ban",
  "suspended_at",
  "suspended_by",
  "merged_into_team_id",
  "checked_in_at",
  "checked_in_by",
  "disqualified_at",
  "disqualified_reason",
  "entered_by_player_id",
  "updated_by_player_id",
  "in_game_ids",
]);

function sanitizeRowForEdit(tab: TabKey, row: GenericRow): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(row)) {
    if (READONLY_EDIT_KEYS.has(k) && !(tab === "points_rules" && k === "placement_points")) {
      continue;
    }
    if (tab === "teams" && (k === "is_suspended" || k === "suspended_until" || k === "suspension_reason")) {
      cleaned[k] = v;
      continue;
    }
    cleaned[k] = v;
  }
  return cleaned;
}

function getRowHeading(row: GenericRow): string {
  return String(
    row.display_name ??
      row.headline ??
      row.title ??
      row.name ??
      row.label ??
      row.team_name ??
      row.section_key ??
      row.page_key ??
      row.author_handle ??
      row.action ??
      row.subject ??
      row.id,
  );
}

function buildRelationOption(r: GenericRow, viewerPlayerId: string | null): RelationOption {
  const suffix = viewerPlayerId && r.id === viewerPlayerId ? " (you)" : "";
  return {
    id: r.id,
    label: `${getRowHeading(r)}${r.tag ? ` [${String(r.tag)}]` : ""}${suffix}`,
    data: r,
  };
}

const PREVIEW_URL_BY_TAB: Partial<Record<TabKey, string>> = {
  home_banners: "/?preview=1",
  home_sections: "/?preview=1",
  seasons: "/?preview=1",
  partners: "/?preview=1",
  sponsor_ads: "/",
  season_standings: "/?preview=1",
  social_links: "/?preview=1",
  social_posts: "/?preview=1",
  site_navigation: "/?preview=1",
  media_videos: "/media?preview=1",
  news: "/news?preview=1",
  legal_pages: "/privacy?preview=1",
};

const EMPTY_RELATIONS: RelationOptionsMap = {
  games: [],
  seasons: [],
  tournaments: [],
  teams: [],
  matches: [],
  points_rules: [],
  players: [],
  badges: [],
};

export function AdminDashboard({
  adminName,
  adminRole,
  effectivePermissions,
  supabaseEnabled,
  roomEncryptionReady,
  viewerPlayerId,
  initialTab,
}: {
  adminName: string;
  adminRole: PlayerRole;
  effectivePermissions: PermissionMatrix;
  supabaseEnabled: boolean;
  roomEncryptionReady: boolean;
  viewerPlayerId: string | null;
  initialTab?: string;
}) {
  const isSuperAdmin = adminRole === "admin";

  const can = useCallback(
    (area: PermissionArea, action: PermissionAction): boolean => {
      if (isSuperAdmin) return true;
      return Boolean(effectivePermissions?.[area]?.[action]);
    },
    [isSuperAdmin, effectivePermissions],
  );

  const visibleGroups = useMemo(
    () =>
      SIDEBAR_GROUPS.map((group) => ({
        title: group.title,
        items: group.items.filter((t) => {
          if (t.key === "database") return isSuperAdmin || can("settings", "view");
          if (t.superOnly) return isSuperAdmin;
          if (!t.area) return isSuperAdmin;
          return can(t.area, t.action ?? "view");
        }),
      })).filter((g) => g.items.length > 0),
    [can, isSuperAdmin],
  );

  const allVisibleTabs = useMemo(
    () => visibleGroups.flatMap((g) => g.items),
    [visibleGroups],
  );

  const resolvedInitialTab: TabKey =
    (initialTab && allVisibleTabs.some((t) => t.key === initialTab)
      ? (initialTab as TabKey)
      : undefined) ??
    allVisibleTabs.find((t) => t.key === "branding")?.key ??
    allVisibleTabs[0]?.key ??
    "database";

  const [tab, setTab] = useState<TabKey>(resolvedInitialTab);
  const [schemaStatus, setSchemaStatus] = useState<SchemaStatusReport | null>(null);
  const [checkingSchema, setCheckingSchema] = useState(false);
  const [createFormOpen, setCreateFormOpen] = useState(false);
  const [showRoomPassword, setShowRoomPassword] = useState(false);
  const [rows, setRows] = useState<GenericRow[]>([]);
  const [relations, setRelations] = useState<RelationOptionsMap>(EMPTY_RELATIONS);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[] | undefined>>({});
  const [formDraft, setFormDraft] = useState<Record<string, unknown>>(() =>
    buildDefaultRecord(resolvedInitialTab),
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingUpdatedAt, setEditingUpdatedAt] = useState<string | null>(null);
  const [showDeleted, setShowDeleted] = useState(false);
  const [bannedOnly, setBannedOnly] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [quickStats, setQuickStats] = useState<{
    activeTournaments: number;
    deletedTournaments: number;
    pendingRegistrations: number;
    unreadMessages: number;
    totalPlayers: number;
  } | null>(null);

  const loadQuickStats = useCallback(async () => {
    if (!supabaseEnabled) return;
    const [tRes, rRes, mRes, pRes] = await Promise.all([
      can("tournaments", "view")
        ? safeFetchJson<{ data?: Array<{ deleted_at?: string | null }> }>(
            "/api/admin/tournaments?include_deleted=1",
          )
        : Promise.resolve(null),
      can("registrations", "view")
        ? safeFetchJson<{ data?: Array<{ status?: string; deleted_at?: string | null }> }>(
            "/api/admin/registrations",
          )
        : Promise.resolve(null),
      can("contact_messages", "view")
        ? safeFetchJson<{ data?: Array<{ status?: string; deleted_at?: string | null }> }>(
            "/api/admin/contact_messages",
          )
        : Promise.resolve(null),
      can("players", "view")
        ? safeFetchJson<{ data?: Array<{ deleted_at?: string | null }> }>("/api/admin/players")
        : Promise.resolve(null),
    ]);
    const tList = tRes?.ok ? (tRes.data?.data ?? []) : [];
    const rList = rRes?.ok ? (rRes.data?.data ?? []) : [];
    const mList = mRes?.ok ? (mRes.data?.data ?? []) : [];
    const pList = pRes?.ok ? (pRes.data?.data ?? []) : [];
    setQuickStats({
      activeTournaments: tList.filter((x) => !x.deleted_at).length,
      deletedTournaments: tList.filter((x) => Boolean(x.deleted_at)).length,
      pendingRegistrations: rList.filter((x) => !x.deleted_at && x.status === "pending").length,
      unreadMessages: mList.filter(
        (x) => !x.deleted_at && (x.status === "new" || x.status === "open" || !x.status),
      ).length,
      totalPlayers: pList.filter((x) => !x.deleted_at).length,
    });
  }, [supabaseEnabled, can]);

  useEffect(() => {
    if (!supabaseEnabled) return;
    let active = true;
    void Promise.all([
      can("tournaments", "view")
        ? safeFetchJson<{ data?: Array<{ deleted_at?: string | null }> }>(
            "/api/admin/tournaments?include_deleted=1",
          )
        : Promise.resolve(null),
      can("registrations", "view")
        ? safeFetchJson<{ data?: Array<{ status?: string; deleted_at?: string | null }> }>(
            "/api/admin/registrations",
          )
        : Promise.resolve(null),
      can("contact_messages", "view")
        ? safeFetchJson<{ data?: Array<{ status?: string; deleted_at?: string | null }> }>(
            "/api/admin/contact_messages",
          )
        : Promise.resolve(null),
      can("players", "view")
        ? safeFetchJson<{ data?: Array<{ deleted_at?: string | null }> }>("/api/admin/players")
        : Promise.resolve(null),
    ]).then(([tRes, rRes, mRes, pRes]) => {
      if (!active) return;
      const tList = tRes?.ok ? (tRes.data?.data ?? []) : [];
      const rList = rRes?.ok ? (rRes.data?.data ?? []) : [];
      const mList = mRes?.ok ? (mRes.data?.data ?? []) : [];
      const pList = pRes?.ok ? (pRes.data?.data ?? []) : [];
      setQuickStats({
        activeTournaments: tList.filter((x) => !x.deleted_at).length,
        deletedTournaments: tList.filter((x) => Boolean(x.deleted_at)).length,
        pendingRegistrations: rList.filter((x) => !x.deleted_at && x.status === "pending").length,
        unreadMessages: mList.filter(
          (x) => !x.deleted_at && (x.status === "new" || x.status === "open" || !x.status),
        ).length,
        totalPlayers: pList.filter((x) => !x.deleted_at).length,
      });
    });
    return () => {
      active = false;
    };
  }, [supabaseEnabled, can]);

  const recheckSchema = useCallback(async () => {
    setCheckingSchema(true);
    const res = await safeFetchJson<SchemaStatusReport>("/api/admin/schema-status");
    if (res.ok && res.data) {
      setSchemaStatus(res.data);
    }
    setCheckingSchema(false);
  }, []);

  useEffect(() => {
    let active = true;
    void safeFetchJson<SchemaStatusReport>("/api/admin/schema-status").then((res) => {
      if (!active || !res.ok || !res.data) return;
      setSchemaStatus(res.data);
      if (res.data.configured && !res.data.ready) {
        setTab("database");
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Room modal state (supports both match and tournament!)
  const [roomTarget, setRoomTarget] = useState<{
    kind: "match" | "tournament";
    id: string;
    label: string;
  } | null>(null);
  const [roomIdVal, setRoomIdVal] = useState("");
  const [roomPassVal, setRoomPassVal] = useState("");
  const [roomReleaseNow, setRoomReleaseNow] = useState(true);
  const [roomReleaseAt, setRoomReleaseAt] = useState("");
  const [roomRulesReminder, setRoomRulesReminder] = useState("");
  const [roomDeliveryMode, setRoomDeliveryMode] = useState<"include_credentials" | "login_to_view">(
    "include_credentials",
  );
  const [roomSendEmail, setRoomSendEmail] = useState(true);
  const [roomRecipientScope, setRoomRecipientScope] = useState<"approved" | "approved_and_pending">(
    "approved",
  );

  // Suspend modal state
  const [suspendPlayer, setSuspendPlayer] = useState<{ id: string; name: string } | null>(null);
  const [suspendReason, setSuspendReason] = useState("");
  const [suspendPermanent, setSuspendPermanent] = useState(false);
  const [suspendHours, setSuspendHours] = useState(24);
  const [suspendSendEmail, setSuspendSendEmail] = useState(true);

  // Team merge & roster state
  const [mergeSourceId, setMergeSourceId] = useState("");
  const [mergeTargetId, setMergeTargetId] = useState("");
  const [rosterTeamId, setRosterTeamId] = useState<string | null>(null);
  const [rosterMembers, setRosterMembers] = useState<Array<Record<string, unknown>>>([]);
  const [rosterSearch, setRosterSearch] = useState("");
  const [rosterSelectedIds, setRosterSelectedIds] = useState<string[]>([]);
  const [rosterBulkRole, setRosterBulkRole] = useState<"captain" | "member" | "sub">("member");
  const [rosterSavingBulk, setRosterSavingBulk] = useState(false);
  const [newMemberPlayerId, setNewMemberPlayerId] = useState("");
  const [newMemberIgn, setNewMemberIgn] = useState("");
  const [newMemberIgId, setNewMemberIgId] = useState("");
  const [newMemberRole, setNewMemberRole] = useState<"captain" | "member" | "sub">("member");
  const [cardStudioPlayerId, setCardStudioPlayerId] = useState<string | null>(null);

  // Tournament postpone/cancel modal
  const [tActionModal, setTActionModal] = useState<{
    kind: "cancel" | "postpone";
    id: string;
    title: string;
  } | null>(null);
  const [tActionReason, setTActionReason] = useState("");
  const [tActionNewDate, setTActionNewDate] = useState("");
  const [tActionNotify, setTActionNotify] = useState(true);

  // Bracket generator
  const [bracketTournamentId, setBracketTournamentId] = useState("");
  const [bracketTeamIds, setBracketTeamIds] = useState<string[]>([]);

  const loadRelations = useCallback(async () => {
    if (!supabaseEnabled) return;
    const keys = [
      "games",
      "seasons",
      "tournaments",
      "teams",
      "matches",
      "points_rules",
      "players",
      "badges",
    ] as const;
    const pairs = await Promise.all(
      keys.map(async (k) => {
        const res = await safeFetchJson<{ data?: GenericRow[] }>(`/api/admin/${k}`);
        if (!res.ok) return [k, [] as RelationOption[]] as const;
        const opts = (res.data?.data ?? []).map((r) => buildRelationOption(r, viewerPlayerId));
        return [k, opts] as const;
      }),
    );
    const next = { ...EMPTY_RELATIONS };
    for (const [k, opts] of pairs) next[k] = opts;
    setRelations(next);
  }, [supabaseEnabled, viewerPlayerId]);

  useEffect(() => {
    if (!supabaseEnabled) return;
    let active = true;
    const keys = [
      "games",
      "seasons",
      "tournaments",
      "teams",
      "matches",
      "points_rules",
      "players",
      "badges",
    ] as const;
    void Promise.all(
      keys.map(async (k) => {
        const res = await safeFetchJson<{ data?: GenericRow[] }>(`/api/admin/${k}`);
        if (!res.ok) return [k, [] as RelationOption[]] as const;
        const opts = (res.data?.data ?? []).map((r) => buildRelationOption(r, viewerPlayerId));
        return [k, opts] as const;
      }),
    ).then((pairs) => {
      if (!active) return;
      const next = { ...EMPTY_RELATIONS };
      for (const [k, opts] of pairs) next[k] = opts;
      setRelations(next);
    });
    return () => {
      active = false;
    };
  }, [supabaseEnabled, viewerPlayerId]);

  const loadTab = useCallback(
    async (target: TabKey, options?: { silent?: boolean }) => {
      if (!supabaseEnabled || SPECIAL_TABS.has(target)) {
        return;
      }
      const silent = options?.silent ?? false;
      if (!silent) setLoading(true);
      const params = new URLSearchParams();
      if (showDeleted && SOFT_DELETABLE.has(target)) params.set("include_deleted", "1");
      if (bannedOnly && target === "players") params.set("banned", "1");
      if (searchText.trim()) params.set("q", searchText.trim());
      const qs = params.toString() ? `?${params.toString()}` : "";

      const res = await safeFetchJson<{ data?: GenericRow[] }>(`/api/admin/${target}${qs}`);
      if (!res.ok) {
        if (!silent) {
          setNotice({ kind: "err", text: res.error ?? "Failed to load records." });
          setRows([]);
        }
      } else {
        setRows(res.data?.data ?? []);
      }
      if (!silent) setLoading(false);
    },
    [supabaseEnabled, showDeleted, bannedOnly, searchText],
  );

  useEffect(() => {
    if (!supabaseEnabled || SPECIAL_TABS.has(tab)) {
      return;
    }
    let active = true;
    const params = new URLSearchParams();
    if (showDeleted && SOFT_DELETABLE.has(tab)) params.set("include_deleted", "1");
    if (bannedOnly && tab === "players") params.set("banned", "1");
    if (searchText.trim()) params.set("q", searchText.trim());
    const qs = params.toString() ? `?${params.toString()}` : "";

    void safeFetchJson<{ data?: GenericRow[] }>(`/api/admin/${tab}${qs}`).then((res) => {
      if (!active) return;
      if (!res.ok) {
        setNotice({ kind: "err", text: res.error ?? "Failed to load records." });
        setRows([]);
      } else {
        setRows(res.data?.data ?? []);
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [tab, supabaseEnabled, showDeleted, bannedOnly, searchText]);

  // Real-time admin sync: reflect records saved by any other admin session
  // (other tabs on this browser instantly via BroadcastChannel, other devices via
  // gentle polling). Only the list + relation options refresh, so an open create or
  // edit form is never clobbered.
  const silentRefreshRef = useRef<() => void>(() => {});
  useEffect(() => {
    silentRefreshRef.current = () => {
      if (!supabaseEnabled || SPECIAL_TABS.has(tab)) return;
      void loadTab(tab, { silent: true });
      void loadRelations();
    };
  }, [supabaseEnabled, tab, loadTab, loadRelations]);

  useEffect(() => {
    if (!supabaseEnabled) return;
    let lastTs = "";
    let lastVersion = "";
    try {
      lastTs = window.localStorage.getItem(SITE_SYNC_STORAGE_KEY) ?? "";
    } catch {
      // ignore storage access errors
    }

    const triggerRefresh = (nextTs?: string) => {
      if (nextTs && nextTs === lastTs) return;
      if (nextTs) lastTs = nextTs;
      silentRefreshRef.current();
    };

    const checkServerVersion = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/site-version", { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as { v?: string };
        const nextV = typeof json.v === "string" ? json.v : "";
        if (!nextV) return;
        if (!lastVersion) {
          lastVersion = nextV;
        } else if (nextV !== lastVersion) {
          lastVersion = nextV;
          silentRefreshRef.current();
        }
      } catch {
        // ignore transient network errors
      }
    };

    let ch: BroadcastChannel | null = null;
    try {
      if ("BroadcastChannel" in window) {
        ch = new BroadcastChannel(SITE_SYNC_CHANNEL);
        ch.onmessage = (ev: MessageEvent<{ type?: string; ts?: string }>) => {
          if (ev.data?.type === "site-updated") triggerRefresh(ev.data.ts);
        };
      }
    } catch {
      ch = null;
    }

    const onStorage = (ev: StorageEvent) => {
      if (ev.key === SITE_SYNC_STORAGE_KEY && ev.newValue) triggerRefresh(ev.newValue);
    };

    const onVisibility = () => {
      if (document.visibilityState !== "visible") return;
      try {
        const cur = window.localStorage.getItem(SITE_SYNC_STORAGE_KEY) ?? "";
        if (cur && cur !== lastTs) {
          triggerRefresh(cur);
          return;
        }
      } catch {
        // ignore
      }
      void checkServerVersion();
    };

    void checkServerVersion();
    const poll = window.setInterval(() => void checkServerVersion(), 15_000);
    window.addEventListener("storage", onStorage);
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.clearInterval(poll);
      ch?.close();
      window.removeEventListener("storage", onStorage);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [supabaseEnabled]);

  const selectTab = (next: TabKey) => {
    setTab(next);
    setEditingId(null);
    setEditingUpdatedAt(null);
    setCreateFormOpen(false);
    setFieldErrors({});
    setNotice(null);
    setSelectedIds([]);
    setShowDeleted(false);
    setBannedOnly(false);
    setSearchText("");
    setFormDraft(buildDefaultRecord(next));
  };

  const tabArea = resourceToPermissionArea(tab);
  const canCreateTab = Boolean(
    ADMIN_FIELD_SCHEMAS[tab] && (isSuperAdmin || (tabArea && can(tabArea, "add"))),
  );
  const canEditTab = Boolean(
    ADMIN_FIELD_SCHEMAS[tab] && (isSuperAdmin || (tabArea && can(tabArea, "edit"))),
  );
  const canDeleteTab = Boolean(
    SOFT_DELETABLE.has(tab) && (isSuperAdmin || (tabArea && can(tabArea, "delete"))),
  );
  const canPublishTab = Boolean(isSuperAdmin || (tabArea && can(tabArea, "publish")));
  const showForm =
    Boolean(ADMIN_FIELD_SCHEMAS[tab]) &&
    (editingId ? canEditTab : canCreateTab && createFormOpen);

  const handleSave = async (payload: Record<string, unknown>) => {
    setNotice(null);
    setFieldErrors({});
    setSaving(true);
    try {
      const url = editingId ? `/api/admin/${tab}/${editingId}` : `/api/admin/${tab}`;
      const method = editingId ? "PATCH" : "POST";
      const bodyPayload =
        editingId && editingUpdatedAt
          ? { ...payload, expected_updated_at: editingUpdatedAt }
          : payload;
      const res = await safeFetchJson(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyPayload),
      });
      if (!res.ok) {
        setNotice({ kind: "err", text: res.error ?? "Save failed." });
        if (res.fieldErrors) setFieldErrors(res.fieldErrors);
        return;
      }
      const wasCreatingTeam = tab === "teams" && !editingId;
      const createdId =
        res.data && typeof res.data === "object" && "data" in res.data
          ? (res.data as { data?: { id?: string } }).data?.id
          : undefined;
      broadcastSiteUpdate();
      setEditingId(null);
      setEditingUpdatedAt(null);
      setCreateFormOpen(false);
      setFormDraft(buildDefaultRecord(tab));
      await Promise.all([loadTab(tab), loadRelations()]);
      if (wasCreatingTeam && createdId) {
        setNotice({
          kind: "ok",
          text: "Team created! Now select already existing players below to add them to this roster.",
        });
        await openRosterManager(createdId);
      } else {
        setNotice({
          kind: "ok",
          text: editingId
            ? `Saved changes to ${tab.replaceAll("_", " ")} permanently & synced live.`
            : `Created new ${tab.replaceAll("_", " ")} record permanently & synced live.`,
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleQuickPatch = async (id: string, patch: Record<string, unknown>, label: string) => {
    setNotice(null);
    const res = await safeFetchJson(`/api/admin/${tab}/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    if (!res.ok) {
      setNotice({ kind: "err", text: res.error ?? "Update failed." });
      return;
    }
    broadcastSiteUpdate();
    setNotice({ kind: "ok", text: label });
    await loadTab(tab);
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= rows.length) return;
    const nextRows = [...rows];
    const [moved] = nextRows.splice(index, 1);
    if (!moved) return;
    nextRows.splice(targetIndex, 0, moved);
    const res = await safeFetchJson("/api/admin/reorder", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ resource: tab, ordered_ids: nextRows.map((r) => r.id) }),
    });
    if (!res.ok) {
      setNotice({ kind: "err", text: res.error ?? "Reorder failed." });
      return;
    }
    setRows(nextRows.map((r, idx) => ({ ...r, sort_order: idx + 1 })));
    broadcastSiteUpdate();
    setNotice({ kind: "ok", text: "Display order updated and audit logged." });
  };

  const handleSoftDelete = async (id: string) => {
    if (!window.confirm("Soft-delete this record? It will be hidden immediately and can be restored anytime.")) {
      return;
    }
    setNotice(null);
    const res = await safeFetchJson(`/api/admin/${tab}/${id}`, { method: "DELETE" });
    if (!res.ok) {
      setNotice({ kind: "err", text: res.error ?? "Delete failed." });
      return;
    }
    broadcastSiteUpdate();
    setNotice({ kind: "ok", text: "Record soft-deleted. Toggle 'Show Deleted' to restore it." });
    await Promise.all([loadTab(tab), loadRelations()]);
  };

  const handleRestore = async (id: string) => {
    if (!window.confirm("Restore this soft-deleted record?")) return;
    setNotice(null);
    const res = await safeFetchJson(`/api/admin/${tab}/${id}/restore`, { method: "POST" });
    if (!res.ok) {
      setNotice({ kind: "err", text: res.error ?? "Restore failed." });
      return;
    }
    broadcastSiteUpdate();
    setNotice({ kind: "ok", text: "Record restored successfully." });
    await Promise.all([loadTab(tab), loadRelations()]);
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    if (
      !window.confirm(
        `Soft-delete ${selectedIds.length} selected record(s)? This alerts the admin and is audit logged.`,
      )
    ) {
      return;
    }
    const res = await safeFetchJson(`/api/admin/${tab}/bulk-delete`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ids: selectedIds, reason: "Admin bulk action" }),
    });
    if (!res.ok) {
      setNotice({ kind: "err", text: res.error ?? "Bulk delete failed." });
      return;
    }
    setSelectedIds([]);
    broadcastSiteUpdate();
    setNotice({ kind: "ok", text: `Soft-deleted ${selectedIds.length} record(s).` });
    await Promise.all([loadTab(tab), loadRelations()]);
  };

  const handleRegistrationPatch = async (
    id: string,
    payload: Record<string, unknown>,
    successMsg: string,
  ) => {
    setNotice(null);
    const res = await safeFetchJson(`/api/admin/registrations/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      setNotice({ kind: "err", text: res.error ?? "Registration update failed." });
      return;
    }
    broadcastSiteUpdate();
    setNotice({ kind: "ok", text: successMsg });
    await loadTab("registrations");
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roomTarget) return;
    const url =
      roomTarget.kind === "tournament"
        ? `/api/admin/tournaments/${roomTarget.id}/room`
        : `/api/admin/matches/${roomTarget.id}/room`;
    const res = await safeFetchJson<{
      email?: {
        configured: boolean;
        sandboxSender: boolean;
        recipients: number;
        queued: number;
        skippedDuplicate: number;
        deliveryMode: string;
        isUpdate: boolean;
      } | null;
    }>(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        room_id: roomIdVal,
        room_password: roomPassVal,
        release: roomReleaseNow,
        release_at: roomReleaseAt ? new Date(roomReleaseAt).toISOString() : null,
        rules_reminder: roomRulesReminder,
        delivery_mode: roomDeliveryMode,
        send_email: roomSendEmail,
        recipient_scope: roomRecipientScope,
      }),
    });
    if (!res.ok) {
      setNotice({ kind: "err", text: res.error ?? "Room release failed." });
      return;
    }
    setRoomIdVal("");
    setRoomPassVal("");
    setRoomReleaseAt("");
    setRoomRulesReminder("");
    setRoomTarget(null);

    const em = res.data?.email;
    let text = roomReleaseNow
      ? "Room encrypted (AES-256-GCM) and released."
      : "Room encrypted and saved as hidden draft.";
    if (em) {
      text += em.configured
        ? ` Queued ${em.queued} individual email(s) (${em.deliveryMode === "login_to_view" ? "login-to-view" : "with credentials"}${em.skippedDuplicate > 0 ? `, ${em.skippedDuplicate} duplicate skipped` : ""}).`
        : " Email skipped: RESEND_API_KEY not configured.";
    }
    broadcastSiteUpdate();
    setNotice({ kind: "ok", text });
    await loadTab(roomTarget.kind === "tournament" ? "tournaments" : "matches");
  };

  const handleSuspendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suspendPlayer) return;
    const res = await safeFetchJson(`/api/admin/players/${suspendPlayer.id}/suspend`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reason: suspendReason,
        is_permanent: suspendPermanent,
        duration_hours: suspendPermanent ? null : suspendHours,
        send_email: suspendSendEmail,
      }),
    });
    if (!res.ok) {
      setNotice({ kind: "err", text: res.error ?? "Suspension failed." });
      return;
    }
    setNotice({
      kind: "ok",
      text: `${suspendPlayer.name} ${suspendPermanent ? "permanently banned" : `suspended for ${suspendHours}h`}.`,
    });
    setSuspendPlayer(null);
    setSuspendReason("");
    await loadTab("players");
  };

  const handleUnsuspend = async (id: string, name: string) => {
    if (!window.confirm(`Lift suspension for ${name}?`)) return;
    const res = await safeFetchJson(`/api/admin/players/${id}/suspend`, { method: "DELETE" });
    if (!res.ok) {
      setNotice({ kind: "err", text: res.error ?? "Failed to unsuspend." });
      return;
    }
    setNotice({ kind: "ok", text: `Suspension lifted for ${name}.` });
    await loadTab("players");
  };

  const openRosterManager = async (teamId: string) => {
    setRosterTeamId(teamId);
    setRosterSelectedIds([]);
    setRosterSearch("");
    const res = await safeFetchJson<{ data?: Array<Record<string, unknown>> }>(
      `/api/admin/teams/${teamId}/members`,
    );
    if (!res.ok) {
      setNotice({ kind: "err", text: res.error ?? "Failed to load team roster." });
      setRosterMembers([]);
      return;
    }
    setRosterMembers(res.data?.data ?? []);
  };

  const handleBulkAddMembers = async () => {
    if (!rosterTeamId || rosterSelectedIds.length === 0) return;
    setRosterSavingBulk(true);
    let added = 0;
    let firstErr: string | null = null;
    for (let i = 0; i < rosterSelectedIds.length; i += 1) {
      const pid = rosterSelectedIds[i]!;
      const picked = relations.players.find((p) => p.id === pid);
      const rawIgn =
        (typeof picked?.data?.in_game_name === "string" && picked.data.in_game_name.trim()) ||
        (typeof picked?.data?.display_name === "string" && picked.data.display_name.trim()) ||
        "Player";
      const rawIgId =
        (typeof picked?.data?.in_game_id === "string" && picked.data.in_game_id.trim()) ||
        (typeof picked?.data?.handle === "string" && picked.data.handle.trim()) ||
        pid.slice(0, 8);
      const roleToAssign =
        rosterBulkRole === "captain" && i > 0 ? "member" : rosterBulkRole;
      const res = await safeFetchJson(`/api/admin/teams/${rosterTeamId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          player_id: pid,
          in_game_name: rawIgn.slice(0, 40),
          in_game_id: rawIgId.slice(0, 40),
          role: roleToAssign,
        }),
      });
      if (res.ok) added += 1;
      else if (!firstErr) firstErr = res.error ?? "Could not add one or more players.";
    }
    setRosterSavingBulk(false);
    setRosterSelectedIds([]);
    if (firstErr && added === 0) {
      setNotice({ kind: "err", text: firstErr });
    } else {
      setNotice({
        kind: "ok",
        text: `Added ${added} player${added === 1 ? "" : "s"} to the team roster.`,
      });
    }
    await Promise.all([openRosterManager(rosterTeamId), loadTab("teams")]);
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rosterTeamId) return;
    const res = await safeFetchJson(`/api/admin/teams/${rosterTeamId}/members`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        player_id: newMemberPlayerId,
        in_game_name: newMemberIgn,
        in_game_id: newMemberIgId,
        role: newMemberRole,
      }),
    });
    if (!res.ok) {
      setNotice({ kind: "err", text: res.error ?? "Could not add member." });
      return;
    }
    setNotice({ kind: "ok", text: "Team roster updated." });
    setNewMemberIgn("");
    setNewMemberIgId("");
    await Promise.all([openRosterManager(rosterTeamId), loadTab("teams")]);
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!rosterTeamId || !window.confirm("Remove this member from the team?")) return;
    const res = await safeFetchJson(`/api/admin/teams/${rosterTeamId}/members`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ member_id: memberId }),
    });
    if (!res.ok) {
      setNotice({ kind: "err", text: res.error ?? "Failed to remove member." });
      return;
    }
    await openRosterManager(rosterTeamId);
  };

  const handleMergeTeams = async () => {
    if (!mergeSourceId || !mergeTargetId || mergeSourceId === mergeTargetId) {
      setNotice({ kind: "err", text: "Pick two different teams to merge." });
      return;
    }
    if (!window.confirm("Merge duplicate source team into target team? Source team will be soft-deleted.")) {
      return;
    }
    const res = await safeFetchJson<{ moved_members?: number; moved_scores?: number }>(
      "/api/admin/teams/merge",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ source_team_id: mergeSourceId, target_team_id: mergeTargetId }),
      },
    );
    if (!res.ok) {
      setNotice({ kind: "err", text: res.error ?? "Team merge failed." });
      return;
    }
    setMergeSourceId("");
    setMergeTargetId("");
    setNotice({
      kind: "ok",
      text: `Teams merged! Moved ${res.data?.moved_members ?? 0} member(s) and ${res.data?.moved_scores ?? 0} score(s).`,
    });
    await Promise.all([loadTab("teams"), loadRelations()]);
  };

  const handleTournamentAction = async (id: string, body: Record<string, unknown>, okText: string) => {
    const res = await safeFetchJson(`/api/admin/tournaments/${id}/actions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      setNotice({ kind: "err", text: res.error ?? "Tournament action failed." });
      return;
    }
    broadcastSiteUpdate();
    setNotice({ kind: "ok", text: okText });
    setTActionModal(null);
    setTActionReason("");
    setTActionNewDate("");
    await Promise.all([loadTab("tournaments"), loadRelations()]);
  };

  const handleScoreUndo = async (id: string) => {
    if (!window.confirm("Undo the most recent change to this score?")) return;
    const res = await safeFetchJson(`/api/admin/scores/${id}/undo`, { method: "POST" });
    if (!res.ok) {
      setNotice({ kind: "err", text: res.error ?? "Undo failed." });
      return;
    }
    broadcastSiteUpdate();
    setNotice({ kind: "ok", text: "Score restored to previous revision." });
    await loadTab("scores");
  };

  const handleGenerateBracket = async () => {
    if (!bracketTournamentId || bracketTeamIds.length < 2) {
      setNotice({ kind: "err", text: "Select a tournament and at least 2 seeded teams." });
      return;
    }
    const res = await safeFetchJson(`/api/admin/tournaments/${bracketTournamentId}/bracket`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        team_ids: bracketTeamIds,
        starts_at: new Date(Date.now() + 86400000).toISOString(),
      }),
    });
    if (!res.ok) setNotice({ kind: "err", text: res.error ?? "Bracket generation failed." });
    else {
      broadcastSiteUpdate();
      setNotice({ kind: "ok", text: "Single-elimination bracket generated." });
      setBracketTeamIds([]);
      await loadRelations();
    }
  };

  const handleUploadFile = async (file: File): Promise<string | null> => {
    const fd = new FormData();
    fd.append("file", file);
    const folder =
      tab === "home_banners" || tab === "sponsor_ads"
        ? "banners"
        : tab === "partners" || tab === "teams"
          ? "logos"
          : tab === "players"
            ? "players"
            : tab === "player_cards"
              ? "cards"
              : tab === "news"
                ? "news"
                : tab === "tournaments"
                  ? "tournaments"
                  : "gallery";
    fd.append("folder", folder);
    const res = await safeFetchJson<{ url?: string }>("/api/admin/upload", {
      method: "POST",
      body: fd,
    });
    if (!res.ok || !res.data?.url) {
      setNotice({ kind: "err", text: res.error ?? "Upload failed." });
      return null;
    }
    setNotice({ kind: "ok", text: "Image uploaded securely to Supabase Storage." });
    return res.data.url;
  };

  const previewHref = PREVIEW_URL_BY_TAB[tab] ?? "/";
  const activeTabLabel = allVisibleTabs.find((t) => t.key === tab)?.label ?? tab.replaceAll("_", " ");
  const missingTablesCount = schemaStatus?.missingTables.length ?? 0;
  const missingColsCount = Object.values(schemaStatus?.missingColumns ?? {}).reduce(
    (s, cols) => s + cols.length,
    0,
  );
  const needsDbSetup = Boolean(schemaStatus?.configured && !schemaStatus.ready);

  return (
    <div className="space-y-5 pb-16">
      {/* Dashboard Header */}
      <header className="panel-ds overflow-hidden">
        <div className="flex flex-col gap-4 border-t-[3px] border-t-crimson p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-3.5">
            <CharminarLogo size={40} className="hidden shrink-0 sm:inline-flex" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-[10px] font-display font-bold uppercase tracking-[0.18em] text-crimson-text">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {isSuperAdmin ? "Super Admin Desk" : "Sub-Admin Desk"}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-[2px] border border-success/40 bg-success-bg px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-success">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-success" />
                  Live Sync ON
                </span>
                {needsDbSetup ? (
                  <button
                    type="button"
                    onClick={() => selectTab("database")}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-[2px] border border-warning/50 bg-warning-bg px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-warning hover:opacity-85"
                  >
                    <Database className="h-3 w-3" />
                    Setup Needed ({missingTablesCount} tables · {missingColsCount} cols)
                  </button>
                ) : null}
              </div>
              <h1 className="mt-1 truncate font-display text-2xl uppercase text-fg sm:text-3xl">
                {activeTabLabel}
              </h1>
              <p className="truncate text-xs text-fg-muted">
                Signed in as <strong className="text-fg-secondary">{adminName}</strong> · 2FA verified ·
                Changes save permanently &amp; sync live.
              </p>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {canCreateTab && !editingId && !SPECIAL_TABS.has(tab) ? (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => {
                  setCreateFormOpen((v) => !v);
                  setFormDraft(buildDefaultRecord(tab));
                  setFieldErrors({});
                }}
              >
                {createFormOpen ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                {createFormOpen ? "Close Form" : "Add New"}
              </Button>
            ) : null}
            {isSuperAdmin ? (
              <Link
                href="/?edit=1"
                title="Open discreet live page editor"
                className="inline-flex h-8 items-center gap-1 rounded-[3px] border border-line bg-surface-elevated px-2.5 text-[10px] font-semibold uppercase tracking-wider text-fg-muted transition-colors hover:border-line-strong hover:text-fg"
              >
                <FilePenLine className="h-3 w-3" /> Edit Pages
              </Link>
            ) : null}
            <a
              href={previewHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-1.5 rounded-[3px] border border-line-strong bg-surface-elevated px-3 text-xs font-display font-bold uppercase tracking-wider text-fg transition-colors hover:border-crimson hover:text-crimson-text"
            >
              <ExternalLink className="h-3.5 w-3.5" /> Live Site
            </a>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                broadcastSiteUpdate();
                void loadQuickStats();
                setNotice({
                  kind: "ok",
                  text: "Live sync broadcast sent to all open tabs; cross-device browsers refresh within 5s.",
                });
              }}
            >
              <RefreshCw className="h-3.5 w-3.5" /> Force Live Sync
            </Button>
            {!SPECIAL_TABS.has(tab) ? (
              <Button variant="outline" size="sm" onClick={() => void loadTab(tab)}>
                <RefreshCw className="h-3.5 w-3.5" /> Refresh
              </Button>
            ) : null}
          </div>
        </div>

        {/* Quick Control Center & System Health Strip */}
        <div className="grid gap-2 border-t border-line bg-surface-elevated/60 p-3 sm:grid-cols-2 lg:grid-cols-5">
          {can("tournaments", "view") ? (
            <button
              type="button"
              onClick={() => {
                selectTab("tournaments");
                if (quickStats && quickStats.activeTournaments === 0 && quickStats.deletedTournaments > 0) {
                  setShowDeleted(true);
                }
              }}
              className="cursor-pointer border border-line bg-surface-card p-3 text-left transition-colors hover:border-fg"
            >
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-fg-muted">
                Active Tournaments
              </div>
              <div className="mt-1 flex items-baseline gap-2 font-display text-xl text-fg tabular-nums">
                <span>{quickStats ? quickStats.activeTournaments : "—"}</span>
                {quickStats && quickStats.deletedTournaments > 0 ? (
                  <span className="text-[10px] font-semibold uppercase text-warning">
                    ({quickStats.deletedTournaments} deleted)
                  </span>
                ) : null}
              </div>
            </button>
          ) : null}

          {can("registrations", "view") ? (
            <button
              type="button"
              onClick={() => selectTab("registrations")}
              className="cursor-pointer border border-line bg-surface-card p-3 text-left transition-colors hover:border-fg"
            >
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-fg-muted">
                Pending Approvals
              </div>
              <div className="mt-1 font-display text-xl text-fg tabular-nums">
                {quickStats ? quickStats.pendingRegistrations : "—"}
              </div>
            </button>
          ) : null}

          {can("players", "view") ? (
            <button
              type="button"
              onClick={() => selectTab("players")}
              className="cursor-pointer border border-line bg-surface-card p-3 text-left transition-colors hover:border-fg"
            >
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-fg-muted">
                Registered Players
              </div>
              <div className="mt-1 font-display text-xl text-fg tabular-nums">
                {quickStats ? quickStats.totalPlayers : "—"}
              </div>
            </button>
          ) : null}

          {can("contact_messages", "view") ? (
            <button
              type="button"
              onClick={() => selectTab("contact_messages")}
              className="cursor-pointer border border-line bg-surface-card p-3 text-left transition-colors hover:border-fg"
            >
              <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-fg-muted">
                Inbox Messages
              </div>
              <div className="mt-1 font-display text-xl text-fg tabular-nums">
                {quickStats ? quickStats.unreadMessages : "—"}
              </div>
            </button>
          ) : null}

          <div className="border border-line bg-surface-card p-3 text-left">
            <div className="text-[10px] font-bold uppercase tracking-[0.14em] text-fg-muted">
              Platform Status
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5 text-[9px] font-bold uppercase tracking-wider">
              <span
                className={`border px-1.5 py-0.5 ${
                  supabaseEnabled && !needsDbSetup
                    ? "border-success/50 bg-success-bg text-success"
                    : "border-warning/50 bg-warning-bg text-warning"
                }`}
              >
                DB {supabaseEnabled && !needsDbSetup ? "OK" : "CHECK"}
              </span>
              <span
                className={`border px-1.5 py-0.5 ${
                  roomEncryptionReady
                    ? "border-success/50 bg-success-bg text-success"
                    : "border-danger/50 bg-danger-bg text-danger"
                }`}
              >
                AES {roomEncryptionReady ? "ON" : "OFF"}
              </span>
              <span className="border border-success/50 bg-success-bg px-1.5 py-0.5 text-success">
                SYNC 5S
              </span>
            </div>
          </div>
        </div>
      </header>

      {!supabaseEnabled ? (
        <div className="flex items-start gap-2.5 rounded-[3px] border border-warning/50 bg-warning-bg p-4 text-sm text-fg">
          <Database className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          <span>
            Configure Supabase keys in{" "}
            <code className="font-mono text-brand-strong">.env.local</code> to edit live database
            tables permanently.
          </span>
        </div>
      ) : null}

      {!roomEncryptionReady ? (
        <div className="flex items-start gap-2.5 rounded-[3px] border border-danger/50 bg-danger-bg p-4 text-xs text-danger">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Set a 32-byte base64 <code className="font-mono">ROOM_SECRET_ENCRYPTION_KEY</code> before
            releasing encrypted Room IDs &amp; Passwords.
          </span>
        </div>
      ) : null}

      {/* Mobile / Tablet grouped section picker */}
      <div className="lg:hidden">
        <label className="grid gap-1.5 text-[10px] font-display font-bold uppercase tracking-[0.18em] text-fg-muted">
          <span>Admin Section</span>
          <select
            value={tab}
            onChange={(e) => selectTab(e.target.value as TabKey)}
            className="input-ds h-11 font-display uppercase text-sm"
          >
            {visibleGroups.map((group) => (
              <optgroup key={group.title} label={group.title}>
                {group.items.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.key === "database" && needsDbSetup
                      ? `${item.label} (Action Needed)`
                      : item.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
      </div>

      {/* Desktop sidebar + workspace */}
      <div className="grid items-start gap-5 lg:grid-cols-[252px_minmax(0,1fr)]">
        <aside className="hidden rounded-[3px] border border-line bg-surface-card p-3 shadow-[var(--shadow-sm)] lg:sticky lg:top-24 lg:block lg:max-h-[calc(100vh-7rem)] lg:space-y-5 lg:overflow-y-auto">
          {visibleGroups.map((group) => (
            <div key={group.title} className="space-y-1">
              <div className="px-2.5 text-[10px] font-display font-bold uppercase tracking-[0.2em] text-fg-muted">
                {group.title}
              </div>
              <nav aria-label={group.title} className="grid gap-0.5">
                {group.items.map((t) => {
                  const isActive = tab === t.key;
                  const showBadge = t.key === "database" && needsDbSetup;
                  return (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => selectTab(t.key)}
                      className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-[3px] border-l-[3px] px-2.5 py-2 text-left text-xs font-medium transition-colors ${
                        isActive
                          ? "border-crimson bg-surface-elevated font-semibold text-fg"
                          : "border-transparent text-fg-secondary hover:bg-surface-elevated/60 hover:text-fg"
                      }`}
                    >
                      <span className="truncate">{t.label}</span>
                      {showBadge ? (
                        <span className="shrink-0 rounded-[2px] bg-warning px-1.5 py-0.5 text-[9px] font-bold text-brand-ink">
                          SQL
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </nav>
            </div>
          ))}
        </aside>

        <div className="min-w-0 space-y-5">
      {/* Specialized panels */}
      {tab === "database" ? (
        <DatabaseSetupPanel
          status={schemaStatus}
          isSuperAdmin={isSuperAdmin}
          onRecheck={recheckSchema}
          checking={checkingSchema}
        />
      ) : tab === "player_cards" ? (
        <PlayerCardStudio
          canEdit={can("players", "edit")}
          initialPlayerId={cardStudioPlayerId}
        />
      ) : tab === "change_requests" ? (
        <ChangeRequestsPanel
          supabaseEnabled={supabaseEnabled}
          canEdit={can("players", "edit")}
          onOpenPlayers={() => selectTab("players")}
        />
      ) : tab === "reports" ? (
        <ReportsPanel canExport={can("export", "export")} tournaments={relations.tournaments} />
      ) : tab === "emails" ? (
        <EmailQueuePanel
          tournaments={relations.tournaments}
          canSend={can("emails", "send_emails")}
        />
      ) : tab === "branding" ? (
        <SiteBrandingPanel supabaseEnabled={supabaseEnabled} />
      ) : tab === "features" ? (
        <FeatureTogglesPanel supabaseEnabled={supabaseEnabled} />
      ) : tab === "staff" && isSuperAdmin ? (
        <StaffAccessPanel />
      ) : (
        <>

          {/* Room Release Modal (Match OR Tournament) */}
          {roomTarget ? (
            <form
              onSubmit={(e) => void handleSaveRoom(e)}
              className="space-y-3 rounded-[3px] border border-line border-t-[3px] border-t-cyan bg-surface-card p-5"
            >
              <div className="flex items-center gap-2 font-display text-lg text-ivory">
                <KeyRound className="h-5 w-5 text-teal-bright" />
                Release Encrypted Room — {roomTarget.label} ({roomTarget.kind})
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  required
                  placeholder="Room ID"
                  value={roomIdVal}
                  onChange={(e) => setRoomIdVal(e.target.value)}
                  className="input-ds"
                />
                <div className="relative">
                  <input
                    required
                    type={showRoomPassword ? "text" : "password"}
                    placeholder="Room Password"
                    value={roomPassVal}
                    onChange={(e) => setRoomPassVal(e.target.value)}
                    className="input-ds pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRoomPassword((v) => !v)}
                    aria-label={showRoomPassword ? "Hide password" : "Show password"}
                    className="absolute inset-y-0 right-0 flex w-10 cursor-pointer items-center justify-center text-fg-muted transition-colors hover:text-fg"
                  >
                    {showRoomPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-brass">
                    Schedule Release Time (optional — blank = immediate)
                  </label>
                  <input
                    type="datetime-local"
                    value={roomReleaseAt}
                    onChange={(e) => setRoomReleaseAt(e.target.value)}
                    className="input-ds"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-brass">
                    Email Delivery Mode
                  </label>
                  <select
                    value={roomDeliveryMode}
                    onChange={(e) =>
                      setRoomDeliveryMode(
                        e.target.value as "include_credentials" | "login_to_view",
                      )
                    }
                    className="input-ds h-10 py-0"
                  >
                    <option value="include_credentials">
                      Include Room ID &amp; Password (warning: can be forwarded)
                    </option>
                    <option value="login_to_view">
                      Login-to-view link only (safest — no password in email)
                    </option>
                  </select>
                </div>
              </div>
              <textarea
                rows={2}
                placeholder="Rules reminder included in room email & My Matches (optional)"
                value={roomRulesReminder}
                onChange={(e) => setRoomRulesReminder(e.target.value)}
                className="input-ds"
              />
              <div className="flex flex-col gap-2 border border-line bg-surface p-3 text-xs sm:flex-row sm:items-center sm:justify-between">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={roomReleaseNow}
                    onChange={(e) => setRoomReleaseNow(e.target.checked)}
                    className="h-4 w-4 accent-teal"
                  />
                  <span>Release to approved players on My Matches</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={roomSendEmail}
                    onChange={(e) => setRoomSendEmail(e.target.checked)}
                    className="h-4 w-4 accent-cyan"
                  />
                  <span>Queue individual emails</span>
                </label>
                {roomSendEmail ? (
                  <select
                    value={roomRecipientScope}
                    onChange={(e) =>
                      setRoomRecipientScope(e.target.value as "approved" | "approved_and_pending")
                    }
                    className="input-ds h-8 w-auto py-0 text-xs"
                  >
                    <option value="approved">Approved only</option>
                    <option value="approved_and_pending">Approved + pending</option>
                  </select>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" variant="teal" size="sm">
                  Encrypt &amp; {roomReleaseNow ? "Release" : "Save Draft"}
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setRoomTarget(null)}>
                  Cancel
                </Button>
              </div>
            </form>
          ) : null}

          {/* Suspend / Ban Player Modal */}
          {suspendPlayer ? (
            <form
              onSubmit={(e) => void handleSuspendSubmit(e)}
              className="space-y-3 rounded-[3px] border border-danger/50 border-t-[3px] border-t-danger bg-surface-card p-5"
            >
              <div className="flex items-center gap-2 font-display text-lg text-danger">
                <Ban className="h-5 w-5" /> Suspend / Ban Player: {suspendPlayer.name}
              </div>
              <input
                required
                placeholder="Reason (required, shown in notice email & audit log)"
                value={suspendReason}
                onChange={(e) => setSuspendReason(e.target.value)}
                className="input-ds"
              />
              <div className="flex flex-wrap items-center gap-4 text-xs">
                <label className="flex items-center gap-2 cursor-pointer font-semibold">
                  <input
                    type="checkbox"
                    checked={suspendPermanent}
                    onChange={(e) => setSuspendPermanent(e.target.checked)}
                    className="h-4 w-4 accent-danger"
                  />
                  Permanent Ban (triggers security alert)
                </label>
                {!suspendPermanent ? (
                  <label className="flex items-center gap-2">
                    <span>Duration (hours):</span>
                    <input
                      type="number"
                      min={1}
                      max={43800}
                      value={suspendHours}
                      onChange={(e) => setSuspendHours(Number(e.target.value) || 24)}
                      className="input-ds h-8 w-24 py-0"
                    />
                  </label>
                ) : null}
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={suspendSendEmail}
                    onChange={(e) => setSuspendSendEmail(e.target.checked)}
                    className="h-4 w-4 accent-crimson"
                  />
                  Send suspension email
                </label>
              </div>
              <div className="flex gap-2">
                <Button type="submit" variant="danger" size="sm">
                  Confirm {suspendPermanent ? "Permanent Ban" : "Suspension"}
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setSuspendPlayer(null)}>
                  Cancel
                </Button>
              </div>
            </form>
          ) : null}

          {/* Tournament Cancel / Postpone Modal */}
          {tActionModal ? (
            <div className="space-y-3 rounded-[3px] border border-line border-t-[3px] border-t-brand bg-surface-card p-5">
              <div className="font-display text-lg text-ivory">
                {tActionModal.kind === "cancel" ? "Cancel" : "Postpone"} Tournament:{" "}
                {tActionModal.title}
              </div>
              <input
                required
                placeholder="Reason (sent individually to registered players)"
                value={tActionReason}
                onChange={(e) => setTActionReason(e.target.value)}
                className="input-ds"
              />
              {tActionModal.kind === "postpone" ? (
                <input
                  required
                  type="datetime-local"
                  value={tActionNewDate}
                  onChange={(e) => setTActionNewDate(e.target.value)}
                  className="input-ds max-w-xs"
                />
              ) : null}
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={tActionNotify}
                  onChange={(e) => setTActionNotify(e.target.checked)}
                  className="h-4 w-4 accent-brand"
                />
                Email registered players individually
              </label>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant={tActionModal.kind === "cancel" ? "danger" : "brass"}
                  onClick={() => {
                    if (!tActionReason.trim()) {
                      setNotice({ kind: "err", text: "Please enter a reason." });
                      return;
                    }
                    if (tActionModal.kind === "cancel") {
                      void handleTournamentAction(
                        tActionModal.id,
                        { action: "cancel", reason: tActionReason, notify_players: tActionNotify },
                        "Tournament cancelled and players notified.",
                      );
                    } else {
                      if (!tActionNewDate) {
                        setNotice({ kind: "err", text: "Choose a new start date." });
                        return;
                      }
                      void handleTournamentAction(
                        tActionModal.id,
                        {
                          action: "postpone",
                          new_starts_at: new Date(tActionNewDate).toISOString(),
                          reason: tActionReason,
                          notify_players: tActionNotify,
                        },
                        "Tournament postponed and players notified.",
                      );
                    }
                  }}
                >
                  Confirm {tActionModal.kind === "cancel" ? "Cancellation" : "Postponement"}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setTActionModal(null)}>
                  Cancel
                </Button>
              </div>
            </div>
          ) : null}

          {/* Team Roster Manager */}
          {rosterTeamId ? (() => {
            const rosterTeam = relations.teams.find((t) => t.id === rosterTeamId);
            const rosterTeamLogo =
              typeof rosterTeam?.data?.logo_url === "string" ? rosterTeam.data.logo_url : null;
            const existingMemberIds = new Set(rosterMembers.map((m) => String(m.player_id)));
            const searchNeedle = rosterSearch.trim().toLowerCase();
            const pickablePlayers = relations.players.filter((p) => {
              if (!searchNeedle) return true;
              const hay = [
                p.label,
                String(p.data?.display_name ?? ""),
                String(p.data?.handle ?? ""),
                String(p.data?.in_game_name ?? ""),
                String(p.data?.in_game_id ?? ""),
              ]
                .join(" ")
                .toLowerCase();
              return hay.includes(searchNeedle);
            });
            return (
            <div className="space-y-4 rounded-[3px] border border-line border-t-[3px] border-t-cyan bg-surface-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden border border-line bg-night p-1">
                    {rosterTeamLogo ? (
                      <img src={rosterTeamLogo} alt={rosterTeam?.label ?? "Team"} className="h-full w-full object-contain" />
                    ) : (
                      <Users className="h-4 w-4 text-teal-bright" />
                    )}
                  </div>
                  <div>
                    <div className="font-display text-base text-ivory">
                      Manage Roster &amp; Players {rosterTeam ? `— ${rosterTeam.label}` : ""}
                    </div>
                    <p className="text-[11px] text-ivory-muted">
                      Select already existing players to add them to this team and generate their player cards.
                    </p>
                  </div>
                </div>
                <Button size="sm" variant="ghost" onClick={() => setRosterTeamId(null)}>
                  Close
                </Button>
              </div>

              <div className="space-y-2">
                <div className="text-[10px] font-bold uppercase tracking-wider text-brass">
                  Current Roster ({rosterMembers.length})
                </div>
                {rosterMembers.length === 0 ? (
                  <p className="text-xs text-ivory-muted">No members linked yet. Select existing players below.</p>
                ) : (
                  rosterMembers.map((m) => {
                    const pObj = m.player as { avatar_url?: string | null; handle?: string } | undefined;
                    return (
                    <div
                      key={String(m.id)}
                      className="flex flex-wrap items-center justify-between gap-2 border brass-hairline bg-night px-3 py-2 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden border border-line bg-surface-stage">
                          {pObj?.avatar_url ? (
                            <img src={pObj.avatar_url} alt={String(m.in_game_name)} className="h-full w-full object-cover object-top" />
                          ) : (
                            <span className="font-mono text-[10px] text-brass">
                              {String(m.in_game_name).slice(0, 2).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <span className="truncate">
                          <strong>{String(m.in_game_name)}</strong> ({String(m.in_game_id)})
                          {pObj?.handle ? ` · @${pObj.handle}` : ""} —{" "}
                          <span className="uppercase text-brass">{String(m.role)}</span>
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {can("players", "view") ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setCardStudioPlayerId(String(m.player_id));
                              setRosterTeamId(null);
                              selectTab("player_cards");
                            }}
                          >
                            <CreditCard className="h-3.5 w-3.5" /> Card
                          </Button>
                        ) : null}
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => void handleRemoveMember(String(m.id))}
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                    );
                  })
                )}
              </div>

              {/* Multi-Select Existing Players Picker */}
              <div className="space-y-3 border border-line bg-night/50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-teal-bright">
                    Quick Add Existing Players ({rosterSelectedIds.length} selected)
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="search"
                      value={rosterSearch}
                      onChange={(e) => setRosterSearch(e.target.value)}
                      placeholder="Filter players..."
                      className="input-ds h-8 w-44 text-xs"
                    />
                    <select
                      value={rosterBulkRole}
                      onChange={(e) =>
                        setRosterBulkRole(e.target.value as "captain" | "member" | "sub")
                      }
                      className="input-ds h-8 w-28 py-0 text-xs"
                    >
                      <option value="member">Member</option>
                      <option value="captain">Captain</option>
                      <option value="sub">Sub</option>
                    </select>
                    <Button
                      type="button"
                      size="sm"
                      variant="teal"
                      disabled={rosterSelectedIds.length === 0 || rosterSavingBulk}
                      onClick={() => void handleBulkAddMembers()}
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      {rosterSavingBulk
                        ? "Adding..."
                        : `Add Selected (${rosterSelectedIds.length})`}
                    </Button>
                  </div>
                </div>
                <div className="grid max-h-56 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
                  {pickablePlayers.map((p) => {
                    const alreadyIn = existingMemberIds.has(p.id);
                    const checked = rosterSelectedIds.includes(p.id);
                    const av = typeof p.data?.avatar_url === "string" ? p.data.avatar_url : null;
                    const handleStr = typeof p.data?.handle === "string" ? p.data.handle : "";
                    const ignStr = typeof p.data?.in_game_name === "string" ? p.data.in_game_name : "";
                    return (
                      <label
                        key={p.id}
                        className={`flex items-center gap-2 border p-2 text-xs transition-colors ${
                          alreadyIn
                            ? "border-line/50 bg-night/40 opacity-60 cursor-default"
                            : checked
                              ? "border-teal bg-success-bg text-teal-bright cursor-pointer"
                              : "border-line bg-night hover:border-brass cursor-pointer"
                        }`}
                      >
                        <input
                          type="checkbox"
                          disabled={alreadyIn}
                          checked={alreadyIn || checked}
                          onChange={(e) =>
                            setRosterSelectedIds((cur) =>
                              e.target.checked
                                ? [...cur, p.id]
                                : cur.filter((id) => id !== p.id),
                            )
                          }
                          className="h-3.5 w-3.5 shrink-0 accent-teal"
                        />
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden border border-line bg-surface-stage">
                          {av ? (
                            <img src={av} alt="" className="h-full w-full object-cover object-top" />
                          ) : (
                            <span className="font-mono text-[9px] text-brass">
                              {p.label.slice(0, 2).toUpperCase()}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-semibold">{String(p.data?.display_name ?? p.label)}</div>
                          <div className="truncate font-mono text-[10px] text-ivory-muted">
                            {alreadyIn ? "Already on roster" : ignStr || (handleStr ? `@${handleStr}` : "")}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <form onSubmit={(e) => void handleAddMember(e)} className="grid gap-2 sm:grid-cols-4">
                <select
                  required
                  value={newMemberPlayerId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setNewMemberPlayerId(id);
                    const picked = relations.players.find((p) => p.id === id);
                    const ign =
                      (typeof picked?.data?.in_game_name === "string" && picked.data.in_game_name) ||
                      (typeof picked?.data?.display_name === "string" && picked.data.display_name) ||
                      "";
                    const igId =
                      (typeof picked?.data?.in_game_id === "string" && picked.data.in_game_id) ||
                      (typeof picked?.data?.handle === "string" && picked.data.handle) ||
                      "";
                    if (ign) setNewMemberIgn(ign);
                    if (igId) setNewMemberIgId(igId);
                  }}
                  className="input-ds h-9 py-0 text-xs"
                >
                  <option value="">— Single Player —</option>
                  {relations.players.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
                <input
                  required
                  placeholder="In-game name"
                  value={newMemberIgn}
                  onChange={(e) => setNewMemberIgn(e.target.value)}
                  className="input-ds h-9 text-xs"
                />
                <input
                  required
                  placeholder="In-game ID"
                  value={newMemberIgId}
                  onChange={(e) => setNewMemberIgId(e.target.value)}
                  className="input-ds h-9 text-xs"
                />
                <div className="flex gap-1.5">
                  <select
                    value={newMemberRole}
                    onChange={(e) =>
                      setNewMemberRole(e.target.value as "captain" | "member" | "sub")
                    }
                    className="input-ds h-9 py-0 text-xs"
                  >
                    <option value="member">Member</option>
                    <option value="captain">Captain</option>
                    <option value="sub">Sub</option>
                  </select>
                  <Button type="submit" size="sm" variant="teal">
                    <UserPlus className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </form>
            </div>
            );
          })() : null}

          {/* Typed Editor Form */}
          {showForm ? (
            <AdminRecordForm
              tab={tab}
              editingId={editingId}
              value={formDraft}
              onChange={setFormDraft}
              onSubmit={handleSave}
              onCancel={() => {
                setEditingId(null);
                setEditingUpdatedAt(null);
                setFieldErrors({});
                setFormDraft(buildDefaultRecord(tab));
              }}
              relations={relations}
              fieldErrors={fieldErrors}
              onUploadFile={handleUploadFile}
              saving={saving}
            />
          ) : null}

          {/* Merge Duplicate Teams */}
          {tab === "teams" && can("teams", "delete") ? (
            <div className="flex flex-col gap-3 rounded-[3px] border border-line bg-surface-card p-4 shadow-[var(--shadow-sm)] sm:flex-row sm:items-end">
              <div className="flex-1 space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-brass">
                  Duplicate Team (Will Be Soft-Deleted)
                </label>
                <select
                  value={mergeSourceId}
                  onChange={(e) => setMergeSourceId(e.target.value)}
                  className="input-ds h-9 py-0 text-xs"
                >
                  <option value="">— Source Duplicate —</option>
                  {relations.teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex-1 space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wider text-teal-bright">
                  Keep Target Team
                </label>
                <select
                  value={mergeTargetId}
                  onChange={(e) => setMergeTargetId(e.target.value)}
                  className="input-ds h-9 py-0 text-xs"
                >
                  <option value="">— Target Team —</option>
                  {relations.teams.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <Button size="sm" variant="brass" onClick={() => void handleMergeTeams()}>
                <Merge className="h-3.5 w-3.5" /> Merge Duplicates
              </Button>
            </div>
          ) : null}

          {/* Bracket generator on Tournaments */}
          {tab === "tournaments" && can("matches", "add") ? (
            <div className="space-y-3 rounded-[3px] border border-line bg-surface-card p-5 shadow-[var(--shadow-sm)]">
              <h2 className="font-display text-base text-fg">
                Generate Single-Elimination Bracket
              </h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <select
                  value={bracketTournamentId}
                  onChange={(e) => setBracketTournamentId(e.target.value)}
                  className="input-ds h-10 py-0"
                >
                  <option value="">— Select Tournament —</option>
                  {relations.tournaments.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
                <div className="text-xs text-ivory-muted flex items-center">
                  Selected teams: <strong className="ml-1 text-brass">{bracketTeamIds.length}</strong>
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {relations.teams.map((tm) => {
                  const checked = bracketTeamIds.includes(tm.id);
                  return (
                    <label
                      key={tm.id}
                      className={`inline-flex items-center gap-1.5 border px-2 py-1 text-xs cursor-pointer ${
                        checked ? "border-teal bg-success-bg text-teal-bright" : "border-line-strong"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setBracketTeamIds((cur) =>
                            e.target.checked
                              ? [...cur, tm.id]
                              : cur.filter((id) => id !== tm.id),
                          )
                        }
                        className="accent-teal"
                      />
                      {tm.label}
                    </label>
                  );
                })}
              </div>
              <Button variant="teal" size="sm" onClick={() => void handleGenerateBracket()}>
                Build Bracket Matches
              </Button>
            </div>
          ) : null}

          {/* Toolbar: search, filters, bulk actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[3px] border border-line bg-surface-card p-3 shadow-[var(--shadow-sm)]">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                placeholder={`Search ${tab.replaceAll("_", " ")}…`}
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                className="input-ds h-9 w-56 text-xs"
              />
              {SOFT_DELETABLE.has(tab) ? (
                <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-[3px] border border-line bg-surface-elevated px-3 text-xs text-fg-secondary hover:border-line-strong">
                  <input
                    type="checkbox"
                    checked={showDeleted}
                    onChange={(e) => setShowDeleted(e.target.checked)}
                    className="h-3.5 w-3.5 accent-crimson"
                  />
                  Show Deleted
                </label>
              ) : null}
              {tab === "players" ? (
                <>
                  <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-[3px] border border-danger/40 bg-danger-bg px-3 text-xs text-danger">
                    <input
                      type="checkbox"
                      checked={bannedOnly}
                      onChange={(e) => setBannedOnly(e.target.checked)}
                      className="h-3.5 w-3.5 accent-danger"
                    />
                    Ban List Only
                  </label>
                  <button
                    type="button"
                    onClick={() => selectTab("player_cards")}
                    className="h-9 rounded-[3px] border border-brand/60 bg-brand-tint px-3 text-xs font-semibold text-brand-strong hover:border-brand cursor-pointer"
                  >
                    Player Cards Studio
                  </button>
                  <button
                    type="button"
                    onClick={() => selectTab("trophies")}
                    className="h-9 rounded-[3px] border border-line bg-surface-elevated px-3 text-xs font-semibold text-fg-secondary hover:border-brass cursor-pointer"
                  >
                    Trophies
                  </button>
                  <button
                    type="button"
                    onClick={() => selectTab("player_badges")}
                    className="h-9 rounded-[3px] border border-line bg-surface-elevated px-3 text-xs font-semibold text-fg-secondary hover:border-brass cursor-pointer"
                  >
                    Grant Badges
                  </button>
                  <button
                    type="button"
                    onClick={() => selectTab("change_requests")}
                    className="h-9 rounded-[3px] border border-line bg-surface-elevated px-3 text-xs font-semibold text-fg-secondary hover:border-brass cursor-pointer"
                  >
                    Change Requests
                  </button>
                </>
              ) : null}
            </div>
            {canDeleteTab && selectedIds.length > 0 ? (
              <Button size="sm" variant="danger" onClick={() => void handleBulkDelete()}>
                <Trash2 className="h-3.5 w-3.5" /> Delete Selected ({selectedIds.length})
              </Button>
            ) : null}
          </div>

          {/* Records List */}
          <div className="space-y-2.5">
            {loading ? (
              <div className="h-28 animate-pulse rounded-[3px] border border-line bg-surface-card" />
            ) : rows.length === 0 ? (
              <div className="rounded-[3px] border border-dashed border-line bg-surface-card p-10 text-center text-sm text-fg-muted">
                No records found in {tab.replaceAll("_", " ")}.
              </div>
            ) : (
              <div className="grid gap-2.5">
                {rows.map((row, index) => {
                  const isDeleted = Boolean(row.deleted_at);
                  const isPublished =
                    tab === "news"
                      ? row.publish_status === "published" || row.published === true
                      : row.publish_status !== "draft";
                  const isVisible = row.is_visible !== false;
                  const isSuspended = Boolean(row.is_suspended || row.is_permanent_ban);
                  const isSelected = selectedIds.includes(row.id);

                  return (
                    <div
                      key={row.id}
                      className={`flex flex-col gap-3 rounded-[3px] border bg-surface-card p-4 shadow-[var(--shadow-sm)] transition-colors sm:flex-row sm:items-start sm:justify-between ${
                        isDeleted
                          ? "border-dashed border-danger opacity-70"
                          : "border-line hover:border-line-strong"
                      }`}
                    >
                      <div className="flex gap-3 min-w-0">
                        {canDeleteTab && !isDeleted ? (
                          <input
                            type="checkbox"
                            checked={isSelected}
                            aria-label={`Select ${getRowHeading(row)}`}
                            onChange={(e) =>
                              setSelectedIds((cur) =>
                                e.target.checked
                                  ? [...cur, row.id]
                                  : cur.filter((x) => x !== row.id),
                              )
                            }
                            className="mt-1 h-4 w-4 shrink-0 accent-crimson"
                          />
                        ) : null}
                        {tab === "teams" && typeof row.logo_url === "string" && row.logo_url ? (
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden border border-line bg-night p-1">
                            <img
                              src={row.logo_url}
                              alt={getRowHeading(row)}
                              className="h-full w-full object-contain"
                            />
                          </div>
                        ) : null}
                        {tab === "players" && typeof row.avatar_url === "string" && row.avatar_url ? (
                          <div className="h-11 w-11 shrink-0 overflow-hidden border border-line bg-night">
                            <img
                              src={row.avatar_url}
                              alt={getRowHeading(row)}
                              className="h-full w-full object-cover object-top"
                            />
                          </div>
                        ) : null}
                        <div className="min-w-0 space-y-1 text-xs">
                          <div className="flex flex-wrap items-center gap-2">
                            {REORDERABLE.has(tab) && typeof row.sort_order === "number" ? (
                              <span className="border border-line bg-night px-1.5 py-0.5 font-mono text-[10px] text-brass tabular-nums">
                                #{row.sort_order}
                              </span>
                            ) : null}
                            <span className="font-semibold text-sm text-ivory break-all">
                              {tab === "player_badges"
                                ? `${
                                    relations.players.find((p) => p.id === row.player_id)?.label ??
                                    "Unknown player"
                                  } → ${
                                    relations.badges.find((b) => b.id === row.badge_id)?.label ??
                                    "Unknown badge"
                                  }`
                                : getRowHeading(row)}
                            </span>
                            {tab === "player_badges" && row.is_visible === false ? (
                              <span className="border border-danger bg-danger-bg px-1.5 py-0.5 text-[10px] font-bold uppercase text-danger">
                                Player Hidden
                              </span>
                            ) : null}
                            {tab === "players" && viewerPlayerId && row.id === viewerPlayerId ? (
                              <span className="border border-brand/70 bg-brand-tint px-1.5 py-0.5 text-[10px] font-bold uppercase text-brand-strong">
                                You
                              </span>
                            ) : null}
                            {tab === "players" && typeof row.title === "string" && row.title.trim() ? (() => {
                              const tDef = resolvePlayerTitle(row.title);
                              return tDef ? (
                                <span
                                  className="border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                                  style={{
                                    color: `var(--badge-${tDef.tone}-fg)`,
                                    borderColor: `var(--badge-${tDef.tone}-border)`,
                                    backgroundColor: `var(--badge-${tDef.tone}-bg)`,
                                  }}
                                >
                                  {tDef.label}
                                </span>
                              ) : null;
                            })() : null}
                            {tab === "players" && typeof row.play_role === "string" && row.play_role.trim() ? (
                              <span className="border border-teal/50 bg-success-bg px-1.5 py-0.5 text-[10px] font-bold uppercase text-teal-bright">
                                {String(row.play_role)}
                              </span>
                            ) : null}
                            {tab === "players" && typeof row.primary_game_id === "string" ? (() => {
                              const gOpt = relations.games.find((g) => g.id === row.primary_game_id);
                              const short = gOpt?.data?.short_name;
                              return short ? (
                                <span className="border border-line bg-night px-1.5 py-0.5 text-[10px] font-bold uppercase text-brass">
                                  {String(short)}
                                </span>
                              ) : null;
                            })() : null}
                            {row.status ? <StatusBadge status={String(row.status)} /> : null}
                            {isDeleted ? (
                              <span className="border border-danger bg-danger-bg px-1.5 py-0.5 text-[10px] font-bold uppercase text-danger">
                                Deleted
                              </span>
                            ) : null}
                            {row.is_sensitive === true ? (
                              <span className="inline-flex items-center gap-1 border border-danger bg-danger-bg px-1.5 py-0.5 text-[10px] font-bold uppercase text-danger">
                                <ShieldAlert className="h-3 w-3" /> Sensitive
                              </span>
                            ) : null}
                            {isSuspended ? (
                              <span className="border border-danger bg-danger-bg px-1.5 py-0.5 text-[10px] font-bold uppercase text-danger">
                                {row.is_permanent_ban ? "Permanently Banned" : "Suspended"}
                              </span>
                            ) : null}
                            {row.results_locked === true || row.is_locked === true ? (
                              <span className="inline-flex items-center gap-1 border border-warning/60 bg-warning-bg px-1.5 py-0.5 text-[10px] font-bold uppercase text-warning">
                                <Lock className="h-3 w-3" /> Locked
                              </span>
                            ) : null}
                            {row.checked_in_at ? (
                              <span className="inline-flex items-center gap-1 border border-teal bg-success-bg px-1.5 py-0.5 text-[10px] font-bold uppercase text-teal-bright">
                                <CheckCircle2 className="h-3 w-3" /> Checked In
                              </span>
                            ) : null}
                            {tab === "sponsor_ads" ? (
                              <>
                                <span className="border border-brand/70 bg-brand-tint px-1.5 py-0.5 text-[10px] font-bold uppercase text-brand-strong">
                                  {String(row.label ?? "Sponsored")} · {String(row.placement ?? "marquee")}
                                </span>
                                <span
                                  className={`border px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                    row.is_active === false
                                      ? "border-danger bg-danger-bg text-danger"
                                      : "border-teal/50 bg-success-bg text-teal-bright"
                                  }`}
                                >
                                  {row.is_active === false ? "OFF" : "ON"}
                                </span>
                                <span className="border border-line bg-night px-1.5 py-0.5 font-mono text-[10px] text-ivory tabular-nums">
                                  {Number(row.impressions ?? 0).toLocaleString()} views · {Number(row.clicks ?? 0).toLocaleString()} clicks
                                </span>
                              </>
                            ) : null}
                            {PUBLISHABLE_CMS.has(tab) ? (
                              <span
                                className={`border px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                                  isPublished
                                    ? "border-teal/50 bg-success-bg text-teal-bright"
                                    : "border-line-strong bg-warning-bg text-warning"
                                }`}
                              >
                                {isPublished ? "Published" : "Draft"}
                              </span>
                            ) : null}
                            {PUBLISHABLE_CMS.has(tab) && !isVisible ? (
                              <span className="border border-danger bg-danger-bg px-1.5 py-0.5 text-[10px] font-bold uppercase text-danger">
                                Hidden
                              </span>
                            ) : null}
                          </div>

                          <div className="font-mono text-[11px] text-ivory-muted break-all">
                            {row.location ? `${String(row.location)} · ` : ""}
                            {row.youtube_video_id ? `YT:${String(row.youtube_video_id)} · ` : ""}
                            {tab === "players" && row.handle ? `@${String(row.handle)} · ` : ""}
                            {tab === "players"
                              ? `${Number(row.matches_played ?? 0)} MP · ${Number(row.wins ?? 0)} W · ${Number(row.kills ?? 0)}K/${Number(row.deaths ?? 0)}D · K/D ${formatKdRatio(Number(row.kills ?? 0), Number(row.deaths ?? 0))} · `
                              : ""}
                            {tab === "scores"
                              ? `P#${String(row.placement)} · ${String(row.kills)}K · ${String(row.total_points)} pts · `
                              : ""}
                            {row.created_at ? formatIST(String(row.created_at)) : row.id}
                          </div>

                          {tab === "players" && Array.isArray(row.tags) && row.tags.length > 0 ? (
                            <div className="flex flex-wrap gap-1 pt-0.5">
                              {row.tags.map((t) => (
                                <span
                                  key={String(t)}
                                  className="border border-brand/50 bg-brand-tint px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-brand-strong"
                                >
                                  #{String(t)}
                                </span>
                              ))}
                            </div>
                          ) : null}

                          {tab === "players" && row.suspension_reason ? (
                            <div className="text-danger">
                              Reason: {String(row.suspension_reason)}
                              {row.suspended_until ? ` (until ${formatIST(String(row.suspended_until))})` : ""}
                            </div>
                          ) : null}
                          {tab === "registrations" ? (
                            <div className="text-ivory-muted">
                              Captain: {String(row.captain_ign ?? "")} (
                              {String(row.captain_in_game_id ?? "")})
                            </div>
                          ) : null}
                          {tab === "audit_logs" ? (
                            <div className="text-ivory-muted space-y-0.5">
                              <div>
                                {String(row.entity_type)} · actor {String(row.actor_clerk_id)}{" "}
                                {row.actor_role ? `(${String(row.actor_role)})` : ""} · IP{" "}
                                {String(row.ip_address ?? "—")}
                              </div>
                              {row.summary ? <div className="text-ivory">{String(row.summary)}</div> : null}
                            </div>
                          ) : null}
                          {tab === "contact_messages" ? (
                            <p className="text-ivory/85 pt-1">{String(row.message ?? "")}</p>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5 shrink-0">
                        {isDeleted && canDeleteTab ? (
                          <Button size="sm" variant="teal" onClick={() => void handleRestore(row.id)}>
                            <RotateCcw className="h-3.5 w-3.5" /> Restore
                          </Button>
                        ) : null}

                        {!isDeleted && REORDERABLE.has(tab) && canEditTab ? (
                          <>
                            <Button
                              size="icon"
                              variant="outline"
                              disabled={index === 0}
                              onClick={() => void handleMove(index, -1)}
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="icon"
                              variant="outline"
                              disabled={index === rows.length - 1}
                              onClick={() => void handleMove(index, 1)}
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </Button>
                          </>
                        ) : null}

                        {!isDeleted && PUBLISHABLE_CMS.has(tab) && canPublishTab ? (
                          <>
                            <Button
                              size="icon"
                              variant="outline"
                              title={isVisible ? "Hide" : "Show"}
                              onClick={() =>
                                void handleQuickPatch(
                                  row.id,
                                  { is_visible: !isVisible },
                                  isVisible ? "Item hidden." : "Item set visible.",
                                )
                              }
                            >
                              {isVisible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5 text-danger" />}
                            </Button>
                            <Button
                              size="icon"
                              variant={isPublished ? "outline" : "teal"}
                              title={isPublished ? "Revert to draft" : "Publish live"}
                              onClick={() =>
                                void handleQuickPatch(
                                  row.id,
                                  tab === "news"
                                    ? {
                                        publish_status: isPublished ? "draft" : "published",
                                        published: !isPublished,
                                      }
                                    : { publish_status: isPublished ? "draft" : "published" },
                                  isPublished ? "Moved to draft." : "Published live.",
                                )
                              }
                            >
                              {isPublished ? <FilePenLine className="h-3.5 w-3.5" /> : <FileCheck2 className="h-3.5 w-3.5" />}
                            </Button>
                          </>
                        ) : null}

                        {!isDeleted && tab === "players" && can("players", "view") ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setCardStudioPlayerId(row.id);
                              selectTab("player_cards");
                            }}
                          >
                            <CreditCard className="h-3.5 w-3.5" /> Card
                          </Button>
                        ) : null}

                        {!isDeleted && tab === "players" && can("players", "suspend") ? (
                          isSuspended ? (
                            <Button
                              size="sm"
                              variant="teal"
                              onClick={() => void handleUnsuspend(row.id, getRowHeading(row))}
                            >
                              Unsuspend
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="danger"
                              onClick={() =>
                                setSuspendPlayer({ id: row.id, name: getRowHeading(row) })
                              }
                            >
                              <Ban className="h-3.5 w-3.5" /> Suspend
                            </Button>
                          )
                        ) : null}

                        {!isDeleted && tab === "teams" && can("teams", "edit") ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => void openRosterManager(row.id)}
                          >
                            <Users className="h-3.5 w-3.5" /> Roster
                          </Button>
                        ) : null}

                        {!isDeleted && tab === "tournaments" ? (
                          <>
                            {can("rooms", "manage_rooms") ? (
                              <Button
                                size="sm"
                                variant="teal"
                                onClick={() =>
                                  setRoomTarget({
                                    kind: "tournament",
                                    id: row.id,
                                    label: getRowHeading(row),
                                  })
                                }
                              >
                                <KeyRound className="h-3.5 w-3.5" /> Room
                              </Button>
                            ) : null}
                            {can("tournaments", "add") ? (
                              <Button
                                size="icon"
                                variant="outline"
                                title="Duplicate"
                                onClick={() =>
                                  void handleTournamentAction(
                                    row.id,
                                    { action: "duplicate" },
                                    "Tournament duplicated as draft.",
                                  )
                                }
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </Button>
                            ) : null}
                            {can("tournaments", "edit") ? (
                              <>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    setTActionModal({
                                      kind: "postpone",
                                      id: row.id,
                                      title: getRowHeading(row),
                                    })
                                  }
                                >
                                  Postpone
                                </Button>
                                <Button
                                  size="sm"
                                  variant="danger"
                                  onClick={() =>
                                    setTActionModal({
                                      kind: "cancel",
                                      id: row.id,
                                      title: getRowHeading(row),
                                    })
                                  }
                                >
                                  Cancel
                                </Button>
                              </>
                            ) : null}
                            {can("tournaments", "publish") ? (
                              <Button
                                size="icon"
                                variant="outline"
                                title={row.results_locked ? "Unlock Results" : "Lock Results"}
                                onClick={() =>
                                  void handleTournamentAction(
                                    row.id,
                                    { action: "toggle_lock", locked: !row.results_locked },
                                    row.results_locked ? "Results unlocked." : "Results locked.",
                                  )
                                }
                              >
                                {row.results_locked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                              </Button>
                            ) : null}
                          </>
                        ) : null}

                        {!isDeleted && tab === "registrations" ? (
                          <>
                            {can("registrations", "edit") ? (
                              <>
                                <Button
                                  size="sm"
                                  variant="teal"
                                  onClick={() =>
                                    void handleRegistrationPatch(
                                      row.id,
                                      { status: "approved" },
                                      "Registration approved & email queued.",
                                    )
                                  }
                                >
                                  Approve
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    void handleRegistrationPatch(
                                      row.id,
                                      { status: "waitlisted" },
                                      "Moved to waitlist.",
                                    )
                                  }
                                >
                                  Waitlist
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    void handleRegistrationPatch(
                                      row.id,
                                      { action: "check_in", checked_in: !row.checked_in_at },
                                      row.checked_in_at ? "Check-in cleared." : "Checked in!",
                                    )
                                  }
                                >
                                  {row.checked_in_at ? "Uncheck" : "Check-In"}
                                </Button>
                                <Button
                                  size="sm"
                                  variant="danger"
                                  onClick={() =>
                                    void handleRegistrationPatch(
                                      row.id,
                                      { status: "rejected" },
                                      "Registration rejected & email queued.",
                                    )
                                  }
                                >
                                  Reject
                                </Button>
                              </>
                            ) : null}
                            {can("registrations", "suspend") ? (
                              <Button
                                size="sm"
                                variant="danger"
                                onClick={() =>
                                  void handleRegistrationPatch(
                                    row.id,
                                    { status: "disqualified", review_note: "Disqualified by admin" },
                                    "Registration disqualified.",
                                  )
                                }
                              >
                                DQ
                              </Button>
                            ) : null}
                          </>
                        ) : null}

                        {!isDeleted && tab === "matches" && can("rooms", "manage_rooms") ? (
                          <Button
                            size="sm"
                            variant="teal"
                            onClick={() =>
                              setRoomTarget({
                                kind: "match",
                                id: row.id,
                                label: getRowHeading(row),
                              })
                            }
                          >
                            <KeyRound className="h-3.5 w-3.5" /> Room
                          </Button>
                        ) : null}

                        {!isDeleted && tab === "scores" && can("scores", "edit") ? (
                          <Button
                            size="sm"
                            variant="outline"
                            title="Undo last score change"
                            onClick={() => void handleScoreUndo(row.id)}
                          >
                            <Undo2 className="h-3.5 w-3.5" /> Undo
                          </Button>
                        ) : null}

                        {!isDeleted && canEditTab ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setEditingId(row.id);
                              setEditingUpdatedAt(
                                typeof row.updated_at === "string" ? row.updated_at : null,
                              );
                              setFieldErrors({});
                              setFormDraft(sanitizeRowForEdit(tab, row));
                              window.scrollTo({ top: 0, behavior: "smooth" });
                            }}
                          >
                            Edit
                          </Button>
                        ) : null}

                        {!isDeleted && canDeleteTab ? (
                          <Button
                            size="icon"
                            variant="danger"
                            aria-label={`Soft-delete ${row.id}`}
                            onClick={() => void handleSoftDelete(row.id)}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
        </div>
      </div>

      {/* Always-visible toast so save/error messages are never missed while scrolled */}
      {notice ? (
        <div
          role="status"
          className={`fixed bottom-4 right-4 z-50 flex max-w-md items-start gap-3 rounded-[4px] border px-4 py-3 text-xs shadow-[var(--shadow-lg)] ${
            notice.kind === "ok"
              ? "border-success/50 bg-success-bg text-success"
              : "border-danger/60 bg-danger-bg text-danger"
          }`}
        >
          {notice.kind === "ok" ? (
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          ) : (
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          )}
          <span className="leading-snug">{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="shrink-0 cursor-pointer font-bold"
            aria-label="Dismiss notification"
          >
            ✕
          </button>
        </div>
      ) : null}
    </div>
  );
}
