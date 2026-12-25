"use client";

import { useState } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import type { SocialLink, SocialPost } from "@/lib/types";
import { formatIST, isSafeExternalUrl } from "@/lib/utils";

export function SocialHub({
  links,
  posts,
}: {
  links: SocialLink[];
  posts: SocialPost[];
}) {
  const safePosts = posts.filter((p) => isSafeExternalUrl(p.post_url));
  const [offset, setOffset] = useState(0);
  const pageSize = 3;
  const maxOffset = Math.max(0, safePosts.length - pageSize);
  const visiblePosts = safePosts.slice(offset, offset + pageSize);

  return (
    <div className="space-y-6">
      {links.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {links
            .filter((l) => isSafeExternalUrl(l.url))
            .map((l) => (
              <a
                key={l.id}
                href={l.url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-md border border-line bg-surface-card px-4 py-4 flex items-center justify-between group transition-all hover:border-brand hover:bg-brand-tint"
              >
                <div className="min-w-0">
                  <div className="font-display font-bold text-base text-fg truncate">
                    {l.label}
                  </div>
                  <div className="text-[11px] font-mono text-fg-muted truncate">{l.handle}</div>
                </div>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-brand-strong" />
              </a>
            ))}
        </div>
      ) : null}

      {safePosts.length > 0 ? (
        <div className="space-y-3">
          {maxOffset > 0 ? (
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                aria-label="Previous social posts"
                disabled={offset === 0}
                onClick={() => setOffset((o) => Math.max(0, o - 1))}
                className="rounded-md border border-line-strong bg-surface-card p-2 text-fg hover:border-brand hover:bg-brand-tint disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Next social posts"
                disabled={offset >= maxOffset}
                onClick={() => setOffset((o) => Math.min(maxOffset, o + 1))}
                className="rounded-md border border-line-strong bg-surface-card p-2 text-fg hover:border-brand hover:bg-brand-tint disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          ) : null}
          <div className="grid gap-4 md:grid-cols-3">
            {visiblePosts.map((post) => (
              <a
                key={post.id}
                href={post.post_url}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-md border border-line bg-surface-card shadow-[0_2px_12px_rgba(18,21,25,0.05)] overflow-hidden flex flex-col group transition-all hover:border-brand hover:shadow-md"
              >
                {post.image_url && !post.image_url.startsWith("/art/") ? (
                  <img
                    src={post.image_url}
                    alt={post.caption.slice(0, 80)}
                    className="h-40 w-full object-cover opacity-95 group-hover:opacity-100 transition-opacity border-b border-line"
                  />
                ) : null}
                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-display font-bold uppercase tracking-[0.14em]">
                      <span className="rounded-sm bg-surface-stage text-fg-on-stage px-1.5 py-0.5">
                        {post.platform}
                      </span>
                      <span className="text-fg-muted">{post.author_handle}</span>
                    </div>
                    <p className="text-sm text-fg-secondary leading-relaxed line-clamp-3">
                      {post.caption}
                    </p>
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-fg-muted border-t border-line pt-2.5">
                    <span>
                      {formatIST(post.posted_at, { hour: undefined, minute: undefined })}
                    </span>
                    <span className="text-brand-strong font-display font-bold uppercase tracking-wider group-hover:underline">
                      Open Post ↗
                    </span>
                  </div>
                </div>
              </a>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
