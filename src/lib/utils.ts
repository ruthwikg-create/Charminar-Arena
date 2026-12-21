import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatIST(
  value: string | Date | null | undefined,
  options?: Intl.DateTimeFormatOptions,
): string {
  if (!value) return "TBA";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "TBA";
  const formatted = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    ...options,
  }).format(date);
  return `${formatted} IST`;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** Block open redirects: permit only single-slash internal paths. */
export function isSafeInternalRedirect(target: string | null | undefined): boolean {
  if (!target) return false;
  if (!target.startsWith("/")) return false;
  if (target.startsWith("//") || target.startsWith("/\\")) return false;
  if (target.includes("\r") || target.includes("\n")) return false;
  try {
    const parsed = new URL(target, "https://internal.local");
    return parsed.origin === "https://internal.local";
  } catch {
    return false;
  }
}

export function getSafeInternalRedirect(
  target: string | null | undefined,
  fallback = "/",
): string {
  return isSafeInternalRedirect(target) ? (target as string) : fallback;
}

export function isSafeExternalUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  if (url.startsWith("/")) return isSafeInternalRedirect(url);
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function sanitizeCsvCell(value: unknown): string {
  const str = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(str)) return `'${str}`;
  return str;
}

export function requiredMembersForMode(mode: "solo" | "duo" | "squad"): number {
  switch (mode) {
    case "solo":
      return 1;
    case "duo":
      return 2;
    case "squad":
      return 4;
  }
}
