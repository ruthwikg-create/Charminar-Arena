export interface PostgrestErrorLike {
  code?: string | null;
  message?: string | null;
  details?: string | null;
  hint?: string | null;
}

export interface FormattedDbError {
  status: number;
  message: string;
  code: string;
}

/**
 * Turns PostgREST / PostgreSQL errors into clear, safe, actionable messages
 * without leaking raw SQL, secrets, connection strings, or stack traces.
 */
export function formatDbError(error: PostgrestErrorLike | null | undefined, resource: string): FormattedDbError {
  const rawCode = String(error?.code ?? "").trim();
  const code = rawCode || "UNKNOWN";
  const rawMessage = String(error?.message ?? "").trim();

  if (
    !rawCode &&
    /fetch failed|econnreset|etimedout|socket|network|timeout|aborted/i.test(rawMessage)
  ) {
    return {
      status: 503,
      code: "NETWORK_TRANSIENT",
      message: `Temporary connection error while saving '${resource}'. Please click Save again.`,
    };
  }

  if (code === "PGRST205" || code === "42P01") {
    return {
      status: 503,
      code,
      message: `Database table '${resource}' is not created yet. Open Admin -> Database Setup, click 'Copy All-in-One SQL', and run it once in Supabase SQL Editor (supabase/migrations/ALL_IN_ONE_SETUP.sql).`,
    };
  }

  if (code === "PGRST204" || code === "42703") {
    const colMatch =
      rawMessage.match(/'([^']+)' column/) ??
      rawMessage.match(/column "([^"]+)"/) ??
      rawMessage.match(/column [a-z0-9_]+\.([a-z0-9_]+)/i);
    const colName = colMatch?.[1] ?? "unknown";
    return {
      status: 503,
      code,
      message: `Database column '${colName}' is missing on '${resource}'. Open Admin -> Database Setup, click 'Copy All-in-One SQL', and run it once in Supabase SQL Editor (supabase/migrations/ALL_IN_ONE_SETUP.sql).`,
    };
  }

  if (code === "23505") {
    const detail = String(error?.details ?? "");
    const fieldMatch = detail.match(/\(([^)]+)\)=/);
    const field = fieldMatch?.[1] ? ` (${fieldMatch[1]})` : "";
    return {
      status: 409,
      code,
      message: `A record with that unique value${field} already exists.`,
    };
  }

  if (code === "23503") {
    return {
      status: 400,
      code,
      message: "Referenced record was not found or is still in use by other records.",
    };
  }

  if (code === "23502") {
    const colMatch = rawMessage.match(/column "([^"]+)"/);
    return {
      status: 400,
      code,
      message: `Required field${colMatch?.[1] ? ` '${colMatch[1]}'` : ""} cannot be empty.`,
    };
  }

  if (code === "23514") {
    if (rawMessage.includes("youtube_video_id")) {
      return { status: 400, code, message: "Only valid HTTPS YouTube URLs are allowed." };
    }
    return {
      status: 400,
      code,
      message: "Value violates a database rule (check min/max numbers, enum values, or format).",
    };
  }

  if (code === "22P02") {
    return {
      status: 400,
      code,
      message: "Invalid field format (check UUID selections, dates, numbers, and dropdown values).",
    };
  }

  if (code === "42501") {
    return {
      status: 403,
      code,
      message: "Database permission denied by Row Level Security policy.",
    };
  }

  if (rawMessage.includes("AUDIT_LOG_IMMUTABLE")) {
    return {
      status: 403,
      code: "AUDIT_LOG_IMMUTABLE",
      message: "The audit log is strictly append-only and cannot be edited or erased.",
    };
  }

  if (rawMessage.includes("SLOTS_FULL")) {
    return {
      status: 409,
      code: "SLOTS_FULL",
      message: "Tournament slots are full.",
    };
  }

  if (code === "PGRST116") {
    return {
      status: 409,
      code,
      message: "Record was not found or was modified concurrently. Refresh and try again.",
    };
  }

  return {
    status: 400,
    code,
    message: rawMessage
      ? `Could not save to '${resource}' (${code}: ${rawMessage.slice(0, 120)}).`
      : `Could not save to '${resource}' (error ${code}).`,
  };
}
