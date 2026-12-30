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
const OnCall = lazy(() => import("./stations/game/OnCall"));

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
        {active === "game" && <OnCall onClose={close} />}
      </Suspense>
    </StationShell>
  );
}

export default function App() {
  // A shared Forge link opens the Forge straight away.
  useEffect(() => {
    if (/^#forge=[A-Za-z0-9_-]+$/.test(window.location.hash)) useSite.getState().open("forge");
  }, []);

  // Reveal sections as they scroll in. Without IntersectionObserver everything is simply visible.
  useEffect(() => {
    const items = document.querySelectorAll<HTMLElement>("[data-reveal]");
    if (!("IntersectionObserver" in window)) { items.forEach((el) => el.classList.add("is-in")); return; }
    document.documentElement.classList.add("reveal-ready");
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
    }, { rootMargin: "0px 0px 12% 0px", threshold: 0 });
    items.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <>
      <a className="skip" href="#work">Skip to content</a>
      <div className="sky" aria-hidden="true" />
      <Header />
      <main>
        <Hero />
        <Work />
        <Lab />
        <Experience />
        <Skills />
        <ContactSection />
      </main>
      <Footer />
      <ActiveStation />
    </>
  );
}
