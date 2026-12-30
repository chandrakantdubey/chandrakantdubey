import { lazy, Suspense, useEffect } from "react";
import Header from "./site/Header";
import Hero from "./site/Hero";
import { Experience, Footer, Lab, Skills, Work } from "./site/Sections";
import ContactSection from "./contact/ContactSection";
import StationShell from "./stations/StationShell";
import { stations } from "./content/site";
import { useSite } from "./store";

const Terminal = lazy(() => import("./stations/terminal/Terminal"));
const Forge = lazy(() => import("./stations/forge/Forge"));
const Chaos = lazy(() => import("./stations/chaos/Chaos"));
const BlastRadius = lazy(() => import("./stations/blast/BlastRadius"));

function ActiveStation() {
  const active = useSite((s) => s.active);
  const close = useSite((s) => s.close);
  if (!active) return null;
  const info = stations.find((s) => s.id === active)!;
  return (
    <StationShell title={info.name} kind={info.kind} onClose={close}>
      <Suspense fallback={<div className="station-loading" role="status">Loading {info.name}…</div>}>
        {active === "terminal" && <Terminal onClose={close} />}
        {active === "forge" && <Forge onClose={close} />}
        {active === "chaos" && <Chaos />}
        {active === "blast" && <BlastRadius onClose={close} />}
      </Suspense>
    </StationShell>
  );
}

export default function App() {
  // A shared Forge link opens the Forge straight away.
  useEffect(() => {
    if (/^#forge=[A-Za-z0-9_-]+$/.test(window.location.hash)) useSite.getState().open("forge");
  }, []);

  return (
    <>
      <a className="skip" href="#work">Skip to content</a>
      <Header />
      <main>
        <Hero />
        <Lab />
        <Work />
        <Experience />
        <Skills />
        <ContactSection />
      </main>
      <Footer />
      <ActiveStation />
    </>
  );
}
