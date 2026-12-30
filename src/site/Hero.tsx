import { lazy, Suspense, useEffect, useState } from "react";
import { ArrowDown, ArrowUpRight, Box, Gamepad2, Hammer, Terminal as TerminalIcon, Zap, X } from "lucide-react";
import { links, profile, projects, stations, type StationId } from "../content/site";
import { useSite } from "../store";
import { hasWebGL } from "../world/support";

const World = lazy(() => import("../world/World"));

const ICONS: Record<StationId, typeof Gamepad2> = { blast: Gamepad2, chaos: Zap, forge: Hammer, terminal: TerminalIcon };

function ProjectCard() {
  const id = useSite((s) => s.selectedProject);
  const select = useSite((s) => s.selectProject);
  const p = projects.find((x) => x.id === id);
  if (!p) return null;
  return (
    <aside className="project-pop" style={{ ["--tint" as string]: p.tint }} aria-label={`${p.name} details`}>
      <button type="button" className="icon-btn close" onClick={() => select(null)} aria-label="Close project details"><X size={16} /></button>
      <span className="eyebrow">{p.label}{p.status ? ` · ${p.status}` : ""}</span>
      <h3>{p.name}</h3>
      <p>{p.summary}</p>
      <p className="muted">{p.detail}</p>
      <ul className="chips">{p.stack.map((t) => <li key={t}>{t}</li>)}</ul>
      <div className="row">
        <a className="btn small primary" href={p.repository} target="_blank" rel="noopener noreferrer">Source <ArrowUpRight size={14} /></a>
        {p.secondary && <a className="btn small" href={p.secondary.url} target="_blank" rel="noopener noreferrer">{p.secondary.label} <ArrowUpRight size={14} /></a>}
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
      <div className="hero-bg" aria-hidden={show3d ? undefined : true}>
        {show3d ? (
          <Suspense fallback={<div className="world-loading">Building the island…</div>}>
            <World />
          </Suspense>
        ) : (
          <div className="hero-static" />
        )}
        <div className="hero-vignette" />
      </div>

      <div className="hero-copy">
        <span className="eyebrow">{profile.role} · {profile.location}</span>
        <h1 id="hero-title">{profile.name}</h1>
        <p className="lead">{profile.headline}</p>
        <p className="sub">{profile.pitch}</p>
        <div className="row">
          <a className="btn primary" href="#work">See the work <ArrowDown size={16} /></a>
          <a className="btn" href="#contact">Say hello</a>
          <a className="btn ghost" href={links.resume} download>Résumé</a>
        </div>
      </div>

      <ProjectCard />

      <div className="hero-hud">
        <p className="hud-hint">
          {show3d ? "This island is the site. Drag to look around. Click the glowing buildings and stations." : "The 3D island is off. The stations still work."}
        </p>
        <ul className="hud-stations">
          {stations.map((s) => {
            const Icon = ICONS[s.id];
            return (
              <li key={s.id}>
                <button type="button" onClick={() => open(s.id)} onMouseEnter={() => useSite.getState().hover(s.id)} onMouseLeave={() => useSite.getState().hover(null)} onFocus={() => useSite.getState().hover(s.id)} onBlur={() => useSite.getState().hover(null)}>
                  <Icon size={18} aria-hidden="true" />
                  <span><b>{s.name}</b><small>{s.kind}</small></span>
                </button>
              </li>
            );
          })}
        </ul>
        {webgl && (
          <button type="button" className="link-btn lite-toggle" onClick={() => setLite(!lite)} aria-pressed={lite}>
            <Box size={14} aria-hidden="true" /> {lite ? "Turn the 3D island on" : "Lite mode"}
          </button>
        )}
      </div>
    </section>
  );
}
