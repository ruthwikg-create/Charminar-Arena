"use client";

import { useEffect, useState } from "react";
import { Eye, EyeOff, RotateCcw, Save, SlidersHorizontal } from "lucide-react";
import {
  DEFAULT_SITE_FEATURES,
  SITE_FEATURE_CATALOG,
  type SiteFeatureKey,
  type SiteFeatures,
} from "@/lib/site-settings";
import { Button } from "@/components/ui/button";
import { broadcastSiteUpdate } from "@/components/providers/live-refresh";

const GROUPS = ["Pages & Navigation", "Home Sections", "Global Controls"] as const;

export function FeatureTogglesPanel({ supabaseEnabled }: { supabaseEnabled: boolean }) {
  const [features, setFeatures] = useState<SiteFeatures>({ ...DEFAULT_SITE_FEATURES });
  const [loading, setLoading] = useState(supabaseEnabled);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    if (!supabaseEnabled) return;
    let active = true;
    void fetch("/api/admin/page_content", { cache: "no-store" })
      .then((res) =>
        res
          .json()
          .then((json: { data?: Array<{ page_key?: string; body?: { features?: Partial<SiteFeatures> } }>; error?: string }) => ({
            ok: res.ok,
            json,
          })),
      )
      .then(({ ok, json }) => {
        if (!active) return;
        if (ok) {
          const row = (json.data ?? []).find((r) => r.page_key === "site_settings");
          if (row?.body?.features) {
            setFeatures({ ...DEFAULT_SITE_FEATURES, ...row.body.features });
          }
        } else {
          setNotice({ kind: "err", text: json.error || "Could not load saved toggles." });
        }
      })
      .catch(() => {
        if (active) setNotice({ kind: "err", text: "Network error loading feature toggles." });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [supabaseEnabled]);

  const toggle = (key: SiteFeatureKey) => {
    setFeatures((cur) => ({ ...cur, [key]: !cur[key] }));
  };

  const handleSave = async () => {
    setNotice(null);
    setSaving(true);
    try {
      const res = await fetch("/api/admin/page_content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          page_key: "site_settings",
          title: "Site Feature Visibility",
          subtitle: "Admin-controlled feature toggles saved permanently.",
          body: { features },
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setNotice({ kind: "err", text: json.error || "Failed to save feature toggles." });
      } else {
        broadcastSiteUpdate();
        setNotice({
          kind: "ok",
          text: "Feature visibility saved permanently & synced live! Hidden pages, nav links, and home bands are now turned off for public visitors.",
        });
      }
    } catch {
      setNotice({ kind: "err", text: "Network error saving feature toggles." });
    } finally {
      setSaving(false);
    }
  };

  const hiddenCount = Object.values(features).filter((v) => !v).length;

  return (
    <div className="space-y-5">
      <div className="panel-ds p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-brass">
            <SlidersHorizontal className="h-4 w-4" /> Hide / Show Any Feature
          </div>
          <p className="text-xs text-ivory-muted max-w-2xl">
            Turn off <strong>Media</strong>, <strong>News</strong>, <strong>Brackets</strong>,{" "}
            <strong>Registration</strong>, or any other page/section in one click. Saved
            permanently in Supabase (<code className="font-mono text-brass">page_content</code> →{" "}
            <code className="font-mono text-brass">site_settings</code>). Disabled features hide
            from Header, Mobile Drawer, Footer, and Home, and return 404 to public visitors.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="border border-line bg-night px-2.5 py-1.5 font-mono text-[11px] text-ivory-muted">
            {hiddenCount === 0 ? "All Visible" : `${hiddenCount} Hidden`}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setFeatures({ ...DEFAULT_SITE_FEATURES })}
          >
            <RotateCcw className="h-3.5 w-3.5" /> Show All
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
              ? "border-teal/60 bg-success-bg text-teal-bright"
              : "border-danger bg-danger-bg text-danger"
          }`}
        >
          {notice.text}
        </div>
      ) : null}

      {loading ? (
        <div className="h-48 panel-ds animate-pulse" />
      ) : (
        <div className="space-y-6">
          {GROUPS.map((group) => {
            const items = SITE_FEATURE_CATALOG.filter((f) => f.group === group);
            return (
              <section key={group} className="space-y-3">
                <h2 className="font-display text-base text-ivory border-b brass-hairline pb-2">
                  {group}
                </h2>
                <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {items.map((item) => {
                    const enabled = features[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        aria-pressed={enabled}
                        onClick={() => toggle(item.key)}
                        className={`text-left border p-4 transition-colors cursor-pointer space-y-2 ${
                          enabled
                            ? "border-success bg-success-bg hover:border-fg"
                            : "border-danger bg-danger-bg hover:border-fg"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-display text-sm text-ivory">{item.label}</span>
                          <span
                            className={`inline-flex items-center gap-1 border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider shrink-0 ${
                              enabled
                                ? "border-teal bg-success-bg text-teal-bright"
                                : "border-danger bg-danger-bg text-danger"
                            }`}
                          >
                            {enabled ? (
                              <>
                                <Eye className="h-3 w-3" /> ON
                              </>
                            ) : (
                              <>
                                <EyeOff className="h-3 w-3" /> HIDDEN
                              </>
                            )}
                          </span>
                        </div>
                        <p className="text-[11px] text-ivory-muted leading-relaxed">
                          {item.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
