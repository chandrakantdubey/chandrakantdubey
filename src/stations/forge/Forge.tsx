import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Gauge, Link as LinkIcon, RotateCcw, Star, Trash2 } from "lucide-react";
import ForgeBoard from "./ForgeBoard";
import { downloadCanvas, renderBlueprint } from "./exportImage";
import {
  BLOCKS, BLOCK_ORDER, CONTRACTS, SCENARIOS, addBlock, designBrief, designFromHash, emptyDesign, encodeDesign, removeBlock,
  scoreContract, simulate, simulateAt, toggleEdge, type BlockType, type Design,
} from "./model";
import { useSite } from "../../store";

const STARS_KEY = "cd-forge-stars";
const RAMP_MS = 3200;

function readStars(): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(STARS_KEY) ?? "{}") as Record<string, number>; } catch { return {}; }
}

const STARTER: Design = {
  nodes: [{ id: "users", type: "users", x: 0, z: 3 }, { id: "api1", type: "api", x: 3, z: 3 }, { id: "db1", type: "db", x: 6, z: 3 }],
  edges: [["users", "api1"], ["api1", "db1"]],
};

const TOUCH = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;

export default function Forge({ onClose }: { onClose: () => void }) {
  const shared = useMemo(() => designFromHash(window.location.hash), []);
  const [design, setDesign] = useState<Design>(() => shared ?? STARTER);
  const [contractId, setContractId] = useState<string>(shared ? "free" : "launch");
  const [freeScenario, setFreeScenario] = useState("launch");
  const [armed, setArmed] = useState<BlockType | null>("api");
  const [selected, setSelected] = useState<string | null>("api1");
  const [load, setLoad] = useState(0);
  const [phase, setPhase] = useState<"build" | "testing" | "done">("build");
  const [notice, setNotice] = useState("");
  const [stars, setStars] = useState(readStars);
  const started = useRef(0);
  const setContactDraft = useSite((s) => s.setContactDraft);

  const contract = CONTRACTS.find((c) => c.id === contractId) ?? null;
  const scenario = SCENARIOS.find((s) => s.id === (contract ? contract.scenario : freeScenario))!;
  const final = useMemo(() => simulate(design, scenario), [design, scenario]);
  const live = useMemo(() => (phase === "testing" ? simulateAt(design, scenario, load) : phase === "done" ? final : null), [design, scenario, load, phase, final]);
  const result = contract ? scoreContract(contract, final) : null;

  // Any edit invalidates the last load test.
  const commit = (next: Design) => {
    if (next === design) return;
    setDesign(next);
    if (phase !== "build") { setPhase("build"); setLoad(0); }
  };

  useEffect(() => {
    if (phase !== "testing") return;
    let raf = 0;
    const tick = () => {
      const f = Math.min(1, (performance.now() - started.current) / RAMP_MS);
      setLoad(f * f * (3 - 2 * f));
      if (f < 1) raf = requestAnimationFrame(tick);
      else setPhase("done");
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  // Record stars once a contract test finishes.
  useEffect(() => {
    if (phase !== "done" || !contract || !result) return;
    const prev = readStars();
    if ((prev[contract.id] ?? 0) >= result.stars) return;
    const next = { ...prev, [contract.id]: result.stars };
    try { localStorage.setItem(STARS_KEY, JSON.stringify(next)); } catch { /* storage unavailable */ }
    setStars(next);
  }, [phase, contract, result]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea, select")) return;
      if ((e.key === "Delete" || e.key === "Backspace") && selected && selected !== "users") { commit(removeBlock(design, selected)); setSelected(null); }
      const n = Number(e.key);
      if (n >= 1 && n <= BLOCK_ORDER.length) setArmed(BLOCK_ORDER[n - 1]);
      if (e.key.toLowerCase() === "t" && phase === "build" && final.valid) runTest();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const runTest = () => {
    if (!final.valid) { setNotice(final.problems[0] ?? "Connect something first."); return; }
    setNotice("");
    started.current = performance.now();
    setLoad(0);
    setPhase("testing");
  };

  /** Tap a free tile: place the armed block, wired from whatever is selected. */
  const onCell = (x: number, z: number) => {
    if (!armed) { setSelected(null); return; }
    const placed = addBlock(design, armed, x, z);
    if (placed === design) return;
    const id = placed.nodes[placed.nodes.length - 1].id;
    commit(selected && design.nodes.some((n) => n.id === selected) ? toggleEdge(placed, selected, id) : placed);
    setSelected(id);
  };

  /** Tap a block: select it, or connect the selected block to it. */
  const onNode = (id: string) => {
    if (!selected || selected === id) { setSelected(selected === id ? null : id); return; }
    commit(toggleEdge(design, selected, id));
    setSelected(id);
  };

  const share = async () => {
    const url = `${window.location.origin}${window.location.pathname}#forge=${encodeDesign(design)}`;
    try { await navigator.clipboard.writeText(url); setNotice("Link copied. Anyone who opens it gets your design."); } catch { setNotice(url); }
  };

  const hire = () => {
    setContactDraft(designBrief(design, scenario, final));
    onClose();
    setTimeout(() => document.getElementById("contact")?.scrollIntoView({ behavior: "smooth" }), 50);
  };

  const rps = Math.round(scenario.avg * scenario.burst * (phase === "testing" ? load : phase === "done" ? 1 : 0));
  const served = live ? live.availability : 0;
  const selectedNode = design.nodes.find((n) => n.id === selected);

  return (
    <div className="forge">
      <div className="forge-stage">
        <ForgeBoard design={design} report={live} load={phase === "build" ? 0 : Math.max(0.05, load)} selected={selected} armed={phase === "build" ? armed : null}
          onCell={onCell} onNode={onNode} onRemove={(id) => { commit(removeBlock(design, id)); setSelected(null); }} bloom={!TOUCH} />

        {/* Contract card */}
        <div className="forge-brief panel">
          <div className="contract-tabs" role="tablist" aria-label="Contract">
            {CONTRACTS.map((c) => (
              <button key={c.id} type="button" role="tab" aria-selected={contractId === c.id} className={contractId === c.id ? "is-on" : ""} onClick={() => { setContractId(c.id); setPhase("build"); setLoad(0); }}>
                {c.title}
                <span className="mini-stars" aria-label={`${stars[c.id] ?? 0} of 3 stars`}>{[1, 2, 3].map((n) => <Star key={n} size={10} className={n <= (stars[c.id] ?? 0) ? "on" : ""} />)}</span>
              </button>
            ))}
            <button type="button" role="tab" aria-selected={contractId === "free"} className={contractId === "free" ? "is-on" : ""} onClick={() => { setContractId("free"); setPhase("build"); setLoad(0); }}>Free build</button>
          </div>
          {contract ? (
            <>
              <p className="client">Client: {contract.client}</p>
              <p>{contract.brief}</p>
              <ul className="goals">
                <li className={phase === "done" ? (result?.served ? "ok" : "bad") : ""}>Serve {Math.round(contract.minServed * 100)}% of {Math.round(scenario.avg * scenario.burst).toLocaleString()} rps</li>
                <li className={phase === "done" ? (result?.budget ? "ok" : "bad") : ""}>Under ${contract.maxCost}/month <span className="muted">(now ${final.cost})</span></li>
                <li className={phase === "done" ? (result?.fast ? "ok" : "bad") : ""}>Slowest path under {contract.maxP99} ms</li>
              </ul>
            </>
          ) : (
            <div className="row">
              {SCENARIOS.map((s) => <button key={s.id} type="button" className={"chip" + (freeScenario === s.id ? " is-on" : "")} onClick={() => { setFreeScenario(s.id); setPhase("build"); setLoad(0); }}>{s.name}</button>)}
            </div>
          )}
        </div>

        {/* Load test */}
        <div className="forge-run panel">
          <div className="rps"><span>{rps.toLocaleString()}</span><small>requests / s</small></div>
          <div className="served-bar" aria-hidden="true"><i style={{ width: `${served * 100}%`, background: served > 0.97 ? "var(--ok)" : served > 0.8 ? "var(--accent)" : "var(--danger)" }} /></div>
          <button type="button" className="btn primary" onClick={runTest} disabled={phase === "testing"}>
            <Gauge size={16} /> {phase === "testing" ? "Testing…" : phase === "done" ? "Run again" : "Run load test"}
          </button>
        </div>

        {/* Hint line */}
        <p className="forge-hint" role="status">
          {notice || (phase === "testing" ? "Ramping up traffic. Red means it is dropping requests." :
            selectedNode ? `${selectedNode.type === "users" ? "Users" : BLOCKS[selectedNode.type].label} selected. ${armed ? `Tap a tile to add a ${BLOCKS[armed].label.toLowerCase()} connected to it, or` : ""} tap another block to send traffic there.` :
              "Tap a block to select it. Blocks you add are connected to the selected one.")}
        </p>

        {/* Dock */}
        <div className="forge-dock" role="toolbar" aria-label="Blocks">
          {BLOCK_ORDER.map((t, i) => (
            <button key={t} type="button" className={"dock-btn" + (armed === t ? " is-on" : "")} onClick={() => setArmed(armed === t ? null : t)} aria-pressed={armed === t} title={BLOCKS[t].blurb}>
              <i style={{ background: BLOCKS[t].color }} />
              <b>{BLOCKS[t].label}</b>
              <small>${BLOCKS[t].cost} · {BLOCKS[t].capacity >= 1000 ? `${BLOCKS[t].capacity / 1000}k` : BLOCKS[t].capacity} rps</small>
              <kbd className="hide-sm">{i + 1}</kbd>
            </button>
          ))}
          <span className="dock-sep" />
          <button type="button" className="icon-btn" onClick={() => { setDesign(STARTER); setSelected("api1"); setPhase("build"); setLoad(0); }} title="Reset to the starter design" aria-label="Reset"><RotateCcw size={16} /></button>
          <button type="button" className="icon-btn" onClick={() => { setDesign(emptyDesign()); setSelected("users"); setPhase("build"); setLoad(0); }} title="Clear everything" aria-label="Clear"><Trash2 size={16} /></button>
        </div>

        {/* Report */}
        {phase === "done" && (
          <aside className="forge-report panel" aria-label="Load test result">
            {contract && result ? (
              <div className="stamp-row">
                <div className={"stamp" + (result.stars ? " ok" : " bad")}>{result.stars ? "Contract met" : "Contract failed"}</div>
                <div className="big-stars" aria-label={`${result.stars} of 3 stars`}>{[1, 2, 3].map((n) => <Star key={n} size={26} className={n <= result.stars ? "on" : ""} />)}</div>
              </div>
            ) : (
              <div className="stamp-row"><div className={"grade g-" + final.grade.toLowerCase()}>{final.grade}</div><b>{final.score}/100</b></div>
            )}
            <p className="verdict">{final.verdict}</p>
            <dl className="stats">
              <div><dt>Served</dt><dd>{(final.availability * 100).toFixed(1)}%</dd></div>
              <div><dt>Slowest path</dt><dd>~{final.p99} ms</dd></div>
              <div><dt>Cost</dt><dd>${final.cost}/mo</dd></div>
              <div><dt>Peak</dt><dd>{Math.round(final.offered).toLocaleString()} rps</dd></div>
            </dl>
            {final.bottleneck && <p className="warn">Bottleneck: {BLOCKS[design.nodes.find((n) => n.id === final.bottleneck)?.type as BlockType]?.label ?? final.bottleneck} ({final.bottleneck}) is dropping requests.</p>}
            {final.warnings.slice(0, 3).map((w) => <p key={w} className="note">{w}</p>)}
            <div className="forge-actions">
              <button type="button" className="btn primary" onClick={hire}>Hire Chandra to build this</button>
              <div className="row">
                <button type="button" className="btn small" onClick={() => void share()}><LinkIcon size={14} /> Share link</button>
                <button type="button" className="btn small" onClick={() => downloadCanvas(renderBlueprint(design, final, scenario), "my-system-design.png")}><Download size={14} /> PNG</button>
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
