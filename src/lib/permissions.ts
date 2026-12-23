export type PermissionArea =
  | "players"
  | "teams"
  | "tournaments"
  | "registrations"
  | "matches"
  | "scores"
  | "rooms"
  | "emails"
  | "content"
  | "reports"
  | "export"
  | "settings"
  | "contact_messages";

export type PermissionAction =
  | "view"
  | "add"
  | "edit"
  | "delete"
  | "suspend"
  | "publish"
  | "manage_rooms"
  | "send_emails"
  | "export";

export type PermissionMatrix = Partial<Record<PermissionArea, Partial<Record<PermissionAction, boolean>>>>;

export interface StaffPermissionsConfig {
  clerk_user_id: string;
  is_active: boolean;
  expires_at: string | null;
  permissions: PermissionMatrix;
  allowed_tournament_ids: string[] | null;
  allowed_game_ids: string[] | null;
  notes: string;
  updated_by_clerk_id: string | null;
  updated_at: string | null;
}

export interface PermissionAreaMeta {
  area: PermissionArea;
  label: string;
  description: string;
  actions: PermissionAction[];
}

export const ALL_PERMISSION_ACTIONS: PermissionAction[] = [
  "view",
  "add",
  "edit",
  "delete",
  "suspend",
  "publish",
  "manage_rooms",
  "send_emails",
  "export",
];

export const PERMISSION_ACTION_LABELS: Record<PermissionAction, string> = {
  view: "View",
  add: "Add",
  edit: "Edit",
  delete: "Delete",
  suspend: "Suspend",
  publish: "Publish",
  manage_rooms: "Rooms",
  send_emails: "Emails",
  export: "Export",
};

export const PERMISSION_AREA_CATALOG: PermissionAreaMeta[] = [
  {
    area: "players",
    label: "Players",
    description: "View, add, edit, remove, and suspend/ban players.",
    actions: ["view", "add", "edit", "delete", "suspend", "export"],
  },
  {
    area: "teams",
    label: "Teams",
    description: "Manage teams, captains, rosters, merges, and team suspensions.",
    actions: ["view", "add", "edit", "delete", "suspend"],
  },
  {
    area: "tournaments",
    label: "Tournaments",
    description: "Create, duplicate, edit, publish/hide, cancel, or postpone tournaments.",
    actions: ["view", "add", "edit", "delete", "publish"],
  },
  {
    area: "registrations",
    label: "Registrations",
    description: "Approve, reject, waitlist, check in, replace players, or disqualify squads.",
    actions: ["view", "edit", "delete", "suspend", "export"],
  },
  {
    area: "matches",
    label: "Matches & Brackets",
    description: "Schedule matches, generate brackets, lock or publish match results.",
    actions: ["view", "add", "edit", "delete", "publish"],
  },
  {
    area: "scores",
    label: "Scores & Leaderboards",
    description: "Enter/correct scores, adjust points with reason, undo, and publish standings.",
    actions: ["view", "add", "edit", "delete", "publish", "export"],
  },
  {
    area: "rooms",
    label: "Room ID & Password",
    description: "View, set, schedule, update, and release encrypted room details.",
    actions: ["view", "manage_rooms"],
  },
  {
    area: "emails",
    label: "Emails & Announcements",
    description: "View email queue/logs, resend failed emails, and send player announcements.",
    actions: ["view", "send_emails"],
  },
  {
    area: "content",
    label: "Site Content & CMS",
    description: "Hero banners, sections, news, gallery, videos, sponsors, menus, legal pages, games, seasons.",
    actions: ["view", "add", "edit", "delete", "publish"],
  },
  {
    area: "contact_messages",
    label: "Contact Inbox",
    description: "Read, reply status updates, and archive contact form inquiries.",
    actions: ["view", "edit", "delete"],
  },
  {
    area: "reports",
    label: "Reports",
    description: "View summary reports and operational dashboards.",
    actions: ["view"],
  },
  {
    area: "export",
    label: "CSV Exports",
    description: "Export players, registrations, and match results as CSV.",
    actions: ["export"],
  },
  {
    area: "settings",
    label: "Site Feature Settings",
    description: "Hide/show non-security site pages and sections. (Security settings stay Super Admin only.)",
    actions: ["view", "edit"],
  },
];

/** Default conservative permissions for a newly created sub-admin (least privilege). */
export function buildDefaultSubAdminPermissions(): PermissionMatrix {
  return {
    tournaments: { view: true },
    registrations: { view: true },
    matches: { view: true },
    scores: { view: true },
    content: { view: true },
    reports: { view: true },
  };
}

/**
 * Full-access matrix returned to Super Admins in the UI so both roles use one consistent schema.
 */
