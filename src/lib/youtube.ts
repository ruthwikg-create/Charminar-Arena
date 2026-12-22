const YOUTUBE_ID_REGEX = /^[A-Za-z0-9_-]{11}$/;

const ALLOWED_YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "youtu.be",
  "www.youtu.be",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
]);

/**
 * Strictly parses ONLY valid HTTPS YouTube links and returns the 11-character
 * video ID, or null for any non-YouTube host, javascript:, http:, or malformed input.
 */
export function parseYouTubeVideoId(rawUrl: string): string | null {
  if (typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:") return null;
  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_YOUTUBE_HOSTS.has(host)) return null;

  let candidate = "";
  if (host === "youtu.be" || host === "www.youtu.be") {
    candidate = parsed.pathname.split("/").filter(Boolean)[0] ?? "";
  } else if (parsed.pathname === "/watch") {
    candidate = parsed.searchParams.get("v") ?? "";
  } else {
    const parts = parsed.pathname.split("/").filter(Boolean);
    if (parts.length >= 2 && ["embed", "shorts", "live"].includes(parts[0] ?? "")) {
      candidate = parts[1] ?? "";
    }
  }

  return YOUTUBE_ID_REGEX.test(candidate) ? candidate : null;
}

export function buildYouTubeEmbedUrl(videoId: string): string {
  if (!YOUTUBE_ID_REGEX.test(videoId)) {
    throw new Error("Invalid YouTube video ID.");
  }
  return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1`;
}

export function buildYouTubeThumbUrl(videoId: string): string {
  if (!YOUTUBE_ID_REGEX.test(videoId)) {
    throw new Error("Invalid YouTube video ID.");
  }
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}
