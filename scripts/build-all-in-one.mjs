import fs from "node:fs";
import path from "node:path";

/**
 * Regenerates supabase/migrations/ALL_IN_ONE_SETUP.sql by concatenating every
 * migration in dependency-safe order.
 *
 * The Admin -> Database Setup panel serves this exact file to admins, so it MUST
 * contain the complete schema (originally it was missing 0001_init.sql, which is
 * why admin saves failed with "table/column not created yet" SQL errors).
 *
 * Run with: npm run db:build
 */

const dir = path.resolve(process.cwd(), "supabase/migrations");
const target = path.join(dir, "ALL_IN_ONE_SETUP.sql");

// Dependency order: core schema first, then seeds, then portal/RBAC/ads, then
// portal seed last (it updates rows created by the earlier seeds).
const ORDERED = [
  { file: "0001_init.sql", label: "Core schema: tables, enums, functions, triggers, RLS" },
  { file: "0002_seed_sample.sql", label: "Sample core catalog data (is_sample = true)" },
  { file: "0003_esports_portal.sql", label: "CMS portal tables (seasons, banners, home, legal...)" },
  { file: "0005_admin_rbac_rooms_email_audit.sql", label: "Admin RBAC, rooms, email queue, audit log" },
  { file: "0006_sponsor_ads.sql", label: "Sponsor / ads strip" },
  { file: "0004_seed_portal.sql", label: "Sample portal data (is_sample = true)" },
];

for (const { file } of ORDERED) {
  if (!fs.existsSync(path.join(dir, file))) {
    console.error(`build-all-in-one: missing migration ${file}`);
    process.exit(1);
  }
}

const includes = ORDERED.map(({ file, label }) => `--   ${file.padEnd(40)}${label}`).join("\n");

const header = [
  "-- ============================================================================",
  "-- CHARMINAR ARENA — ALL-IN-ONE IDEMPOTENT SUPABASE SETUP",
  "-- ============================================================================",
  "-- AUTO-GENERATED FILE — DO NOT EDIT BY HAND.",
  "-- Regenerate after changing any migration with: npm run db:build",
  "--",
  "-- Includes (dependency-safe order):",
  includes,
  "--",
  "-- SAFE TO RUN MULTIPLE TIMES: never drops tables and never deletes data.",
  "-- Paste this entire file into the Supabase SQL Editor and click Run once.",
  "-- ============================================================================",
].join("\n");

const sections = ORDERED.map(({ file }) => {
  const body = fs.readFileSync(path.join(dir, file), "utf8").trimEnd();
  const banner = [
    "-- ============================================================================",
    `-- SOURCE: ${file}`,
    "-- ============================================================================",
  ].join("\n");
  return `${banner}\n\n${body}`;
});

const footer = [
  "-- Reload the PostgREST schema cache immediately so /admin saves work with zero SQL errors",
  "notify pgrst, 'reload schema';",
].join("\n");

const output = `${[header, ...sections, footer].join("\n\n\n")}\n`;
fs.writeFileSync(target, output, "utf8");

const lineCount = output.split("\n").length;
process.stdout.write(
  `build-all-in-one: wrote ${path.relative(process.cwd(), target)} (${lineCount} lines, ${ORDERED.length} migrations)\n`,
);
