import {
  Award,
  Crosshair,
  Crown,
  Flame,
  Medal,
  Shield,
  Sparkles,
  Star,
  Swords,
  Target,
  Trophy as TrophyGlyph,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { getTrophyKind, getTrophyTone } from "@/lib/trophies";
import type { Trophy } from "@/lib/types";

const ICONS: Record<string, LucideIcon> = {
  trophy: TrophyGlyph,
  medal: Medal,
  star: Star,
  crosshair: Crosshair,
  crown: Crown,
  award: Award,
  flame: Flame,
  shield: Shield,
  target: Target,
  zap: Zap,
  swords: Swords,
  sparkles: Sparkles,
};

type BadgeSize = "sm" | "md" | "lg";

const SIZES: Record<BadgeSize, { box: number; icon: number }> = {
  sm: { box: 46, icon: 20 },
  md: { box: 68, icon: 30 },
  lg: { box: 84, icon: 38 },
};

/**
 * A metallic achievement medallion. Hovering (or focusing) reveals the trophy
 * title and the reason it was awarded. When `trophy.count > 1` a ×N multiplier
 * chip is rendered under the badge.
 */
export function TrophyBadge({
  trophy,
  size = "md",
  align = "center",
  tooltip = true,
}: {
  trophy: Trophy;
  size?: BadgeSize;
  align?: "center" | "right";
  tooltip?: boolean;
}) {
  const kind = getTrophyKind(trophy.icon_key);
  const tone = getTrophyTone(trophy.icon_key);
  const Icon = ICONS[kind.icon] ?? TrophyGlyph;
  const dim = SIZES[size];

  return (
    <div className="group/trophy relative inline-flex flex-col items-center">
      <div
        className="relative flex items-center justify-center rounded-full transition-transform duration-200 group-hover/trophy:-translate-y-0.5"
        style={{
          width: dim.box,
          height: dim.box,
          background: `radial-gradient(circle at 32% 26%, ${tone.light}, ${tone.mid} 58%, ${tone.dark} 100%)`,
          boxShadow: `0 0 0 2px ${tone.dark}, 0 0 0 4px ${tone.mid}66, 0 6px 16px rgba(0,0,0,0.55), inset 0 2px 3px ${tone.ring}cc, inset 0 -4px 8px ${tone.dark}dd`,
        }}
      >
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-full"
          style={{
            background:
              "linear-gradient(150deg, rgba(255,255,255,0.6), rgba(255,255,255,0) 44%)",
          }}
        />
        <Icon
          className="relative"
          size={dim.icon}
          strokeWidth={2.2}
          style={{ color: tone.ink }}
        />
      </div>

      {trophy.count > 1 ? (
        <span
          className="z-10 -mt-2 border-2 border-night bg-night-elevated px-1.5 py-px font-display text-[11px] font-black leading-none tabular-nums"
          style={{ color: `var(--badge-${kind.tone}-fg)` }}
        >
          ×{trophy.count}
        </span>
      ) : null}

      {tooltip ? (
        <div
          role="tooltip"
          className={`pointer-events-none absolute top-full z-40 mt-3 w-56 opacity-0 transition-opacity duration-150 group-hover/trophy:opacity-100 ${
            align === "right" ? "right-0" : "left-1/2 -translate-x-1/2"
          }`}
        >
          <div className="border brass-hairline bg-night-elevated p-3 text-left shadow-2xl">
            <div
              className="text-[10px] font-bold uppercase tracking-[0.18em]"
              style={{ color: `var(--badge-${kind.tone}-fg)` }}
            >
              {kind.label}
            </div>
            <div className="mt-1 font-display font-black text-base text-ivory leading-tight">
              {trophy.title}
            </div>
            {trophy.reason ? (
              <p className="mt-1.5 text-xs leading-relaxed text-ivory-muted">{trophy.reason}</p>
            ) : null}
            {trophy.count > 1 ? (
              <p className="mt-2 border-t brass-hairline pt-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-brass">
                Earned ×{trophy.count}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/** Horizontal strip of corner trophies shown on the profile header banner. */
export function TrophyCornerStrip({ trophies }: { trophies: Trophy[] }) {
  if (trophies.length === 0) return null;
  const shown = trophies.slice(0, 4);
  return (
    <div className="flex items-center gap-2.5">
      {shown.map((t) => (
        <TrophyBadge key={t.id} trophy={t} size="sm" align="right" />
      ))}
    </div>
  );
}

/** "Trophies Secured" cabinet: realistic badges with hover reason + ×N counts. */
export function TrophyCabinet({ trophies }: { trophies: Trophy[] }) {
  return (
    <section className="space-y-4">
      <div className="flex items-end justify-between gap-4 border-b brass-hairline pb-3">
        <h2 className="font-display font-black text-2xl text-ivory">Trophies Secured</h2>
        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-ivory-muted">
          {trophies.length} {trophies.length === 1 ? "Award" : "Awards"}
        </span>
      </div>
      {trophies.length === 0 ? (
        <p className="border brass-hairline bg-night-elevated p-6 text-sm text-ivory-muted">
          No trophies secured yet. The cabinet is hungry for silverware.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {trophies.map((t) => {
            const kind = getTrophyKind(t.icon_key);
            return (
              <div
                key={t.id}
                className="relative flex items-center gap-4 border brass-hairline bg-night-elevated p-4 transition-colors hover:border-brass"
              >
                <TrophyBadge trophy={t} size="md" tooltip={false} />
                <div className="min-w-0 flex-1">
                  <div
                    className="text-[10px] font-bold uppercase tracking-[0.18em]"
                    style={{ color: `var(--badge-${kind.tone}-fg)` }}
                  >
                    {kind.label}
                  </div>
                  <div className="mt-0.5 font-display font-black text-lg text-ivory leading-tight">
                    {t.title}
                  </div>
                  {t.reason ? (
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ivory-muted">
                      {t.reason}
                    </p>
                  ) : null}
                  {t.count > 1 ? (
                    <span className="mt-2 inline-block border border-brass/50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.16em] text-brass">
                      Secured ×{t.count}
                    </span>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
