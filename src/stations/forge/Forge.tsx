import { useMemo, useState } from "react";
import { Download, Eraser, Link2, Link as LinkIcon, MousePointer2, Trash2, Wand2 } from "lucide-react";
import ForgeBoard from "./ForgeBoard";
import { downloadCanvas, renderBlueprint } from "./exportImage";
import {
  BLOCKS, BLOCK_ORDER, SCENARIOS, addBlock, designBrief, designFromHash, emptyDesign, encodeDesign, removeBlock, simulate, toggleEdge,
  type BlockType, type Design,
} from "./model";
import { useSite } from "../../store";

type Tool = "place" | "link" | "erase";

const STARTER: Design = {
  nodes: [
    { id: "users", type: "users", x: 0, z: 3 },
    { id: "api1", type: "api", x: 3, z: 3 },
    { id: "db1", type: "db", x: 6, z: 3 },
  ],
  edges: [["users", "api1"], ["api1", "db1"]],
};

export default function Forge({ onClose }: { onClose: () => void }) {
  const [design, setDesign] = useState<Design>(() => designFromHash(window.location.hash) ?? STARTER);
  const [tool, setTool] = useState<Tool>("place");
  const [block, setBlock] = useState<BlockType>("api");
  const [linkFrom, setLinkFrom] = useState<string | null>(null);
  const [scenarioId, setScenarioId] = useState("launch");
  const [notice, setNotice] = useState("");
  const setContactDraft = useSite((s) => s.setContactDraft);

  const scenario = SCENARIOS.find((s) => s.id === scenarioId)!;
  const report = useMemo(() => simulate(design, scenario), [design, scenario]);

  const onCell = (x: number, z: number) => {
    if (tool !== "place") return;
    setDesign((d) => addBlock(d, block, x, z));
  };
  const onNode = (id: string) => {
    if (tool === "erase") setDesign((d) => removeBlock(d, id));
    else if (tool === "link") {
      if (!linkFrom) setLinkFrom(id);
      else if (linkFrom === id) setLinkFrom(null);
      else { setDesign((d) => toggleEdge(d, linkFrom, id)); setLinkFrom(null); }
    }
  };

  const changeTool = (t: Tool) => { setTool(t); setLinkFrom(null); };

  const share = async () => {
    const url = `${window.location.origin}${window.location.pathname}#forge=${encodeDesign(design)}`;
    try {
      await navigator.clipboard.writeText(url);
      setNotice("Link copied. Anyone who opens it lands on your design.");
    } catch {
      setNotice(url);
    }
  };

  const exportPng = () => downloadCanvas(renderBlueprint(design, report, scenario), "my-system-design.png");

  const hire = () => {
    setContactDraft(designBrief(design, scenario, report));
    onClose();
    setTimeout(() => document.getElementById("contact")?.scrollIntoView({ behavior: "smooth" }), 50);
  };

  const gradeClass = "grade g-" + report.grade.toLowerCase();

  return (
    <div className="forge">
      <aside className="forge-side" aria-label="Tools">
        <div className="forge-group" role="group" aria-label="Tool">
          <button type="button" className={"chip" + (tool === "place" ? " is-on" : "")} onClick={() => changeTool("place")} aria-pressed={tool === "place"}><MousePointer2 size={15} /> Place</button>
          <button type="button" className={"chip" + (tool === "link" ? " is-on" : "")} onClick={() => changeTool("link")} aria-pressed={tool === "link"}><Link2 size={15} /> Link</button>
          <button type="button" className={"chip" + (tool === "erase" ? " is-on" : "")} onClick={() => changeTool("erase")} aria-pressed={tool === "erase"}><Eraser size={15} /> Erase</button>
        </div>
        <p className="hint" role="status">
          {tool === "place" && "Pick a block, then click an empty tile."}
          {tool === "link" && (linkFrom ? "Now click the block it should send traffic to." : "Click a block, then the block it should send traffic to. Click an existing link again to remove it.")}
          {tool === "erase" && "Click a block to remove it and its links."}
        </p>

        <div className="forge-blocks" role="group" aria-label="Blocks">
          {BLOCK_ORDER.map((t) => (
            <button key={t} type="button" className={"block-btn" + (block === t && tool === "place" ? " is-on" : "")} onClick={() => { setBlock(t); setTool("place"); setLinkFrom(null); }} aria-pressed={block === t && tool === "place"}>
              <i style={{ background: BLOCKS[t].color }} />
              <span><b>{BLOCKS[t].label}</b><small>${BLOCKS[t].cost}/mo · {BLOCKS[t].capacity.toLocaleString()} rps</small></span>
            </button>
          ))}
        </div>
        <p className="hint">{BLOCKS[block].blurb}</p>

        <div className="forge-group">
          <button type="button" className="btn small" onClick={() => { setDesign(STARTER); setLinkFrom(null); }}><Wand2 size={14} /> Starter</button>
          <button type="button" className="btn small" onClick={() => { setDesign(emptyDesign()); setLinkFrom(null); }}><Trash2 size={14} /> Clear</button>
        </div>
      </aside>

      <div className="forge-stage">
        <ForgeBoard design={design} report={report} tool={tool} linkFrom={linkFrom} onCell={onCell} onNode={onNode} />
        <div className="forge-scenarios" role="group" aria-label="Traffic scenario">
          {SCENARIOS.map((s) => (
            <button key={s.id} type="button" className={"chip" + (scenarioId === s.id ? " is-on" : "")} onClick={() => setScenarioId(s.id)} aria-pressed={scenarioId === s.id}>{s.name}</button>
          ))}
          <span className="hint">{scenario.note} {scenario.avg} rps average, {Math.round(scenario.avg * scenario.burst)} at peak.</span>
        </div>
      </div>

      <aside className="forge-report" aria-label="Load test result" aria-live="polite">
        {report.valid ? (
          <>
            <div className="grade-row">
              <div className={gradeClass} aria-label={`Grade ${report.grade}`}>{report.grade}</div>
              <div><b>{report.score}/100</b><p>{report.verdict}</p></div>
            </div>
            <dl className="stats">
              <div><dt>Requests served</dt><dd>{(report.availability * 100).toFixed(1)}%</dd></div>
              <div><dt>Slowest path</dt><dd>~{report.p99} ms</dd></div>
              <div><dt>Monthly cost</dt><dd>${report.cost}</dd></div>
              <div><dt>Peak load</dt><dd>{Math.round(report.offered)} rps</dd></div>
            </dl>
            {report.bottleneck && <p className="warn">Bottleneck: {report.bottleneck}. It is overloaded and dropping requests.</p>}
          </>
        ) : (
          <div className="warn-list">{report.problems.map((p) => <p key={p} className="warn">{p}</p>)}</div>
        )}
        {report.valid && report.problems.map((p) => <p key={p} className="warn">{p}</p>)}
        {report.warnings.map((w) => <p key={w} className="note">{w}</p>)}

        <div className="forge-actions">
          <button type="button" className="btn primary" onClick={hire}>Hire Chandra to build this</button>
          <button type="button" className="btn" onClick={() => void share()}><LinkIcon size={15} /> Copy share link</button>
          <button type="button" className="btn" onClick={exportPng}><Download size={15} /> Download PNG</button>
        </div>
        {notice && <p className="note" role="status">{notice}</p>}
      </aside>
    </div>
  );
}
