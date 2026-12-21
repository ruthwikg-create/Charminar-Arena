import { z } from "zod";

const optionalUrl = z
  .string()
  .trim()
  .refine((v) => v === "" || v.startsWith("http://") || v.startsWith("https://"), {
    message: "Must be a valid http(s) URL",
  })
  .optional()
  .default("");

const publicEnvSchema = z.object({
  NEXT_PUBLIC_SITE_URL: optionalUrl,
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string().trim().optional().default(""),
  NEXT_PUBLIC_SUPABASE_URL: optionalUrl,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().trim().optional().default(""),
  NEXT_PUBLIC_VENUE_AREA: z
    .string()
    .trim()
    .optional()
    .default("Old City & Banjara Hills, Hyderabad, Telangana"),
});

const serverEnvSchema = z.object({
  CLERK_SECRET_KEY: z.string().trim().optional().default(""),
  CLERK_WEBHOOK_SIGNING_SECRET: z.string().trim().optional().default(""),
  ADMIN_CLERK_USER_IDS: z.string().trim().optional().default(""),
  SUPABASE_SERVICE_ROLE_KEY: z.string().trim().optional().default(""),
  RESEND_API_KEY: z.string().trim().optional().default(""),
  RESEND_FROM_EMAIL: z
    .string()
    .trim()
    .optional()
    .default("Charminar Arena <noreply@example.com>"),
  ADMIN_NOTIFICATION_EMAIL: z.string().trim().optional().default(""),
  ROOM_SECRET_ENCRYPTION_KEY: z.string().trim().optional().default(""),
  UPSTASH_REDIS_REST_URL: optionalUrl,
  UPSTASH_REDIS_REST_TOKEN: z.string().trim().optional().default(""),
});

export const publicEnv = publicEnvSchema.parse({
  NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  NEXT_PUBLIC_VENUE_AREA: process.env.NEXT_PUBLIC_VENUE_AREA,
});

export function getServerEnv() {
  if (typeof window !== "undefined") {
    throw new Error("Server environment variables cannot be accessed in the browser.");
  }
  return serverEnvSchema.parse({
    CLERK_SECRET_KEY: process.env.CLERK_SECRET_KEY,
    CLERK_WEBHOOK_SIGNING_SECRET: process.env.CLERK_WEBHOOK_SIGNING_SECRET,
    ADMIN_CLERK_USER_IDS: process.env.ADMIN_CLERK_USER_IDS,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    RESEND_FROM_EMAIL: process.env.RESEND_FROM_EMAIL,
    ADMIN_NOTIFICATION_EMAIL: process.env.ADMIN_NOTIFICATION_EMAIL,
    ROOM_SECRET_ENCRYPTION_KEY: process.env.ROOM_SECRET_ENCRYPTION_KEY,
    UPSTASH_REDIS_REST_URL: process.env.UPSTASH_REDIS_REST_URL,
    UPSTASH_REDIS_REST_TOKEN: process.env.UPSTASH_REDIS_REST_TOKEN,
  });
}

function isPlaceholder(val: string | undefined): boolean {
  if (!val) return true;
  return (
    val.includes("replace_me") ||
    val.includes("replace_with_") ||
    val.includes("your-project.supabase.co")
  );
}

export function isClerkPublicConfigured(): boolean {
  const pk = publicEnv.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  return pk.startsWith("pk_") && !isPlaceholder(pk);
}

export function isClerkServerConfigured(): boolean {
  const sk = process.env.CLERK_SECRET_KEY ?? "";
  return isClerkPublicConfigured() && sk.startsWith("sk_") && !isPlaceholder(sk);
}

export function isSupabaseConfigured(): boolean {
  const url = publicEnv.NEXT_PUBLIC_SUPABASE_URL;
  const anon = publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  return (
    Boolean(url) &&
    !isPlaceholder(url) &&
    Boolean(anon) &&
    !isPlaceholder(anon) &&
    Boolean(service) &&
    !isPlaceholder(service)
  );
}

export function isResendConfigured(): boolean {
  const key = process.env.RESEND_API_KEY ?? "";
  return key.startsWith("re_") && !isPlaceholder(key);
}

export function getAdminClerkUserIds(): Set<string> {
  const raw = process.env.ADMIN_CLERK_USER_IDS ?? "";
  return new Set(
    raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  );
}

export function getMissingEnvReport(): string[] {
  const missing: string[] = [];
  if (!isClerkPublicConfigured()) missing.push("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY");
  if (!isClerkServerConfigured()) missing.push("CLERK_SECRET_KEY");
  if (isPlaceholder(process.env.CLERK_WEBHOOK_SIGNING_SECRET))
    missing.push("CLERK_WEBHOOK_SIGNING_SECRET");
  if (!isSupabaseConfigured()) {
    missing.push(
      "NEXT_PUBLIC_SUPABASE_URL",
      "NEXT_PUBLIC_SUPABASE_ANON_KEY",
      "SUPABASE_SERVICE_ROLE_KEY",
    );
  }
  if (!process.env.ROOM_SECRET_ENCRYPTION_KEY) missing.push("ROOM_SECRET_ENCRYPTION_KEY");
  if (!isResendConfigured()) missing.push("RESEND_API_KEY");
  return [...new Set(missing)];
}
