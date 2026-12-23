"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Camera, Eye, EyeOff, ImageUp, Pencil, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CARD_THEMES } from "@/lib/card-themes";
import { SIGNATURE_FONTS } from "@/lib/signature-fonts";
import { getBadgeTone } from "@/lib/badges";
import { getSpecialTitle, titlesForRole } from "@/lib/titles";
import { PlayerCardSkin } from "@/components/players/player-card-skin";
import { SignatureText } from "@/components/players/signature-text";
import { BadgeIcon } from "@/components/players/badge-icon";
import { playSfx } from "@/lib/sound";

export interface ShowcaseTrophy {
  id: string;
  title: string;
  count: number;
  hidden_by_player: boolean;
}

export interface ShowcaseBadge {
  id: string;
  label: string;
  icon_key: string;
  tone: string;
  description: string;
  is_visible: boolean;
}

export function EditProfileButton({
  initialDisplayName,
  initialHandle,
  initialBio,
  initialAvatarUrl,
  initialSignature,
  initialSignatureUrl,
  initialTitle,
  initialCardTheme,
  initialSignatureFont,
  isStaff = false,
  trophies = [],
  badges = [],
}: {
  initialDisplayName: string;
  initialHandle: string;
  initialBio: string;
  initialAvatarUrl: string | null;
  initialSignature: string | null;
  initialSignatureUrl: string | null;
  initialTitle: string | null;
  initialCardTheme: string | null;
  initialSignatureFont: string | null;
  isStaff?: boolean;
  trophies?: ShowcaseTrophy[];
  badges?: ShowcaseBadge[];
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [handle, setHandle] = useState(initialHandle);
  const [bio, setBio] = useState(initialBio);
  const [signature, setSignature] = useState(initialSignature ?? "");
  const [signatureUrl, setSignatureUrl] = useState<string | null>(initialSignatureUrl);
  const [title, setTitle] = useState(initialTitle ?? "");
  const [cardTheme, setCardTheme] = useState(initialCardTheme ?? "default");
  const [signatureFont, setSignatureFont] = useState(initialSignatureFont ?? "classic");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialAvatarUrl);
  const [uploading, setUploading] = useState(false);
  const [uploadingSignature, setUploadingSignature] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  const availableTitles = titlesForRole(isStaff);
  const titlePreview = title ? getSpecialTitle(title) : null;

  // Player-owned showcase (trophies + badges). Admin awards/revokes; players only
  // toggle visibility (and trophies can be reordered).
  const [trophyList, setTrophyList] = useState<ShowcaseTrophy[]>(() => trophies.map((t) => ({ ...t })));
  const [badgeList, setBadgeList] = useState<ShowcaseBadge[]>(() => badges.map((b) => ({ ...b })));
  const [showcaseBusy, setShowcaseBusy] = useState(false);
  const [showcaseMsg, setShowcaseMsg] = useState<string | null>(null);

  const persistShowcase = async (body: {
    trophies?: Array<{ id: string; hidden_by_player?: boolean; player_sort?: number }>;
    badges?: Array<{ id: string; is_visible?: boolean }>;
  }) => {
    setShowcaseBusy(true);
    setShowcaseMsg(null);
    try {
      const res = await fetch("/api/profile/showcase", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        setShowcaseMsg("Could not update showcase.");
        void playSfx("error");
      } else {
        setShowcaseMsg("Showcase updated.");
        router.refresh();
      }
    } catch {
      setShowcaseMsg("Network error updating showcase.");
    } finally {
      setShowcaseBusy(false);
    }
  };

  const toggleTrophy = (id: string) => {
    const next = trophyList.map((t) => (t.id === id ? { ...t, hidden_by_player: !t.hidden_by_player } : t));
    setTrophyList(next);
    const row = next.find((t) => t.id === id);
    if (row) void persistShowcase({ trophies: [{ id, hidden_by_player: row.hidden_by_player }] });
  };

  const moveTrophy = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= trophyList.length) return;
    const next = [...trophyList];
    const [row] = next.splice(index, 1);
    if (!row) return;
    next.splice(target, 0, row);
    setTrophyList(next);
    void persistShowcase({
      trophies: next.map((t, i) => ({ id: t.id, player_sort: i + 1 })),
    });
  };

  const toggleBadge = (id: string) => {
    const next = badgeList.map((b) => (b.id === id ? { ...b, is_visible: !b.is_visible } : b));
    setBadgeList(next);
    const row = next.find((b) => b.id === id);
    if (row) void persistShowcase({ badges: [{ id, is_visible: row.is_visible }] });
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setMsg(null);
    const fd = new FormData();
    fd.append("file", file);
    try {
      const res = await fetch("/api/profile/avatar", { method: "POST", body: fd });
      const json = (await res.json()) as { avatar_url?: string; error?: string };
      if (!res.ok || !json.avatar_url) {
        setMsg({ kind: "err", text: json.error || "Image upload failed." });
        void playSfx("error");
      } else {
        setAvatarUrl(json.avatar_url);
        setMsg({ kind: "ok", text: "Profile photo updated!" });
        void playSfx("success");
        router.refresh();
      }
    } catch {
      setMsg({ kind: "err", text: "Network error uploading photo." });
    } finally {
      setUploading(false);
    }
  };

  const handleSignatureFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingSignature(true);
    setMsg(null);
    const fd = new FormData();
    fd.append("file", file);
    try {
      const res = await fetch("/api/profile/signature", { method: "POST", body: fd });
      const json = (await res.json()) as { signature_url?: string; error?: string };
      if (!res.ok || !json.signature_url) {
        setMsg({ kind: "err", text: json.error || "Signature upload failed." });
        void playSfx("error");
      } else {
        setSignatureUrl(json.signature_url);
        setMsg({ kind: "ok", text: "Signature image updated!" });
        void playSfx("success");
        router.refresh();
      }
    } catch {
      setMsg({ kind: "err", text: "Network error uploading signature." });
    } finally {
      setUploadingSignature(false);
    }
  };

  const removeSignature = () => {
    setSignatureUrl(null);
    setMsg({ kind: "ok", text: "Signature image removed — save to apply." });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: displayName.trim(),
          handle: handle.trim().toLowerCase(),
          bio: bio.trim(),
          signature: signature.trim(),
          signature_url: signatureUrl,
          card_theme: cardTheme,
          signature_font: signatureFont,
          ...(isStaff ? { title: title.trim() || null } : {}),
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setMsg({ kind: "err", text: json.error || "Could not update profile." });
        void playSfx("error");
      } else {
        setMsg({ kind: "ok", text: "Profile saved." });
        void playSfx("success");
        router.refresh();
      }
    } catch {
      setMsg({ kind: "err", text: "Network error." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Button variant="brass" size="sm" onClick={() => setOpen(true)}>
        <Pencil className="h-3.5 w-3.5" /> Edit My Profile & Photo
      </Button>

      {open ? createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit player profile"
          className="fixed inset-0 z-50 flex items-center justify-center bg-surface-stage/85 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="relative flex max-h-[90vh] w-full max-w-lg flex-col border brass-rule bg-night-elevated"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b brass-hairline px-6 py-4 sm:px-8">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-brass">
                  Player Card Settings
                </div>
                <h2 className="mt-1 font-display font-black text-2xl text-ivory">
                  Edit Profile & Photo
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close profile editor"
                className="shrink-0 border border-line p-1.5 text-ivory hover:border-brass cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5 sm:px-8">
            {msg ? (
              <div
                className={`border px-3.5 py-2.5 text-xs ${
                  msg.kind === "ok"
                    ? "border-teal/60 bg-success-bg text-teal-bright"
                    : "border-danger bg-danger-bg text-danger"
                }`}
              >
                {msg.text}
              </div>
            ) : null}

            <div className="flex items-center gap-4 border brass-hairline bg-night p-4">
              <div className="h-18 w-18 shrink-0 overflow-hidden border border-fg/40 bg-night-panel flex items-center justify-center">
                {avatarUrl ? (
                  <img src={avatarUrl} alt={displayName} className="h-full w-full object-cover" />
                ) : (
                  <span className="font-display text-2xl text-brass">
                    {displayName.slice(0, 2).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="space-y-1.5">
                <label className="inline-flex items-center gap-2 border border-fg/40 bg-night-elevated px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-ivory cursor-pointer hover:border-brass">
                  <Camera className="h-3.5 w-3.5 text-brass" />
                  {uploading ? "Uploading…" : "Upload Photo"}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => void handleFile(e)}
                    disabled={uploading}
                    className="hidden"
                  />
                </label>
                <p className="text-[11px] text-ivory-muted">PNG, JPEG, or WebP · Max 5 MB</p>
              </div>
            </div>

            <form id="edit-profile-form" onSubmit={handleSave} className="space-y-4">
              <label className="block space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-brass">
                  Display Name
                </span>
                <input
                  required
                  minLength={2}
                  maxLength={60}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="h-10 w-full border border-line bg-night px-3 text-sm text-ivory"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-brass">
                  Public Handle (@username)
                </span>
                <input
                  required
                  minLength={3}
                  maxLength={32}
                  pattern="[a-z0-9_-]+"
                  value={handle}
                  onChange={(e) => setHandle(e.target.value.toLowerCase())}
                  className="h-10 w-full border border-line bg-night px-3 text-sm font-mono text-ivory"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-brass">
                  Short Bio / Role
                </span>
                <textarea
                  rows={3}
                  maxLength={320}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="e.g. IGL & Entry Fragger · Hyderabad"
                  className="w-full border border-line bg-night p-3 text-sm text-ivory"
                />
              </label>

              {availableTitles.length > 0 ? (
                <label className="block space-y-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-brass">
                    Special Title
                  </span>
                  <div className="flex items-center gap-2">
                    <select
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="h-10 w-full border border-line bg-night px-3 text-sm text-ivory"
                    >
                      <option value="">— No title —</option>
                      {availableTitles.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.label}
                          {t.staffOnly ? " (Staff)" : ""}
                        </option>
                      ))}
                    </select>
                    {titlePreview ? (
                      <span
                        className="shrink-0 border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider"
                        style={{
                          color: `var(--badge-${titlePreview.tone}-fg)`,
                          borderColor: `var(--badge-${titlePreview.tone}-border)`,
                          backgroundColor: `var(--badge-${titlePreview.tone}-bg)`,
                        }}
                      >
                        {titlePreview.label}
                      </span>
                    ) : null}
                  </div>
                  <p className="text-[11px] text-ivory-muted">
                    {isStaff
                      ? "Staff title shown beside your name. Admins can wear any title including Charminar Arena Admin."
                      : "An honorary title shown on your public profile. Staff-only titles are hidden."}
                  </p>
                </label>
              ) : null}

              <div className="block space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-brass">
                  Signature Catchphrase
                </span>
                <input
                  maxLength={120}
                  value={signature}
                  onChange={(e) => setSignature(e.target.value)}
                  placeholder="e.g. Hold the line. Rule the night."
                  className="h-10 w-full border border-line bg-night px-3 text-sm text-ivory"
                />
                <span className="mt-2 flex min-h-10 items-center justify-between gap-3 border brass-hairline bg-night px-3 py-2">
                  <SignatureText text={signature} fontValue={signatureFont} size="sm" className="truncate" />
                  <span className="shrink-0 text-[10px] font-bold uppercase tracking-[0.18em] text-ivory-muted">
                    Preview
                  </span>
                </span>
              </div>

              <div className="block space-y-2 border-t brass-hairline pt-4">
                <span className="text-[11px] font-bold uppercase tracking-wider text-brass">
                  Signature Image (PNG)
                </span>
                <div className="flex items-center gap-4 border brass-hairline bg-night p-3">
                  <span className="flex h-16 w-32 shrink-0 items-center justify-center overflow-hidden border border-fg/30 bg-white/95">
                    {signatureUrl ? (
                      <img
                        src={signatureUrl}
                        alt="Signature preview"
                        className="h-full w-full object-contain p-1"
                      />
                    ) : (
                      <span className="text-[10px] uppercase tracking-wider text-night/50">No image</span>
                    )}
                  </span>
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex items-center gap-2 border border-fg/40 bg-night-elevated px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-ivory cursor-pointer hover:border-brass">
                        <ImageUp className="h-3.5 w-3.5 text-brass" />
                        {uploadingSignature ? "Uploading…" : signatureUrl ? "Replace PNG" : "Upload PNG"}
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={(e) => void handleSignatureFile(e)}
                          disabled={uploadingSignature}
                          className="hidden"
                        />
                      </label>
                      {signatureUrl ? (
                        <button
                          type="button"
                          onClick={removeSignature}
                          className="inline-flex items-center gap-1.5 border border-danger/60 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-danger hover:bg-danger-bg"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Remove
                        </button>
                      ) : null}
                    </div>
                    <p className="text-[11px] text-ivory-muted">
                      Upload a transparent PNG of your handwritten signature. It replaces the typed catchphrase on your profile. Max 5 MB.
                    </p>
                  </div>
                </div>
              </div>

              <label className="block space-y-1">
                <span className="text-[11px] font-bold uppercase tracking-wider text-brass">
                  Signature Font
                </span>
                <select
                  value={signatureFont}
                  onChange={(e) => setSignatureFont(e.target.value)}
                  className="h-10 w-full border border-line bg-night px-3 text-sm text-ivory"
                >
                  {SIGNATURE_FONTS.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-ivory-muted">
                  Pick a cursive script for your signature. Preview updates above.
                </p>
              </label>

              <div className="block space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-brass">
                  Animated Card Skin
                </span>
                <div className="flex items-center gap-3">
                  <PlayerCardSkin
                    cardTheme={cardTheme}
                    className="flex h-20 w-20 shrink-0 items-center justify-center border brass-hairline bg-night-elevated"
                  >
                    <span className="relative z-[3] font-display text-2xl font-black text-brand">
                      {(displayName.trim() || "YOU")
                        .split(" ")
                        .map((w) => w[0])
                        .join("")
                        .slice(0, 2)
                        .toUpperCase()}
                    </span>
                  </PlayerCardSkin>
                  <select
                    value={cardTheme}
                    onChange={(e) => setCardTheme(e.target.value)}
                    className="h-10 w-full border border-line bg-night px-3 text-sm text-ivory"
                  >
                    {CARD_THEMES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <p className="text-[11px] text-ivory-muted">
                  70 animated skins, or keep the classic non-animated card.
                </p>
              </div>

              {/* Trophy showcase: players only show/hide and reorder what admins awarded */}
              {trophyList.length > 0 ? (
                <div className="block space-y-2 border-t brass-hairline pt-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-brass">
                      Trophy Showcase
                    </span>
                    <span className="text-[10px] uppercase tracking-wider text-ivory-muted">
                      Show / hide &amp; reorder
                    </span>
                  </div>
                  <ul className="space-y-1.5">
                    {trophyList.map((t, i) => (
                      <li
                        key={t.id}
                        className="flex items-center justify-between gap-2 border brass-hairline bg-night px-3 py-2"
                      >
                        <span className="min-w-0 truncate text-xs text-ivory">
                          {t.title}
                          {t.count > 1 ? <span className="text-ivory-muted"> ×{t.count}</span> : null}
                        </span>
                        <span className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            aria-label="Move up"
                            onClick={() => moveTrophy(i, -1)}
                            disabled={i === 0 || showcaseBusy}
                            className="border border-line p-1 text-ivory-muted hover:border-brass hover:text-ivory disabled:opacity-30"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="Move down"
                            onClick={() => moveTrophy(i, 1)}
                            disabled={i === trophyList.length - 1 || showcaseBusy}
                            className="border border-line p-1 text-ivory-muted hover:border-brass hover:text-ivory disabled:opacity-30"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={t.hidden_by_player ? "Show on profile" : "Hide from profile"}
                            onClick={() => toggleTrophy(t.id)}
                            disabled={showcaseBusy}
                            className={`border p-1 ${
                              t.hidden_by_player
                                ? "border-line text-ivory-muted hover:border-brass"
                                : "border-teal/50 text-teal-bright"
                            }`}
                          >
                            {t.hidden_by_player ? (
                              <EyeOff className="h-3.5 w-3.5" />
                            ) : (
                              <Eye className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {/* Badges were granted by an admin — the player only shows/hides them */}
              {badgeList.length > 0 ? (
                <div className="block space-y-2 border-t brass-hairline pt-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-brass">
                      My Badges
                    </span>
                    <span className="text-[10px] uppercase tracking-wider text-ivory-muted">
                      Granted by admin
                    </span>
                  </div>
                  <ul className="space-y-1.5">
                    {badgeList.map((b) => {
                      const tone = getBadgeTone(b.tone);
                      return (
                        <li
                          key={b.id}
                          className="flex items-center justify-between gap-2 border brass-hairline bg-night px-3 py-2"
                        >
                          <span className="flex min-w-0 items-center gap-2">
                            <span
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border"
                              style={{ color: tone.fg, borderColor: tone.border, backgroundColor: tone.bg }}
                            >
                              <BadgeIcon iconKey={b.icon_key} size={13} />
                            </span>
                            <span className="truncate text-xs text-ivory">{b.label}</span>
                          </span>
                          <button
                            type="button"
                            aria-label={b.is_visible ? "Hide badge" : "Show badge"}
                            onClick={() => toggleBadge(b.id)}
                            disabled={showcaseBusy}
                            className={`shrink-0 border p-1 ${
                              b.is_visible
                                ? "border-teal/50 text-teal-bright"
                                : "border-line text-ivory-muted hover:border-brass"
                            }`}
                          >
                            {b.is_visible ? (
                              <Eye className="h-3.5 w-3.5" />
                            ) : (
                              <EyeOff className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                  {showcaseMsg ? (
                    <p className="text-[11px] text-ivory-muted">{showcaseMsg}</p>
                  ) : null}
                </div>
              ) : null}

            </form>
            </div>

            <div className="flex justify-end gap-2 border-t brass-hairline px-6 py-4 sm:px-8">
              <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
                Close
              </Button>
              <Button type="submit" form="edit-profile-form" variant="primary" size="sm" disabled={saving}>
                {saving ? "Saving…" : "Save Profile"}
              </Button>
            </div>
          </div>
        </div>,
        document.body,
      ) : null}
    </>
  );
}
