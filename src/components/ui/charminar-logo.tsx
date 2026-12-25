import { isSafeExternalUrl } from "@/lib/utils";

const DEFAULT_LOGO_PATH = "/img/charminar-gold.png";

/**
 * Official Charminar Arena brand logo:
 * - Default mark: `/img/charminar-gold.png` (golden pixel-art Charminar, transparent bg).
 * - Legacy `/img/logo.png` defaults saved in the DB map to the golden pixel-art mark.
 * - Honors any admin-uploaded custom logo override from Site Branding & Text.
 *
 * When `label` is provided the mark is paired with the site name in text, so
 * headers and footers render the "mark + Charminar Arena" lockup.
 */
export function CharminarLogo({
  variant = "lockup",
  className = "",
  size = 44,
  src,
  alt = "Charminar Arena",
  label,
  compactMobile = false,
}: {
  variant?: "mark" | "lockup" | "full" | "stacked-text";
  className?: string;
  size?: number;
  forceTone?: "light" | "dark";
  src?: string;
  alt?: string;
  label?: string;
  compactMobile?: boolean;
}) {
  const safeSrc =
    src &&
    src !== "/img/logo.png" &&
    isSafeExternalUrl(src) &&
    !src.startsWith("/art/")
      ? src
      : DEFAULT_LOGO_PATH;

  if (variant === "stacked-text") {
    const words = (label || alt || "Charminar Arena").trim().split(/\s+/).filter(Boolean);
    const topLine = words[0] ?? "Charminar";
    const bottomLine = words.slice(1).join(" ") || "Arena";
    const markHeight = compactMobile ? 34 : Math.min(size, 42);
    return (
      <span
        className={`inline-flex items-center shrink-0 select-none ${
          compactMobile ? "gap-2" : "gap-2.5"
        } ${className}`}
      >
        <img
          src={safeSrc}
          alt={alt}
          height={markHeight}
          className="w-auto object-contain shrink-0 block"
          style={{ height: markHeight }}
        />
        <span className="inline-flex flex-col items-start justify-center leading-[0.95]">
          <span
            className={`font-display font-black uppercase tracking-[0.02em] whitespace-nowrap ${
              compactMobile ? "text-[13px] sm:text-[16px]" : "text-[16px]"
            }`}
          >
            {topLine}
          </span>
          <span
            className={`font-display font-black uppercase tracking-[0.02em] text-[#f0a02c] whitespace-nowrap ${
              compactMobile ? "text-[13px] sm:text-[16px]" : "text-[16px]"
            }`}
          >
            {bottomLine}
          </span>
        </span>
      </span>
    );
  }

  const showLabel = Boolean(label);

  return (
    <span
      className={`inline-flex items-center shrink-0 select-none ${className}`}
      style={{ gap: showLabel ? Math.max(6, Math.round(size * 0.22)) : undefined }}
    >
      <img
        src={safeSrc}
        alt={alt}
        height={size}
        className="w-auto object-contain shrink-0 block"
        style={{ height: size }}
      />
      {showLabel ? (
        <span
          className={`font-display font-bold leading-none whitespace-nowrap ${
            compactMobile ? "text-[12px] min-[420px]:text-[15px] sm:text-[17px]" : ""
          }`}
          style={
            compactMobile
              ? { letterSpacing: "0" }
              : { fontSize: Math.max(14, Math.round(size * 0.4)), letterSpacing: "0" }
          }
        >
          {label}
        </span>
      ) : null}
    </span>
  );
}
