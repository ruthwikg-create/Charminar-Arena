import { useState } from "react";
import { AdminPanelModal } from "./components/AdminPanelModal";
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
import { RulesFaqSection } from "./components/RulesFaqSection";
import { TournamentsSection } from "./components/TournamentsSection";
import { useReducedMotion } from "./hooks/useReducedMotion";
import { ArenaStoreProvider } from "./store/useArenaStore";

export function App() {
  const reducedMotion = useReducedMotion();
  const [adminOpen, setAdminOpen] = useState(false);
  const [showIntro, setShowIntro] = useState(() => !reducedMotion);
  const [heroReady, setHeroReady] = useState(() => reducedMotion);

  return (
    <ArenaStoreProvider>
      <div className="es-shell">
        <div className="es-grain" aria-hidden="true" />
        <Navbar onOpenAdmin={() => setAdminOpen(true)} />

        <main id="main-content">
          <Hero reducedMotion={reducedMotion} ready={heroReady} />
          <div className="es-container">
            <TournamentsSection />
            <FormatSection />
            <CompetitionHub />
            <PrizesTeamsSection />
            <GallerySection />
            <CampusSection />
            <RulesFaqSection />
            <ContactSection />
          </div>
        </main>

        <Footer onOpenAdmin={() => setAdminOpen(true)} />
        {adminOpen && <AdminPanelModal onClose={() => setAdminOpen(false)} />}
        {showIntro && (
          <ItachiIntro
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
