"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  ExternalLink,
  Pencil,
  RotateCcw,
  Save,
  Settings2,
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

interface AboutDraft {
  title: string;
  subtitle: string;
  intro: string;
  mission: string;
  training_note: string;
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
  instagram_url: "",
  instagram_handle: "",
};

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

type SectionTab = "brand" | "hero" | "about" | "buttons" | "footer" | "shortcuts";

/**
 * Admin-only Live Visual Editor.
 * - Mounted in RootLayout strictly when `isAdmin === true` (server-verified).
 * - Saves drafts locally so edits can be kept and published later.
 * - Publishing writes permanently via CSRF-protected, audit-logged `/api/admin/*` APIs
 *   and broadcasts real-time updates to every open tab and device.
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

  const [open, setOpen] = useState(() => searchParams.get("edit") === "1");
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

  // Restore any unpublished local draft ("save later") asynchronously after mount.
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

  // Warn before closing with unpublished edits isn't needed because drafts auto-persist locally.
  const unsavedCount = useMemo(
    () => (dirtyBranding ? 1 : 0) + (dirtyAbout ? 1 : 0),
    [dirtyBranding, dirtyAbout],
  );

  if (isAdminRoute) return null;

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
      const json = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !json.url) {
        setNotice({ kind: "err", text: json.error || "Upload failed." });
        return;
      }
      apply(json.url);
      setNotice({
        kind: "ok",
        text: "Uploaded to permanent storage. Click Save & Publish Live to apply.",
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
      setNotice({ kind: "ok", text: "No pending edits — synced live view." });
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
        const json = (await res.json()) as { error?: string };
        if (!res.ok) {
          setNotice({ kind: "err", text: json.error || "Failed to save branding changes." });
          setSaving(false);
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
              instagram_url: about.instagram_url.trim(),
              instagram_handle: about.instagram_handle.trim(),
            },
          }),
        });
        const json = (await res.json()) as { error?: string };
        if (!res.ok) {
          setNotice({ kind: "err", text: json.error || "Failed to save About Us changes." });
          setSaving(false);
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
        text: "Saved permanently & updated live for every open tab and device!",
      });
    } catch {
      setNotice({ kind: "err", text: "Network error publishing live changes." });
    } finally {
      setSaving(false);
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
    { id: "buttons", label: "Links" },
    { id: "about", label: "About" },
    { id: "footer", label: "Footer" },
    { id: "shortcuts", label: "Admin" },
  ];

  return (
    <>
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed right-4 bottom-4 z-[60] inline-flex h-11 cursor-pointer items-center gap-2 border-2 border-[#f0a02c] bg-[#0a0a0a] px-4 font-display text-xs font-bold uppercase tracking-[0.08em] text-[#fafafa] shadow-[4px_4px_0_0_#f0a02c] transition-transform hover:-translate-x-0.5 hover:-translate-y-0.5"
        >
          <Pencil className="h-3.5 w-3.5 text-[#f0a02c]" />
          Edit Live Site
          {unsavedCount > 0 ? (
            <span className="bg-[#f0a02c] px-1.5 py-0.5 text-[10px] font-black text-[#0a0a0a]">
              DRAFT
            </span>
          ) : null}
        </button>
      ) : (
        <aside
          aria-label="Live site editor"
          className="fixed inset-y-0 right-0 z-[80] flex w-[min(420px,100vw)] flex-col border-l-2 border-[#f0a02c] bg-[#0b0b0b] text-[#fafafa] shadow-2xl"
        >
          <div className="flex items-center justify-between gap-2 border-b border-white/15 px-4 py-3">
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#f0a02c]">
                <Settings2 className="h-3.5 w-3.5" />
                Live Edit Mode
              </div>
              <p className="truncate text-[11px] text-white/65">
                {unsavedCount > 0
                  ? `${unsavedCount} section(s) saved in draft — publish anytime`
                  : "Edits auto-save as draft until you publish"}
              </p>
            </div>
            <button
              type="button"
              aria-label="Close live editor"
              onClick={() => setOpen(false)}
              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center border border-white/25 text-white hover:border-[#f0a02c] hover:text-[#f0a02c]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1 border-b border-white/15 p-2 sm:grid-cols-6">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setSection(t.id)}
                className={`cursor-pointer border px-1.5 py-2 text-[10px] font-bold uppercase tracking-wider transition-colors ${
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
                  label="Site Name (2 words stack cleanly in header)"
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
                  label="Hero Tagline Line 1"
                  value={branding.heroLine1}
                  onChange={(v) => updateBranding("heroLine1", v)}
                />
                <EditorInput
                  label="Hero Tagline Line 2"
                  value={branding.heroLine2}
                  onChange={(v) => updateBranding("heroLine2", v)}
                />
                <EditorInput
                  label="Hero Subcopy"
                  value={branding.heroSubcopy}
                  onChange={(v) => updateBranding("heroSubcopy", v)}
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

            {section === "buttons" ? (
              <div className="space-y-3">
                <EditorInput
                  label="Header Watch Live Label"
                  value={branding.headerWatchLabel}
                  onChange={(v) => updateBranding("headerWatchLabel", v)}
                />
                <EditorInput
                  label="Header Watch Live Link"
                  value={branding.headerWatchHref}
                  onChange={(v) => updateBranding("headerWatchHref", v)}
                />
                <EditorInput
                  label="Header Register Label"
                  value={branding.headerRegisterLabel}
                  onChange={(v) => updateBranding("headerRegisterLabel", v)}
                />
                <EditorInput
                  label="Header Register Link"
                  value={branding.headerRegisterHref}
                  onChange={(v) => updateBranding("headerRegisterHref", v)}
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
                  label="Training & Instagram Note"
                  value={about.training_note}
                  onChange={(v) => updateAbout("training_note", v)}
                />
                <EditorInput
                  label="Instagram Handle (e.g. @charminararena)"
                  value={about.instagram_handle}
                  onChange={(v) => updateAbout("instagram_handle", v)}
                />
                <EditorInput
                  label="Instagram Page URL"
                  value={about.instagram_url}
                  onChange={(v) => updateAbout("instagram_url", v)}
                />
                <Link
                  href="/about"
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

            {section === "shortcuts" ? (
              <div className="space-y-2.5">
                <p className="text-[11px] text-white/70">
                  Manage games, logos, tournaments, rooms, approvals, and full CMS inside Admin Desk:
                </p>
                {[
                  { label: "Open Full Admin Desk", href: "/admin" },
                  { label: "Add / Edit Games & Game Logos", href: "/admin?tab=games" },
                  { label: "Manage Tournaments & Restore", href: "/admin?tab=tournaments" },
                  { label: "Approve Registrations", href: "/admin?tab=registrations" },
                  { label: "Social Links (Instagram / Discord)", href: "/admin?tab=social_links" },
                ].map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="flex items-center justify-between border border-white/20 bg-black px-3 py-2.5 text-xs font-bold uppercase text-white transition-colors hover:border-[#f0a02c] hover:text-[#f0a02c]"
                  >
                    {item.label}
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                ))}
              </div>
            ) : null}
          </div>

          <div className="flex items-center gap-2 border-t border-white/15 bg-black p-3">
            <button
              type="button"
              onClick={handleDiscard}
              disabled={unsavedCount === 0 || saving}
              className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 border border-white/25 px-3 text-[11px] font-bold uppercase text-white/80 hover:border-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Discard
            </button>
            <button
              type="button"
              onClick={() => void handlePublish()}
              disabled={saving}
              className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 border-2 border-[#f0a02c] bg-[#f0a02c] px-4 text-[11px] font-black uppercase tracking-wider text-[#0a0a0a] hover:bg-[#f8bf59] disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Publishing..." : "Save & Publish Live"}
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
