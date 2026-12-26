import { getSignatureFont } from "@/lib/signature-fonts";
import { CHARMINAR_GOLD_HEX } from "@/lib/player-meta";

/**
 * Renders a player's signature catchphrase in the cursive font they picked.
 * Defaults to Charminar Arena's golden logo color (`#f0a02c`).
 */
export function SignatureText({
  text,
  fontValue,
  size = "md",
  className = "",
  fallback = "Your signature preview",
}: {
  text: string | null | undefined;
  fontValue: string | null | undefined;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
  fallback?: string;
}) {
  const font = getSignatureFont(fontValue);
  const sizeClass =
    size === "lg"
      ? "text-3xl"
      : size === "xs"
        ? "text-base"
        : size === "sm"
          ? "text-lg"
          : "text-2xl";
  const content = (text ?? "").trim() || fallback;

  return (
    <span
      className={`block leading-none ${sizeClass} ${font.family ? "" : "font-serif italic"} ${className}`}
      style={{
        color: CHARMINAR_GOLD_HEX,
        ...(font.family ? { fontFamily: font.family } : {}),
        filter: "drop-shadow(0 1px 1px rgba(0, 0, 0, 0.35))",
      }}
    >
      {content}
    </span>
  );
}

/**
 * Renders a drawn or uploaded transparent PNG/WebP signature image.
 * Includes a subtle dark drop-shadow so gold ink remains legible in both Dark and Light modes.
 */
export function SignatureImage({
  src,
  alt = "Player signature",
  size = "md",
  className = "",
}: {
  src: string;
  alt?: string;
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}) {
  const heightClass =
    size === "lg" ? "h-16" : size === "xs" ? "h-7" : size === "sm" ? "h-9" : "h-12";
  return (
    <span className={`inline-flex items-center ${className}`}>
      <img
        src={src}
        alt={alt}
        className={`${heightClass} w-auto max-w-[240px] object-contain`}
        style={{ filter: "drop-shadow(0 1px 1.5px rgba(0, 0, 0, 0.45))" }}
      />
    </span>
  );
}
