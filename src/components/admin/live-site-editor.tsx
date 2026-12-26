"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ExternalLink,
  Eye,
  EyeOff,
  Plus,
  RotateCcw,
  Save,
  Settings2,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  SITE_BRANDING_PAGE_KEY,
  mergeSiteBranding,
  type SiteBranding,
} from "@/lib/site-branding-shared";
import { broadcastSiteUpdate } from "@/components/providers/live-refresh";

const DRAFT_KEY = "ca-live-edit-draft-v1";

export const SOCIAL_PLATFORM_OPTIONS = [
  { value: "instagram", label: "Instagram" },
  { value: "youtube", label: "YouTube" },
  { value: "x", label: "X (Twitter)" },
  { value: "discord", label: "Discord" },
  { value: "twitch", label: "Twitch" },
  { value: "kick", label: "Kick" },
  { value: "facebook", label: "Facebook" },
  { value: "threads", label: "Threads" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "telegram", label: "Telegram" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "tiktok", label: "TikTok" },
  { value: "reddit", label: "Reddit" },
  { value: "snapchat", label: "Snapchat" },
  { value: "website", label: "Website" },
  { value: "other", label: "Other" },
] as const;

interface AboutDraft {
  title: string;
  subtitle: string;
  intro: string;
  mission: string;
  training_note: string;
  founder_name: string;
  founder_handle: string;
  founder_profile_url: string;
  instagram_url: string;
  instagram_handle: string;
}

const DEFAULT_ABOUT: AboutDraft = {
  title: "About Us",
  subtitle: "Built by players who love competitive esports and want to help more players grow.",
  intro:
    "We are players who are passionate about playing esports and want to encourage everyone who loves the game. Charminar Arena is a place where players can train, build confidence with their squad, and compete in friendly, well-run tournaments.",
  mission:
    "Whether you are entering your first custom lobby or sharpening your team comms for brackets, we focus on fair play, clear schedules, and giving every player a space to improve.",
  training_note:
    "Practice in open scrims, test new lineups across active games, review match results on the leaderboards, and keep following our Instagram page for upcoming tournament drops and updates.",
  founder_name: "Ruthwik Goparaju",
  founder_handle: "@ruthwik",
  founder_profile_url: "/players/ruthwik",
  instagram_url: "https://www.instagram.com/charminararena",
  instagram_handle: "@charminararena",
};

interface EditableSocialLink {
  id: string;
  platform: string;
  label: string;
  handle: string;
  url: string;
  sort_order: number;
  is_visible: boolean;
}

interface SavedDraft {
  branding?: Partial<SiteBranding>;
  about?: Partial<AboutDraft>;
  updatedAt: number;
}

function readDraft(): SavedDraft | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedDraft;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function writeDraft(draft: SavedDraft | null): void {
  try {
    if (!draft) {
      window.localStorage.removeItem(DRAFT_KEY);
    } else {
      window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    }
  } catch {
    // ignore storage errors
  }
}

async function readJsonSafe(res: Response): Promise<{ error?: string; url?: string; data?: unknown }> {
  const txt = await res.text();
  if (!txt) return {};
  try {
    return JSON.parse(txt) as { error?: string; url?: string; data?: unknown };
  } catch {
    return { error: `Unexpected server response (${res.status}).` };
  }
}

type SectionTab = "brand" | "hero" | "links" | "about" | "footer";

/**
 * Discreet Super-Admin-only Live Page Editor.
 * - Mounted strictly when `isSuperAdminRole(actor?.role) === true`.
 * - Hidden during normal browsing; opened only from Admin Dashboard (`?edit=1`).
 * - Edits strictly website pages & social links (never players, bans, or roles).
 */
