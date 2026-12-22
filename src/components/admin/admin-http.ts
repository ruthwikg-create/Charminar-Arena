export interface SafeFetchResult<T = Record<string, unknown>> {
  ok: boolean;
  status: number;
  data: T | null;
  error: string | null;
  fieldErrors: Record<string, string[] | undefined>;
}

/**
 * Shared client fetch helper for Admin Desk.
 * Guarantees every save/action surfaces a clear error message — never throws
 * unhandled rejections or fails silently on non-JSON 404/500/network responses.
 */
export async function safeFetchJson<T = Record<string, unknown>>(
  url: string,
  init?: RequestInit,
): Promise<SafeFetchResult<T>> {
  try {
    const res = await fetch(url, { cache: "no-store", ...init });
    const contentType = res.headers.get("content-type") ?? "";
    let json: Record<string, unknown> | null = null;
    if (contentType.includes("application/json")) {
      try {
        json = (await res.json()) as Record<string, unknown>;
      } catch {
        json = null;
      }
    } else {
      try {
        const text = await res.text();
        json = text ? { error: text.slice(0, 180) } : null;
      } catch {
        json = null;
      }
    }

    if (!res.ok) {
      const details =
        (json?.details as Record<string, string[] | undefined> | undefined) ?? {};
      const detailSummary = Object.entries(details)
        .filter(([, errs]) => Array.isArray(errs) && errs.length > 0)
        .map(([field, errs]) => `${field}: ${errs!.join(" ")}`)
        .join(" | ");
      const baseMsg =
        typeof json?.error === "string" && json.error.trim()
          ? json.error.trim()
          : `Request failed (HTTP ${res.status}).`;
      return {
        ok: false,
        status: res.status,
        data: null,
        error: detailSummary ? `${baseMsg} (${detailSummary})` : baseMsg,
        fieldErrors: details,
      };
    }

    return {
      ok: true,
      status: res.status,
      data: (json as T) ?? null,
      error: null,
      fieldErrors: {},
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      data: null,
      error:
        err instanceof Error
          ? `Network error: ${err.message}`
          : "Network error. Check your connection and try again.",
      fieldErrors: {},
    };
  }
}
