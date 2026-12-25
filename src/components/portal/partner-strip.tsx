import Link from "next/link";
import type { PartnerItem } from "@/lib/types";
import { isSafeExternalUrl } from "@/lib/utils";

export function PartnerStrip({ partners }: { partners: PartnerItem[] }) {
  if (partners.length === 0) return null;
  const partnerTeams = partners.filter((p) => p.kind === "partner_team");
  const sponsors = partners.filter((p) => p.kind === "sponsor");

  const renderTile = (item: PartnerItem) => {
    const href = isSafeExternalUrl(item.link_url) ? item.link_url! : "/teams";
    const isExt = href.startsWith("http://") || href.startsWith("https://");
    const tile = (
      <div className="rounded-md border border-line bg-surface-card px-4 py-6 text-center h-full group transition-all hover:border-brand hover:shadow-[0_6px_18px_rgba(18,21,25,0.07)]">
        <div className="flex flex-col items-center justify-center gap-2.5">
          {item.logo_url ? (
            <img
              src={item.logo_url}
              alt={item.name}
              className="h-10 max-w-[120px] object-contain opacity-90 group-hover:opacity-100 transition-opacity"
            />
          ) : (
            <div className="flex h-12 w-12 items-center justify-center rounded-md bg-surface-stage font-display text-sm font-bold text-fg-on-stage group-hover:bg-brand group-hover:text-brand-ink transition-colors">
              {item.badge_text || item.name.slice(0, 3).toUpperCase()}
            </div>
          )}
          <div className="text-[12px] font-display font-bold uppercase tracking-[0.06em] text-fg group-hover:text-brand-strong line-clamp-1">
            {item.name}
          </div>
          <div className="text-[10px] uppercase tracking-[0.14em] text-fg-muted">
            {item.kind === "partner_team" ? "Partner Team" : "Sponsor"}
          </div>
        </div>
      </div>
    );

    if (isExt) {
      return (
        <a key={item.id} href={href} target="_blank" rel="noopener noreferrer" className="block">
          {tile}
        </a>
      );
    }
    return (
      <Link key={item.id} href={href} className="block">
        {tile}
      </Link>
    );
  };

  return (
    <div className="space-y-6">
      {partnerTeams.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">{partnerTeams.map(renderTile)}</div>
      ) : null}
      {sponsors.length > 0 ? (
        <div className="space-y-2.5">
          <div className="text-[11px] font-display font-bold uppercase tracking-[0.18em] text-fg-muted">
            Community Sponsors
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">{sponsors.map(renderTile)}</div>
        </div>
      ) : null}
    </div>
  );
}
