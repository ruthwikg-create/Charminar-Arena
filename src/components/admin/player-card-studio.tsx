"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CreditCard,
  Download,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { OfficialPlayerCard } from "@/components/players/official-player-card";
import { safeFetchJson } from "@/components/admin/admin-http";
import { broadcastSiteUpdate } from "@/components/providers/live-refresh";
import { cropImageFileToPreset, type ImageCropPreset } from "@/lib/image-crop";
import { downloadPlayerCardPng } from "@/lib/player-card-canvas";
import {
  buildDefaultInfoRows,
  buildDefaultStats,
  CARD_FRONT_FONTS,
  DEFAULT_PLAYER_CARD_CONFIG,
  resolvePlayerCard,
  type CardFrontFontId,
  type PlayerCardBackConfig,
  type PlayerCardConfig,
  type PlayerCardFrontConfig,
  type ResolvedPlayerCard,
} from "@/lib/player-card";

interface StudioPlayer {
  id: string;
  handle: string;
  display_name: string;
  avatar_url: string | null;
  in_game_name: string | null;
  in_game_id: string | null;
  play_role: string | null;
  kills: number;
  deaths: number;
  wins: number;
  instagram_url: string | null;
  x_url: string | null;
  discord_handle: string | null;
}

interface StudioTeam {
  id: string;
  name: string;
  tag: string;
  logo_url: string | null;
}

interface StudioItem {
  player: StudioPlayer;
  team: StudioTeam | null;
  teamRole: string | null;
  config: PlayerCardConfig | null;
  resolved: ResolvedPlayerCard;
}

function cloneConfig(cfg: PlayerCardConfig | null): PlayerCardConfig {
  if (!cfg) {
    return {
      ...DEFAULT_PLAYER_CARD_CONFIG,
      front: { ...DEFAULT_PLAYER_CARD_CONFIG.front },
      back: { ...DEFAULT_PLAYER_CARD_CONFIG.back },
    };
  }
  return {
    ...cfg,
    front: { ...cfg.front },
    back: {
      ...cfg.back,
      infoRows: cfg.back.infoRows ? cfg.back.infoRows.map((r) => ({ ...r })) : null,
      stats: cfg.back.stats ? cfg.back.stats.map((s) => ({ ...s })) : null,
    },
  };
}

function normalizeHexForPicker(color: string, fallback = "#f5a623"): string {
  if (/^#[0-9a-fA-F]{6}$/.test(color.trim())) return color.trim();
  return fallback;
}

function ColorInput({
  label,
  value,
  onChange,
  fallback = "#000000",
}: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  fallback?: string;
}) {
  return (
    <label className="space-y-1 block">
      <span className="text-[10px] font-bold uppercase tracking-wider text-ivory-muted">
        {label}
      </span>
      <div className="flex items-center gap-1.5">
        <input
          type="color"
          value={normalizeHexForPicker(value, fallback)}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 w-10 shrink-0 cursor-pointer border border-line bg-night p-0.5"
        />
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="input-ds h-9 flex-1 font-mono text-[11px]"
        />
      </div>
    </label>
  );
}

function SliderInput({
  label,
  value,
  min,
  max,
  step = 1,
  unit = "",
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (next: number) => void;
}) {
  return (
    <label className="space-y-1 block">
      <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-ivory-muted">
        <span>{label}</span>
        <span className="font-mono text-brass tabular-nums">
          {value}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-brass cursor-pointer"
      />
    </label>
  );
}

function ImageField({
  label,
  help,
  value,
  placeholder,
  uploading,
  onChange,
  onUpload,
  onClear,
  clearLabel = "Use Default",
}: {
  label: string;
  help?: string;
  value: string | null;
  placeholder: string;
  uploading: boolean;
  onChange: (next: string | null) => void;
  onUpload: (file: File) => void;
  onClear?: () => void;
  clearLabel?: string;
}) {
  return (
    <div className="space-y-1.5 sm:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-brass">
          {label}
        </span>
        {onClear && value ? (
          <button
            type="button"
            onClick={onClear}
            className="text-[10px] font-bold uppercase tracking-wider text-ivory-muted hover:text-ivory cursor-pointer"
          >
            {clearLabel}
          </button>
        ) : null}
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={value ?? ""}
          placeholder={placeholder}
          onChange={(e) => onChange(e.target.value.trim() ? e.target.value : null)}
          className="input-ds h-9 flex-1 text-xs"
        />
        <label className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 border border-fg/40 bg-night px-3 text-[10px] font-bold uppercase tracking-wider text-ivory hover:border-brass cursor-pointer">
          <Upload className="h-3.5 w-3.5 text-brass" />
          {uploading ? "Uploading..." : "Upload"}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) onUpload(file);
            }}
          />
        </label>
      </div>
      {help ? <p className="text-[11px] text-ivory-muted">{help}</p> : null}
    </div>
  );
}

