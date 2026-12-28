"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  getBackFontMeta,
  getFrontFontMeta,
  type ResolvedPlayerCard,
} from "@/lib/player-card";

function AmbientEnergySvg({
  accentColor,
  variant,
}: {
  accentColor: string;
  variant: "front" | "back";
}) {
  const uid = useId().replace(/:/g, "");
  const gradA = `pc-grad-a-${uid}`;
  const gradB = `pc-grad-b-${uid}`;
  const blur = `pc-blur-${uid}`;
  const isFront = variant === "front";

  return (
    <svg
      viewBox="0 0 1080 1350"
      className="pointer-events-none absolute inset-0 h-full w-full"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={gradA} cx={isFront ? "10%" : "12%"} cy="14%" r="55%">
          <stop offset="0%" stopColor={accentColor} stopOpacity={isFront ? 0.5 : 0.28} />
          <stop offset="55%" stopColor={accentColor} stopOpacity={isFront ? 0.14 : 0.08} />
          <stop offset="100%" stopColor={accentColor} stopOpacity={0} />
        </radialGradient>
        <radialGradient id={gradB} cx={isFront ? "92%" : "88%"} cy="80%" r="52%">
          <stop offset="0%" stopColor={accentColor} stopOpacity={isFront ? 0.36 : 0.22} />
          <stop offset="55%" stopColor={accentColor} stopOpacity={isFront ? 0.1 : 0.06} />
          <stop offset="100%" stopColor={accentColor} stopOpacity={0} />
        </radialGradient>
        <filter id={blur} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation={isFront ? 10 : 12} />
        </filter>
      </defs>

      <rect width="1080" height="1350" fill={`url(#${gradA})`} />
      <rect width="1080" height="1350" fill={`url(#${gradB})`} />

      {isFront ? (
        <>
          <g fill="none" strokeLinecap="round" filter={`url(#${blur})`} opacity={0.9}>
            <path d="M-40 260 C180 140, 340 20, 420 -40" stroke={accentColor} strokeWidth="26" strokeOpacity="0.28" />
            <path d="M-20 420 C100 320, 220 260, 300 -20" stroke={accentColor} strokeWidth="10" strokeOpacity="0.72" />
            <path d="M-30 560 C110 460, 160 390, 260 590" stroke={accentColor} strokeWidth="14" strokeOpacity="0.45" />
            <path d="M940 620 C820 880, 800 1180, 860 1380" stroke={accentColor} strokeWidth="28" strokeOpacity="0.26" />
            <path d="M960 690 C835 960, 830 1170, 895 1380" stroke={accentColor} strokeWidth="10" strokeOpacity="0.82" />
            <path d="M1090 820 C970 1020, 955 1210, 1020 1390" stroke={accentColor} strokeWidth="8" strokeOpacity="0.6" />
          </g>
          <g fill="none" strokeLinecap="round">
            <path d="M-20 420 C100 320, 220 260, 300 -20" stroke="#fff4d6" strokeWidth="2.5" strokeOpacity="0.72" />
            <path d="M960 690 C835 960, 830 1170, 895 1380" stroke="#fff4d6" strokeWidth="2.5" strokeOpacity="0.75" />
            <path d="M1090 820 C970 1020, 955 1210, 1020 1390" stroke="#fff4d6" strokeWidth="1.5" strokeOpacity="0.55" />
          </g>
        </>
      ) : (
        <g fill="none" strokeLinecap="round" filter={`url(#${blur})`} opacity={0.5}>
          <path d="M-40 200 C180 280, 280 520, 40 840" stroke={accentColor} strokeWidth="22" strokeOpacity="0.32" />
          <path d="M-30 130 C160 240, 250 470, 70 740" stroke={accentColor} strokeWidth="6" strokeOpacity="0.55" />
          <path d="M1120 640 C920 880, 960 1120, 1110 1340" stroke={accentColor} strokeWidth="20" strokeOpacity="0.26" />
          <path d="M1090 700 C940 910, 970 1130, 1080 1340" stroke={accentColor} strokeWidth="5" strokeOpacity="0.45" />
        </g>
      )}
    </svg>
  );
}

/**
 * Scales an internal 1080×1350 coordinate canvas down seamlessly to fit any
 * container width so live previews match the downloaded PNG pixel-for-pixel.
 */
