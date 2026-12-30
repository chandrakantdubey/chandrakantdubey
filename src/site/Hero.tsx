import { lazy, Suspense, useEffect, useState } from "react";
import { ArrowDown, ArrowUpRight, Box, MousePointerClick, X } from "lucide-react";
import { profile, projects, stations } from "../content/site";
import { STATION_ICONS } from "./icons";
import { useSite } from "../store";
import { hasWebGL } from "../world/support";

const World = lazy(() => import("../world/World"));

function ProjectCard() {
  const id = useSite((s) => s.selectedProject);
  const select = useSite((s) => s.selectProject);
  const p = projects.find((x) => x.id === id);
  if (!p) return null;
  return (
    <aside className="project-pop" style={{ ["--tint" as string]: p.tint }} aria-label={`${p.name} details`}>
      <button type="button" className="icon-btn close" onClick={() => select(null)} aria-label="Close project details"><X size={16} /></button>
      {p.image && !p.image.tall && !p.image.logo && <img src={p.image.src} alt="" loading="lazy" decoding="async" />}
      <span className="eyebrow">{p.label}{p.status ? ` · ${p.status}` : ""}</span>
      <h3>{p.name}</h3>
      <p>{p.summary}</p>
      <ul className="facts">{p.facts.slice(0, 2).map((f) => <li key={f}>{f}</li>)}</ul>
      <div className="row">
        <a className="btn small primary" href={`#${p.id}`} onClick={() => select(null)}>Read more <ArrowDown size={14} /></a>
        {p.repository && <a className="btn small" href={p.repository} target="_blank" rel="noopener noreferrer">Source <ArrowUpRight size={14} /></a>}
      </div>
    </aside>
  );
}

export default function Hero() {
  const lite = useSite((s) => s.lite);
  const setLite = useSite((s) => s.setLite);
  const open = useSite((s) => s.open);
  const [webgl, setWebgl] = useState(true);
  useEffect(() => { setWebgl(hasWebGL()); }, []);
  const show3d = webgl && !lite;

  return (
    <section id="top" className="hero" aria-labelledby="hero-title">
      <div className="hero-bg">
        {show3d ? (
          <Suspense fallback={<div className="world-loading" role="status"><span className="spinner" /> Raising the island…</div>}>
            <World />
          </Suspense>
        ) : <div className="hero-static" aria-hidden="true" />}
        <div className="hero-vignette" aria-hidden="true" />
      </div>

      <div className="hero-copy">
        <p className="hero-kicker"><span className="dot" aria-hidden="true" /> {profile.role} · {profile.location}</p>
        <h1 id="hero-title"><span>Chandrakant</span> <span>Dubey</span></h1>
        <p className="lead">{profile.headline}</p>
        <p className="sub">{profile.pitch}</p>
        <div className="row">
          <a className="btn primary" href="#work">See the work <ArrowDown size={16} /></a>
          <a className="btn" href="#contact">Say hello</a>
        </div>
      </div>

      <ProjectCard />

      <div className="hero-hud">
        <div className="hud-bar" role="group" aria-label="Interactive stations">
          {show3d && <span className="hud-hint"><MousePointerClick size={15} aria-hidden="true" /> Drag the island. Click anything that glows.</span>}
          {stations.map((s) => {
            const Icon = STATION_ICONS[s.id];
            return (
              <button key={s.id} type="button" onClick={() => open(s.id)}
                onMouseEnter={() => useSite.getState().hover(s.id)} onMouseLeave={() => useSite.getState().hover(null)}
                onFocus={() => useSite.getState().hover(s.id)} onBlur={() => useSite.getState().hover(null)}>
                <Icon size={16} aria-hidden="true" />
                <span>{s.name}</span>
              </button>
            );
          })}
          {webgl && (
            <button type="button" className="lite" onClick={() => setLite(!lite)} aria-pressed={lite} title={lite ? "Turn the 3D island on" : "Turn the 3D island off"}>
              <Box size={15} aria-hidden="true" /><span className="sr-only">{lite ? "Turn the 3D island on" : "Lite mode"}</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
