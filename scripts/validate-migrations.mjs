import fs from "fs";
import path from "path";

const dir = path.resolve(process.cwd(), "supabase/migrations");
const files = fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();

if (files.length === 0) {
  console.error("No SQL migration files found.");
  process.exit(1);
}

const initSql = fs.readFileSync(path.join(dir, "0001_init.sql"), "utf8");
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

let missing = 0;
for (const table of requiredTables) {
  if (!initSql.includes(`create table if not exists public.${table}`)) {
    console.error(`Missing table definition: ${table}`);
    missing += 1;
  }
  if (!initSql.includes(`'${table}'`)) {
    console.error(`Table missing from RLS loop: ${table}`);
    missing += 1;
  }
}

if (!initSql.includes("force row level security")) {
  console.error("Missing FORCE ROW LEVEL SECURITY enforcement.");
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

if (missing > 0) {
  process.exit(1);
}

process.stdout.write(`Validated ${files.length} SQL migrations and all ${requiredTables.length} tables with RLS.\n`);