function ScaledCardStage({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const outerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.32);

  useEffect(() => {
    const el = outerRef.current;
    if (!el) return;
    const update = () => {
      const w = el.clientWidth;
      if (w > 0) setScale(w / CARD_WIDTH);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={outerRef}
      className={`relative aspect-[4/5] w-full overflow-hidden select-none ${className}`}
    >
      <div
        className="absolute top-0 left-0 origin-top-left overflow-hidden"
        style={{
          width: `${CARD_WIDTH}px`,
          height: `${CARD_HEIGHT}px`,
          transform: `scale(${scale})`,
        }}
      >
        {children}
      </div>
    </div>
  );
}

function LogoBadge({
  logoUrl,
  fallbackText,
  size,
  bgColor,
  borderColor,
  radius,
  padding,
  accentColor,
  fontFamily,
}: {
  logoUrl: string | null;
  fallbackText: string;
  size: number;
  bgColor: string;
  borderColor: string;
  radius: number;
  padding: number;
  accentColor: string;
  fontFamily: string;
}) {
  return (
    <div
      className="flex shrink-0 items-center justify-center overflow-hidden"
      style={{
        width: `${size}px`,
        height: `${size}px`,
        backgroundColor: bgColor,
        border: `2px solid ${borderColor}`,
        borderRadius: `${radius}px`,
        padding: `${padding}px`,
      }}
    >
      {logoUrl ? (
        <img
          src={logoUrl}
          alt={fallbackText}
          className="h-full w-full object-contain"
          draggable={false}
        />
      ) : (
        <span
          className="font-black uppercase leading-none"
          style={{
            color: accentColor,
            fontFamily,
            fontSize: `${Math.round(size * 0.42)}px`,
          }}
        >
          {fallbackText.slice(0, 3)}
        </span>
      )}
    </div>
  );
}

export function OfficialPlayerCard({
  card,
  side,
  className = "",
}: {
  card: ResolvedPlayerCard;
  side: "front" | "back";
  className?: string;
}) {
  const frontFont = getFrontFontMeta(card.frontFont);
  const backFont = getBackFontMeta(card.backFont);

  if (side === "front") {
    const f = card.front;
    const footerH = f.showFooter ? f.footerHeight : 0;
    const bodyHeight = CARD_HEIGHT - footerH;
    const teamTextLen = Math.max(1, f.teamNameText.trim().length);
    const estTeamSize =
      teamTextLen > 10
        ? Math.min(f.teamNameSize, Math.round((CARD_WIDTH - 68) / (teamTextLen * 0.44)))
        : f.teamNameSize;
    const footerTextLen = Math.max(1, f.footerNameText.trim().length);
    const estFooterSize =
      footerTextLen > 14
        ? Math.min(f.footerTextSize, Math.round((CARD_WIDTH - 100) / (footerTextLen * 0.44)))
        : f.footerTextSize;

    return (
      <ScaledCardStage className={`bg-[#050402] shadow-2xl ${className}`}>
        <div
          className="relative h-full w-full overflow-hidden"
          style={{ backgroundColor: f.bgColor }}
        >
          {f.bgImageUrl ? (
            <img
              src={f.bgImageUrl}
              alt=""
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
              draggable={false}
            />
          ) : null}

          {f.showEnergyStreaks ? (
            <AmbientEnergySvg accentColor={card.accentColor} variant="front" />
          ) : null}

          {/* Subtle rotated watermark behind team name and portrait */}
          {f.showWatermark && f.watermarkUrl && f.watermarkOpacity > 0 ? (
            <img
              src={f.watermarkUrl}
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-[48%] -translate-x-1/2 -translate-y-1/2 -rotate-10 object-contain"
              style={{
                width: "720px",
                height: "720px",
                opacity: f.watermarkOpacity,
              }}
              draggable={false}
            />
          ) : null}

          {/* Giant ultra-condensed team name behind the portrait */}
          {f.showTeamName && f.teamNameText.trim() ? (
            <div
              className="pointer-events-none absolute left-0 right-0 z-10 flex justify-center px-6 text-center uppercase leading-[0.86] whitespace-nowrap"
              style={{
                top: `${f.teamNameY}px`,
                color: f.teamNameColor,
                opacity: f.teamNameOpacity,
                fontFamily: frontFont.cssVar,
                fontWeight: frontFont.teamWeight,
                fontSize: `${estTeamSize}px`,
                letterSpacing: `${f.teamNameLetterSpacing}px`,
              }}
            >
              {f.teamNameText}
            </div>
          ) : null}

          {/* Foreground player portrait cutout */}
          {f.portraitUrl ? (
            <div
              className="pointer-events-none absolute left-0 right-0 top-0 z-20 overflow-hidden"
              style={{ height: `${bodyHeight}px` }}
            >
              <img
                src={f.portraitUrl}
                alt={card.meta.displayName}
                className={`absolute left-1/2 bottom-0 max-w-none ${
                  f.portraitFit === "cover" ? "object-cover object-top" : "object-contain object-bottom"
                }`}
                style={{
                  width: `${CARD_WIDTH * f.portraitScale}px`,
                  height: `${bodyHeight * 0.88 * f.portraitScale}px`,
                  transform: `translate(calc(-50% + ${f.portraitX}px), ${f.portraitY}px)`,
                }}
                draggable={false}
              />
            </div>
          ) : (
            <div
              className="pointer-events-none absolute left-0 right-0 top-0 z-20 flex items-end justify-center pb-14"
              style={{ height: `${bodyHeight}px` }}
            >
              <span
                className="uppercase opacity-20"
                style={{
                  fontFamily: frontFont.cssVar,
                  fontWeight: 900,
                  fontSize: "260px",
                  color: "#ffffff",
                }}
              >
                {card.meta.displayName.slice(0, 2)}
              </span>
            </div>
          )}

          {/* Top rounded team logo badge */}
          {f.showLogo ? (
            <div
              className="absolute z-30"
              style={{
                top: `${f.logoY}px`,
                left: `calc(50% + ${f.logoX}px)`,
                transform: "translateX(-50%)",
              }}
            >
              <LogoBadge
                logoUrl={f.teamLogoUrl}
                fallbackText={card.meta.teamTag || f.teamNameText}
                size={f.logoSize}
                bgColor={f.logoBgColor}
                borderColor={f.logoBorderColor}
                radius={f.logoRadius}
                padding={f.logoPadding}
                accentColor={card.accentColor}
                fontFamily={frontFont.cssVar}
              />
            </div>
          ) : null}

          {/* Bottom dark footer strip with matching condensed player name */}
          {f.showFooter ? (
            <div
              className="absolute bottom-0 left-0 right-0 z-30 flex items-center justify-center px-10"
              style={{
                height: `${footerH}px`,
                backgroundColor: f.footerBgColor,
              }}
            >
              <span
                className="uppercase leading-none whitespace-nowrap"
                style={{
                  fontFamily: frontFont.cssVar,
                  fontWeight: frontFont.footerWeight,
                  fontSize: `${estFooterSize}px`,
                  letterSpacing: `${f.footerLetterSpacing}px`,
                  color: f.footerTextColor,
                }}
              >
                {f.footerNameText}
              </span>
            </div>
          ) : null}
        </div>
      </ScaledCardStage>
    );
  }

  // BACK SIDE
  const b = card.back;
  const footerH = b.showFooter ? b.footerHeight : 0;
  const cols = b.stats.length <= 2 ? Math.max(1, b.stats.length) : 3;
  const nameLen = Math.max(1, b.playerNameText.trim().length);
  const estNameSize =
    nameLen > 12
      ? Math.min(b.playerNameSize, Math.round((CARD_WIDTH - 176) / (nameLen * 0.68)))
      : b.playerNameSize;
  const backFooterLen = Math.max(1, b.footerNameText.trim().length);
  const estBackFooterSize =
    backFooterLen > 18
      ? Math.min(b.footerTextSize, Math.round((CARD_WIDTH - 120) / (backFooterLen * 0.68)))
      : b.footerTextSize;

  return (
    <ScaledCardStage className={`bg-[#050402] shadow-2xl ${className}`}>
      <div
        className="relative flex h-full w-full flex-col overflow-hidden"
        style={{
          backgroundColor: b.bgColor,
          fontFamily: backFont.cssVar,
        }}
      >
        {b.bgImageUrl ? (
          <>
            <img
              src={b.bgImageUrl}
              alt=""
              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
              draggable={false}
            />
            <div className="pointer-events-none absolute inset-0 bg-black/45" />
          </>
        ) : null}

        {b.showEnergyStreaks ? (
          <AmbientEnergySvg accentColor={card.accentColor} variant="back" />
        ) : null}

        <div
          className="relative z-10 flex flex-1 flex-col"
          style={{
            padding: "72px 88px 42px 88px",
            paddingBottom: b.showFooter ? `${footerH + 40}px` : "44px",
          }}
        >
          {/* Header Row: Team Logo + PLAYER CARD */}
          <div className="flex items-center justify-between gap-6">
            {b.showLogo ? (
              <LogoBadge
                logoUrl={b.teamLogoUrl}
                fallbackText={card.meta.teamTag || card.front.teamNameText}
                size={b.logoSize}
                bgColor={b.logoBgColor}
                borderColor={b.logoBorderColor}
                radius={b.logoRadius}
                padding={b.logoPadding}
                accentColor={b.headerLabelColor}
                fontFamily={backFont.cssVar}
              />
            ) : (
              <div style={{ height: `${b.logoSize}px` }} />
            )}

            {b.headerLabel.trim() ? (
              <span
                className="uppercase font-extrabold leading-none whitespace-nowrap"
                style={{
                  color: b.headerLabelColor,
                  fontSize: `${b.headerLabelSize}px`,
                  letterSpacing: "3px",
                }}
              >
                {b.headerLabel}
              </span>
            ) : null}
          </div>

          {/* Main Player Name */}
          <div
            className="mt-10 uppercase font-extrabold leading-[1.05] whitespace-nowrap"
            style={{
              color: b.playerNameColor,
              fontSize: `${estNameSize}px`,
              letterSpacing: "2px",
            }}
          >
            {b.playerNameText}
          </div>

          {/* Accent Divider */}
          <div
            className="mt-6 w-full shrink-0"
            style={{ height: "4px", backgroundColor: b.dividerColor }}
          />

          {/* Info Table Rows */}
          <div className="mt-6 flex flex-col">
            {b.infoRows.map((row, idx) => (
              <div
                key={`${idx}-${row.label}`}
                className="grid items-center py-5"
                style={{
                  gridTemplateColumns: "260px minmax(0, 1fr)",
                  borderBottom:
                    idx < b.infoRows.length - 1
                      ? "1.5px solid rgba(255,255,255,0.16)"
                      : "none",
                }}
              >
                <span
                  className="uppercase font-extrabold tracking-[2.5px] truncate pr-4"
                  style={{ color: b.statAccentColor, fontSize: "23px" }}
                >
                  {row.label}
                </span>
                <span
                  className="font-medium truncate"
                  style={{
                    color: b.playerNameColor,
                    fontSize: "27px",
                    letterSpacing: "0.5px",
                  }}
                >
                  {row.value}
                </span>
              </div>
            ))}
          </div>

          {/* Stats Grid */}
          {b.stats.length > 0 ? (
            <div
              className="mt-auto grid pt-8"
              style={{
                gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                gap: "22px",
              }}
            >
              {b.stats.map((st, idx) => (
                <div
                  key={`${idx}-${st.label}`}
                  className="flex flex-col justify-between overflow-hidden"
                  style={{
                    backgroundColor: b.statCardBg,
                    borderTop: `7px solid ${b.statAccentColor}`,
                    padding: "24px 24px 26px 24px",
                    minHeight: "184px",
                  }}
                >
                  <span
                    className="uppercase font-extrabold tracking-[2px] truncate"
                    style={{
                      color: b.statAccentColor,
                      fontSize: "21px",
                    }}
                  >
                    {st.label}
                  </span>
                  <span
                    className="font-extrabold leading-none truncate"
                    style={{
                      color: b.statValueColor,
                      fontSize: st.value.length > 6 ? "46px" : "68px",
                      letterSpacing: "1px",
                    }}
                  >
                    {st.value}
                  </span>
                </div>
              ))}
            </div>
          ) : null}
        </div>

        {/* Bottom Footer Bar */}
        {b.showFooter ? (
          <div
            className="absolute bottom-0 left-0 right-0 z-20 flex items-center justify-center px-10"
            style={{
              height: `${footerH}px`,
              backgroundColor: b.footerBgColor,
            }}
          >
            <span
              className="uppercase font-extrabold leading-none whitespace-nowrap"
              style={{
                fontSize: `${estBackFooterSize}px`,
                letterSpacing: `${b.footerLetterSpacing}px`,
                color: b.footerTextColor,
              }}
            >
              {b.footerNameText}
            </span>
          </div>
        ) : null}
      </div>
    </ScaledCardStage>
  );
}
