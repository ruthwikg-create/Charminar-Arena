import { useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { GalleryItem } from "../data/arena";

interface LightboxProps {
  items: GalleryItem[];
  currentIndex: number;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
}

export function Lightbox({
  items,
  currentIndex,
  onClose,
  onPrev,
  onNext,
}: LightboxProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const item = items[currentIndex];

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft") onPrev();
      else if (e.key === "ArrowRight") onNext();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose, onPrev, onNext]);

  if (!item) return null;

  return (
    <div
      className="lightbox-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`Gallery image ${currentIndex + 1} of ${items.length}: ${item.title}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <button
        ref={closeBtnRef}
        type="button"
        className="lightbox-close"
        onClick={onClose}
        aria-label="Close full-screen gallery"
      >
        <X size={24} strokeWidth={2.4} />
      </button>

      <div className="lightbox-stage">
        <button
          type="button"
          className="lightbox-nav"
          onClick={onPrev}
          aria-label="Previous image"
        >
          <ChevronLeft size={26} strokeWidth={2.4} />
        </button>

        <figure className="lightbox-figure">
          <div className="lightbox-image-frame">
            <img src={item.src} alt={item.alt} width={1280} height={720} />
          </div>
          <figcaption className="lightbox-figcaption">
            <div>
              <div className="lightbox-title">{item.title}</div>
              <div className="lightbox-caption">{item.caption}</div>
            </div>
            <div className="lightbox-counter">
              {currentIndex + 1} / {items.length}
            </div>
          </figcaption>
        </figure>

        <button
          type="button"
          className="lightbox-nav"
          onClick={onNext}
          aria-label="Next image"
        >
          <ChevronRight size={26} strokeWidth={2.4} />
        </button>
      </div>
    </div>
  );
}
