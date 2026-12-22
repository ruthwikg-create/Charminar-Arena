import { isSafeExternalUrl } from "@/lib/utils";

/**
 * Official Charminar Arena brand logo (true transparent PNGs):
 * - Dark mode: `/img/logo-dark.png` (transparent bg, white CHARMINAR, gold ARENA & monument)
 * - Light mode: `/img/logo-light.png` (transparent bg, black CHARMINAR, gold ARENA & monument)
 * - Honors any admin-uploaded custom logo override from Site Branding & Text.
 */
export function CharminarLogo({
  className = "",
  size = 44,
  src,
  alt = "Charminar Arena",
}: {
  variant?: "mark" | "lockup" | "full";
  className?: string;
  size?: number;
  forceTone?: "light" | "dark";
  src?: string;
  alt?: string;
}) {
  const safeSrc =
    src && isSafeExternalUrl(src) && !src.startsWith("/art/") ? src : "/img/logo.png";
  const isDefaultLogo = safeSrc === "/img/logo.png";

  if (!isDefaultLogo) {
    return (
      <span className={`inline-flex items-center shrink-0 select-none ${className}`}>
        <img
          src={safeSrc}
          alt={alt}
          height={size}
          className="w-auto object-contain shrink-0 block"
          style={{ height: size }}
        />
      </span>
    );
  }

  return (
    <span className={`inline-flex items-center shrink-0 select-none ${className}`}>
      {/* Light mode: transparent background, black CHARMINAR text, golden monument & ARENA */}
      <img
        src="/img/logo-light.png"
        alt={alt}
        height={size}
        className="block dark:hidden w-auto object-contain shrink-0"
        style={{ height: size }}
      />
      {/* Dark mode: transparent background, white CHARMINAR text, golden monument & ARENA */}
      <img
        src="/img/logo-dark.png"
        alt={alt}
        height={size}
        className="hidden dark:block w-auto object-contain shrink-0"
        style={{ height: size }}
      />
    </span>
  );
}
