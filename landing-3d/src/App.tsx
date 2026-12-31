import { useCallback, useState } from "react";
import { AdminPanelModal } from "./components/AdminPanelModal";
import { BloodPreloader } from "./components/BloodPreloader";
import { CampusSection } from "./components/CampusSection";
import { CompetitionHub } from "./components/CompetitionHub";
import { ContactSection } from "./components/ContactSection";
import { Footer } from "./components/Footer";
import { FormatSection } from "./components/FormatSection";
import { GallerySection } from "./components/GallerySection";
import { Hero } from "./components/Hero";
import { ItachiIntro } from "./components/ItachiIntro";
import { Navbar } from "./components/Navbar";
import { PrizesTeamsSection } from "./components/PrizesTeamsSection";
import { RevealSection } from "./components/RevealSection";
import { RulesFaqSection } from "./components/RulesFaqSection";
import { ScrollProgressOrb } from "./components/ScrollProgressOrb";
import { TournamentsSection } from "./components/TournamentsSection";
import { useReducedMotion } from "./hooks/useReducedMotion";
import { ArenaStoreProvider } from "./store/useArenaStore";

export function App() {
  const reducedMotion = useReducedMotion();
  const [adminOpen, setAdminOpen] = useState(false);
  const [preloaderDone, setPreloaderDone] = useState(() => reducedMotion);
  const [introKey, setIntroKey] = useState(0);
  const [showIntro, setShowIntro] = useState(() => !reducedMotion);
  const [heroReady, setHeroReady] = useState(() => reducedMotion);

  const handlePreloaderReady = useCallback(() => {
    setPreloaderDone(true);
  }, []);

  const handleReplayIntro = useCallback(() => {
    window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    if (reducedMotion) {
      setHeroReady(true);
      return;
    }
    setHeroReady(false);
    setIntroKey((k) => k + 1);
    setShowIntro(true);
  }, [reducedMotion]);

  return (
    <ArenaStoreProvider>
      <div className="es-shell">
        <div className="es-atmosphere" aria-hidden="true" />
        <div className="es-grain" aria-hidden="true" />
        <Navbar onOpenAdmin={() => setAdminOpen(true)} />

        <main id="main-content">
          <Hero reducedMotion={reducedMotion} ready={heroReady} />
          <div className="es-container">
            <RevealSection reducedMotion={reducedMotion} variant="rise">
              <TournamentsSection />
            </RevealSection>
            <RevealSection reducedMotion={reducedMotion} variant="clip" delay={40}>
              <FormatSection />
            </RevealSection>
            <RevealSection reducedMotion={reducedMotion} variant="scale" delay={40}>
              <CompetitionHub />
            </RevealSection>
            <RevealSection reducedMotion={reducedMotion} variant="left" delay={40}>
              <PrizesTeamsSection />
            </RevealSection>
            <RevealSection reducedMotion={reducedMotion} variant="clip" delay={40}>
              <GallerySection />
            </RevealSection>
            <RevealSection reducedMotion={reducedMotion} variant="right" delay={40}>
              <CampusSection />
            </RevealSection>
            <RevealSection reducedMotion={reducedMotion} variant="rise" delay={40}>
              <RulesFaqSection />
            </RevealSection>
            <RevealSection reducedMotion={reducedMotion} variant="scale" delay={40}>
              <ContactSection />
            </RevealSection>
          </div>
        </main>

        <Footer
          onOpenAdmin={() => setAdminOpen(true)}
          onReplayIntro={handleReplayIntro}
        />
        <ScrollProgressOrb />
        {adminOpen && <AdminPanelModal onClose={() => setAdminOpen(false)} />}

        {!preloaderDone && !reducedMotion && (
          <BloodPreloader
            reducedMotion={reducedMotion}
            onReady={handlePreloaderReady}
          />
        )}

        {preloaderDone && showIntro && (
          <ItachiIntro
            key={introKey}
            reducedMotion={reducedMotion}
            onRevealStart={() => setHeroReady(true)}
            onDone={() => {
              setHeroReady(true);
              setShowIntro(false);
            }}
          />
        )}
      </div>
    </ArenaStoreProvider>
  );
}

export default App;