export function LiveSiteEditor({
  initialBranding,
  initialAbout,
}: {
  initialBranding: SiteBranding;
  initialAbout: Partial<AboutDraft>;
}) {
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const searchParams = useSearchParams();
  const isAdminRoute = pathname.startsWith("/admin");
  const editParam = searchParams.get("edit") === "1";

  const [open, setOpen] = useState(editParam);
  const [section, setSection] = useState<SectionTab>(
    pathname.startsWith("/about") ? "about" : "brand",
  );
  const [branding, setBranding] = useState<SiteBranding>(() => initialBranding);
  const [about, setAbout] = useState<AboutDraft>(() => ({ ...DEFAULT_ABOUT, ...initialAbout }));
  const [dirtyBranding, setDirtyBranding] = useState(false);
  const [dirtyAbout, setDirtyAbout] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  // Live social media links manager (adds/edits/toggles future social platforms)
  const [socials, setSocials] = useState<EditableSocialLink[]>([]);
  const [socialsLoaded, setSocialsLoaded] = useState(false);
  const [socialBusy, setSocialBusy] = useState(false);
  const [newPlatform, setNewPlatform] = useState<string>("instagram");
  const [newLabel, setNewLabel] = useState("");
  const [newHandle, setNewHandle] = useState("");
  const [newUrl, setNewUrl] = useState("");

  useEffect(() => {
    if (!editParam) return;
    let active = true;
    queueMicrotask(() => {
      if (active) setOpen(true);
    });
    return () => {
      active = false;
    };
  }, [editParam]);

  useEffect(() => {
    let active = true;
    const draft = readDraft();
    if (!draft) return;
    queueMicrotask(() => {
      if (!active) return;
      if (draft.branding) {
        setBranding(mergeSiteBranding({ ...initialBranding, ...draft.branding }));
        setDirtyBranding(true);
      }
      if (draft.about) {
        setAbout((cur) => ({ ...cur, ...draft.about }));
        setDirtyAbout(true);
      }
    });
    return () => {
      active = false;
    };
  }, [initialBranding]);

  const loadSocials = async () => {
    try {
      const res = await fetch("/api/admin/social_links", { cache: "no-store" });
      const json = await readJsonSafe(res);
      if (res.ok && Array.isArray(json.data)) {
        setSocials(json.data as EditableSocialLink[]);
      }
    } catch {
      // ignore transient error
    } finally {
      setSocialsLoaded(true);
    }
  };

  useEffect(() => {
    if (!open || section !== "links" || socialsLoaded) return;
    let active = true;
    void fetch("/api/admin/social_links", { cache: "no-store" })
      .then((res) => readJsonSafe(res).then((json) => ({ ok: res.ok, json })))
      .then(({ ok, json }) => {
        if (!active) return;
        if (ok && Array.isArray(json.data)) {
          setSocials(json.data as EditableSocialLink[]);
        }
      })
      .catch(() => {
        // ignore transient error
      })
      .finally(() => {
        if (active) setSocialsLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [open, section, socialsLoaded]);

  const unsavedCount = useMemo(
    () => (dirtyBranding ? 1 : 0) + (dirtyAbout ? 1 : 0),
    [dirtyBranding, dirtyAbout],
  );

  // Stay completely invisible on Admin Desk and on public pages unless opened via `?edit=1`
  // (or while an unpublished local draft exists so the admin can resume quietly).
  if (isAdminRoute || (!open && !editParam && unsavedCount === 0)) return null;

  const closeEditor = () => {
    setOpen(false);
    if (editParam) {
      const next = new URLSearchParams(searchParams.toString());
      next.delete("edit");
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    }
  };

  const updateBranding = <K extends keyof SiteBranding>(key: K, value: SiteBranding[K]) => {
    setBranding((cur) => {
      const next = { ...cur, [key]: value };
      const existing = readDraft();
      writeDraft({
        ...existing,
        branding: { ...(existing?.branding ?? {}), [key]: value },
        updatedAt: Date.now(),
      });
      return next;
    });
    setDirtyBranding(true);
    setNotice(null);
  };

  const updateAbout = <K extends keyof AboutDraft>(key: K, value: AboutDraft[K]) => {
    setAbout((cur) => {
      const next = { ...cur, [key]: value };
      const existing = readDraft();
      writeDraft({
        ...existing,
        about: { ...(existing?.about ?? {}), [key]: value },
        updatedAt: Date.now(),
      });
      return next;
    });
    setDirtyAbout(true);
    setNotice(null);
  };

  const handleUpload = async (
    key: string,
    file: File,
    folder: string,
    apply: (url: string) => void,
  ) => {
    setUploadingKey(key);
    setNotice(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", folder);
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const json = await readJsonSafe(res);
      if (!res.ok || !json.url) {
        setNotice({ kind: "err", text: json.error || "Upload failed." });
        return;
      }
      apply(json.url);
      setNotice({
        kind: "ok",
        text: "Image uploaded. Click Save & Publish Live to apply.",
      });
    } catch {
      setNotice({ kind: "err", text: "Network error uploading image." });
    } finally {
      setUploadingKey(null);
    }
  };

  const handlePublish = async () => {
    if (!dirtyBranding && !dirtyAbout) {
      broadcastSiteUpdate();
      router.refresh();
      setNotice({ kind: "ok", text: "No pending page edits — synced live." });
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      if (dirtyBranding) {
        const res = await fetch("/api/admin/page_content", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            page_key: SITE_BRANDING_PAGE_KEY,
            title: "Site Branding & Copy",
            subtitle: "Global logo, text, images, links, and footer copy.",
            body: { branding },
          }),
        });
        const json = await readJsonSafe(res);
        if (!res.ok) {
          setNotice({
            kind: "err",
            text: json.error || `Failed to save page branding (status ${res.status}).`,
          });
          return;
        }
      }

      if (dirtyAbout) {
        const res = await fetch("/api/admin/page_content", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            page_key: "about",
            title: about.title.trim() || "About Us",
            subtitle: about.subtitle.trim(),
            body: {
              intro: about.intro.trim(),
              mission: about.mission.trim(),
              training_note: about.training_note.trim(),
              founder_name: about.founder_name.trim(),
              founder_handle: about.founder_handle.trim(),
              founder_profile_url: about.founder_profile_url.trim(),
              instagram_url: about.instagram_url.trim(),
              instagram_handle: about.instagram_handle.trim(),
            },
          }),
        });
        const json = await readJsonSafe(res);
        if (!res.ok) {
          setNotice({
            kind: "err",
            text: json.error || `Failed to save About page (status ${res.status}).`,
          });
          return;
        }
      }

      writeDraft(null);
      setDirtyBranding(false);
      setDirtyAbout(false);
      broadcastSiteUpdate();
      router.refresh();
      setNotice({
        kind: "ok",
        text: "Saved permanently & updated live for everyone!",
      });
    } catch {
      setNotice({ kind: "err", text: "Connection error while saving. Please try again." });
    } finally {
      setSaving(false);
    }
  };

  const handleAddSocial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUrl.trim()) return;
    setSocialBusy(true);
    setNotice(null);
    const labelDef =
      newLabel.trim() ||
      SOCIAL_PLATFORM_OPTIONS.find((p) => p.value === newPlatform)?.label ||
      newPlatform;
    try {
      const res = await fetch("/api/admin/social_links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platform: newPlatform,
          label: labelDef,
          handle: newHandle.trim(),
          url: newUrl.trim(),
          sort_order: socials.length + 1,
          publish_status: "published",
          is_visible: true,
        }),
      });
      const json = await readJsonSafe(res);
      if (!res.ok) {
        setNotice({ kind: "err", text: json.error || "Could not add social link." });
        return;
      }
      setNewLabel("");
      setNewHandle("");
      setNewUrl("");
      broadcastSiteUpdate();
      router.refresh();
      await loadSocials();
      setNotice({ kind: "ok", text: `Added ${labelDef} link live!` });
    } catch {
      setNotice({ kind: "err", text: "Network error adding social link." });
    } finally {
      setSocialBusy(false);
    }
  };

  const handleToggleSocial = async (item: EditableSocialLink) => {
    setSocialBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/social_links/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_visible: !item.is_visible }),
      });
      const json = await readJsonSafe(res);
      if (!res.ok) {
        setNotice({ kind: "err", text: json.error || "Could not update social link." });
        return;
      }
      broadcastSiteUpdate();
      router.refresh();
      await loadSocials();
    } catch {
      setNotice({ kind: "err", text: "Network error updating social link." });
    } finally {
      setSocialBusy(false);
    }
  };

  const handleDeleteSocial = async (item: EditableSocialLink) => {
    setSocialBusy(true);
    setNotice(null);
    try {
      const res = await fetch(`/api/admin/social_links/${item.id}`, {
        method: "DELETE",
      });
      const json = await readJsonSafe(res);
      if (!res.ok) {
        setNotice({ kind: "err", text: json.error || "Could not remove social link." });
        return;
      }
      broadcastSiteUpdate();
      router.refresh();
      await loadSocials();
      setNotice({ kind: "ok", text: `Removed ${item.label} link.` });
    } catch {
      setNotice({ kind: "err", text: "Network error removing social link." });
    } finally {
      setSocialBusy(false);
    }
  };

  const handleDiscard = () => {
    writeDraft(null);
    setBranding(initialBranding);
    setAbout({ ...DEFAULT_ABOUT, ...initialAbout });
    setDirtyBranding(false);
    setDirtyAbout(false);
    setNotice({ kind: "ok", text: "Draft cleared — restored live published values." });
  };

  const tabs: Array<{ id: SectionTab; label: string }> = [
    { id: "brand", label: "Logo" },
    { id: "hero", label: "Hero" },
    { id: "links", label: "Links" },
    { id: "about", label: "About" },
    { id: "footer", label: "Footer" },
  ];

  return (
    <>
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          title="Resume page draft"
          className="fixed right-3 bottom-3 z-[60] inline-flex h-8 cursor-pointer items-center gap-1.5 border border-white/25 bg-[#0b0b0b]/90 px-2.5 text-[10px] font-bold uppercase tracking-wider text-white/85 backdrop-blur-sm hover:border-[#f0a02c] hover:text-[#f0a02c]"
        >
          <Settings2 className="h-3 w-3 text-[#f0a02c]" />
          Page Draft
        </button>
      ) : (
        <aside
          aria-label="Live page editor"
          className="fixed inset-y-0 right-0 z-[80] flex w-[min(390px,100vw)] flex-col border-l border-[#f0a02c]/70 bg-[#0b0b0b] text-[#fafafa] shadow-2xl"
        >
          <div className="flex items-center justify-between gap-2 border-b border-white/15 px-4 py-2.5">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#f0a02c]">
                <Settings2 className="h-3 w-3" />
                Live Page Editor
              </div>
              <p className="truncate text-[10px] text-white/60">
                {unsavedCount > 0
                  ? `${unsavedCount} unsaved page draft(s)`
                  : "Pages & social links only"}
              </p>
            </div>
            <button
              type="button"
              aria-label="Close live page editor"
              onClick={closeEditor}
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center border border-white/20 text-white/80 hover:border-[#f0a02c] hover:text-[#f0a02c]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-5 gap-1 border-b border-white/15 p-2">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSection(t.id)}
                className={`cursor-pointer border px-1 py-1.5 text-[10px] font-bold uppercase tracking-wider transition-colors ${
                  section === t.id
                    ? "border-[#f0a02c] bg-[#f0a02c] text-[#0a0a0a]"
                    : "border-white/15 bg-black text-white/80 hover:border-white/40"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-4 text-xs">
            {notice ? (
              <div
                className={`border px-3 py-2 text-xs ${
                  notice.kind === "ok"
                    ? "border-emerald-500/60 bg-emerald-950/60 text-emerald-200"
                    : "border-red-500/60 bg-red-950/60 text-red-200"
                }`}
              >
                {notice.text}
              </div>
            ) : null}

            {section === "brand" ? (
              <div className="space-y-3">
                <EditorInput
                  label="Site Name (2 words stack in header)"
                  value={branding.siteName}
                  onChange={(v) => updateBranding("siteName", v)}
                />
                <EditorInput
                  label="Logo Alt Text"
                  value={branding.logoAlt}
                  onChange={(v) => updateBranding("logoAlt", v)}
                />
                <EditorImage
                  label="Charminar Logo Image"
                  value={branding.logoUrl}
                  uploading={uploadingKey === "logo"}
                  onChange={(v) => updateBranding("logoUrl", v)}
                  onUpload={(f) =>
                    void handleUpload("logo", f, "logos", (url) => updateBranding("logoUrl", url))
                  }
                />
                <label className="grid gap-1">
                  <span className="text-[11px] text-white/70">Logo Height (24–64 px)</span>
                  <input
                    type="number"
                    min={24}
                    max={64}
                    value={branding.logoHeight}
                    onChange={(e) =>
                      updateBranding(
                        "logoHeight",
                        Math.min(64, Math.max(24, Number(e.target.value) || 42)),
                      )
                    }
                    className="h-9 border border-white/25 bg-black px-2.5 text-white outline-none focus:border-[#f0a02c]"
                  />
                </label>
              </div>
            ) : null}

            {section === "hero" ? (
              <div className="space-y-3">
                <EditorInput
                  label="Hero Subcopy"
                  value={branding.heroSubcopy}
                  onChange={(v) => updateBranding("heroSubcopy", v)}
                />
                <EditorInput
                  label="Hero Primary Button Label"
                  value={branding.heroPrimaryLabel}
                  onChange={(v) => updateBranding("heroPrimaryLabel", v)}
                />
                <EditorInput
                  label="Hero Primary Button Link"
                  value={branding.heroPrimaryHref}
                  onChange={(v) => updateBranding("heroPrimaryHref", v)}
                />
                <EditorImage
                  label="Hero / Banner Image (optional)"
                  value={branding.heroImageUrl}
                  uploading={uploadingKey === "hero"}
                  onChange={(v) => updateBranding("heroImageUrl", v)}
                  onUpload={(f) =>
                    void handleUpload("hero", f, "banners", (url) =>
                      updateBranding("heroImageUrl", url),
                    )
                  }
                />
              </div>
            ) : null}

            {section === "links" ? (
              <div className="space-y-4">
                <div className="space-y-2.5">
                  <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#f0a02c]">
                    Header Action Links
                  </div>
                  <EditorInput
                    label="Watch Live Label"
                    value={branding.headerWatchLabel}
                    onChange={(v) => updateBranding("headerWatchLabel", v)}
                  />
                  <EditorInput
                    label="Watch Live Link"
                    value={branding.headerWatchHref}
                    onChange={(v) => updateBranding("headerWatchHref", v)}
                  />
                  <EditorInput
                    label="Register Label"
                    value={branding.headerRegisterLabel}
                    onChange={(v) => updateBranding("headerRegisterLabel", v)}
                  />
                  <EditorInput
                    label="Register Link"
                    value={branding.headerRegisterHref}
                    onChange={(v) => updateBranding("headerRegisterHref", v)}
                  />
                </div>

                <div className="space-y-2.5 border-t border-white/15 pt-4">
                  <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#f0a02c]">
                    Social Media Links (Live)
                  </div>
                  {socials.length > 0 ? (
                    <ul className="space-y-1.5">
                      {socials.map((s) => (
                        <li
                          key={s.id}
                          className="flex items-center justify-between gap-2 border border-white/15 bg-black px-2.5 py-2"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-bold uppercase text-white">
                              {s.label}
                              {!s.is_visible ? (
                                <span className="ml-1.5 text-[9px] text-white/45">(Hidden)</span>
                              ) : null}
                            </div>
                            <div className="truncate text-[10px] text-white/55">{s.url}</div>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              aria-label={s.is_visible ? "Hide social link" : "Show social link"}
                              disabled={socialBusy}
                              onClick={() => void handleToggleSocial(s)}
                              className="cursor-pointer border border-white/20 p-1 text-white/75 hover:border-[#f0a02c] hover:text-[#f0a02c]"
                            >
                              {s.is_visible ? (
                                <Eye className="h-3 w-3" />
                              ) : (
                                <EyeOff className="h-3 w-3" />
                              )}
                            </button>
                            <button
                              type="button"
                              aria-label={`Remove ${s.label}`}
                              disabled={socialBusy}
                              onClick={() => void handleDeleteSocial(s)}
                              className="cursor-pointer border border-red-500/40 p-1 text-red-400 hover:bg-red-950/60"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[11px] text-white/55">
                      {socialsLoaded ? "No social links yet." : "Loading social links..."}
                    </p>
                  )}

                  <form onSubmit={(e) => void handleAddSocial(e)} className="space-y-2 border border-white/15 bg-black p-2.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-white/75">
                      Add Future Social Link
                    </div>
                    <select
                      value={newPlatform}
                      onChange={(e) => setNewPlatform(e.target.value)}
                      className="h-8 w-full border border-white/25 bg-[#0b0b0b] px-2 text-white outline-none focus:border-[#f0a02c]"
                    >
                      {SOCIAL_PLATFORM_OPTIONS.map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="text"
                        placeholder="Label (optional)"
                        value={newLabel}
                        onChange={(e) => setNewLabel(e.target.value)}
                        className="h-8 border border-white/25 bg-[#0b0b0b] px-2 text-white outline-none focus:border-[#f0a02c]"
                      />
                      <input
                        type="text"
                        placeholder="@handle"
                        value={newHandle}
                        onChange={(e) => setNewHandle(e.target.value)}
                        className="h-8 border border-white/25 bg-[#0b0b0b] px-2 text-white outline-none focus:border-[#f0a02c]"
                      />
                    </div>
                    <input
                      required
                      type="url"
                      placeholder="https://..."
                      value={newUrl}
                      onChange={(e) => setNewUrl(e.target.value)}
                      className="h-8 w-full border border-white/25 bg-[#0b0b0b] px-2 text-white outline-none focus:border-[#f0a02c]"
                    />
                    <button
                      type="submit"
                      disabled={socialBusy}
                      className="inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1 border border-[#f0a02c] bg-[#f0a02c]/15 text-[10px] font-bold uppercase text-[#f0a02c] hover:bg-[#f0a02c] hover:text-[#0a0a0a] disabled:opacity-50"
                    >
                      <Plus className="h-3 w-3" /> Add Social Link
                    </button>
                  </form>
                </div>
              </div>
            ) : null}

            {section === "about" ? (
              <div className="space-y-3">
                <EditorInput
                  label="About Page Heading"
                  value={about.title}
                  onChange={(v) => updateAbout("title", v)}
                />
                <EditorInput
                  label="About Page Subtitle"
                  value={about.subtitle}
                  onChange={(v) => updateAbout("subtitle", v)}
                />
                <EditorTextarea
                  label="Main Story"
                  value={about.intro}
                  onChange={(v) => updateAbout("intro", v)}
                />
                <EditorTextarea
                  label="Mission"
                  value={about.mission}
                  onChange={(v) => updateAbout("mission", v)}
                />
                <EditorTextarea
                  label="Training & Updates Note"
                  value={about.training_note}
                  onChange={(v) => updateAbout("training_note", v)}
                />
                <EditorInput
                  label="Founder Name"
                  value={about.founder_name}
                  onChange={(v) => updateAbout("founder_name", v)}
                />
                <EditorInput
                  label="Founder Handle"
                  value={about.founder_handle}
                  onChange={(v) => updateAbout("founder_handle", v)}
                />
                <EditorInput
                  label="Founder Profile Path"
                  value={about.founder_profile_url}
                  onChange={(v) => updateAbout("founder_profile_url", v)}
                />
                <EditorInput
                  label="Instagram Handle"
                  value={about.instagram_handle}
                  onChange={(v) => updateAbout("instagram_handle", v)}
                />
                <EditorInput
                  label="Instagram URL"
                  value={about.instagram_url}
                  onChange={(v) => updateAbout("instagram_url", v)}
                />
                <Link
                  href="/about?edit=1"
                  className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase text-[#f0a02c] hover:underline"
                >
                  Open About Us Page <ExternalLink className="h-3 w-3" />
                </Link>
              </div>
            ) : null}

            {section === "footer" ? (
              <div className="space-y-3">
                <EditorInput
                  label="Footer Copyright ({year} auto-updates)"
                  value={branding.footerCopyright}
                  onChange={(v) => updateBranding("footerCopyright", v)}
                />
                <EditorTextarea
                  label="Cookie Banner Text"
                  value={branding.cookieText}
                  onChange={(v) => updateBranding("cookieText", v)}
                />
                <EditorInput
                  label="Cookie Accept Button"
                  value={branding.cookieAcceptLabel}
                  onChange={(v) => updateBranding("cookieAcceptLabel", v)}
                />
                <EditorInput
                  label="Cookie Necessary Button"
                  value={branding.cookieNecessaryLabel}
                  onChange={(v) => updateBranding("cookieNecessaryLabel", v)}
                />
                <EditorInput
                  label="Empty News Message"
                  value={branding.newsEmptyText}
                  onChange={(v) => updateBranding("newsEmptyText", v)}
                />
              </div>
            ) : null}
          </div>

          <div className="flex items-center gap-2 border-t border-white/15 bg-black p-3">
            <button
              type="button"
              onClick={handleDiscard}
              disabled={unsavedCount === 0 || saving}
              className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 border border-white/25 px-3 text-[10px] font-bold uppercase text-white/80 hover:border-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              <RotateCcw className="h-3 w-3" />
              Discard
            </button>
            <button
              type="button"
              onClick={() => void handlePublish()}
              disabled={saving}
              className="inline-flex h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 border border-[#f0a02c] bg-[#f0a02c] px-3 text-[10px] font-black uppercase tracking-wider text-[#0a0a0a] hover:bg-[#f8bf59] disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Saving..." : "Save & Publish Live"}
            </button>
          </div>
        </aside>
      )}
    </>
  );
}

function EditorInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="grid gap-1">
      <span className="text-[11px] text-white/70">{label}</span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 border border-white/25 bg-black px-2.5 text-white outline-none focus:border-[#f0a02c]"
      />
    </label>
  );
}

function EditorTextarea({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="grid gap-1">
      <span className="text-[11px] text-white/70">{label}</span>
      <textarea
        rows={3}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="border border-white/25 bg-black p-2.5 text-white outline-none focus:border-[#f0a02c]"
      />
    </label>
  );
}

function EditorImage({
  label,
  value,
  uploading,
  onChange,
  onUpload,
}: {
  label: string;
  value: string;
  uploading: boolean;
  onChange: (v: string) => void;
  onUpload: (f: File) => void;
}) {
  return (
    <div className="grid gap-1">
      <span className="text-[11px] text-white/70">{label}</span>
      <div className="flex gap-1.5">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-9 min-w-0 flex-1 border border-white/25 bg-black px-2.5 text-white outline-none focus:border-[#f0a02c]"
        />
        <label className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1 border border-[#f0a02c] bg-[#f0a02c]/15 px-2.5 text-[10px] font-bold uppercase text-[#f0a02c] hover:bg-[#f0a02c] hover:text-[#0a0a0a]">
          <Upload className="h-3 w-3" />
          {uploading ? "..." : "Upload"}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            disabled={uploading}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUpload(f);
              e.target.value = "";
            }}
          />
        </label>
      </div>
    </div>
  );
}
