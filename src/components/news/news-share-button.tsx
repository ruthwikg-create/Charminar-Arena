"use client";

import { useState } from "react";
import { Check, Share2 } from "lucide-react";

export function NewsShareButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // User dismissed share dialog or clipboard denied
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleShare()}
      className="inline-flex items-center gap-1.5 border border-fg/40 bg-night-elevated px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-ivory hover:border-brass cursor-pointer"
    >
      {copied ? (
        <>
          <Check className="h-3.5 w-3.5 text-teal-bright" /> Link Copied
        </>
      ) : (
        <>
          <Share2 className="h-3.5 w-3.5 text-brass" /> Share
        </>
      )}
    </button>
  );
}
