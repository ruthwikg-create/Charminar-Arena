import { CampusSection } from "./components/CampusSection";
import { CompetitionHub } from "./components/CompetitionHub";
import { ContactSection } from "./components/ContactSection";
import { EngineLabSection } from "./components/EngineLabSection";
import { Footer } from "./components/Footer";
import { FormatSection } from "./components/FormatSection";
import { GallerySection } from "./components/GallerySection";
import { Hero } from "./components/Hero";
import { Navbar } from "./components/Navbar";
import { PrizesTeamsSection } from "./components/PrizesTeamsSection";
import { RulesFaqSection } from "./components/RulesFaqSection";
import { TournamentsSection } from "./components/TournamentsSection";
import { useReducedMotion } from "./hooks/useReducedMotion";

export function App() {
  const reducedMotion = useReducedMotion();

  return (
    <div className="es-shell">
      <div className="es-grain" aria-hidden="true" />
      <Navbar />

      <main id="main-content">
        <Hero reducedMotion={reducedMotion} />
        <div className="es-container">
          <TournamentsSection />
          <FormatSection />
          <CompetitionHub />
          <PrizesTeamsSection />
          <EngineLabSection reducedMotion={reducedMotion} />
          <GallerySection />
          <CampusSection />
          <RulesFaqSection />
          <ContactSection />
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default App;
