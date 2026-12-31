/**
 * Centered hero centerpiece: forged brushed-obsidian Charminar eclipse crest
 * glowing in front of the subtle cratered red blood moon, paired with a
 * chiseled Cinzel cinema title lockup (no pixel logo, no rotating fonts).
 */
export function WordmarkFlip({
  reducedMotion,
  ready = true,
}: {
  reducedMotion: boolean;
  ready?: boolean;
}) {
  return (
    <div
      className={`es-crest-stage ${ready ? "is-revealed" : ""} ${reducedMotion ? "is-reduced" : ""}`}
    >
      {/* Subtle photorealistic crimson blood moon glowing softly behind the crest */}
      <div className="es-logo-moon-wrap" aria-hidden="true">
        <img
          src="/images/blood-moon-real.webp"
          alt=""
          width={800}
          height={800}
          className="es-logo-moon"
          decoding="async"
        />
      </div>

      {/* Layered volumetric red backlighting */}
      <div className="es-logo-aura es-logo-aura--wide" aria-hidden="true" />
      <div className="es-logo-aura es-logo-aura--core" aria-hidden="true" />

      {/* Forged obsidian-and-crimson Charminar eclipse crest */}
      <img
        src="/images/charminar-eclipse-crest.webp"
        alt=""
        width={701}
        height={720}
        className="es-crest-img"
        decoding="async"
      />

      {/* Monumental cinema title lockup */}
      <h1 className="es-crest-title">
        <span className="es-crest-l1">CHARMINAR</span>
        <span className="es-crest-rule" aria-hidden="true">
          <span className="es-crest-diamond" />
        </span>
        <span className="es-crest-l2">ARENA</span>
      </h1>
    </div>
  );
}
