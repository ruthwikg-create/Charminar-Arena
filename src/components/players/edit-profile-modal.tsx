"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Pencil, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { playSfx } from "@/lib/sound";

export function EditProfileButton({
  initialDisplayName,
  initialHandle,
  initialBio,
  initialAvatarUrl,
}: {
  initialDisplayName: string;
  initialHandle: string;
  initialBio: string;
  initialAvatarUrl: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [handle, setHandle] = useState(initialHandle);
  const [bio, setBio] = useState(initialBio);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(initialAvatarUrl);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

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

      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit player profile"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="relative w-full max-w-lg border brass-rule bg-night-elevated p-6 sm:p-8 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close profile editor"
              className="absolute top-4 right-4 border border-white/20 p-1.5 text-ivory hover:border-brass cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>

            <div>
              <div className="text-[10px] font-bold uppercase tracking-[0.22em] text-brass">
                Player Card Settings
              </div>
              <h2 className="font-display font-black text-2xl text-ivory mt-1">
                Edit Profile & Photo
              </h2>
            </div>

            {msg ? (
              <div
                className={`border px-3.5 py-2.5 text-xs ${
                  msg.kind === "ok"
                    ? "border-teal/60 bg-teal/15 text-teal-bright"
                    : "border-lac bg-lac/15 text-[#ff9aa7]"
                }`}
              >
                {msg.text}
              </div>
            ) : null}

            <div className="flex items-center gap-4 border brass-hairline bg-night p-4">
              <div className="h-18 w-18 shrink-0 overflow-hidden border border-brass/60 bg-night-panel flex items-center justify-center">
                {avatarUrl ? (
                  <img src={avatarUrl} alt={displayName} className="h-full w-full object-cover" />
                ) : (
                  <span className="font-display text-2xl text-brass">
                    {displayName.slice(0, 2).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="space-y-1.5">
                <label className="inline-flex items-center gap-2 border border-brass/50 bg-night-elevated px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-ivory cursor-pointer hover:border-brass">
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

            <form onSubmit={handleSave} className="space-y-4">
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
                  className="h-10 w-full border border-white/20 bg-night px-3 text-sm text-ivory"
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
                  className="h-10 w-full border border-white/20 bg-night px-3 text-sm font-mono text-ivory"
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
                  className="w-full border border-white/20 bg-night p-3 text-sm text-ivory"
                />
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
                  Close
                </Button>
                <Button type="submit" variant="primary" size="sm" disabled={saving}>
                  {saving ? "Saving…" : "Save Profile"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
