import { lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { ArrowUpRight, CodeXml, Play } from "lucide-react";
import { experience, links, profile, projects, skills, smallBuilds, stations, type Project } from "../content/site";
import { publicTeamWork } from "../content/teamWork";
import { useSite } from "../store";
import { STATION_ICONS } from "./icons";
import { hasWebGL } from "../world/support";
import type { DioramaId } from "../world/Dioramas";

const Diorama = lazy(() => import("../world/Diorama"));
const DIORAMA_IDS = new Set<string>(["everest-qnx", "loomix", "mercury", "blast-radius", "skybreak"]);

/** True when 3D scenes should render: WebGL works and the visitor has not chosen lite mode. */
function use3d(): boolean {
  const lite = useSite((s) => s.lite);
  const [webgl, setWebgl] = useState(false);
  useEffect(() => { setWebgl(hasWebGL()); }, []);
  return webgl && !lite;
}

export function Scene3d({ id, label, start, fallback }: { id: DioramaId; label: string; start?: number; fallback?: ReactNode }) {
  const on = use3d();
  if (!on) return <>{fallback ?? null}</>;
  return <Suspense fallback={<div className="diorama" aria-hidden="true" />}><Diorama id={id} label={label} start={start} /></Suspense>;
}

function SectionHead({ n, kicker, title, children, id }: { n: string; kicker: string; title: string; children?: ReactNode; id: string }) {
  return (
    <header className="section-head" data-reveal>
      <span className="section-num"><b>{n}</b> {kicker}</span>
      <h2 id={id}>{title}</h2>
      {children && <p>{children}</p>}
    </header>
  );
}

function ProjectLinks({ p }: { p: Project }) {
  return (
    <div className="row project-links">
      {p.repository
        ? <a className="btn small" href={p.repository} target="_blank" rel="noopener noreferrer"><CodeXml size={14} aria-hidden="true" /> Source</a>
        : <span className="chip private" title="The repository is private for now">Private repo</span>}
      {p.links.map((l) => (
        <a key={l.url} className="btn small ghost" href={l.url} target="_blank" rel="noopener noreferrer">
          {/video/i.test(l.label) && <Play size={13} aria-hidden="true" />}{l.label} <ArrowUpRight size={13} aria-hidden="true" />
        </a>
      ))}
    </div>
  );
}

function Shot({ p }: { p: Project }) {
  if (p.image?.logo) return <div className="shot shot-logo"><img src={p.image.src} alt={p.image.alt} loading="lazy" decoding="async" /></div>;
  if (!p.image) return <div className="shot shot-empty" aria-hidden="true"><span>{p.name}</span></div>;
  if (p.image.tall) {
    return (
      <div className="shot shot-phone">
        <div className="phone-frame"><img src={p.image.src} alt={p.image.alt} loading="lazy" decoding="async" /></div>
      </div>
    );
  }
  return (
    <div className="shot shot-browser">
      <div className="browser-bar" aria-hidden="true"><i /><i /><i /></div>
      <img src={p.image.src} alt={p.image.alt} loading="lazy" decoding="async" />
    </div>
  );
}

/** The real screenshot, pinned as a small card on top of the 3D scene. */
function Inset({ p }: { p: Project }) {
  const on = use3d();
  if (!on || !p.image) return null;
  return (
    <a className={"inset" + (p.image.tall ? " tall" : "")} href={p.image.src} target="_blank" rel="noopener noreferrer" title="Open the full screenshot">
      <img src={p.image.src} alt={p.image.alt} loading="lazy" decoding="async" />
      <span>Screenshot</span>
    </a>
  );
}

export function Work() {
  const featured = projects.filter((p) => p.flagship);
  const rest = projects.filter((p) => !p.flagship);
  return (
    <section id="work" className="section" aria-labelledby="work-title">
      <div className="wrap">
        <SectionHead n="01" kicker="Selected work" title="Things that escaped localhost." id="work-title">
          Recent builds, most of them with a demo video, a live link and more tests than strictly necessary.
        </SectionHead>

        <div className="featured">
          {featured.map((p, i) => (
            <article key={p.id} id={p.id} className={"feature" + (i % 2 ? " flip" : "")} style={{ ["--tint" as string]: p.tint }} data-reveal>
              <div className="feature-visual">
                {DIORAMA_IDS.has(p.id)
                  ? <Scene3d id={p.id as DioramaId} label={`3D scene for ${p.name}`} start={0.6 + i * 1.3} fallback={<Shot p={p} />} />
                  : <Shot p={p} />}
                {DIORAMA_IDS.has(p.id) && p.image && !p.image.logo && <Inset p={p} />}
              </div>
              <div className="feature-copy">
                <span className="eyebrow">{p.label}{p.status ? ` · ${p.status}` : ""}</span>
                <h3>{p.name}</h3>
                <p className="feature-summary">{p.summary}</p>
                <p className="muted">{p.detail}</p>
                <ul className="facts">{p.facts.map((f) => <li key={f}>{f}</li>)}</ul>
                <ul className="chips">{p.stack.map((t) => <li key={t}>{t}</li>)}</ul>
                <ProjectLinks p={p} />
              </div>
            </article>
          ))}
        </div>

        <h3 className="sub-head" data-reveal>More builds</h3>
        <ul className="project-grid">
          {rest.map((p) => (
            <li key={p.id} id={p.id} className="project" style={{ ["--tint" as string]: p.tint }} data-reveal>
              {p.image ? <img className="thumb" src={p.image.src} alt={p.image.alt} loading="lazy" decoding="async" /> : <div className="thumb thumb-empty" aria-hidden="true"><span>{p.name}</span></div>}
              <div className="project-body">
                <span className="eyebrow">{p.label}</span>
                <h4>{p.name}</h4>
                <p>{p.summary}</p>
                <ul className="chips">{p.stack.map((t) => <li key={t}>{t}</li>)}</ul>
                <ProjectLinks p={p} />
              </div>
            </li>
          ))}
        </ul>

        <div className="small-builds" data-reveal>
          <span className="eyebrow">Also</span>
          <ul>
            {smallBuilds.map((b) => (
              <li key={b.name}><a href={b.url} target="_blank" rel="noopener noreferrer"><b>{b.name}</b><span>{b.note}</span><ArrowUpRight size={14} aria-hidden="true" /></a></li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

export function Lab() {
  const open = useSite((s) => s.open);
  return (
    <section id="lab" className="section lab" aria-labelledby="lab-title">
      <div className="wrap">
        <div className="head-with-scene">
          <SectionHead n="02" kicker="Play" title="Don't take my word for it. Break something." id="lab-title">
            Four things on the island you can actually use. Everything runs in your browser.
          </SectionHead>
          <div className="head-scene" data-reveal><Scene3d id="play" label="The four stations on a small floating island" start={2.2} /></div>
        </div>
        <ul className="lab-grid">
          {stations.map((s) => {
            const Icon = STATION_ICONS[s.id];
            return (
              <li key={s.id} className={"lab-" + s.id} data-reveal>
                <button type="button" className="lab-card" onClick={() => open(s.id)}>
                  <span className="lab-art" aria-hidden="true"><Icon size={34} /></span>
                  <span className="eyebrow">{s.kind}</span>
                  <b>{s.name}</b>
                  <span className="lab-tag">{s.tagline}</span>
                  <small>{s.blurb}</small>
                  <span className="lab-go">{s.id === "game" ? "Play now" : "Open"} <ArrowUpRight size={15} aria-hidden="true" /></span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

export function Experience() {
  return (
    <section id="experience" className="section" aria-labelledby="exp-title">
      <div className="wrap two-col">
        <SectionHead n="03" kicker="Experience" title="Yes, I have shipped with other humans." id="exp-title">
          Four companies, from commerce frontends to enterprise workflow platforms.
        </SectionHead>
        <div>
          <ol className="timeline">
            {experience.map((e) => (
              <li key={e.company} data-reveal>
                <span className="when">{e.period}</span>
                <div><b>{e.company}</b><span className="role">{e.title}</span><p>{e.detail}</p></div>
              </li>
            ))}
          </ol>
          <div className="team-work" data-reveal>
            <span className="eyebrow">Team work you can open</span>
            <ul className="chips links">
              {publicTeamWork.map((w) => (
                <li key={w.title}><a href={w.url} target="_blank" rel="noopener noreferrer">{w.title}</a></li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Skills() {
  return (
    <section id="skills" className="section" aria-labelledby="skills-title">
      <div className="wrap">
        <SectionHead n="04" kicker="Toolbox" title="What I reach for." id="skills-title" />
        <div className="skill-grid">
          {skills.map((g) => (
            <div key={g.title} className="skill" data-reveal>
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
        <span>© {new Date().getFullYear()} {profile.name}. Built with React, three.js and a healthy distrust of green tests.</span>
        <span className="foot-links">
          <a href={links.github} target="_blank" rel="noopener noreferrer">GitHub</a>
          <a href={links.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a>
          <a href={"mailto:" + links.email}>Email</a>
        </span>
      </div>
    </footer>
  );
}
