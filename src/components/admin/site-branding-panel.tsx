"use client";

import { useEffect, useState } from "react";
import { RotateCcw, Save, SlidersHorizontal, Upload } from "lucide-react";
import {
  DEFAULT_SITE_BRANDING,
  SITE_BRANDING_PAGE_KEY,
  mergeSiteBranding,
  type SiteBranding,
} from "@/lib/site-branding-shared";
import { Button } from "@/components/ui/button";
import { CharminarLogo } from "@/components/ui/charminar-logo";
import { broadcastSiteUpdate } from "@/components/providers/live-refresh";

function TextField({
  label,
  value,
  onChange,
  placeholder,
  fullWidth,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  fullWidth?: boolean;
}) {
  return (
    <label className={`grid gap-1 text-xs ${fullWidth ? "md:col-span-2" : ""}`}>
      <span className="text-fg-muted font-medium">{label}</span>
      <input
        type="text"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="input-ds"
      />
    </label>
  );
}

function ImageField({
  label,
  value,
  onChange,
  onUpload,
  uploading,
  folder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  onUpload: (file: File, folder: string, apply: (url: string) => void) => void;
  uploading: boolean;
  folder: string;
}) {
  return (
    <label className="grid gap-1 text-xs md:col-span-2">
      <span className="text-fg-muted font-medium">{label}</span>
      <div className="flex flex-col sm:flex-row gap-2">
        <input
          type="text"
          value={value}
          placeholder="/img/..."
          onChange={(e) => onChange(e.target.value)}
          className="input-ds flex-1"
        />
        <label className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-[2px] border border-line-strong bg-surface-elevated px-4 text-[11px] font-display uppercase tracking-wider text-fg hover:border-crimson cursor-pointer">
          <Upload className="h-3.5 w-3.5 text-brand-strong" />
          {uploading ? "Uploading..." : "Upload"}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            disabled={uploading}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUpload(f, folder, onChange);
              e.target.value = "";
            }}
          />
        </label>
      </div>
    </label>
  );
}

