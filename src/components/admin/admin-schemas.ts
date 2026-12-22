import type { ImageCropPreset } from "@/lib/image-crop";

export type FieldKind =
  | "text"
  | "textarea"
  | "markdown"
  | "number"
  | "datetime"
  | "boolean"
  | "select"
  | "relation"
  | "image"
  | "youtube"
  | "tags"
  | "modes"
  | "json";

export type RelationKey =
  | "games"
  | "seasons"
  | "tournaments"
  | "teams"
  | "matches"
  | "points_rules"
  | "players";

export interface FieldDef {
  name: string;
  label: string;
  kind: FieldKind;
  required?: boolean;
  nullable?: boolean;
  placeholder?: string;
  help?: string;
  options?: Array<{ value: string; label: string }>;
  relation?: RelationKey;
  defaultValue?: unknown;
  fullWidth?: boolean;
  imageSpec?: ImageCropPreset;
}

const PUBLISH_OPTIONS = [
  { value: "draft", label: "Draft (hidden until published)" },
  { value: "published", label: "Published (live)" },
];

export const ADMIN_FIELD_SCHEMAS: Record<string, FieldDef[]> = {
  home_banners: [
    { name: "eyebrow", label: "Eyebrow Tag", kind: "text", placeholder: "HYDERABAD · FLAGSHIP OPEN" },
    { name: "headline", label: "Headline", kind: "text", required: true, placeholder: "Rule Your Night Esports Arena", fullWidth: true },
    { name: "subheadline", label: "Subheadline", kind: "textarea", placeholder: "Short tagline shown under the headline.", fullWidth: true },
    { name: "image_url", label: "Banner Artwork URL", kind: "image", required: true, placeholder: "/img/banner.jpg", imageSpec: "hero_banner", fullWidth: true },
    { name: "cta_label", label: "Primary Button Label", kind: "text", defaultValue: "Register now" },
    { name: "cta_url", label: "Primary Button Link", kind: "text", defaultValue: "/tournaments", placeholder: "/tournaments" },
    { name: "secondary_cta_label", label: "Secondary Button Label", kind: "text", nullable: true, placeholder: "View Brackets" },
    { name: "secondary_cta_url", label: "Secondary Button Link", kind: "text", nullable: true, placeholder: "/brackets" },
    { name: "link_url", label: "Optional Card Link", kind: "text", nullable: true, placeholder: "/tournaments" },
    { name: "sort_order", label: "Display Order", kind: "number", defaultValue: 1 },
    { name: "publish_status", label: "Status", kind: "select", options: PUBLISH_OPTIONS, defaultValue: "draft" },
    { name: "is_visible", label: "Visible on site", kind: "boolean", defaultValue: true },
  ],
  home_sections: [
    {
      name: "section_key",
      label: "Section Key",
      kind: "select",
      required: true,
      options: [
        "hero",
        "countdown",
        "partners",
        "standings",
        "results",
        "series",
        "games",
        "media",
        "news",
        "social",
        "gallery",
        "how_to_join",
        "contact",
      ].map((k) => ({ value: k, label: k })),
      defaultValue: "partners",
    },
    { name: "eyebrow", label: "Eyebrow Label", kind: "text", placeholder: "FLAGSHIP OPEN" },
    { name: "title", label: "Section Heading", kind: "text", required: true, fullWidth: true },
    { name: "subtitle", label: "Subtitle", kind: "textarea", fullWidth: true },
    { name: "cta_label", label: "CTA Label", kind: "text", nullable: true },
    { name: "cta_href", label: "CTA Link", kind: "text", nullable: true, placeholder: "/teams" },
    { name: "sort_order", label: "Display Order", kind: "number", defaultValue: 1 },
    { name: "publish_status", label: "Status", kind: "select", options: PUBLISH_OPTIONS, defaultValue: "published" },
    { name: "is_visible", label: "Visible on Home", kind: "boolean", defaultValue: true },
    { name: "config", label: "Extra Config (JSON)", kind: "json", defaultValue: {}, fullWidth: true },
  ],
  seasons: [
    { name: "slug", label: "Slug", kind: "text", required: true, placeholder: "golconda-masters-2027" },
    { name: "name", label: "Split / Season Name", kind: "text", required: true, placeholder: "Golconda Masters" },
    { name: "description", label: "Description", kind: "textarea", fullWidth: true },
    { name: "start_date", label: "Start Date", kind: "datetime", nullable: true },
    { name: "end_date", label: "End Date", kind: "datetime", nullable: true },
    { name: "sort_order", label: "Display Order", kind: "number", defaultValue: 1 },
    { name: "is_active", label: "Active Season", kind: "boolean", defaultValue: false },
    { name: "publish_status", label: "Status", kind: "select", options: PUBLISH_OPTIONS, defaultValue: "draft" },
    { name: "is_visible", label: "Visible on site", kind: "boolean", defaultValue: true },
  ],
  partners: [
    { name: "name", label: "Organization / Sponsor Name", kind: "text", required: true },
    {
      name: "kind",
      label: "Type",
      kind: "select",
      options: [
        { value: "partner_team", label: "Partner Team" },
        { value: "sponsor", label: "Sponsor" },
      ],
      defaultValue: "partner_team",
    },
    { name: "badge_text", label: "Short Tag / Monogram", kind: "text", placeholder: "DRN" },
    { name: "team_id", label: "Linked Team (Optional)", kind: "relation", relation: "teams", nullable: true },
    { name: "logo_url", label: "Logo Image", kind: "image", nullable: true, imageSpec: "square_logo", fullWidth: true },
    { name: "link_url", label: "Click Link", kind: "text", nullable: true, placeholder: "/teams/deccan-ronin" },
    { name: "sort_order", label: "Display Order", kind: "number", defaultValue: 10 },
    { name: "publish_status", label: "Status", kind: "select", options: PUBLISH_OPTIONS, defaultValue: "draft" },
    { name: "is_visible", label: "Visible on site", kind: "boolean", defaultValue: true },
  ],
  sponsor_ads: [
    { name: "title", label: "Sponsor / Ad Title", kind: "text", required: true, placeholder: "Partner Headset Drop" },
    {
      name: "label",
      label: "Disclosure Label",
      kind: "select",
      options: [
        { value: "Sponsored", label: "Sponsored" },
        { value: "Ad", label: "Ad" },
      ],
      defaultValue: "Sponsored",
    },
    {
      name: "placement",
      label: "Placement",
      kind: "select",
      options: [
        { value: "marquee", label: "Top Scrolling Marquee (slim 32px bar)" },
        { value: "banner", label: "Rotating Top Banner Row (1600×200)" },
      ],
      defaultValue: "marquee",
    },
    { name: "cta_text", label: "Button / Link Text", kind: "text", defaultValue: "Learn more", placeholder: "Shop now" },
    { name: "copy_text", label: "Short Promo Copy", kind: "text", placeholder: "Up to 20% off gaming gear for Hyderabad squads", fullWidth: true },
    { name: "link_url", label: "Destination Link (HTTPS only)", kind: "text", required: true, placeholder: "https://example.com", help: "Must begin with https://. Opens in a new tab with rel=\"noopener noreferrer sponsored\".", fullWidth: true },
    { name: "image_url", label: "Optional Banner / Logo Image", kind: "image", nullable: true, imageSpec: "ad_banner", help: "Use 1600×200 (8:1) for rotating banner rows or compact 256×96 logos for marquee items.", fullWidth: true },
    { name: "starts_at", label: "Start Date (optional)", kind: "datetime", nullable: true },
    { name: "ends_at", label: "End Date (optional)", kind: "datetime", nullable: true },
    { name: "sort_order", label: "Display Order", kind: "number", defaultValue: 1 },
    { name: "is_active", label: "Active (ON / OFF)", kind: "boolean", defaultValue: true },
  ],
  season_standings: [
    { name: "season_id", label: "Season", kind: "relation", relation: "seasons", nullable: true },
    { name: "game_id", label: "Game", kind: "relation", relation: "games", nullable: true },
    { name: "series_name", label: "Event / Cup Name", kind: "text", required: true, defaultValue: "Charminar Crown" },
    { name: "team_id", label: "Linked Team (Optional)", kind: "relation", relation: "teams", nullable: true },
    { name: "team_name", label: "Team Display Name", kind: "text", required: true },
    { name: "team_tag", label: "Team Tag", kind: "text", placeholder: "DRN" },
    { name: "season_points", label: "Season Points", kind: "number", defaultValue: 0 },
    { name: "matches_played", label: "Matches Played", kind: "number", defaultValue: 0 },
    { name: "wins", label: "Wins", kind: "number", defaultValue: 0 },
    { name: "kills", label: "Kills", kind: "number", defaultValue: 0 },
    { name: "sort_order", label: "Display Order", kind: "number", defaultValue: 1 },
    { name: "publish_status", label: "Status", kind: "select", options: PUBLISH_OPTIONS, defaultValue: "draft" },
    { name: "is_visible", label: "Visible on site", kind: "boolean", defaultValue: true },
  ],
  media_videos: [
    { name: "title", label: "Video Title", kind: "text", required: true, fullWidth: true },
    { name: "youtube_url", label: "YouTube URL (HTTPS only)", kind: "youtube", required: true, placeholder: "https://www.youtube.com/watch?v=...", fullWidth: true },
    { name: "description", label: "Description", kind: "textarea", fullWidth: true },
    {
      name: "category",
      label: "Category",
      kind: "select",
      options: ["Highlights", "Popular", "VOD", "Interview", "Teaser"].map((c) => ({ value: c, label: c })),
      defaultValue: "Highlights",
    },
    { name: "game_id", label: "Game", kind: "relation", relation: "games", nullable: true },
    { name: "tournament_id", label: "Tournament", kind: "relation", relation: "tournaments", nullable: true },
    { name: "sort_order", label: "Display Order", kind: "number", defaultValue: 10 },
    { name: "publish_status", label: "Status", kind: "select", options: PUBLISH_OPTIONS, defaultValue: "draft" },
    { name: "is_visible", label: "Visible on site", kind: "boolean", defaultValue: true },
  ],
  social_links: [
    {
      name: "platform",
      label: "Platform",
      kind: "select",
      options: ["youtube", "instagram", "x", "discord", "twitch", "facebook", "whatsapp"].map((p) => ({ value: p, label: p })),
      defaultValue: "youtube",
    },
    { name: "label", label: "Display Label", kind: "text", required: true, placeholder: "YouTube" },
    { name: "handle", label: "Handle", kind: "text", placeholder: "@CharminarArena" },
    { name: "url", label: "Profile URL", kind: "text", required: true, placeholder: "https://youtube.com/@..." },
    { name: "sort_order", label: "Display Order", kind: "number", defaultValue: 1 },
    { name: "publish_status", label: "Status", kind: "select", options: PUBLISH_OPTIONS, defaultValue: "published" },
    { name: "is_visible", label: "Visible on site", kind: "boolean", defaultValue: true },
  ],
  social_posts: [
    { name: "platform", label: "Platform", kind: "text", required: true, defaultValue: "instagram" },
    { name: "author_handle", label: "Author Handle", kind: "text", required: true, defaultValue: "@charminararena" },
    { name: "caption", label: "Post Caption", kind: "textarea", required: true, fullWidth: true },
    { name: "post_url", label: "Original Post URL", kind: "text", required: true, placeholder: "https://instagram.com/p/..." },
    { name: "image_url", label: "Preview Image", kind: "image", nullable: true, imageSpec: "hero_banner", fullWidth: true },
    { name: "sort_order", label: "Display Order", kind: "number", defaultValue: 1 },
    { name: "publish_status", label: "Status", kind: "select", options: PUBLISH_OPTIONS, defaultValue: "draft" },
    { name: "is_visible", label: "Visible on site", kind: "boolean", defaultValue: true },
  ],
  site_navigation: [
    {
      name: "location",
      label: "Menu Location",
      kind: "select",
      options: [
        { value: "header", label: "Top Header" },
        { value: "footer_arena", label: "Footer — Arena Column" },
        { value: "footer_legal", label: "Footer — Legal Column" },
      ],
      defaultValue: "header",
    },
    { name: "label", label: "Link Label", kind: "text", required: true, placeholder: "Tournaments" },
    { name: "href", label: "Link Path or URL", kind: "text", required: true, placeholder: "/tournaments" },
    { name: "sort_order", label: "Display Order", kind: "number", defaultValue: 10 },
    { name: "publish_status", label: "Status", kind: "select", options: PUBLISH_OPTIONS, defaultValue: "published" },
    { name: "is_visible", label: "Visible", kind: "boolean", defaultValue: true },
  ],
  legal_pages: [
    { name: "slug", label: "URL Slug", kind: "text", required: true, placeholder: "privacy, terms, cookies, or rules-of-conduct", help: "Core slugs (privacy, terms, cookies) live at /<slug>. Any new slug renders automatically at /legal/<slug>." },
    { name: "title", label: "Page Title", kind: "text", required: true },
    { name: "subtitle", label: "Subtitle", kind: "text", fullWidth: true },
    { name: "effective_date", label: "Effective Date", kind: "text", defaultValue: "2026-12-01" },
    { name: "body_md", label: "Document Content (Markdown)", kind: "markdown", required: true, fullWidth: true, help: "Use ## or ### headings to generate an automatic Table of Contents." },
    { name: "sort_order", label: "Tab Order", kind: "number", defaultValue: 10 },
    { name: "publish_status", label: "Status", kind: "select", options: PUBLISH_OPTIONS, defaultValue: "published" },
    { name: "is_visible", label: "Visible", kind: "boolean", defaultValue: true },
  ],
  news: [
    { name: "slug", label: "Slug", kind: "text", required: true, placeholder: "deccan-vanguard-update" },
    { name: "title", label: "Headline", kind: "text", required: true, fullWidth: true },
    { name: "category", label: "Category", kind: "text", defaultValue: "Announcement" },
    { name: "author_name", label: "Author", kind: "text", defaultValue: "Charminar Arena Desk" },
    { name: "excerpt", label: "Excerpt", kind: "textarea", fullWidth: true },
    { name: "cover_url", label: "Cover Image", kind: "image", nullable: true, imageSpec: "news_cover", fullWidth: true },
    { name: "body_md", label: "Article Body (Markdown)", kind: "markdown", required: true, fullWidth: true },
    { name: "related_tags", label: "Tags (comma-separated)", kind: "tags", defaultValue: [] },
    { name: "sort_order", label: "Display Order", kind: "number", defaultValue: 10 },
    { name: "publish_status", label: "Status", kind: "select", options: PUBLISH_OPTIONS, defaultValue: "draft" },
    { name: "is_featured", label: "Featured Story", kind: "boolean", defaultValue: false },
    { name: "is_visible", label: "Visible", kind: "boolean", defaultValue: true },
  ],
  gallery: [
    { name: "album_slug", label: "Album Slug", kind: "text", required: true, defaultValue: "deccan-vanguard" },
    { name: "album_title", label: "Album Title", kind: "text", required: true, defaultValue: "Deccan Vanguard" },
    { name: "title", label: "Title", kind: "text", required: true },
    { name: "alt_text", label: "Alt Text (accessibility)", kind: "text", required: true },
    { name: "caption", label: "Caption", kind: "textarea", fullWidth: true },
    { name: "image_url", label: "Image", kind: "image", required: true, imageSpec: "gallery_photo", fullWidth: true },
    { name: "tournament_id", label: "Tournament (Optional)", kind: "relation", relation: "tournaments", nullable: true },
    { name: "sort_order", label: "Display Order", kind: "number", defaultValue: 10 },
  ],
  page_content: [
    { name: "page_key", label: "Page Key", kind: "text", required: true, placeholder: "home or contact" },
    { name: "title", label: "Title", kind: "text", required: true },
    { name: "subtitle", label: "Subtitle", kind: "text", fullWidth: true },
    { name: "body", label: "Body Data (JSON)", kind: "json", defaultValue: {}, fullWidth: true },
  ],
  tournaments: [
    { name: "slug", label: "Slug", kind: "text", required: true, placeholder: "charminar-crown-bgmi" },
    { name: "title", label: "Tournament Title", kind: "text", required: true, fullWidth: true },
    { name: "game_id", label: "Game", kind: "relation", relation: "games", required: true },
    { name: "season_id", label: "Split / Season", kind: "relation", relation: "seasons", nullable: true },
    { name: "series_name", label: "Event / Cup Name", kind: "text", placeholder: "Charminar Crown" },
    { name: "stage_label", label: "Stage Label", kind: "text", defaultValue: "Qualifiers" },
    {
      name: "mode",
      label: "Mode",
      kind: "select",
      options: ["solo", "duo", "squad"].map((m) => ({ value: m, label: m.toUpperCase() })),
      defaultValue: "squad",
    },
    {
      name: "status",
      label: "Status",
      kind: "select",
      options: ["draft", "registration_open", "closed", "live", "completed", "cancelled"].map((s) => ({
        value: s,
        label: s.replaceAll("_", " "),
      })),
      defaultValue: "draft",
    },
    {
      name: "format",
      label: "Format",
      kind: "select",
      options: ["battle_royale", "single_elimination", "hybrid"].map((f) => ({
        value: f,
        label: f.replaceAll("_", " "),
      })),
      defaultValue: "battle_royale",
    },
    { name: "prize_pool_text", label: "Prize Pool", kind: "text", defaultValue: "₹10,000" },
    { name: "entry_fee", label: "Entry Fee (₹)", kind: "number", defaultValue: 0 },
    { name: "max_slots", label: "Max Slots", kind: "number", defaultValue: 16 },
    {
      name: "venue_type",
      label: "Venue Type",
      kind: "select",
      options: ["online", "lan", "hybrid"].map((v) => ({ value: v, label: v.toUpperCase() })),
      defaultValue: "online",
    },
    { name: "venue_area", label: "Venue Area", kind: "text", required: true, defaultValue: "Hyderabad (Online)" },
    { name: "starts_at", label: "Starts At (IST / ISO)", kind: "datetime", required: true },
    { name: "registration_closes_at", label: "Registration Closes At", kind: "datetime", nullable: true },
    { name: "points_rule_id", label: "Points Rule", kind: "relation", relation: "points_rules", nullable: true },
    { name: "banner_url", label: "Banner Image", kind: "image", nullable: true, imageSpec: "tournament_banner", fullWidth: true },
    { name: "description", label: "Description", kind: "textarea", fullWidth: true },
    { name: "rules_md", label: "Rules (Markdown)", kind: "markdown", fullWidth: true },
    { name: "eligibility_md", label: "Eligibility (Markdown)", kind: "markdown", fullWidth: true },
    { name: "sort_order", label: "Display Order", kind: "number", defaultValue: 10 },
    { name: "is_featured", label: "Featured Tournament", kind: "boolean", defaultValue: false },
    { name: "waitlist_enabled", label: "Enable Waitlist When Full", kind: "boolean", defaultValue: true },
    { name: "is_hidden", label: "Hide from Public Lists", kind: "boolean", defaultValue: false },
    { name: "results_locked", label: "Lock Results", kind: "boolean", defaultValue: false },
    { name: "results_published", label: "Publish Results", kind: "boolean", defaultValue: true },
  ],
  matches: [
    { name: "tournament_id", label: "Tournament", kind: "relation", relation: "tournaments", required: true },
    { name: "title", label: "Match Title", kind: "text", required: true, placeholder: "Lobby Alpha — Match 1" },
    { name: "stage", label: "Stage", kind: "text", defaultValue: "Finals" },
    { name: "map_name", label: "Map", kind: "text", nullable: true, placeholder: "Erangel" },
    { name: "round_number", label: "Round #", kind: "number", defaultValue: 1 },
    { name: "match_number", label: "Match #", kind: "number", defaultValue: 1 },
    {
      name: "mode",
      label: "Mode",
      kind: "select",
      options: ["solo", "duo", "squad"].map((m) => ({ value: m, label: m.toUpperCase() })),
      defaultValue: "squad",
    },
    {
      name: "status",
      label: "Status",
      kind: "select",
      options: ["scheduled", "live", "completed", "cancelled"].map((s) => ({ value: s, label: s })),
      defaultValue: "scheduled",
    },
    { name: "starts_at", label: "Start Time", kind: "datetime", required: true },
    { name: "team_a_id", label: "Team A (Bracket)", kind: "relation", relation: "teams", nullable: true },
    { name: "team_b_id", label: "Team B (Bracket)", kind: "relation", relation: "teams", nullable: true },
    { name: "team_a_score", label: "Team A Score", kind: "number", nullable: true },
    { name: "team_b_score", label: "Team B Score", kind: "number", nullable: true },
    { name: "winner_team_id", label: "Winner Team", kind: "relation", relation: "teams", nullable: true },
    { name: "results_locked", label: "Lock Results", kind: "boolean", defaultValue: false },
    { name: "results_published", label: "Publish Results", kind: "boolean", defaultValue: true },
  ],
  scores: [
    { name: "tournament_id", label: "Tournament", kind: "relation", relation: "tournaments", required: true },
    { name: "match_id", label: "Match", kind: "relation", relation: "matches", required: true },
    { name: "team_id", label: "Team", kind: "relation", relation: "teams", required: true },
    { name: "placement", label: "Placement (#)", kind: "number", required: true, defaultValue: 1 },
    { name: "kills", label: "Kills", kind: "number", required: true, defaultValue: 0 },
    { name: "bonus_points", label: "Bonus Points", kind: "number", defaultValue: 0 },
    { name: "penalty_points", label: "Penalty Points", kind: "number", defaultValue: 0 },
    { name: "adjustment_reason", label: "Adjustment Reason", kind: "text", nullable: true, placeholder: "Required when adjusting points" },
    { name: "notes", label: "Notes", kind: "text", nullable: true },
    { name: "is_locked", label: "Lock Score", kind: "boolean", defaultValue: false },
    { name: "is_published", label: "Published", kind: "boolean", defaultValue: true },
  ],
  points_rules: [
    { name: "name", label: "Rule Name", kind: "text", required: true },
    { name: "game_id", label: "Game (Optional)", kind: "relation", relation: "games", nullable: true },
    { name: "kill_points", label: "Points per Kill", kind: "number", defaultValue: 1 },
    { name: "is_default", label: "Default Rule", kind: "boolean", defaultValue: false },
    {
      name: "placement_points",
      label: "Placement Points Map (JSON)",
      kind: "json",
      defaultValue: { "1": 10, "2": 6, "3": 5, "4": 4, "5": 3, "6": 2, "7": 1, "8": 1 },
      fullWidth: true,
    },
    {
      name: "tie_break_order",
      label: "Tie-Break Order (JSON array)",
      kind: "json",
      defaultValue: ["total_points", "wins", "placement_points", "kills", "best_placement"],
      fullWidth: true,
    },
  ],
  games: [
    { name: "slug", label: "Slug", kind: "text", required: true },
    { name: "name", label: "Game Name", kind: "text", required: true },
    { name: "short_name", label: "Short Name", kind: "text", required: true },
    { name: "minaret_index", label: "Arch Slot Index (0–3)", kind: "number", defaultValue: 0 },
    { name: "accent_color", label: "Accent Color (hex)", kind: "text", defaultValue: "#12A594" },
    { name: "modes", label: "Supported Modes", kind: "modes", defaultValue: ["solo", "duo", "squad"] },
    { name: "icon_url", label: "Game Card Artwork (16:9)", kind: "image", nullable: true, placeholder: "/img/g1.png", imageSpec: "game_character", help: "Replaces the artwork shown on game cards and fallback banners.", fullWidth: true },
    { name: "description", label: "Description", kind: "textarea", fullWidth: true },
    { name: "sort_order", label: "Display Order", kind: "number", defaultValue: 5 },
    { name: "active", label: "Active", kind: "boolean", defaultValue: true },
  ],
  teams: [
    { name: "slug", label: "Slug", kind: "text", required: true },
    { name: "name", label: "Team Name", kind: "text", required: true },
    { name: "tag", label: "Tag (2–8 chars)", kind: "text", required: true },
    { name: "captain_player_id", label: "Captain", kind: "relation", relation: "players", nullable: true },
    { name: "primary_game_id", label: "Primary Game", kind: "relation", relation: "games", nullable: true },
    { name: "region", label: "Region", kind: "text", defaultValue: "Hyderabad" },
    { name: "logo_url", label: "Team Logo", kind: "image", nullable: true, imageSpec: "square_logo", fullWidth: true },
    { name: "bio", label: "Bio", kind: "textarea", fullWidth: true },
    { name: "is_suspended", label: "Suspended", kind: "boolean", defaultValue: false },
    { name: "suspended_until", label: "Suspended Until", kind: "datetime", nullable: true },
    { name: "suspension_reason", label: "Suspension Reason", kind: "text", nullable: true },
  ],
  players: [
    { name: "handle", label: "Handle", kind: "text", required: true, placeholder: "deccan-ace" },
    { name: "display_name", label: "Display Name", kind: "text", required: true },
    { name: "email_private", label: "Private Email", kind: "text", nullable: true },
    { name: "phone_private", label: "Private Phone", kind: "text", nullable: true },
    { name: "primary_game_id", label: "Primary Game", kind: "relation", relation: "games", nullable: true },
    { name: "avatar_url", label: "Avatar Image", kind: "image", nullable: true, imageSpec: "avatar", fullWidth: true },
    { name: "bio", label: "Bio", kind: "textarea", fullWidth: true },
    { name: "is_minor", label: "Under 18 (Minor)", kind: "boolean", defaultValue: false },
    { name: "guardian_consent", label: "Guardian Consent Given", kind: "boolean", defaultValue: false },
    { name: "guardian_name", label: "Guardian Name", kind: "text", nullable: true },
  ],
};

export function buildDefaultRecord(tab: string): Record<string, unknown> {
  const fields = ADMIN_FIELD_SCHEMAS[tab] ?? [];
  const obj: Record<string, unknown> = {};
  for (const f of fields) {
    if (f.defaultValue !== undefined) {
      obj[f.name] = f.defaultValue;
    } else if (f.kind === "boolean") {
      obj[f.name] = false;
    } else if (f.kind === "number") {
      obj[f.name] = f.nullable ? null : 0;
    } else if (f.kind === "datetime") {
      obj[f.name] = f.nullable ? null : new Date(Date.now() + 7 * 86400000).toISOString();
    } else if (f.kind === "tags") {
      obj[f.name] = [];
    } else if (f.kind === "modes") {
      obj[f.name] = ["squad"];
    } else if (f.kind === "json") {
      obj[f.name] = {};
    } else {
      obj[f.name] = f.nullable ? null : "";
    }
  }
  return obj;
}
