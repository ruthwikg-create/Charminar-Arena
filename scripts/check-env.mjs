import fs from "fs";
import path from "path";

const envPath = path.resolve(process.cwd(), ".env.local");
if (!fs.existsSync(envPath)) {
  process.stderr.write("Missing .env.local — copy .env.example to .env.local first.\n");
  process.exit(1);
}

const raw = fs.readFileSync(envPath, "utf8");
const values = {};
for (const line of raw.split(/\r?\n/)) {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#")) continue;
  const eq = trimmed.indexOf("=");
  if (eq === -1) continue;
  values[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
}

function isPlaceholder(v) {
  return (
    !v ||
    v.includes("replace_me") ||
    v.includes("replace_with_") ||
    v.includes("your-project.supabase.co") ||
    v.includes("noreply@example.com")
  );
}

const checks = [
  { key: "NEXT_PUBLIC_SITE_URL", required: true, test: (v) => /^https?:\/\//.test(v) },
  {
    key: "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY",
    required: true,
    test: (v) => v.startsWith("pk_") && !isPlaceholder(v),
  },
  {
    key: "CLERK_SECRET_KEY",
    required: true,
    test: (v) => v.startsWith("sk_") && !isPlaceholder(v),
  },
  {
    key: "CLERK_WEBHOOK_SIGNING_SECRET",
    required: true,
    test: (v) => v.startsWith("whsec_") && !isPlaceholder(v),
  },
  { key: "ADMIN_CLERK_USER_IDS", required: true, test: (v) => v.startsWith("user_") },
  {
    key: "NEXT_PUBLIC_SUPABASE_URL",
    required: true,
    test: (v) => v.startsWith("https://") && !isPlaceholder(v),
  },
  {
    key: "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    required: true,
    test: (v) => v.length > 20 && !isPlaceholder(v),
  },
  {
    key: "SUPABASE_SERVICE_ROLE_KEY",
    required: true,
    test: (v) => v.length > 20 && !isPlaceholder(v),
  },
  {
    key: "ROOM_SECRET_ENCRYPTION_KEY",
    required: true,
    test: (v) => {
      try {
        return Buffer.from(v, "base64").length === 32;
      } catch {
        return false;
      }
    },
  },
  {
    key: "RESEND_API_KEY",
    required: true,
    test: (v) => v.startsWith("re_") && !isPlaceholder(v),
  },
  {
    key: "RESEND_FROM_EMAIL",
    required: true,
    test: (v) => v.includes("@") && !isPlaceholder(v),
  },
  { key: "ADMIN_NOTIFICATION_EMAIL", required: false, test: (v) => v.includes("@") },
  { key: "UPSTASH_REDIS_REST_URL", required: false, test: (v) => v.startsWith("https://") },
  { key: "UPSTASH_REDIS_REST_TOKEN", required: false, test: (v) => v.length > 10 },
];

let missingRequired = 0;
process.stdout.write("Charminar Arena .env.local checklist (values are never printed):\n\n");
for (const c of checks) {
  const ok = c.test(values[c.key] ?? "");
  if (!ok && c.required) missingRequired += 1;
  const tag = ok ? "OK      " : c.required ? "MISSING " : "OPTIONAL";
  process.stdout.write(`  [${tag}] ${c.key}\n`);
}

const audioPath = path.resolve(process.cwd(), "public/audio/arena-ambient.mp3");
process.stdout.write(
  `  [${fs.existsSync(audioPath) ? "OK      " : "OPTIONAL"}] public/audio/arena-ambient.mp3\n\n`,
);

if (missingRequired > 0) {
  process.stdout.write(
    `${missingRequired} required variable(s) still need real values in .env.local.\n`,
  );
  process.exit(1);
}
process.stdout.write("All required environment variables look properly formatted.\n");
