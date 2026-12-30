import { useMemo, useState } from "react";
import { CheckCircle2, Flame, Skull, Snail, Zap } from "lucide-react";
import ChaosBoard from "./ChaosBoard";
import {
  BLACKOUT, CHALLENGES, edgeKey, emptySetup, evaluate, passes, postmortem, setupFor,
  type Fault, type Mitigation, type Setup, type Status,
} from "./engine";

const arch = BLACKOUT;
const MIT_LABEL: Record<Mitigation, string> = {
  none: "No protection",
  breaker: "Timeout + circuit breaker",
  retry: "Retry 3 times",
  fallback: "Stale-data fallback",
};
const FAULTS: { id: Fault; label: string; icon: typeof Skull }[] = [
  { id: "kill", label: "Kill", icon: Skull },
  { id: "slow", label: "Slow", icon: Snail },
  { id: "flood", label: "Flood 5x", icon: Flame },
];

const statusText: Record<Status, string> = { healthy: "Healthy", degraded: "Degraded", down: "Down" };

export default function Chaos() {
  const [challengeId, setChallengeId] = useState<string | null>(CHALLENGES[0].id);
  const [setup, setSetup] = useState<Setup>(() => setupFor(CHALLENGES[0]));
  const [selected, setSelected] = useState<string | null>(null);
  const challenge = CHALLENGES.find((c) => c.id === challengeId) ?? null;

  const outcome = useMemo(() => evaluate(arch, setup), [setup]);
  const solved = challenge ? passes(challenge, outcome) : false;
  const tips = useMemo(() => postmortem(arch, setup, outcome), [setup, outcome]);

  const pick = (id: string | null) => {
    setChallengeId(id);
    const c = CHALLENGES.find((x) => x.id === id);
    setSetup(c ? setupFor(c) : emptySetup());
    setSelected(null);
  };

  const setFault = (id: string, fault: Fault | undefined) =>
    setSetup((s) => {
      const faults = { ...s.faults };
      if (fault) faults[id] = fault; else delete faults[id];
      return { ...s, faults };
    });
  const setMitigation = (key: string, m: Mitigation) =>
    setSetup((s) => ({ ...s, mitigations: { ...s.mitigations, [key]: m } }));
  const toggleScale = (id: string) =>
    setSetup((s) => ({ ...s, scaled: { ...s.scaled, [id]: !s.scaled[id] } }));

  const sel = arch.services.find((s) => s.id === selected) ?? null;

  return (
    <div className="chaos">
      <aside className="chaos-side" aria-label="Challenges">
        <p className="hint">This is the architecture of Blackout Protocol. Solid lines are hard dependencies. Dashed lines are optional. Pick an incident, then change how services protect themselves.</p>
        <div className="challenge-list" role="group" aria-label="Challenge">
          {CHALLENGES.map((c) => {
            const done = c.id === challengeId ? solved : false;
            return (
              <button key={c.id} type="button" className={"challenge" + (challengeId === c.id ? " is-on" : "")} onClick={() => pick(c.id)} aria-pressed={challengeId === c.id}>
                <b>{c.title}{done && <CheckCircle2 size={15} aria-label="solved" />}</b>
                <small>{c.story}</small>
              </button>
            );
          })}
          <button type="button" className={"challenge" + (challengeId === null ? " is-on" : "")} onClick={() => pick(null)} aria-pressed={challengeId === null}>
            <b>Free play</b>
            <small>Break whatever you like. No pressure. Some pressure.</small>
          </button>
        </div>
        {challenge && (
          <div className={"goal" + (solved ? " is-done" : "")} role="status">
            <b>{solved ? "Solved. The pager stays quiet." : "Goal"}</b>
            <p>{solved ? "Players are still happy. Try Free play to find another way to break it." : `Keep ${challenge.require.map((r) => `"${arch.features.find((f) => f.id === r.feature)!.name}" ${r.atLeast}`).join(" and ")}.`}</p>
            {!solved && <p className="muted">Hint: {challenge.hint}</p>}
          </div>
        )}
      </aside>

      <div className="chaos-stage">
        <ChaosBoard arch={arch} setup={setup} outcome={outcome} selected={selected} onSelect={setSelected} />
        <div className="status-board" aria-label="Player-facing features" aria-live="polite">
          {arch.features.map((f) => (
            <div key={f.id} className={"feature s-" + outcome.features[f.id]}>
              <span>{f.name}</span>
              <b>{statusText[outcome.features[f.id]]}</b>
            </div>
          ))}
        </div>
      </div>

      <aside className="chaos-side" aria-label="Controls">
        <h3>Inject a fault</h3>
        <label className="field">
          <span>Service</span>
          <select value={selected ?? ""} onChange={(e) => setSelected(e.target.value || null)}>
            <option value="">Choose a service (or click one)</option>
            {arch.services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        {sel ? (
          <div className="inject">
            <p className="hint">{sel.role}</p>
            <div className="forge-group">
              {FAULTS.map(({ id, label, icon: Icon }) => (
                <button key={id} type="button" className={"chip" + (setup.faults[sel.id] === id ? " is-on" : "")} onClick={() => setFault(sel.id, setup.faults[sel.id] === id ? undefined : id)} aria-pressed={setup.faults[sel.id] === id}><Icon size={14} /> {label}</button>
              ))}
              <button type="button" className={"chip" + (setup.scaled[sel.id] ? " is-on" : "")} onClick={() => toggleScale(sel.id)} aria-pressed={!!setup.scaled[sel.id]}><Zap size={14} /> Autoscale</button>
            </div>
          </div>
        ) : <p className="hint">Select a service to break it, or to give it room to grow.</p>}

        <h3>Protections</h3>
        <div className="mit-list">
          {arch.edges.map((e) => {
            const key = edgeKey(e);
            const from = arch.services.find((s) => s.id === e.from)!.name;
            const to = arch.services.find((s) => s.id === e.to)!.name;
            return (
              <label key={key} className="mit" title={e.note}>
                <span>{from} <i aria-hidden="true">→</i> {to}<small>{e.kind === "hard" ? "hard dependency" : e.kind === "soft" ? "optional" : "optional, but synchronous"}</small></span>
                <select value={setup.mitigations[key] ?? "none"} onChange={(ev) => setMitigation(key, ev.target.value as Mitigation)} aria-label={`Protection from ${from} to ${to}`}>
                  {(Object.keys(MIT_LABEL) as Mitigation[]).filter((m) => m !== "fallback" || e.cacheable).map((m) => <option key={m} value={m}>{MIT_LABEL[m]}</option>)}
                </select>
              </label>
            );
          })}
        </div>

        <h3>What happened</h3>
        <ul className="log">{outcome.log.map((l, i) => <li key={i}>{l}</li>)}</ul>
        {tips.length > 0 && (
          <>
            <h3>How to fix it</h3>
            <ul className="log tips">{tips.map((t, i) => <li key={i}>{t}</li>)}</ul>
          </>
        )}
      </aside>
    </div>
  );
}
