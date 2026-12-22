import fs from "fs";
import path from "path";

const dir = path.resolve(process.cwd(), "supabase/migrations");
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();

if (files.length === 0) {
  console.error("No SQL migration files found.");
  process.exit(1);
}

const initSql = fs.readFileSync(path.join(dir, "0001_init.sql"), "utf8");
const portalSql = fs.existsSync(path.join(dir, "0003_esports_portal.sql"))
  ? fs.readFileSync(path.join(dir, "0003_esports_portal.sql"), "utf8")
  : "";
const rbacSql = fs.existsSync(path.join(dir, "0005_admin_rbac_rooms_email_audit.sql"))
  ? fs.readFileSync(path.join(dir, "0005_admin_rbac_rooms_email_audit.sql"), "utf8")
  : "";

const requiredTables = [
  "games",
  "players",
  "teams",
  "team_members",
  "points_rules",
  "tournaments",
  "registrations",
  "registration_players",
  "matches",
  "match_room_secrets",
  "scores",
  "news",
  "gallery",
  "page_content",
  "contact_messages",
  "audit_logs",
  "deletion_requests",
  "rate_limit_buckets",
];

const portalTables = [
  "seasons",
  "home_banners",
  "home_sections",
  "partners",
  "season_standings",
  "media_videos",
  "social_links",
  "social_posts",
  "site_navigation",
  "legal_pages",
];

let missing = 0;
for (const table of requiredTables) {
  if (!initSql.includes(`create table if not exists public.${table}`)) {
    console.error(`Missing core table definition: ${table}`);
    missing += 1;
  }
  if (!initSql.includes(`'${table}'`)) {
    console.error(`Core table missing from RLS loop: ${table}`);
    missing += 1;
  }
}

for (const table of portalTables) {
  if (!portalSql.includes(`create table if not exists public.${table}`)) {
    console.error(`Missing portal table definition: ${table}`);
    missing += 1;
  }
  if (!portalSql.includes(`'${table}'`)) {
    console.error(`Portal table missing from RLS loop: ${table}`);
    missing += 1;
  }
}

const rbacTables = [
  "player_suspensions",
  "tournament_room_secrets",
  "score_revisions",
  "staff_permissions",
  "email_jobs",
];

for (const table of rbacTables) {
  if (!rbacSql.includes(`create table if not exists public.${table}`)) {
    console.error(`Missing RBAC/ops table definition: ${table}`);
    missing += 1;
  }
  if (!rbacSql.includes(`'${table}'`)) {
    console.error(`RBAC/ops table missing from RLS loop: ${table}`);
    missing += 1;
  }
}

if (!rbacSql.includes("prevent_audit_log_mutation")) {
  console.error("Missing append-only immutability trigger on audit_logs.");
  missing += 1;
}

if (!initSql.includes("force row level security") || !portalSql.includes("force row level security") || !rbacSql.includes("force row level security")) {
  console.error("Missing FORCE ROW LEVEL SECURITY enforcement.");
  missing += 1;
}

if (!portalSql.includes("youtube_video_id")) {
  console.error("Missing YouTube video ID constraint in portal migration.");
  missing += 1;
}

if (!initSql.includes("SLOTS_FULL")) {
  console.error("Missing DB slot cap enforcement (SLOTS_FULL).");
  missing += 1;
}

if (!initSql.includes("uq_reg_player_active_per_tournament")) {
  console.error("Missing unique active player per tournament index.");
  missing += 1;
}

// The Admin -> Database Setup panel serves ALL_IN_ONE_SETUP.sql verbatim, so it
// MUST stay in sync with every migration (regenerate with `npm run db:build`).
// It previously omitted 0001_init.sql, which made every admin save fail with SQL errors.
const allInOneSql = fs.existsSync(path.join(dir, "ALL_IN_ONE_SETUP.sql"))
  ? fs.readFileSync(path.join(dir, "ALL_IN_ONE_SETUP.sql"), "utf8")
  : "";

if (!allInOneSql) {
  console.error("ALL_IN_ONE_SETUP.sql is missing (run `npm run db:build`).");
  missing += 1;
} else {
  for (const table of [...requiredTables, ...portalTables, ...rbacTables, "sponsor_ads"]) {
    if (!allInOneSql.includes(`create table if not exists public.${table}`)) {
      console.error(`ALL_IN_ONE_SETUP.sql is missing table '${table}' (run \`npm run db:build\`).`);
      missing += 1;
    }
  }
  if (!allInOneSql.includes("notify pgrst, 'reload schema'")) {
    console.error("ALL_IN_ONE_SETUP.sql must end with a PostgREST schema reload (run `npm run db:build`).");
    missing += 1;
  }
}

if (missing > 0) {
  process.exit(1);
}

process.stdout.write(
  `Validated ${files.length} SQL migrations and all ${requiredTables.length + portalTables.length + rbacTables.length} tables with FORCE RLS.\n`,
);
