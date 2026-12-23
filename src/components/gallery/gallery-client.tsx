"use client";

import { useState } from "react";
import { X } from "lucide-react";
import type { GalleryItem } from "@/lib/types";

export function GalleryClient({ items }: { items: GalleryItem[] }) {
  const albums = Array.from(new Map(items.map((i) => [i.album_slug, i.album_title])).entries());
  const [activeAlbum, setActiveAlbum] = useState<string>("all");
  const [selected, setSelected] = useState<GalleryItem | null>(null);

  const visible =
    activeAlbum === "all" ? items : items.filter((i) => i.album_slug === activeAlbum);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveAlbum("all")}
          className={`border px-3 py-1.5 text-xs uppercase tracking-wider cursor-pointer ${
            activeAlbum === "all"
              ? "border-brass bg-brass/20 text-ivory"
              : "border-brass/30 text-ivory-muted hover:border-brass"
          }`}
        >
          All Albums
        </button>
        {albums.map(([slug, title]) => (
          <button
            key={slug}
            type="button"
            onClick={() => setActiveAlbum(slug)}
            className={`border px-3 py-1.5 text-xs uppercase tracking-wider cursor-pointer ${
              activeAlbum === slug
                ? "border-brass bg-brass/20 text-ivory"
                : "border-brass/30 text-ivory-muted hover:border-brass"
            }`}
          >
            {title}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <div className="border brass-hairline bg-night-elevated/80 p-12 text-center text-ivory-muted">
          No images uploaded to this album yet.
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setSelected(g)}
              className="group chamfer-sm overflow-hidden border brass-hairline bg-night-elevated/90 text-left hover:border-brass cursor-pointer"
            >
              <img
                src={g.thumb_url || g.image_url}
                alt={g.alt_text}
                className="aspect-[16/10] w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              <div className="p-4 space-y-1">
                <div className="text-[10px] uppercase tracking-widest text-brass">
                  {g.album_title}
                </div>
                <div className="font-semibold text-ivory">{g.title}</div>
                {g.caption ? <p className="text-xs text-ivory-muted">{g.caption}</p> : null}
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Lightbox Modal */}
      {selected ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={selected.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-surface-stage/90 p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="relative max-h-[90vh] w-full max-w-4xl overflow-y-auto border border-brass/70 bg-night p-4 sm:p-6 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label="Close lightbox"
              onClick={() => setSelected(null)}
              className="absolute top-3 right-3 border border-brass/50 bg-night p-1.5 text-ivory hover:border-brass cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={selected.image_url}
              alt={selected.alt_text}
              className="max-h-[70vh] w-full object-contain bg-night"
            />
            <div className="space-y-1">
              <div className="font-display text-lg text-ivory">{selected.title}</div>
              {selected.caption ? (
                <p className="text-sm text-ivory-muted">{selected.caption}</p>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
