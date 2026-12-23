import { getSignatureFont } from "@/lib/signature-fonts";

/**
 * Renders a player's signature catchphrase in the cursive font they picked.
 * Falls back to the classic serif-italic treatment when no cursive font is set.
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
  size?: "sm" | "md" | "lg";
  className?: string;
  fallback?: string;
}) {
  const font = getSignatureFont(fontValue);
  const sizeClass = size === "lg" ? "text-3xl" : size === "sm" ? "text-lg" : "text-2xl";
  const content = (text ?? "").trim() || fallback;

  return (
    <span
      className={`block leading-none text-brand ${sizeClass} ${font.family ? "" : "font-serif italic"} ${className}`}
      style={font.family ? { fontFamily: font.family } : undefined}
    >
      {content}
    </span>
  );
}

/**
 * Renders an uploaded PNG/WebP signature image. The image is stored with a
 * transparent background, so we render it on a soft translucent plate that
 * reads on both light and dark surfaces.
 */
export function SignatureImage({
  src,
  alt = "Player signature",
  size = "md",
  className = "",
}: {
  src: string;
  alt?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const heightClass = size === "lg" ? "h-16" : size === "sm" ? "h-8" : "h-11";
  return (
    <span className={`inline-flex items-center ${className}`}>
      <img
        src={src}
        alt={alt}
        className={`${heightClass} w-auto max-w-[240px] object-contain opacity-95`}
      />
    </span>
  );
}