export function PlayerCardStudio({
  canEdit,
  initialPlayerId = null,
}: {
  canEdit: boolean;
  initialPlayerId?: string | null;
}) {
  const [items, setItems] = useState<StudioItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(initialPlayerId);
  const [draft, setDraft] = useState<PlayerCardConfig>(() => cloneConfig(null));
  const [editorSide, setEditorSide] = useState<"front" | "back">("front");
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [downloading, setDownloading] = useState<"front" | "back" | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const loadAll = useCallback(async (keepId?: string | null) => {
    setLoading(true);
    const res = await safeFetchJson<{ data?: StudioItem[] }>("/api/admin/player-cards");
    setLoading(false);
    if (!res.ok) {
      setNotice({ kind: "err", text: res.error ?? "Failed to load player cards." });
      return;
    }
    const list = res.data?.data ?? [];
    setItems(list);
    const targetId = keepId ?? selectedId ?? initialPlayerId ?? list[0]?.player.id ?? null;
    const match = list.find((it) => it.player.id === targetId) ?? list[0] ?? null;
    if (match) {
      setSelectedId(match.player.id);
      setDraft(cloneConfig(match.config));
    }
  }, [initialPlayerId, selectedId]);

  useEffect(() => {
    let active = true;
    void safeFetchJson<{ data?: StudioItem[] }>("/api/admin/player-cards").then((res) => {
      if (!active) return;
      setLoading(false);
      if (!res.ok) {
        setNotice({ kind: "err", text: res.error ?? "Failed to load player cards." });
        return;
      }
      const list = res.data?.data ?? [];
      setItems(list);
      const targetId = initialPlayerId ?? list[0]?.player.id ?? null;
      const match = list.find((it) => it.player.id === targetId) ?? list[0] ?? null;
      if (match) {
        setSelectedId(match.player.id);
        setDraft(cloneConfig(match.config));
      }
    });
    return () => {
      active = false;
    };
  }, [initialPlayerId]);

  const selectedItem = useMemo(
    () => items.find((it) => it.player.id === selectedId) ?? null,
    [items, selectedId],
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (it) =>
        it.player.display_name.toLowerCase().includes(q) ||
        it.player.handle.toLowerCase().includes(q) ||
        (it.team?.name.toLowerCase().includes(q) ?? false),
    );
  }, [items, search]);

  const selectPlayer = (item: StudioItem) => {
    setSelectedId(item.player.id);
    setDraft(cloneConfig(item.config));
    setNotice(null);
  };

  const updateFront = <K extends keyof PlayerCardFrontConfig>(
    key: K,
    val: PlayerCardFrontConfig[K],
  ) => {
    setDraft((cur) => ({ ...cur, front: { ...cur.front, [key]: val } }));
  };

  const updateBack = <K extends keyof PlayerCardBackConfig>(
    key: K,
    val: PlayerCardBackConfig[K],
  ) => {
    setDraft((cur) => ({ ...cur, back: { ...cur.back, [key]: val } }));
  };

  const resolvedPreview = useMemo<ResolvedPlayerCard | null>(() => {
    if (!selectedItem) return null;
    return resolvePlayerCard({
      player: selectedItem.player,
      team: selectedItem.team,
      teamRole: selectedItem.teamRole,
      config: draft,
    });
  }, [selectedItem, draft]);

  const activeInfoRows = useMemo(() => {
    if (!selectedItem) return [];
    return (
      draft.back.infoRows ??
      buildDefaultInfoRows(selectedItem.player, selectedItem.team, selectedItem.teamRole)
    );
  }, [draft.back.infoRows, selectedItem]);

  const activeStats = useMemo(() => {
    if (!selectedItem) return [];
    return draft.back.stats ?? buildDefaultStats(selectedItem.player);
  }, [draft.back.stats, selectedItem]);

  const handleUpload = async (
    key: string,
    file: File,
    folder: "logos" | "players" | "cards",
    preset: ImageCropPreset,
    applyUrl: (url: string) => void,
  ) => {
    setUploadingKey(key);
    setNotice(null);
    try {
      const processed = await cropImageFileToPreset(file, preset);
      const fd = new FormData();
      fd.append("file", processed.file);
      fd.append("folder", folder);
      const res = await safeFetchJson<{ url?: string }>("/api/admin/upload", {
        method: "POST",
        body: fd,
      });
      if (!res.ok || !res.data?.url) {
        setNotice({ kind: "err", text: res.error ?? "Upload failed." });
        return;
      }
      applyUrl(res.data.url);
      setNotice({ kind: "ok", text: `Uploaded! ${processed.summary} Click Save Card to keep it.` });
    } catch (err) {
      setNotice({
        kind: "err",
        text: err instanceof Error ? err.message : "Could not upload image.",
      });
    } finally {
      setUploadingKey(null);
    }
  };

  const handleSave = async () => {
    if (!selectedItem) return;
    setSaving(true);
    setNotice(null);
    const res = await safeFetchJson<{ data?: StudioItem }>(
      `/api/admin/player-cards/${selectedItem.player.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config: draft }),
      },
    );
    setSaving(false);
    if (!res.ok || !res.data?.data) {
      setNotice({ kind: "err", text: res.error ?? "Failed to save player card." });
      return;
    }
    const updated = res.data.data;
    setItems((cur) => cur.map((it) => (it.player.id === updated.player.id ? updated : it)));
    setDraft(cloneConfig(updated.config));
    broadcastSiteUpdate();
    setNotice({
      kind: "ok",
      text: `Saved official player card for ${updated.player.display_name}. Visible only on their own profile.`,
    });
  };

  const handleReset = async () => {
    if (!selectedItem) return;
    if (!window.confirm(`Reset ${selectedItem.player.display_name}'s card back to auto defaults?`)) {
      return;
    }
    setSaving(true);
    setNotice(null);
    const res = await safeFetchJson<{ data?: StudioItem }>(
      `/api/admin/player-cards/${selectedItem.player.id}`,
      { method: "DELETE" },
    );
    setSaving(false);
    if (!res.ok || !res.data?.data) {
      setNotice({ kind: "err", text: res.error ?? "Failed to reset card." });
      return;
    }
    const updated = res.data.data;
    setItems((cur) => cur.map((it) => (it.player.id === updated.player.id ? updated : it)));
    setDraft(cloneConfig(null));
    broadcastSiteUpdate();
    setNotice({ kind: "ok", text: "Card reset to auto-synced player & team defaults." });
  };

  const handleDownload = async (side: "front" | "back") => {
    if (!resolvedPreview) return;
    setDownloading(side);
    setNotice(null);
    try {
      await downloadPlayerCardPng(resolvedPreview, side);
      setNotice({ kind: "ok", text: `Downloaded ${side} card PNG (1080×1350).` });
    } catch (err) {
      setNotice({
        kind: "err",
        text: err instanceof Error ? err.message : "Could not export PNG.",
      });
    } finally {
      setDownloading(null);
    }
  };

  if (loading && items.length === 0) {
    return (
      <div className="h-64 animate-pulse rounded-[3px] border border-line bg-surface-card" />
    );
  }

  return (
    <div className="space-y-5">
      {/* Intro & Actions */}
      <div className="flex flex-col gap-3 rounded-[3px] border border-line bg-surface-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 font-display text-lg uppercase text-fg">
            <CreditCard className="h-5 w-5 text-brass" /> Official Player Card Studio
          </h2>
          <p className="text-xs text-fg-muted mt-0.5">
            Edit every element of the front and back card for any player. Each card is shown privately ONLY inside that player&apos;s own profile, where they can view both sides and download PNGs.
          </p>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => void loadAll(selectedId)}>
          <RefreshCw className="h-3.5 w-3.5" /> Refresh Players
        </Button>
      </div>

      {notice ? (
        <div
          role="status"
          className={`rounded-[3px] border px-4 py-2.5 text-xs font-medium ${
            notice.kind === "ok"
              ? "border-success/50 bg-success-bg text-success"
              : "border-danger/60 bg-danger-bg text-danger"
          }`}
        >
          {notice.text}
        </div>
      ) : null}

      {items.length === 0 ? (
        <div className="rounded-[3px] border border-dashed border-line bg-surface-card p-10 text-center text-sm text-fg-muted">
          No players found yet. Create a player first to customize their card.
        </div>
      ) : (
        <div className="grid gap-5 xl:grid-cols-12 items-start">
          {/* Player Selector Strip */}
          <div className="xl:col-span-3 space-y-3 rounded-[3px] border border-line bg-surface-card p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-fg-muted" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search player or team..."
                className="input-ds h-9 pl-8 text-xs"
              />
            </div>
            <div className="max-h-[420px] xl:max-h-[760px] space-y-1.5 overflow-y-auto pr-1">
              {filteredItems.map((it) => {
                const active = it.player.id === selectedId;
                return (
                  <button
                    key={it.player.id}
                    type="button"
                    onClick={() => selectPlayer(it)}
                    className={`flex w-full items-center gap-2.5 border p-2 text-left transition-colors cursor-pointer ${
                      active
                        ? "border-brand bg-brand-tint text-brand-strong"
                        : "border-line bg-night text-ivory hover:border-brass"
                    }`}
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden border border-line bg-surface-stage">
                      {it.player.avatar_url ? (
                        <img
                          src={it.player.avatar_url}
                          alt={it.player.display_name}
                          className="h-full w-full object-cover object-top"
                        />
                      ) : (
                        <span className="font-mono text-[10px] font-bold text-brass">
                          {it.player.display_name.slice(0, 2).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-bold">{it.player.display_name}</span>
                        {it.config ? (
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full bg-brass"
                            title="Customized"
                          />
                        ) : null}
                      </div>
                      <div className="truncate font-mono text-[10px] text-ivory-muted">
                        @{it.player.handle}
                        {it.team ? ` · [${it.team.tag}]` : ""}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Preview + Element Editor */}
          {selectedItem && resolvedPreview ? (
            <div className="xl:col-span-9 space-y-5 min-w-0">
              {/* Top Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[3px] border border-line bg-surface-card p-4">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden border border-line bg-night p-1">
                    {selectedItem.team?.logo_url ? (
                      <img
                        src={selectedItem.team.logo_url}
                        alt={selectedItem.team.name}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <span className="font-mono text-xs font-bold text-brass">
                        {selectedItem.team?.tag ?? "FA"}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-base font-bold text-fg truncate">
                      {selectedItem.player.display_name}
                    </div>
                    <div className="font-mono text-[11px] text-fg-muted truncate">
                      @{selectedItem.player.handle} ·{" "}
                      {selectedItem.team ? `${selectedItem.team.name} [${selectedItem.team.tag}]` : "Free Agent"}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex h-9 items-center gap-2 border border-line bg-night px-3 text-xs text-ivory cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.enabled}
                      onChange={(e) => setDraft((c) => ({ ...c, enabled: e.target.checked }))}
                      className="h-3.5 w-3.5 accent-brass"
                    />
                    Visible on player&apos;s profile
                  </label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={downloading !== null}
                    onClick={() => void handleDownload("front")}
                  >
                    <Download className="h-3.5 w-3.5" /> Front PNG
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={downloading !== null}
                    onClick={() => void handleDownload("back")}
                  >
                    <Download className="h-3.5 w-3.5" /> Back PNG
                  </Button>
                  {canEdit ? (
                    <>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={saving}
                        onClick={() => void handleReset()}
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Reset
                      </Button>
                      <Button
                        type="button"
                        variant="brass"
                        size="sm"
                        disabled={saving}
                        onClick={() => void handleSave()}
                      >
                        <Save className="h-3.5 w-3.5" />
                        {saving ? "Saving..." : "Save Card"}
                      </Button>
                    </>
                  ) : null}
                </div>
              </div>

              {/* Live Side-by-Side Front & Back Preview */}
              <div className="grid gap-4 sm:grid-cols-2 rounded-[3px] border border-line bg-surface-stage p-4 sm:p-5">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.2em] text-fg-on-stage-muted">
                    <span>Front Card Preview</span>
                    <button
                      type="button"
                      onClick={() => setEditorSide("front")}
                      className={`px-2 py-0.5 border cursor-pointer ${
                        editorSide === "front"
                          ? "border-brand bg-brand text-brand-ink"
                          : "border-white/20 text-white hover:border-white"
                      }`}
                    >
                      Edit Front
                    </button>
                  </div>
                  <OfficialPlayerCard card={resolvedPreview} side="front" className="border border-white/15" />
                </div>
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.2em] text-fg-on-stage-muted">
                    <span>Back Card Preview</span>
                    <button
                      type="button"
                      onClick={() => setEditorSide("back")}
                      className={`px-2 py-0.5 border cursor-pointer ${
                        editorSide === "back"
                          ? "border-brand bg-brand text-brand-ink"
                          : "border-white/20 text-white hover:border-white"
                      }`}
                    >
                      Edit Back
                    </button>
                  </div>
                  <OfficialPlayerCard card={resolvedPreview} side="back" className="border border-white/15" />
                </div>
              </div>

              {/* Element Editor Controls */}
              <div className="rounded-[3px] border border-line bg-surface-card p-5 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setEditorSide("front")}
                      className={`h-9 border px-4 text-xs font-bold uppercase tracking-wider cursor-pointer ${
                        editorSide === "front"
                          ? "border-brand bg-brand text-brand-ink"
                          : "border-line bg-night text-ivory-muted hover:border-brass"
                      }`}
                    >
                      Front Side Elements
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditorSide("back")}
                      className={`h-9 border px-4 text-xs font-bold uppercase tracking-wider cursor-pointer ${
                        editorSide === "back"
                          ? "border-brand bg-brand text-brand-ink"
                          : "border-line bg-night text-ivory-muted hover:border-brass"
                      }`}
                    >
                      Back Side Elements
                    </button>
                  </div>
                </div>

                {/* Shared Theme Row */}
                <div className="grid gap-4 sm:grid-cols-3 border-b border-line pb-4">
                  <ColorInput
                    label="Card Glow Accent Color"
                    value={draft.accentColor}
                    onChange={(val) =>
                      setDraft((c) => ({
                        ...c,
                        accentColor: val,
                      }))
                    }
                    fallback="#f5a623"
                  />
                  <label className="space-y-1 block">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-ivory-muted">
                      Front Font (Top &amp; Footer)
                    </span>
                    <select
                      value={draft.frontFont}
                      onChange={(e) =>
                        setDraft((c) => ({
                          ...c,
                          frontFont: e.target.value as CardFrontFontId,
                        }))
                      }
                      className="input-ds h-9 py-0 text-xs"
                    >
                      {CARD_FRONT_FONTS.map((f) => (
                        <option key={f.value} value={f.value}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="flex items-end">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() =>
                        setDraft((c) => ({
                          ...c,
                          front: {
                            ...c.front,
                            teamLogoUrl: null,
                            teamNameText: null,
                            watermarkUrl: null,
                            footerNameText: null,
                          },
                          back: {
                            ...c.back,
                            teamLogoUrl: null,
                            playerNameText: null,
                            footerNameText: null,
                            infoRows: null,
                            stats: null,
                          },
                        }))
                      }
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Sync All From Player &amp; Team
                    </Button>
                  </div>
                </div>

                {editorSide === "front" ? (
                  <div className="space-y-6">
                    {/* 1. Team Logo Badge (Top) */}
                    <fieldset className="space-y-3 border border-line bg-night/40 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <legend className="text-xs font-bold uppercase tracking-wider text-brass">
                          1. Team Logo (Front Top)
                        </legend>
                        <label className="inline-flex items-center gap-2 text-xs text-ivory cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.front.showLogo}
                            onChange={(e) => updateFront("showLogo", e.target.checked)}
                            className="accent-brass"
                          />
                          Show Logo Badge
                        </label>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        <ImageField
                          label="Team Logo Override (leave empty to use team's logo)"
                          value={draft.front.teamLogoUrl}
                          placeholder={selectedItem.team?.logo_url ?? "Upload logo PNG or paste URL"}
                          uploading={uploadingKey === "front-logo"}
                          onChange={(v) => updateFront("teamLogoUrl", v)}
                          onClear={() => updateFront("teamLogoUrl", null)}
                          clearLabel="Use Team Logo"
                          onUpload={(file) =>
                            void handleUpload("front-logo", file, "logos", "square_logo", (url) =>
                              updateFront("teamLogoUrl", url),
                            )
                          }
                        />
                        <SliderInput
                          label="Logo Size"
                          value={draft.front.logoSize}
                          min={48}
                          max={240}
                          unit="px"
                          onChange={(v) => updateFront("logoSize", v)}
                        />
                        <SliderInput
                          label="Logo X Offset"
                          value={draft.front.logoX}
                          min={-420}
                          max={420}
                          unit="px"
                          onChange={(v) => updateFront("logoX", v)}
                        />
                        <SliderInput
                          label="Logo Y Position"
                          value={draft.front.logoY}
                          min={0}
                          max={500}
                          unit="px"
                          onChange={(v) => updateFront("logoY", v)}
                        />
                        <SliderInput
                          label="Corner Radius"
                          value={draft.front.logoRadius}
                          min={0}
                          max={120}
                          unit="px"
                          onChange={(v) => updateFront("logoRadius", v)}
                        />
                        <SliderInput
                          label="Inner Padding"
                          value={draft.front.logoPadding}
                          min={0}
                          max={48}
                          unit="px"
                          onChange={(v) => updateFront("logoPadding", v)}
                        />
                        <ColorInput
                          label="Badge Background"
                          value={draft.front.logoBgColor}
                          onChange={(v) => updateFront("logoBgColor", v)}
                          fallback="#0a0a0b"
                        />
                        <ColorInput
                          label="Badge Border"
                          value={draft.front.logoBorderColor}
                          onChange={(v) => updateFront("logoBorderColor", v)}
                          fallback="#262626"
                        />
                      </div>
                    </fieldset>

                    {/* 2. Giant Team Name (Behind Portrait) */}
                    <fieldset className="space-y-3 border border-line bg-night/40 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <legend className="text-xs font-bold uppercase tracking-wider text-brass">
                          2. Giant Team Name (Behind Player)
                        </legend>
                        <label className="inline-flex items-center gap-2 text-xs text-ivory cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.front.showTeamName}
                            onChange={(e) => updateFront("showTeamName", e.target.checked)}
                            className="accent-brass"
                          />
                          Show Team Name
                        </label>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        <label className="space-y-1 sm:col-span-2 block">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-ivory-muted">
                            Team Name Text (blank = auto from team)
                          </span>
                          <input
                            type="text"
                            maxLength={40}
                            value={draft.front.teamNameText ?? ""}
                            placeholder={selectedItem.team?.name.toUpperCase() ?? "CHARMINAR"}
                            onChange={(e) =>
                              updateFront("teamNameText", e.target.value ? e.target.value : null)
                            }
                            className="input-ds h-9 text-xs uppercase"
                          />
                        </label>
                        <ColorInput
                          label="Text Color"
                          value={draft.front.teamNameColor}
                          onChange={(v) => updateFront("teamNameColor", v)}
                          fallback="#ffffff"
                        />
                        <SliderInput
                          label="Font Size"
                          value={draft.front.teamNameSize}
                          min={100}
                          max={560}
                          unit="px"
                          onChange={(v) => updateFront("teamNameSize", v)}
                        />
                        <SliderInput
                          label="Vertical Position (Y)"
                          value={draft.front.teamNameY}
                          min={0}
                          max={760}
                          unit="px"
                          onChange={(v) => updateFront("teamNameY", v)}
                        />
                        <SliderInput
                          label="Letter Spacing"
                          value={draft.front.teamNameLetterSpacing}
                          min={-18}
                          max={30}
                          unit="px"
                          onChange={(v) => updateFront("teamNameLetterSpacing", v)}
                        />
                        <SliderInput
                          label="Opacity"
                          value={draft.front.teamNameOpacity}
                          min={0.1}
                          max={1}
                          step={0.05}
                          onChange={(v) => updateFront("teamNameOpacity", v)}
                        />
                      </div>
                    </fieldset>

                    {/* 3. Player Portrait Cutout */}
                    <fieldset className="space-y-3 border border-line bg-night/40 p-4">
                      <legend className="text-xs font-bold uppercase tracking-wider text-brass">
                        3. Player Portrait Cutout (Foreground)
                      </legend>
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        <ImageField
                          label="Player Card Portrait (transparent PNG cutout recommended)"
                          help="Auto-fitted at 1080×1350 (4:5) preserving PNG transparency. Leave blank to reuse profile avatar."
                          value={draft.front.portraitUrl}
                          placeholder={selectedItem.player.avatar_url ?? "Upload transparent PNG cutout"}
                          uploading={uploadingKey === "front-portrait"}
                          onChange={(v) => updateFront("portraitUrl", v)}
                          onClear={() => updateFront("portraitUrl", null)}
                          clearLabel="Use Profile Avatar"
                          onUpload={(file) =>
                            void handleUpload("front-portrait", file, "players", "card_portrait", (url) =>
                              updateFront("portraitUrl", url),
                            )
                          }
                        />
                        <label className="space-y-1 block">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-ivory-muted">
                            Portrait Fit
                          </span>
                          <select
                            value={draft.front.portraitFit}
                            onChange={(e) =>
                              updateFront("portraitFit", e.target.value as "contain" | "cover")
                            }
                            className="input-ds h-9 py-0 text-xs"
                          >
                            <option value="contain">Contain (Full Cutout)</option>
                            <option value="cover">Cover (Fill Frame)</option>
                          </select>
                        </label>
                        <SliderInput
                          label="Scale / Zoom"
                          value={draft.front.portraitScale}
                          min={0.5}
                          max={2.2}
                          step={0.05}
                          unit="×"
                          onChange={(v) => updateFront("portraitScale", v)}
                        />
                        <SliderInput
                          label="Offset X"
                          value={draft.front.portraitX}
                          min={-400}
                          max={400}
                          unit="px"
                          onChange={(v) => updateFront("portraitX", v)}
                        />
                        <SliderInput
                          label="Offset Y"
                          value={draft.front.portraitY}
                          min={-400}
                          max={400}
                          unit="px"
                          onChange={(v) => updateFront("portraitY", v)}
                        />
                      </div>
                    </fieldset>

                    {/* 4. Background & Watermark */}
                    <fieldset className="space-y-3 border border-line bg-night/40 p-4">
                      <legend className="text-xs font-bold uppercase tracking-wider text-brass">
                        4. Background &amp; Watermark
                      </legend>
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        <ColorInput
                          label="Base Background"
                          value={draft.front.bgColor}
                          onChange={(v) => updateFront("bgColor", v)}
                          fallback="#050402"
                        />
                        <label className="flex items-center justify-between border border-line bg-night px-3 py-2 text-xs text-ivory cursor-pointer">
                          <span>Golden Energy Streaks</span>
                          <input
                            type="checkbox"
                            checked={draft.front.showEnergyStreaks}
                            onChange={(e) => updateFront("showEnergyStreaks", e.target.checked)}
                            className="accent-brass"
                          />
                        </label>
                        <label className="flex items-center justify-between border border-line bg-night px-3 py-2 text-xs text-ivory cursor-pointer">
                          <span>Show Watermark Logo</span>
                          <input
                            type="checkbox"
                            checked={draft.front.showWatermark}
                            onChange={(e) => updateFront("showWatermark", e.target.checked)}
                            className="accent-brass"
                          />
                        </label>
                        <ImageField
                          label="Custom Front Background Image (optional)"
                          value={draft.front.bgImageUrl}
                          placeholder="Leave empty for built-in dark glow"
                          uploading={uploadingKey === "front-bg"}
                          onChange={(v) => updateFront("bgImageUrl", v)}
                          onClear={() => updateFront("bgImageUrl", null)}
                          clearLabel="Use Built-In"
                          onUpload={(file) =>
                            void handleUpload("front-bg", file, "cards", "card_background", (url) =>
                              updateFront("bgImageUrl", url),
                            )
                          }
                        />
                        <SliderInput
                          label="Watermark Opacity"
                          value={draft.front.watermarkOpacity}
                          min={0}
                          max={0.6}
                          step={0.02}
                          onChange={(v) => updateFront("watermarkOpacity", v)}
                        />
                      </div>
                    </fieldset>

                    {/* 5. Footer Player Name */}
                    <fieldset className="space-y-3 border border-line bg-night/40 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <legend className="text-xs font-bold uppercase tracking-wider text-brass">
                          5. Bottom Footer Bar (Player Name)
                        </legend>
                        <label className="inline-flex items-center gap-2 text-xs text-ivory cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.front.showFooter}
                            onChange={(e) => updateFront("showFooter", e.target.checked)}
                            className="accent-brass"
                          />
                          Show Footer Bar
                        </label>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        <label className="space-y-1 sm:col-span-2 block">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-ivory-muted">
                            Player Name Text (same condensed font as top)
                          </span>
                          <input
                            type="text"
                            maxLength={48}
                            value={draft.front.footerNameText ?? ""}
                            placeholder={resolvedPreview.front.footerNameText}
                            onChange={(e) =>
                              updateFront("footerNameText", e.target.value ? e.target.value : null)
                            }
                            className="input-ds h-9 text-xs uppercase"
                          />
                        </label>
                        <ColorInput
                          label="Bar Background"
                          value={draft.front.footerBgColor}
                          onChange={(v) => updateFront("footerBgColor", v)}
                          fallback="#000000"
                        />
                        <ColorInput
                          label="Text Color"
                          value={draft.front.footerTextColor}
                          onChange={(v) => updateFront("footerTextColor", v)}
                          fallback="#ffffff"
                        />
                        <SliderInput
                          label="Text Size"
                          value={draft.front.footerTextSize}
                          min={32}
                          max={120}
                          unit="px"
                          onChange={(v) => updateFront("footerTextSize", v)}
                        />
                        <SliderInput
                          label="Letter Spacing"
                          value={draft.front.footerLetterSpacing}
                          min={-4}
                          max={20}
                          unit="px"
                          onChange={(v) => updateFront("footerLetterSpacing", v)}
                        />
                        <SliderInput
                          label="Bar Height"
                          value={draft.front.footerHeight}
                          min={60}
                          max={200}
                          unit="px"
                          onChange={(v) => updateFront("footerHeight", v)}
                        />
                      </div>
                    </fieldset>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {/* Back 1. Header Logo & Label */}
                    <fieldset className="space-y-3 border border-line bg-night/40 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <legend className="text-xs font-bold uppercase tracking-wider text-brass">
                          1. Header Team Logo &amp; Label
                        </legend>
                        <label className="inline-flex items-center gap-2 text-xs text-ivory cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.back.showLogo}
                            onChange={(e) => updateBack("showLogo", e.target.checked)}
                            className="accent-brass"
                          />
                          Show Header Logo
                        </label>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        <ImageField
                          label="Back Header Logo Override (blank = matches front/team logo)"
                          value={draft.back.teamLogoUrl}
                          placeholder={resolvedPreview.front.teamLogoUrl ?? "Upload logo PNG or paste URL"}
                          uploading={uploadingKey === "back-logo"}
                          onChange={(v) => updateBack("teamLogoUrl", v)}
                          onClear={() => updateBack("teamLogoUrl", null)}
                          clearLabel="Match Front Logo"
                          onUpload={(file) =>
                            void handleUpload("back-logo", file, "logos", "square_logo", (url) =>
                              updateBack("teamLogoUrl", url),
                            )
                          }
                        />
                        <label className="space-y-1 block">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-ivory-muted">
                            Header Label Text
                          </span>
                          <input
                            type="text"
                            maxLength={32}
                            value={draft.back.headerLabel}
                            onChange={(e) => updateBack("headerLabel", e.target.value)}
                            className="input-ds h-9 text-xs uppercase"
                          />
                        </label>
                        <ColorInput
                          label="Header Label Color"
                          value={draft.back.headerLabelColor}
                          onChange={(v) => updateBack("headerLabelColor", v)}
                          fallback="#f5a623"
                        />
                        <SliderInput
                          label="Header Label Size"
                          value={draft.back.headerLabelSize}
                          min={16}
                          max={54}
                          unit="px"
                          onChange={(v) => updateBack("headerLabelSize", v)}
                        />
                        <SliderInput
                          label="Logo Size"
                          value={draft.back.logoSize}
                          min={48}
                          max={220}
                          unit="px"
                          onChange={(v) => updateBack("logoSize", v)}
                        />
                        <SliderInput
                          label="Corner Radius"
                          value={draft.back.logoRadius}
                          min={0}
                          max={110}
                          unit="px"
                          onChange={(v) => updateBack("logoRadius", v)}
                        />
                        <ColorInput
                          label="Logo Badge BG"
                          value={draft.back.logoBgColor}
                          onChange={(v) => updateBack("logoBgColor", v)}
                          fallback="#0a0a0b"
                        />
                      </div>
                    </fieldset>

                    {/* Back 2. Player Name & Divider */}
                    <fieldset className="space-y-3 border border-line bg-night/40 p-4">
                      <legend className="text-xs font-bold uppercase tracking-wider text-brass">
                        2. Player Name Heading &amp; Divider
                      </legend>
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        <label className="space-y-1 sm:col-span-2 block">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-ivory-muted">
                            Main Heading Name (blank = auto)
                          </span>
                          <input
                            type="text"
                            maxLength={48}
                            value={draft.back.playerNameText ?? ""}
                            placeholder={resolvedPreview.back.playerNameText}
                            onChange={(e) =>
                              updateBack("playerNameText", e.target.value ? e.target.value : null)
                            }
                            className="input-ds h-9 text-xs uppercase"
                          />
                        </label>
                        <ColorInput
                          label="Heading Color"
                          value={draft.back.playerNameColor}
                          onChange={(v) => updateBack("playerNameColor", v)}
                          fallback="#ffffff"
                        />
                        <SliderInput
                          label="Heading Font Size"
                          value={draft.back.playerNameSize}
                          min={42}
                          max={160}
                          unit="px"
                          onChange={(v) => updateBack("playerNameSize", v)}
                        />
                        <ColorInput
                          label="Divider Line Color"
                          value={draft.back.dividerColor}
                          onChange={(v) => updateBack("dividerColor", v)}
                          fallback="#f5a623"
                        />
                      </div>
                    </fieldset>

                    {/* Back 3. Info Rows */}
                    <fieldset className="space-y-3 border border-line bg-night/40 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <legend className="text-xs font-bold uppercase tracking-wider text-brass">
                          3. Info Details (Role, IGN ID, Social, Team…)
                        </legend>
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => updateBack("infoRows", null)}
                          >
                            Auto-Fill From Profile
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={activeInfoRows.length >= 8}
                            onClick={() =>
                              updateBack("infoRows", [
                                ...activeInfoRows,
                                { label: "FIELD", value: "VALUE" },
                              ])
                            }
                          >
                            <Plus className="h-3.5 w-3.5" /> Add Row
                          </Button>
                        </div>
                      </div>
                      <div className="space-y-2">
                        {activeInfoRows.map((row, idx) => (
                          <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                            <input
                              type="text"
                              maxLength={32}
                              value={row.label}
                              placeholder="LABEL"
                              onChange={(e) => {
                                const next = activeInfoRows.map((r, i) =>
                                  i === idx ? { ...r, label: e.target.value } : r,
                                );
                                updateBack("infoRows", next);
                              }}
                              className="input-ds col-span-4 h-9 text-xs uppercase"
                            />
                            <input
                              type="text"
                              maxLength={80}
                              value={row.value}
                              placeholder="Value"
                              onChange={(e) => {
                                const next = activeInfoRows.map((r, i) =>
                                  i === idx ? { ...r, value: e.target.value } : r,
                                );
                                updateBack("infoRows", next);
                              }}
                              className="input-ds col-span-7 h-9 text-xs"
                            />
                            <Button
                              type="button"
                              variant="danger"
                              size="icon"
                              disabled={activeInfoRows.length <= 1}
                              onClick={() =>
                                updateBack(
                                  "infoRows",
                                  activeInfoRows.filter((_, i) => i !== idx),
                                )
                              }
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    </fieldset>

                    {/* Back 4. Stats Grid */}
                    <fieldset className="space-y-3 border border-line bg-night/40 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <legend className="text-xs font-bold uppercase tracking-wider text-brass">
                          4. Stats Tiles (Age, K/D, Avg Damage, Headshot Rate, Wins, MVPs)
                        </legend>
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => updateBack("stats", null)}
                          >
                            Auto-Fill Defaults
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={activeStats.length >= 9}
                            onClick={() =>
                              updateBack("stats", [
                                ...activeStats,
                                { label: "STAT", value: "00" },
                              ])
                            }
                          >
                            <Plus className="h-3.5 w-3.5" /> Add Stat
                          </Button>
                        </div>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-3">
                        <ColorInput
                          label="Tile Background"
                          value={draft.back.statCardBg}
                          onChange={(v) => updateBack("statCardBg", v)}
                          fallback="#080604"
                        />
                        <ColorInput
                          label="Top Bar & Label Color"
                          value={draft.back.statAccentColor}
                          onChange={(v) => updateBack("statAccentColor", v)}
                          fallback="#f5a623"
                        />
                        <ColorInput
                          label="Value Color"
                          value={draft.back.statValueColor}
                          onChange={(v) => updateBack("statValueColor", v)}
                          fallback="#ffffff"
                        />
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 pt-1">
                        {activeStats.map((st, idx) => (
                          <div
                            key={idx}
                            className="space-y-1.5 border border-line bg-night p-2.5"
                          >
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                maxLength={32}
                                value={st.label}
                                placeholder="LABEL"
                                onChange={(e) => {
                                  const next = activeStats.map((x, i) =>
                                    i === idx ? { ...x, label: e.target.value } : x,
                                  );
                                  updateBack("stats", next);
                                }}
                                className="input-ds h-8 flex-1 text-[11px] uppercase"
                              />
                              <button
                                type="button"
                                disabled={activeStats.length <= 1}
                                onClick={() =>
                                  updateBack(
                                    "stats",
                                    activeStats.filter((_, i) => i !== idx),
                                  )
                                }
                                className="text-ivory-muted hover:text-danger disabled:opacity-30 cursor-pointer p-1"
                                aria-label={`Remove stat ${st.label}`}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            <input
                              type="text"
                              maxLength={24}
                              value={st.value}
                              placeholder="00"
                              onChange={(e) => {
                                const next = activeStats.map((x, i) =>
                                  i === idx ? { ...x, value: e.target.value } : x,
                                );
                                updateBack("stats", next);
                              }}
                              className="input-ds h-9 text-sm font-bold"
                            />
                          </div>
                        ))}
                      </div>
                    </fieldset>

                    {/* Back 5. Background & Footer */}
                    <fieldset className="space-y-3 border border-line bg-night/40 p-4">
                      <legend className="text-xs font-bold uppercase tracking-wider text-brass">
                        5. Back Background &amp; Footer Player Name
                      </legend>
                      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        <ColorInput
                          label="Base Background"
                          value={draft.back.bgColor}
                          onChange={(v) => updateBack("bgColor", v)}
                          fallback="#050402"
                        />
                        <label className="flex items-center justify-between border border-line bg-night px-3 py-2 text-xs text-ivory cursor-pointer">
                          <span>Golden Energy Streaks</span>
                          <input
                            type="checkbox"
                            checked={draft.back.showEnergyStreaks}
                            onChange={(e) => updateBack("showEnergyStreaks", e.target.checked)}
                            className="accent-brass"
                          />
                        </label>
                        <label className="flex items-center justify-between border border-line bg-night px-3 py-2 text-xs text-ivory cursor-pointer">
                          <span>Show Footer Bar</span>
                          <input
                            type="checkbox"
                            checked={draft.back.showFooter}
                            onChange={(e) => updateBack("showFooter", e.target.checked)}
                            className="accent-brass"
                          />
                        </label>
                        <ImageField
                          label="Custom Back Background Image (optional)"
                          value={draft.back.bgImageUrl}
                          placeholder="Leave empty for built-in dark glow"
                          uploading={uploadingKey === "back-bg"}
                          onChange={(v) => updateBack("bgImageUrl", v)}
                          onClear={() => updateBack("bgImageUrl", null)}
                          clearLabel="Use Built-In"
                          onUpload={(file) =>
                            void handleUpload("back-bg", file, "cards", "card_background", (url) =>
                              updateBack("bgImageUrl", url),
                            )
                          }
                        />
                        <label className="space-y-1 sm:col-span-2 block">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-ivory-muted">
                            Footer Player Name (blank = mirror front footer)
                          </span>
                          <input
                            type="text"
                            maxLength={48}
                            value={draft.back.footerNameText ?? ""}
                            placeholder={resolvedPreview.back.footerNameText}
                            onChange={(e) =>
                              updateBack("footerNameText", e.target.value ? e.target.value : null)
                            }
                            className="input-ds h-9 text-xs uppercase"
                          />
                        </label>
                        <ColorInput
                          label="Footer Bar BG"
                          value={draft.back.footerBgColor}
                          onChange={(v) => updateBack("footerBgColor", v)}
                          fallback="#000000"
                        />
                        <ColorInput
                          label="Footer Text Color"
                          value={draft.back.footerTextColor}
                          onChange={(v) => updateBack("footerTextColor", v)}
                          fallback="#ffffff"
                        />
                        <SliderInput
                          label="Footer Text Size"
                          value={draft.back.footerTextSize}
                          min={18}
                          max={68}
                          unit="px"
                          onChange={(v) => updateBack("footerTextSize", v)}
                        />
                        <SliderInput
                          label="Footer Letter Spacing"
                          value={draft.back.footerLetterSpacing}
                          min={-2}
                          max={16}
                          unit="px"
                          onChange={(v) => updateBack("footerLetterSpacing", v)}
                        />
                        <SliderInput
                          label="Footer Bar Height"
                          value={draft.back.footerHeight}
                          min={44}
                          max={150}
                          unit="px"
                          onChange={(v) => updateBack("footerHeight", v)}
                        />
                      </div>
                    </fieldset>
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
