import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { links } from "../content/site";

const NAV = [
  { href: "#lab", label: "Play" },
  { href: "#work", label: "Work" },
  { href: "#experience", label: "Experience" },
  { href: "#skills", label: "Skills" },
  { href: "#contact", label: "Contact" },
];

export default function Header() {
  const [solid, setSolid] = useState(false);
  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <header className={"site-header" + (solid ? " is-solid" : "")}>
      <a href="#top" className="brand" aria-label="Chandrakant Dubey, back to top">
        <span className="brand-mark" aria-hidden="true">CD</span>
        <span className="brand-name">Chandrakant Dubey</span>
      </a>
      <nav aria-label="Primary">
        {NAV.map((n) => <a key={n.href} href={n.href}>{n.label}</a>)}
      </nav>
      <a className="btn small header-cta" href={links.resume} download>Résumé <ArrowUpRight size={14} /></a>
    </header>
  );
}
