import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { links } from "../content/site";

const NAV = [
  { href: "#work", label: "Work" },
  { href: "#lab", label: "Play" },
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
        <span className="brand-mark" aria-hidden="true">cd</span>
        <span className="brand-name">Chandrakant Dubey</span>
      </a>
      <nav aria-label="Primary">
        {NAV.map((n) => <a key={n.href} href={n.href}>{n.label}</a>)}
      </nav>
      <a className="btn small header-cta" href={links.github} target="_blank" rel="noopener noreferrer">GitHub <ArrowUpRight size={14} /></a>
    </header>
  );
}
