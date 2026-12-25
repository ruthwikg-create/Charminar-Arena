"use client";

import { useEffect, useMemo, useState } from "react";
import { Play, Search, Shield, X } from "lucide-react";
import type { Game, MediaVideo, Tournament } from "@/lib/types";
import { buildYouTubeEmbedUrl, buildYouTubeThumbUrl } from "@/lib/youtube";
import { formatIST } from "@/lib/utils";
import {
  openCookieSettingsModal,
  readCookiePreferences,
} from "@/components/providers/cookie-consent";

export function MediaVideoGrid({
  videos,
  games,
  tournaments,
  showFilters = true,
  initialVideoId = "",
  variant = "light",
}: {
  videos: MediaVideo[];
  games: Game[];
  tournaments: Tournament[];
  showFilters?: boolean;
  initialVideoId?: string;
  variant?: "light" | "dark";
}) {
  const isDark = variant === "dark";
  const [gameFilter, setGameFilter] = useState("");
  const [tournamentFilter, setTournamentFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [modalVideo, setModalVideo] = useState<MediaVideo | null>(() => {
    if (!initialVideoId) return null;
    return videos.find((v) => v.youtube_video_id === initialVideoId || v.id === initialVideoId) ?? null;
  });
  const [embedsAllowed, setEmbedsAllowed] = useState(false);

  const categories = useMemo(() => {
    const base = new Set(["Highlights", "Popular", "VOD"]);
    for (const v of videos) {
      if (v.category) base.add(v.category);
    }
    return ["all", ...Array.from(base)];
  }, [videos]);

  useEffect(() => {
    const sync = () => {
      const prefs = readCookiePreferences();
      setEmbedsAllowed(prefs ? prefs.mediaEmbeds : false);
    };
    const t = setTimeout(sync, 0);
    window.addEventListener("charminar:cookies-updated", sync);
    return () => {
      clearTimeout(t);
      window.removeEventListener("charminar:cookies-updated", sync);
    };
  }, []);

  useEffect(() => {
    if (!modalVideo) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setModalVideo(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [modalVideo]);

  const visible = videos.filter((v) => {
    if (gameFilter && v.game_id !== gameFilter) return false;
    if (tournamentFilter && v.tournament_id !== tournamentFilter) return false;
    if (
      categoryFilter !== "all" &&
      v.category.toLowerCase() !== categoryFilter.toLowerCase()
    ) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      if (
        !v.title.toLowerCase().includes(q) &&
        !v.description.toLowerCase().includes(q) &&
        !v.category.toLowerCase().includes(q)
      ) {
        return false;
      }
    }
    return true;
  });

  let activeEmbedUrl = "";
  if (modalVideo) {
    try {
      activeEmbedUrl = buildYouTubeEmbedUrl(modalVideo.youtube_video_id);
    } catch {
      activeEmbedUrl = "";
    }
  }

  return (
    <div className="space-y-5">
      {showFilters ? (
        <div className="space-y-4">
          <div
            className="inline-flex flex-wrap gap-1 rounded-md border border-line bg-[#ece9e1] p-1"
            role="tablist"
            aria-label="Video categories"
          >
            {categories.map((cat) => {
              const isActive = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setCategoryFilter(cat)}
                  className={`rounded px-3.5 py-2 text-[11px] font-display font-bold uppercase tracking-[0.08em] transition-colors cursor-pointer ${
                    isActive
                      ? "bg-surface-stage text-fg-on-stage shadow-sm"
                      : "text-fg-secondary hover:bg-surface-card hover:text-fg"
                  }`}
                >
                  {cat === "all" ? "All Videos" : cat}
                </button>
              );
            })}
          </div>

          <div className="panel-ds grid gap-3 sm:grid-cols-3 p-4">
            <select
              value={gameFilter}
              aria-label="Filter videos by game"
              onChange={(e) => setGameFilter(e.target.value)}
              className="input-ds h-10 py-0"
            >
              <option value="">All Games</option>
              {games.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
            <select
              value={tournamentFilter}
              aria-label="Filter videos by tournament"
              onChange={(e) => setTournamentFilter(e.target.value)}
              className="input-ds h-10 py-0"
            >
              <option value="">All Tournaments</option>
              {tournaments.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
            <label className="relative flex items-center">
              <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-fg-muted" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search highlights or VODs..."
                aria-label="Search videos"
                className="input-ds h-10 pl-9 py-0"
              />
            </label>
          </div>
        </div>
      ) : null}

      {visible.length === 0 ? (
        <div
          className={`rounded-md border p-12 text-center text-sm ${
            isDark
              ? "border-line-stage bg-surface-stage text-fg-on-stage-muted"
              : "border-line bg-surface-card text-fg-muted"
          }`}
        >
          No YouTube videos match the selected filter yet.
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {visible.map((video) => {
            const game = games.find((g) => g.id === video.game_id);
            let thumbUrl = "/gallery/arch-night.svg";
            try {
              thumbUrl = buildYouTubeThumbUrl(video.youtube_video_id);
            } catch {
              // ignore invalid IDs gracefully
            }

            return (
              <article
                key={video.id}
                className={`group flex flex-col overflow-hidden rounded-md border transition-all ${
                  isDark
                    ? "border-line-stage bg-surface-stage text-fg-on-stage hover:border-brand"
                    : "border-line bg-surface-card text-fg hover:border-brand hover:shadow-md"
                }`}
              >
                <div className="relative aspect-video bg-surface-ad border-b border-line-stage/40">
                  <button
                    type="button"
                    onClick={() => setModalVideo(video)}
                    aria-label={`Play video: ${video.title}`}
                    className="relative h-full w-full cursor-pointer"
                  >
                    <img
                      src={thumbUrl}
                      alt={video.title}
                      className="h-full w-full object-cover opacity-85 group-hover:opacity-100 transition-opacity"
                    />
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-surface-ad/35 group-hover:bg-surface-ad/15 transition-colors gap-2">
                      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-brand text-brand-ink shadow-lg transition-transform group-hover:scale-105">
                        <Play className="h-5 w-5 fill-current ml-0.5" />
                      </span>
                      {!embedsAllowed ? (
                        <span className="inline-flex items-center gap-1 rounded bg-surface-ad/90 px-2.5 py-0.5 text-[10px] text-white/90">
                          <Shield className="h-3 w-3 text-brand" /> Click to load YouTube embed
                        </span>
                      ) : null}
                    </div>
                  </button>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-display font-bold uppercase tracking-[0.14em]">
                      <span className={isDark ? "text-brand" : "text-brand-strong"}>
                        {video.category}
                      </span>
                      <span className={isDark ? "text-fg-on-stage-muted" : "text-fg-muted"}>
                        {game?.short_name ?? "ARENA"}
                      </span>
                    </div>
                    <h3
                      className={`font-display font-bold text-lg leading-tight ${
                        isDark
                          ? "text-white group-hover:text-brand"
                          : "text-fg group-hover:text-brand-strong"
                      } transition-colors`}
                    >
                      {video.title}
                    </h3>
                    {video.description ? (
                      <p
                        className={`text-xs line-clamp-2 ${
                          isDark ? "text-fg-on-stage-muted" : "text-fg-muted"
                        }`}
                      >
                        {video.description}
                      </p>
                    ) : null}
                  </div>
                  <div
                    className={`flex items-center justify-between border-t pt-2.5 text-[10px] ${
                      isDark
                        ? "border-line-stage text-fg-muted"
                        : "border-line text-fg-muted"
                    }`}
                  >
                    <span>
                      {formatIST(video.published_at, { hour: undefined, minute: undefined })}
                    </span>
                    <button
                      type="button"
                      onClick={openCookieSettingsModal}
                      className={`font-semibold hover:underline cursor-pointer ${
                        isDark ? "text-brand" : "text-brand-strong"
                      }`}
                    >
                      Embed Prefs
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Fullscreen privacy-enhanced YouTube Player Modal */}
      {modalVideo && activeEmbedUrl ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Video player: ${modalVideo.title}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-surface-ad/92 p-4 sm:p-8"
          onClick={() => setModalVideo(null)}
        >
          <div
            className="relative max-h-[90vh] w-full max-w-5xl overflow-y-auto overflow-x-hidden rounded-md border border-brand bg-surface-stage text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-line-stage px-4 py-3 gap-4">
              <div className="min-w-0">
                <div className="text-[10px] font-display font-bold uppercase tracking-[0.18em] text-brand">
                  {modalVideo.category}
                </div>
                <h3 className="font-display font-bold text-base sm:text-lg text-white truncate">
                  {modalVideo.title}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close video player"
                onClick={() => setModalVideo(null)}
                className="shrink-0 rounded-md border border-white/25 p-2 text-white hover:bg-brand hover:text-brand-ink hover:border-brand cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="aspect-video w-full bg-surface-ad">
              <iframe
                src={activeEmbedUrl}
                title={modalVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                referrerPolicy="strict-origin-when-cross-origin"
                className="h-full w-full"
              />
            </div>
            {modalVideo.description ? (
              <p className="border-t border-line-stage px-4 py-3 text-xs text-fg-on-stage-muted">
                {modalVideo.description}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
