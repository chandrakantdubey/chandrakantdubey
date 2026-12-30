import { ArrowUpRight, Gamepad2, Hammer, Terminal as TerminalIcon, Zap } from "lucide-react";
import { experience, links, profile, projects, skills, stations, type StationId } from "../content/site";
import { internalTeamWork, publicTeamWork } from "../content/teamWork";
import { useSite } from "../store";

const ICONS: Record<StationId, typeof Gamepad2> = { blast: Gamepad2, chaos: Zap, forge: Hammer, terminal: TerminalIcon };

export function Lab() {
  const open = useSite((s) => s.open);
  return (
    <section id="lab" className="section" aria-labelledby="lab-title">
      <div className="wrap">
        <header className="section-head">
          <span className="eyebrow">Play</span>
          <h2 id="lab-title">Four things to break, build or interrogate.</h2>
          <p>A portfolio is mostly claims. These are demos. Each one runs entirely in your browser.</p>
        </header>
        <ul className="lab-grid">
          {stations.map((s, i) => {
            const Icon = ICONS[s.id];
            return (
              <li key={s.id}>
                <button type="button" className="lab-card" onClick={() => open(s.id)}>
                  <span className="lab-num">0{i + 1}</span>
                  <Icon size={26} aria-hidden="true" />
                  <span className="eyebrow">{s.kind}</span>
                  <b>{s.name}</b>
                  <span>{s.tagline}</span>
                  <small>{s.blurb}</small>
                  <span className="lab-go">Open <ArrowUpRight size={15} aria-hidden="true" /></span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

export function Work() {
  return (
    <section id="work" className="section" aria-labelledby="work-title">
      <div className="wrap">
        <header className="section-head">
          <span className="eyebrow">Selected work</span>
          <h2 id="work-title">Code that escaped localhost.</h2>
          <p>Six projects, all with source. A few are still in progress, and the cards say so.</p>
        </header>
        <ul className="project-grid">
          {projects.map((p, i) => (
            <li key={p.id} className="project" style={{ ["--tint" as string]: p.tint }}>
              <span className="project-num">{String(i + 1).padStart(2, "0")}</span>
              <span className="eyebrow">{p.label}{p.status ? ` · ${p.status}` : ""}</span>
              <h3>{p.name}</h3>
              <p>{p.summary}</p>
              <p className="muted">{p.detail}</p>
              <ul className="chips">{p.stack.map((t) => <li key={t}>{t}</li>)}</ul>
              <div className="row">
                <a href={p.repository} target="_blank" rel="noopener noreferrer">Source <ArrowUpRight size={14} /></a>
                {p.secondary && <a href={p.secondary.url} target="_blank" rel="noopener noreferrer">{p.secondary.label} <ArrowUpRight size={14} /></a>}
              </div>
            </li>
          ))}
        </ul>
        <p className="more">More in <a href={links.github + "?tab=repositories"} target="_blank" rel="noopener noreferrer">the repositories tab</a>, where side projects occasionally outnumber sensible decisions.</p>
      </div>
    </section>
  );
}

export function Experience() {
  return (
    <section id="experience" className="section" aria-labelledby="exp-title">
      <div className="wrap">
        <header className="section-head">
          <span className="eyebrow">Experience</span>
          <h2 id="exp-title">Yes, I have shipped with other humans.</h2>
        </header>
        <ol className="timeline">
          {experience.map((e) => (
            <li key={e.company}>
              <span className="when">{e.period}</span>
              <div><b>{e.company}</b><span className="role">{e.title}</span><p>{e.detail}</p></div>
            </li>
          ))}
        </ol>
        <div className="team-work">
          <h3>Team deliveries you can open</h3>
          <ul className="chips links">
            {publicTeamWork.map((w) => (
              <li key={w.title}><a href={w.url} target="_blank" rel="noopener noreferrer">{w.title} <small>{w.category}</small></a></li>
            ))}
          </ul>
          <p className="muted">Also built, behind company logins: {internalTeamWork.map((w) => w.title).join(", ")}.</p>
        </div>
      </div>
    </section>
  );
}

export function Skills() {
  return (
    <section id="skills" className="section" aria-labelledby="skills-title">
      <div className="wrap">
        <header className="section-head">
          <span className="eyebrow">Toolbox</span>
          <h2 id="skills-title">What I reach for.</h2>
          <p>Lately that includes LLMs and ML-backed systems, where latency and cost still get the final vote.</p>
        </header>
        <div className="skill-grid">
          {skills.map((g) => (
            <div key={g.title} className="skill">
              <h3>{g.title}</h3>
              <ul className="chips">{g.tools.map((t) => <li key={t}>{t}</li>)}</ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <span>© {new Date().getFullYear()} {profile.name}. Built with React, three.js and too much coffee.</span>
        <span className="foot-links">
          <a href={links.github} target="_blank" rel="noopener noreferrer">GitHub</a>
          <a href={links.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a>
          <a href={"mailto:" + links.email}>Email</a>
        </span>
      </div>
    </footer>
  );
}