export function SiteBrandingPanel({
  supabaseEnabled,
}: {
  supabaseEnabled: boolean;
}) {
  const [data, setData] = useState<SiteBranding>(() => mergeSiteBranding(null));
  const [loading, setLoading] = useState(supabaseEnabled);
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    if (!supabaseEnabled) return;
    let active = true;
    void fetch("/api/admin/page_content", { cache: "no-store" })
      .then((res) =>
        res.json().then((json: { data?: Array<{ page_key?: string; body?: { branding?: unknown } }>; error?: string }) => ({
          ok: res.ok,
          json,
        })),
      )
      .then(({ ok, json }) => {
        if (!active) return;
        if (ok) {
          const row = (json.data ?? []).find((r) => r.page_key === SITE_BRANDING_PAGE_KEY);
          if (row?.body) {
            setData(mergeSiteBranding(row.body.branding ?? row.body));
          }
        } else {
          setNotice({ kind: "err", text: json.error || "Could not load saved branding." });
        }
      })
      .catch(() => {
        if (active) setNotice({ kind: "err", text: "Network error loading site branding." });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [supabaseEnabled]);

  const setField = <K extends keyof SiteBranding>(key: K, value: SiteBranding[K]) => {
    setData((cur) => ({ ...cur, [key]: value }));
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
        setNotice({ kind: "err", text: json.error || "Image upload failed." });
        return;
      }
      apply(json.url);
      setNotice({ kind: "ok", text: "Image uploaded. Click Save Changes to publish permanently." });
    } catch {
      setNotice({ kind: "err", text: "Network error uploading image." });
    } finally {
      setUploadingKey(null);
    }
  };

  const handleSave = async () => {
    setNotice(null);
    setSaving(true);
    try {
      const res = await fetch("/api/admin/page_content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          page_key: SITE_BRANDING_PAGE_KEY,
          title: "Site Branding & Copy",
          subtitle: "Global logo, header buttons, hero text/artwork, roadmap, game tiles, cookie bar, and footer text.",
          body: { branding: data },
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setNotice({ kind: "err", text: json.error || "Failed to save site branding." });
      } else {
        broadcastSiteUpdate();
        setNotice({
          kind: "ok",
          text: "Saved permanently & synced live to all open tabs!",
        });
      }
    } catch {
      setNotice({ kind: "err", text: "Network error saving site branding." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="panel-ds p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-brand-strong">
            <SlidersHorizontal className="h-4 w-4" /> Edit Every Global Element
          </div>
          <p className="text-xs text-fg-muted max-w-2xl">
            Customize your logo, header buttons, hero image &amp; text, featured card emblems,
            roadmap stages, game tiles, empty states, sound button, cookie banner, and footer
            copyright. Saved permanently in Supabase (<code className="font-mono text-brand-strong">page_content</code> →{" "}
            <code className="font-mono text-brand-strong">{SITE_BRANDING_PAGE_KEY}</code>). Use the
            other CMS tabs for <strong>Home Section headings/links</strong>,{" "}
            <strong>Menu &amp; Footer links</strong>, <strong>Banners</strong>,{" "}
            <strong>News</strong>, <strong>Media</strong>, <strong>Social</strong>,{" "}
            <strong>Partners</strong>, and <strong>Legal Pages</strong>.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setData(mergeSiteBranding(null))}
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset Defaults
          </Button>
          <Button
            type="button"
            variant="brass"
            size="sm"
            disabled={saving || !supabaseEnabled}
            onClick={() => void handleSave()}
          >
            <Save className="h-3.5 w-3.5" /> {saving ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      </div>

      {notice ? (
        <div
          className={`border px-4 py-3 text-sm ${
            notice.kind === "ok"
              ? "border-success bg-success-bg text-success"
              : "border-danger bg-danger-bg text-danger"
          }`}
        >
          {notice.text}
        </div>
      ) : null}

      {loading ? (
        <div className="h-64 panel-ds animate-pulse" />
      ) : (
        <div className="grid gap-5">
          {/* Brand & Logo */}
          <section className="panel-ds p-5 space-y-4">
            <h2 className="font-display text-base uppercase text-fg border-b border-line pb-2">
              Brand &amp; Logo
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="border border-line bg-surface-stage p-4 text-fg-on-stage">
                <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-fg-on-stage-muted">
                  Header Preview (Mark + Two-Line Text)
                </div>
                <CharminarLogo
                  variant="stacked-text"
                  size={Math.min(data.logoHeight, 42)}
                  src={data.logoUrl}
                  label={data.siteName}
                  alt={data.logoAlt}
                />
              </div>
              <div className="border border-line bg-surface-stage p-4 text-fg-on-stage">
                <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.16em] text-fg-on-stage-muted">
                  Hero &amp; Footer Preview (Golden Mark)
                </div>
                <CharminarLogo
                  size={Math.min(data.logoHeight, 48)}
                  src={data.logoUrl}
                  label={data.siteName}
                  alt={data.logoAlt}
                />
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <TextField label="Site Name" value={data.siteName} onChange={(v) => setField("siteName", v)} />
              <TextField label="Logo Alt Text" value={data.logoAlt} onChange={(v) => setField("logoAlt", v)} />
              <ImageField
                label="Logo Image URL"
                value={data.logoUrl}
                onChange={(v) => setField("logoUrl", v)}
                folder="logos"
                uploading={uploadingKey === "logoUrl"}
                onUpload={(f, folder, apply) => void handleUpload("logoUrl", f, folder, apply)}
              />
              <label className="grid gap-1 text-xs">
                <span className="text-fg-muted font-medium">Logo Height (24–64 px)</span>
                <input
                  type="number"
                  min={24}
                  max={64}
                  value={data.logoHeight}
                  onChange={(e) => setField("logoHeight", Number(e.target.value) || DEFAULT_SITE_BRANDING.logoHeight)}
                  className="input-ds"
                />
              </label>
            </div>
          </section>

          {/* Header Buttons */}
          <section className="panel-ds p-5 space-y-4">
            <h2 className="font-display text-base uppercase text-fg border-b border-line pb-2">
              Header Action Buttons
            </h2>
            <div className="grid gap-4 md:grid-cols-2">
              <TextField label="Watch Live Label" value={data.headerWatchLabel} onChange={(v) => setField("headerWatchLabel", v)} />
              <TextField label="Watch Live Link" value={data.headerWatchHref} onChange={(v) => setField("headerWatchHref", v)} />
              <TextField label="Register Now Label" value={data.headerRegisterLabel} onChange={(v) => setField("headerRegisterLabel", v)} />
              <TextField label="Register Now Link" value={data.headerRegisterHref} onChange={(v) => setField("headerRegisterHref", v)} />
            </div>
          </section>

          {/* Hero Section */}
          <section className="panel-ds p-5 space-y-4">
            <h2 className="font-display text-base uppercase text-fg border-b border-line pb-2">
              Home Hero Section
            </h2>
            <p className="text-[11px] text-fg-muted">
              Upload a wide banner image or paste a URL to customize the home hero artwork. Changes save permanently and sync live.
            </p>
            <div className="grid gap-4 md:grid-cols-2">
              <ImageField
                label="Hero Image URL"
                value={data.heroImageUrl}
                onChange={(v) => setField("heroImageUrl", v)}
                folder="banners"
                uploading={uploadingKey === "heroImageUrl"}
                onUpload={(f, folder, apply) => void handleUpload("heroImageUrl", f, folder, apply)}
              />
              <TextField label="Headline Line 1 (White)" value={data.heroLine1} onChange={(v) => setField("heroLine1", v)} />
              <TextField label="Headline Line 2 (Gold)" value={data.heroLine2} onChange={(v) => setField("heroLine2", v)} />
              <TextField label="Tagline Prefix" value={data.heroEyebrowPrefix} onChange={(v) => setField("heroEyebrowPrefix", v)} />
              <TextField label="Tagline Red Word" value={data.heroEyebrowAccent} onChange={(v) => setField("heroEyebrowAccent", v)} />
              <TextField label="Hero Subcopy" value={data.heroSubcopy} onChange={(v) => setField("heroSubcopy", v)} fullWidth />
              <TextField label="Primary Button Label" value={data.heroPrimaryLabel} onChange={(v) => setField("heroPrimaryLabel", v)} />
              <TextField label="Primary Button Link" value={data.heroPrimaryHref} onChange={(v) => setField("heroPrimaryHref", v)} />
              <TextField label="Secondary Button Label" value={data.heroSecondaryLabel} onChange={(v) => setField("heroSecondaryLabel", v)} />
              <TextField label="Secondary Button Link" value={data.heroSecondaryHref} onChange={(v) => setField("heroSecondaryHref", v)} />
            </div>
          </section>

          {/* Featured Tournaments Cards */}
          <section className="panel-ds p-5 space-y-4">
            <h2 className="font-display text-base uppercase text-fg border-b border-line pb-2">
              Featured Tournament Card Emblems &amp; Labels
            </h2>
            <div className="grid gap-4 md:grid-cols-2">
              <ImageField
                label="Card 1 Emblem URL"
                value={data.featuredCard1Emblem}
                onChange={(v) => setField("featuredCard1Emblem", v)}
                folder="logos"
                uploading={uploadingKey === "emb1"}
                onUpload={(f, folder, apply) => void handleUpload("emb1", f, folder, apply)}
              />
              <TextField label="Card 1 Badge" value={data.featuredCard1Tag} onChange={(v) => setField("featuredCard1Tag", v)} />
              <TextField label="Card 1 Subtitle" value={data.featuredCard1Sub} onChange={(v) => setField("featuredCard1Sub", v)} />
              <TextField label="Card 1 Live Status Text" value={data.featuredCard1LiveText} onChange={(v) => setField("featuredCard1LiveText", v)} />
              <TextField label="Card 1 Button Label" value={data.featuredCard1Btn} onChange={(v) => setField("featuredCard1Btn", v)} />
              <div className="hidden md:block" />
              <ImageField
                label="Card 2 Emblem URL"
                value={data.featuredCard2Emblem}
                onChange={(v) => setField("featuredCard2Emblem", v)}
                folder="logos"
                uploading={uploadingKey === "emb2"}
                onUpload={(f, folder, apply) => void handleUpload("emb2", f, folder, apply)}
              />
              <TextField label="Card 2 Badge" value={data.featuredCard2Tag} onChange={(v) => setField("featuredCard2Tag", v)} />
              <TextField label="Card 2 Subtitle" value={data.featuredCard2Sub} onChange={(v) => setField("featuredCard2Sub", v)} />
              <TextField label="Card 2 Button Label" value={data.featuredCard2Btn} onChange={(v) => setField("featuredCard2Btn", v)} />
            </div>
          </section>

          {/* Tournament Roadmap */}
          <section className="panel-ds p-5 space-y-4">
            <h2 className="font-display text-base uppercase text-fg border-b border-line pb-2">
              Tournament Roadmap ({data.roadmapStages.length} Stages)
            </h2>
            <div className="grid gap-4 md:grid-cols-2">
              {data.roadmapStages.map((stage, i) => (
                <div key={i} className="border border-line bg-surface-elevated p-3 grid gap-2">
                  <div className="flex items-center gap-3">
                    <img
                      src={stage.img}
                      alt={stage.title}
                      className="h-12 w-12 shrink-0 bg-[#050507] object-contain"
                    />
                    <div className="text-[11px] font-bold uppercase text-brand-strong">
                      Stage {String(i + 1).padStart(2, "0")}
                    </div>
                  </div>
                  <TextField
                    label="Title"
                    value={stage.title}
                    onChange={(v) =>
                      setField(
                        "roadmapStages",
                        data.roadmapStages.map((s, idx) => (idx === i ? { ...s, title: v } : s)),
                      )
                    }
                  />
                  <TextField
                    label="Short Description"
                    value={stage.description ?? ""}
                    placeholder="Shown below the badge"
                    onChange={(v) =>
                      setField(
                        "roadmapStages",
                        data.roadmapStages.map((s, idx) =>
                          idx === i ? { ...s, description: v } : s,
                        ),
                      )
                    }
                  />
                  <TextField
                    label="Date Override (optional)"
                    value={stage.date}
                    placeholder="e.g. 1 - 10 MAY"
                    onChange={(v) =>
                      setField(
                        "roadmapStages",
                        data.roadmapStages.map((s, idx) => (idx === i ? { ...s, date: v } : s)),
                      )
                    }
                  />
                  <TextField
                    label="Icon URL"
                    value={stage.img}
                    onChange={(v) =>
                      setField(
                        "roadmapStages",
                        data.roadmapStages.map((s, idx) => (idx === i ? { ...s, img: v } : s)),
                      )
                    }
                  />
                </div>
              ))}
            </div>
          </section>

          {/* Play Your Game Tiles — note that live games come from Admin -> Games */}
          <section className="panel-ds p-5 space-y-3">
            <h2 className="font-display text-base uppercase text-fg border-b border-line pb-2">
              Play Your Game Cards
            </h2>
            <p className="text-xs text-fg-muted">
              Game cards, hero arena buttons, and tournament filters now pull dynamically from the{" "}
              <strong className="text-fg">Games</strong> tab in the sidebar. Add any new game there,
              optionally upload its logo image, and its tournaments appear automatically under{" "}
              <code className="font-mono text-brand-strong">/tournaments?game=&lt;slug&gt;</code>.
            </p>
          </section>

          {/* Leaderboard Rank Shield Icons */}
          <section className="panel-ds p-5 space-y-4">
            <h2 className="font-display text-base uppercase text-fg border-b border-line pb-2">
              Leaderboard Rank Shields (Ranks 1–5)
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {data.rankShields.map((shieldUrl, i) => (
                <label key={i} className="grid gap-1 text-xs">
                  <span className="text-fg-muted font-medium">Rank #{i + 1} Icon</span>
                  <input
                    type="text"
                    value={shieldUrl}
                    placeholder={`/img/t${i + 1}.png`}
                    onChange={(e) =>
                      setField(
                        "rankShields",
                        data.rankShields.map((s, idx) => (idx === i ? e.target.value : s)),
                      )
                    }
                    className="input-ds text-xs"
                  />
                </label>
              ))}
            </div>
          </section>

          {/* Empty States, Sound, Cookie Bar & Footer */}
          <section className="panel-ds p-5 space-y-4">
            <h2 className="font-display text-base uppercase text-fg border-b border-line pb-2">
              Empty Messages, Sound Toggle, Cookie Banner &amp; Footer
            </h2>
            <div className="grid gap-4 md:grid-cols-2">
              <TextField label="Results Prompt" value={data.resultsEmptyText} onChange={(v) => setField("resultsEmptyText", v)} fullWidth />
              <TextField label="Standings Empty Text" value={data.standingsEmptyText} onChange={(v) => setField("standingsEmptyText", v)} />
              <TextField label="Media Empty Text" value={data.mediaEmptyText} onChange={(v) => setField("mediaEmptyText", v)} />
              <TextField label="News Empty Text" value={data.newsEmptyText} onChange={(v) => setField("newsEmptyText", v)} />
              <div className="hidden md:block" />
              <TextField label="Cookie Banner Text" value={data.cookieText} onChange={(v) => setField("cookieText", v)} fullWidth />
              <TextField label="Cookie Policy Link Label" value={data.cookiePolicyLabel} onChange={(v) => setField("cookiePolicyLabel", v)} />
              <TextField label="Cookie Accept Button" value={data.cookieAcceptLabel} onChange={(v) => setField("cookieAcceptLabel", v)} />
              <TextField label="Cookie Necessary Button" value={data.cookieNecessaryLabel} onChange={(v) => setField("cookieNecessaryLabel", v)} />
              <TextField label="Cookie Customise Button" value={data.cookieCustomiseLabel} onChange={(v) => setField("cookieCustomiseLabel", v)} />
              <TextField
                label="Footer Copyright ({year} becomes current year)"
                value={data.footerCopyright}
                onChange={(v) => setField("footerCopyright", v)}
                fullWidth
              />
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
