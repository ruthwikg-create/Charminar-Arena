import { useCallback, useRef, useState } from "react";
import { VENUE_FACTS } from "../data/tournament";
import type { GalleryItem } from "../data/arena";
import { Lightbox } from "./Lightbox";

const COMMUNITY_MEDIA: GalleryItem[] = [
  {
    id: "dusk-charminar",
    src: "/images/hero-charminar-dusk.webp",
    alt: "Charminar monument in Hyderabad illuminated at dusk",
    title: "Host City · Hyderabad",
    caption: "The city that unites our online player community — no physical arena venue.",
  },
  {
    id: "home-setup",
    src: "/images/hero-stage-crimson.webp",
    alt: "Competitor focused in front of monitor and mechanical keyboard at a dark desk",
    title: "Play From Home",
    caption: "Bring your own device, headset, and internet connection from anywhere in India.",
  },
];

export function GallerySection() {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const triggerRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleClose = useCallback(() => {
    const idx = selectedIndex;
    setSelectedIndex(null);
    if (idx !== null) window.setTimeout(() => triggerRefs.current[idx]?.focus(), 0);
  }, [selectedIndex]);

  const handlePrev = useCallback(() => {
    setSelectedIndex((prev) =>
      prev === null ? null : (prev - 1 + COMMUNITY_MEDIA.length) % COMMUNITY_MEDIA.length,
    );
  }, []);

  const handleNext = useCallback(() => {
    setSelectedIndex((prev) =>
      prev === null ? null : (prev + 1) % COMMUNITY_MEDIA.length,
    );
  }, []);

  return (
    <section id="gallery" className="es-section" aria-labelledby="gallery-heading">
      <div className="es-sec-head">
        <div>
          <span className="es-kicker">07 · Community</span>
          <h2 id="gallery-heading" className="es-sec-title">
            Hyderabad Online Community
          </h2>
        </div>
        <p className="es-sec-sub">
          No AI character art, no separate physical arena, no broadcast stage, and zero third-party game branding.
        </p>
      </div>

      <div className="es-community-grid es-community-grid--two">
        {COMMUNITY_MEDIA.map((item, index) => (
          <button
            key={item.id}
            ref={(el) => {
              triggerRefs.current[index] = el;
            }}
            type="button"
            className="es-shot es-shot--comm"
            onClick={() => setSelectedIndex(index)}
            aria-label={`View full-screen image: ${item.title}`}
          >
            <img src={item.src} alt={item.alt} width={1280} height={720} loading="lazy" decoding="async" />
            <span className="es-shot-cap">
              <span className="es-shot-idx">0{index + 1}</span>
              <span className="es-shot-title">{item.title}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="es-facts">
        {VENUE_FACTS.map((fact) => (
          <div key={fact.label} className="es-fact-item">
            <strong>{fact.value}</strong>
            <span>{fact.label}</span>
          </div>
        ))}
      </div>

      {selectedIndex !== null && (
        <Lightbox
          items={COMMUNITY_MEDIA}
          currentIndex={selectedIndex}
          onClose={handleClose}
          onPrev={handlePrev}
          onNext={handleNext}
        />
      )}
    </section>
  );
}