export function buildFullPermissionsMatrix(): PermissionMatrix {
  const matrix: PermissionMatrix = {};
  for (const meta of PERMISSION_AREA_CATALOG) {
    matrix[meta.area] = {};
    for (const action of meta.actions) {
      matrix[meta.area]![action] = true;
    }
  }
  return matrix;
}

/** Maps an admin DB table resource name to its RBAC permission area. */
export function resourceToPermissionArea(resource: string): PermissionArea | null {
  switch (resource) {
    case "players":
    case "trophies":
    case "badges":
    case "player_badges":
      return "players";
    case "teams":
    case "team_members":
      return "teams";
    case "tournaments":
      return "tournaments";
    case "registrations":
      return "registrations";
    case "matches":
      return "matches";
    case "scores":
    case "points_rules":
    case "season_standings":
      return "scores";
    case "contact_messages":
      return "contact_messages";
    case "games":
    case "seasons":
    case "home_banners":
    case "home_sections":
    case "partners":
    case "sponsor_ads":
    case "media_videos":
    case "social_links":
    case "social_posts":
    case "site_navigation":
    case "legal_pages":
    case "news":
    case "gallery":
    case "page_content":
      return "content";
    default:
      return null;
  }
}

/** Super-Admin-only tables that sub-admins may NEVER read or mutate via generic routes. */
export const SUPER_ADMIN_ONLY_RESOURCES = new Set([
  "audit_logs",
  "deletion_requests",
  "staff_permissions",
]);

/** Sanitizes untrusted JSON into a clean boolean-only permission matrix matching the catalog. */
export function sanitizePermissionMatrix(input: unknown): PermissionMatrix {
  const out: PermissionMatrix = {};
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return out;
  }
  const src = input as Record<string, unknown>;
  for (const meta of PERMISSION_AREA_CATALOG) {
    const rawArea = src[meta.area];
    if (!rawArea || typeof rawArea !== "object" || Array.isArray(rawArea)) continue;
    const areaObj = rawArea as Record<string, unknown>;
    const cleaned: Partial<Record<PermissionAction, boolean>> = {};
    for (const action of meta.actions) {
      if (typeof areaObj[action] === "boolean") {
        cleaned[action] = areaObj[action] as boolean;
      }
    }
    if (Object.keys(cleaned).length > 0) {
      out[meta.area] = cleaned;
    }
  }
  return out;
}

/** Returns true if a sub-admin config is active and NOT expired right now. */
export function isStaffConfigCurrentlyActive(
  config: Pick<StaffPermissionsConfig, "is_active" | "expires_at"> | null | undefined,
  now = new Date(),
): boolean {
  if (!config) return false;
  if (!config.is_active) return false;
  if (config.expires_at) {
    const exp = new Date(config.expires_at);
    if (!Number.isNaN(exp.getTime()) && exp.getTime() <= now.getTime()) {
      return false;
    }
  }
  return true;
}

/** Checks area/action and optional tournament/game scope on a resolved permission config. */
export function evaluateSubAdminPermission(params: {
  config: StaffPermissionsConfig | null | undefined;
  area: PermissionArea;
  action: PermissionAction;
  tournamentId?: string | null;
  gameId?: string | null;
  now?: Date;
}): { allowed: boolean; reason?: string } {
  const { config, area, action, tournamentId, gameId, now } = params;
  if (!config) {
    return {
      allowed: false,
      reason: "Your sub-admin permissions have not been configured yet. Ask a Super Admin to enable access.",
    };
  }
  if (!config.is_active) {
    return {
      allowed: false,
      reason: "Your sub-admin account is currently switched off.",
    };
  }
  if (config.expires_at) {
    const exp = new Date(config.expires_at);
    if (!Number.isNaN(exp.getTime()) && exp.getTime() <= (now ?? new Date()).getTime()) {
      return {
        allowed: false,
        reason: "Your sub-admin access has expired.",
      };
    }
  }

  const areaPerms = config.permissions?.[area];
  if (!areaPerms || areaPerms[action] !== true) {
    return {
      allowed: false,
      reason: `You do not have '${action}' permission for '${area}'.`,
    };
  }

  if (
    tournamentId &&
    Array.isArray(config.allowed_tournament_ids) &&
    config.allowed_tournament_ids.length > 0 &&
    !config.allowed_tournament_ids.includes(tournamentId)
  ) {
    return {
      allowed: false,
      reason: "You are not allowed to manage this tournament.",
    };
  }

  if (
    gameId &&
    Array.isArray(config.allowed_game_ids) &&
    config.allowed_game_ids.length > 0 &&
    !config.allowed_game_ids.includes(gameId)
  ) {
    return {
      allowed: false,
      reason: "You are not allowed to manage this game.",
    };
  }

  return { allowed: true };
}
