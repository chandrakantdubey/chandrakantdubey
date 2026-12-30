import { useEffect, useMemo, useState } from "react";
import { ChevronRight, Lightbulb, RotateCcw, Star } from "lucide-react";
import ChaosBoard from "./ChaosBoard";
import {
  BLACKOUT, CHALLENGES, PAR, changesMade, edgeKey, emptySetup, evaluate, mitigationOptions, postmortem, setupFor, starsFor,
  type Edge, type Fault, type Setup, type Status,
} from "./engine";

const arch = BLACKOUT;
const STARS_KEY = "cd-chaos-stars";
const TOUCH = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;
const statusText: Record<Status, string> = { healthy: "Up", degraded: "Degraded", down: "Down" };

function readStars(): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(STARS_KEY) ?? "{}") as Record<string, number>; } catch { return {}; }
}

export default function Chaos() {
  const [challengeId, setChallengeId] = useState<string | null>(CHALLENGES[0].id);
  const [setup, setSetup] = useState<Setup>(() => setupFor(CHALLENGES[0]));
  const [selected, setSelected] = useState<string | null>(null);
  const [hint, setHint] = useState(false);
  const [stars, setStars] = useState(readStars);
  const [panel, setPanel] = useState(!TOUCH);
  const challenge = CHALLENGES.find((c) => c.id === challengeId) ?? null;

  const outcome = useMemo(() => evaluate(arch, setup), [setup]);
  const earned = challenge ? starsFor(challenge, outcome, setup) : 0;
  const tips = useMemo(() => postmortem(arch, setup, outcome), [setup, outcome]);
  const changes = changesMade(setup);

  useEffect(() => {
    if (!challenge || !earned) return;
    const prev = readStars();
    if ((prev[challenge.id] ?? 0) >= earned) return;
    const next = { ...prev, [challenge.id]: earned };
    try { localStorage.setItem(STARS_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
    setStars(next);
  }, [challenge, earned]);

  const pick = (id: string | null) => {
    setChallengeId(id);
    const c = CHALLENGES.find((x) => x.id === id);
    setSetup(c ? setupFor(c) : emptySetup());
    setSelected(null);
    setHint(false);
    if (TOUCH) setPanel(false);
  };

  const onCycle = (e: Edge) => {
    const opts = mitigationOptions(e);
    const key = edgeKey(e);
    setSetup((s) => {
      const cur = s.mitigations[key] ?? "none";
      return { ...s, mitigations: { ...s.mitigations, [key]: opts[(opts.indexOf(cur) + 1) % opts.length] } };
    });
  };
  const onFault = (id: string, fault: Fault | undefined) => setSetup((s) => {
    const faults = { ...s.faults };
    if (fault) faults[id] = fault; else delete faults[id];
    return { ...s, faults };
  });
  const onScale = (id: string) => setSetup((s) => ({ ...s, scaled: { ...s.scaled, [id]: !s.scaled[id] } }));

  const nextChallenge = () => {
    const i = CHALLENGES.findIndex((c) => c.id === challengeId);
    pick(CHALLENGES[(i + 1) % CHALLENGES.length].id);
  };

  return (
    <div className="chaos">
      <div className="chaos-stage">
        <ChaosBoard arch={arch} setup={setup} outcome={outcome} selected={selected} onSelect={setSelected} onCycle={onCycle} onFault={onFault} onScale={onScale} bloom={!TOUCH} />

        {/* Incident card */}
        <div className="chaos-brief panel">
          <div className="brief-top">
            <span className="eyebrow">{challenge ? "Incident" : "Free play"}</span>
            <button type="button" className="link-btn" onClick={() => setPanel(!panel)} aria-expanded={panel}>{panel ? "Hide incidents" : "All incidents"}</button>
          </div>
          {panel && (
            <div className="challenge-list" role="tablist" aria-label="Incidents">
              {CHALLENGES.map((c) => (
                <button key={c.id} type="button" role="tab" aria-selected={challengeId === c.id} className={"challenge" + (challengeId === c.id ? " is-on" : "")} onClick={() => pick(c.id)}>
                  <span>{c.title}</span>
                  <span className="mini-stars" aria-label={`${stars[c.id] ?? 0} of 3 stars`}>{[1, 2, 3].map((n) => <Star key={n} size={10} className={n <= (stars[c.id] ?? 0) ? "on" : ""} />)}</span>
                </button>
              ))}
              <button type="button" role="tab" aria-selected={challengeId === null} className={"challenge" + (challengeId === null ? " is-on" : "")} onClick={() => pick(null)}><span>Free play</span></button>
            </div>
          )}
          {challenge ? (
            <>
              <h3>{challenge.title}</h3>
              <p>{challenge.story}</p>
              <p className="goal-line">Keep {challenge.require.map((r) => `${arch.features.find((f) => f.id === r.feature)!.name.toLowerCase()} ${r.atLeast === "healthy" ? "up" : "at least degraded"}`).join(" and ")}. Par: {PAR[challenge.id]} change{PAR[challenge.id] === 1 ? "" : "s"}.</p>
              <div className="row">
                <span className="changes">Changes: <b>{changes}</b></span>
                <button type="button" className="btn small ghost" onClick={() => setHint(!hint)} aria-expanded={hint}><Lightbulb size={14} /> Hint</button>
                <button type="button" className="btn small ghost" onClick={() => pick(challenge.id)}><RotateCcw size={14} /> Reset</button>
              </div>
              {hint && <p className="hint-text">{challenge.hint}</p>}
            </>
          ) : (
            <p>Break whatever you like. Click a service to kill, slow or flood it, and click a connection to change how it protects itself.</p>
          )}
        </div>

        {/* How-to, top right */}
        <p className="chaos-help">Click a <b>service</b> to break or autoscale it. Click a <b>connection</b> to cycle its protection.</p>

        {/* Player impact */}
        <div className="impact" aria-label="What players see" aria-live="polite">
          {arch.features.map((f) => (
            <div key={f.id} className={"feature-chip s-" + outcome.features[f.id]}>
              <i aria-hidden="true" />
              <span>{f.name}</span>
              <b>{statusText[outcome.features[f.id]]}</b>
            </div>
          ))}
        </div>

        {/* Timeline */}
        <aside className="chaos-log panel" aria-label="Incident timeline">
          <span className="eyebrow">What happened</span>
          <ol>{outcome.log.slice(0, 5).map((l, i) => <li key={i}>{l}</li>)}</ol>
          {(hint || !challenge) && tips.length > 0 && (
            <>
              <span className="eyebrow">Suggested fix</span>
              <ul className="tips">{tips.slice(0, 3).map((t, i) => <li key={i}>{t}</li>)}</ul>
            </>
          )}
        </aside>

        {challenge && earned > 0 && (
          <div className="resolved panel" role="status">
            <div className="stamp ok">Resolved</div>
            <div className="big-stars" aria-label={`${earned} of 3 stars`}>{[1, 2, 3].map((n) => <Star key={n} size={26} className={n <= earned ? "on" : ""} />)}</div>
            <p>{earned === 3 ? "At par. Clean, minimal, nobody paged." : `Fixed in ${changes} changes. Par is ${PAR[challenge.id]}, if you want the third star.`}</p>
            <button type="button" className="btn primary small" onClick={nextChallenge}>Next incident <ChevronRight size={14} /></button>
          </div>
        )}
      </div>
    </div>
  );
}
