/**
 * The Forge: a small, deterministic load-test model for visitor-built systems.
 * Pure functions only, so the whole thing is unit-testable without a browser.
 *
 * Flow model. Every edge carries { eff, rep }:
 *  - eff: the request rate a node actually has to handle.
 *  - rep: the number of real requests that flow represents.
 * A queue flattens a burst, so downstream nodes see less eff load for the same rep.
 * Drops reduce both proportionally. Requests count as completed when a CDN or cache
 * answers them, or when a database serves them.
 */

export type BlockType = "cdn" | "lb" | "api" | "cache" | "queue" | "worker" | "db";
export type NodeType = BlockType | "users";

export interface BlockSpec {
  label: string;
  capacity: number; // requests per second one instance can serve
  latency: number; // milliseconds added on the path
  cost: number; // dollars per month
  /** Share of served traffic that continues downstream (hits are answered here). */
  pass: number;
  blurb: string;
  color: string;
}

export const BLOCKS: Record<BlockType, BlockSpec> = {
  cdn: { label: "CDN", capacity: 20000, latency: 15, cost: 40, pass: 0.4, color: "#6fb1ff", blurb: "Answers 60% of requests from the edge. Static assets love it." },
  lb: { label: "Load balancer", capacity: 15000, latency: 2, cost: 25, pass: 1, color: "#3ddccb", blurb: "Splits traffic evenly across whatever you connect it to." },
  api: { label: "API server", capacity: 800, latency: 40, cost: 70, pass: 1, color: "#ffb454", blurb: "Does the actual work. 800 requests per second each." },
  cache: { label: "Cache", capacity: 20000, latency: 2, cost: 35, pass: 0.3, color: "#c792ff", blurb: "Answers 70% of requests from memory. Fast, until it is cold." },
  queue: { label: "Queue", capacity: 10000, latency: 150, cost: 20, pass: 1, color: "#7be07b", blurb: "Flattens bursts for everything behind it. Adds latency, saves databases." },
  worker: { label: "Worker", capacity: 500, latency: 80, cost: 60, pass: 1, color: "#ff8f6b", blurb: "Drains the queue at its own pace. 500 jobs per second each." },
  db: { label: "Database", capacity: 600, latency: 12, cost: 120, pass: 1, color: "#ff5d73", blurb: "Where requests finish. Only 600 per second. It has opinions about that." },
};

export const BLOCK_ORDER: readonly BlockType[] = ["cdn", "lb", "api", "cache", "queue", "worker", "db"];

export interface Scenario {
  id: string;
  name: string;
  avg: number; // average requests per second
  burst: number; // peak multiplier
  note: string;
}

export const SCENARIOS: readonly Scenario[] = [
  { id: "tuesday", name: "Quiet Tuesday", avg: 300, burst: 1.5, note: "Nothing is on fire. Enjoy it." },
  { id: "launch", name: "Launch day", avg: 1200, burst: 3, note: "Marketing said \"soft launch\". Marketing lied." },
  { id: "viral", name: "Went viral", avg: 4000, burst: 4, note: "A very large account tweeted your link." },
];

export interface ForgeNode {
  id: string;
  type: NodeType;
  x: number;
  z: number;
}

export interface Design {
  nodes: ForgeNode[];
  edges: [string, string][];
}

export const GRID = { cols: 9, rows: 7 } as const;

export function emptyDesign(): Design {
  return { nodes: [{ id: "users", type: "users", x: 0, z: Math.floor(GRID.rows / 2) }], edges: [] };
}

export interface NodeReport {
  id: string;
  inflow: number;
  served: number;
  dropped: number;
  utilization: number;
}

export interface Report {
  valid: boolean;
  problems: string[];
  warnings: string[];
  offered: number;
  completed: number;
  availability: number; // 0..1
  p99: number; // ms
  cost: number; // $/month
  score: number; // 0..100
  grade: string;
  verdict: string;
  nodes: Record<string, NodeReport>;
  bottleneck: string | null;
}

interface Flow {
  eff: number;
  rep: number;
}

function topoOrder(design: Design): string[] | null {
  const indegree = new Map<string, number>();
  for (const n of design.nodes) indegree.set(n.id, 0);
  for (const [, to] of design.edges) indegree.set(to, (indegree.get(to) ?? 0) + 1);
  const queue = design.nodes.filter((n) => (indegree.get(n.id) ?? 0) === 0).map((n) => n.id);
  const order: string[] = [];
  while (queue.length) {
    const id = queue.shift()!;
    order.push(id);
    for (const [from, to] of design.edges) {
      if (from !== id) continue;
      const next = (indegree.get(to) ?? 0) - 1;
      indegree.set(to, next);
      if (next === 0) queue.push(to);
    }
  }
  return order.length === design.nodes.length ? order : null;
}

export function reachableFromUsers(design: Design): Set<string> {
  const seen = new Set<string>(["users"]);
  const stack = ["users"];
  while (stack.length) {
    const id = stack.pop()!;
    for (const [from, to] of design.edges) {
      if (from === id && !seen.has(to)) {
        seen.add(to);
        stack.push(to);
      }
    }
  }
  return seen;
}

function gradeFor(score: number): string {
  if (score >= 90) return "S";
  if (score >= 78) return "A";
  if (score >= 62) return "B";
  if (score >= 45) return "C";
  if (score >= 25) return "D";
  return "F";
}

const VERDICTS: Record<string, string> = {
  S: "Suspiciously good. Are you hiring, or should I be?",
  A: "Solid. It would survive the on-call rotation.",
  B: "It works. The pager will have a few words with you.",
  C: "It runs on optimism and one lucky database.",
  D: "It technically exists. Bold choice.",
  F: "That is not a system. That is a rumour.",
};

export function simulate(design: Design, scenario: Scenario): Report {
  const problems: string[] = [];
  const warnings: string[] = [];
  const byId = new Map(design.nodes.map((n) => [n.id, n]));
  const peak = scenario.avg * scenario.burst;
  const empty: Report = {
    valid: false, problems, warnings, offered: peak, completed: 0, availability: 0, p99: 0, cost: 0,
    score: 0, grade: "F", verdict: VERDICTS.F, nodes: {}, bottleneck: null,
  };

  const order = topoOrder(design);
  if (!order) {
    problems.push("There is a loop in your design. Requests would circle forever, which is not a feature.");
    return empty;
  }
  const outEdges = new Map<string, string[]>();
  for (const [from, to] of design.edges) outEdges.set(from, [...(outEdges.get(from) ?? []), to]);
  const reach = reachableFromUsers(design);

  if (!(outEdges.get("users")?.length)) {
    problems.push("Connect Users to something. Traffic cannot teleport.");
    return empty;
  }
  const reachableDb = design.nodes.some((n) => n.type === "db" && reach.has(n.id));
  if (!reachableDb) problems.push("No database is reachable from Users. Requests have nowhere to finish.");
  for (const n of design.nodes) {
    if (n.type === "users") continue;
    if (!reach.has(n.id)) warnings.push(`${BLOCKS[n.type].label} is not connected to Users and is costing you money for nothing.`);
    else if (!(outEdges.get(n.id)?.length) && n.type !== "db" && n.type !== "cdn" && n.type !== "cache") {
      warnings.push(`${BLOCKS[n.type as BlockType].label} is a dead end. Requests go in and never come out.`);
    }
  }

  const inflow = new Map<string, Flow>();
  inflow.set("users", { eff: peak, rep: peak });
  const nodes: Record<string, NodeReport> = {};
  let completed = 0;
  const pathLatency = new Map<string, number>([["users", 0]]);
  let worstLatency = 0;
  let bottleneck: { id: string; drop: number } | null = null;

  for (const id of order) {
    const node = byId.get(id)!;
    const incoming = inflow.get(id) ?? { eff: 0, rep: 0 };
    if (node.type === "users") {
      pushDownstream(id, incoming, 1);
      continue;
    }
    const spec = BLOCKS[node.type];
    const served = Math.min(incoming.eff, spec.capacity);
    const keep = incoming.eff > 0 ? served / incoming.eff : 0;
    const repServed = incoming.rep * keep;
    const util = incoming.eff > 0 ? incoming.eff / spec.capacity : 0;
    nodes[id] = { id, inflow: incoming.eff, served, dropped: incoming.eff - served, utilization: util };
    if (incoming.eff > 0 && util > 1) {
      const lost = incoming.rep * (1 - keep);
      if (!bottleneck || lost > bottleneck.drop) bottleneck = { id, drop: lost };
    }

    // Queueing delay grows sharply as a node approaches saturation.
    const pressure = util > 0.7 ? 1 + Math.min(util - 0.7, 1.3) * 4 : 1;
    const here = (pathLatency.get(id) ?? 0) + spec.latency * pressure;

    if (node.type === "db") {
      completed += repServed;
      if (served > 0) worstLatency = Math.max(worstLatency, here);
      continue;
    }
    const children = outEdges.get(id) ?? [];
    let forwardEff = served * spec.pass;
    const forwardRep = repServed * spec.pass;
    if (node.type === "cdn" || node.type === "cache") {
      completed += repServed * (1 - spec.pass); // answered right here
      if (served > 0) worstLatency = Math.max(worstLatency, here);
    }
    if (node.type === "queue") forwardEff = served / scenario.burst;
    if (!children.length) continue;
    const share = 1 / children.length;
    for (const child of children) {
      pathLatency.set(child, Math.max(pathLatency.get(child) ?? 0, here));
      const prev = inflow.get(child) ?? { eff: 0, rep: 0 };
      inflow.set(child, { eff: prev.eff + forwardEff * share, rep: prev.rep + forwardRep * share });
    }
  }

  function pushDownstream(id: string, flow: Flow, ratio: number) {
    const children = outEdges.get(id) ?? [];
    for (const child of children) {
      const prev = inflow.get(child) ?? { eff: 0, rep: 0 };
      const share = (1 / children.length) * ratio;
      inflow.set(child, { eff: prev.eff + flow.eff * share, rep: prev.rep + flow.rep * share });
    }
  }

  const cost = design.nodes.reduce((sum, n) => sum + (n.type === "users" ? 0 : BLOCKS[n.type].cost), 0);
  const availability = Math.max(0, Math.min(1, completed / peak));

  // Single points of failure: one instance of a tier that every request depends on.
  const counts = new Map<string, number>();
  for (const n of design.nodes) if (reach.has(n.id)) counts.set(n.type, (counts.get(n.type) ?? 0) + 1);
  let spof = 0;
  for (const t of ["api", "db"] as const) {
    if (counts.get(t) === 1) {
      spof++;
      warnings.push(`Only one ${BLOCKS[t].label.toLowerCase()}. If it sneezes, everything is down.`);
    }
  }

  const availPts = availability * 60;
  const latencyPts = worstLatency <= 200 ? 20 : Math.max(0, 20 * (1 - (worstLatency - 200) / 800));
  const costPts = cost <= 400 ? 20 : Math.max(0, 20 * (1 - (cost - 400) / 1100));
  let score = reachableDb ? availPts + latencyPts + costPts - spof * 4 : 0;
  score = Math.max(0, Math.min(100, Math.round(score)));
  const grade = gradeFor(score);

  return {
    valid: problems.length === 0,
    problems,
    warnings,
    offered: peak,
    completed,
    availability,
    p99: Math.round(worstLatency),
    cost,
    score,
    grade,
    verdict: VERDICTS[grade],
    nodes,
    bottleneck: bottleneck ? (bottleneck as { id: string }).id : null,
  };
}

/* ---------- Editing helpers ---------- */

export function addBlock(design: Design, type: BlockType, x: number, z: number): Design {
  if (x < 0 || z < 0 || x >= GRID.cols || z >= GRID.rows) return design;
  if (design.nodes.some((n) => n.x === x && n.z === z)) return design;
  let i = 1;
  while (design.nodes.some((n) => n.id === `${type}${i}`)) i++;
  return { ...design, nodes: [...design.nodes, { id: `${type}${i}`, type, x, z }] };
}

export function removeBlock(design: Design, id: string): Design {
  if (id === "users") return design;
  return {
    nodes: design.nodes.filter((n) => n.id !== id),
    edges: design.edges.filter(([a, b]) => a !== id && b !== id),
  };
}

/** Toggle a connection. Returns the same design if it would be invalid (self, into Users, duplicate handled as toggle). */
export function toggleEdge(design: Design, from: string, to: string): Design {
  if (from === to || to === "users") return design;
  if (!design.nodes.some((n) => n.id === from) || !design.nodes.some((n) => n.id === to)) return design;
  const exists = design.edges.some(([a, b]) => a === from && b === to);
  return {
    ...design,
    edges: exists ? design.edges.filter(([a, b]) => !(a === from && b === to)) : [...design.edges, [from, to]],
  };
}

/* ---------- Sharing ---------- */

const TYPES = new Set<string>(["users", ...BLOCK_ORDER]);

export function encodeDesign(design: Design): string {
  const compact = {
    n: design.nodes.map((n) => [n.id, n.type, n.x, n.z]),
    e: design.edges,
  };
  const json = JSON.stringify(compact);
  const bytes = new TextEncoder().encode(json);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeDesign(text: string): Design | null {
  try {
    const b64 = text.replace(/-/g, "+").replace(/_/g, "/");
    const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const raw = JSON.parse(new TextDecoder().decode(bytes)) as { n?: unknown; e?: unknown };
    if (!Array.isArray(raw.n) || !Array.isArray(raw.e) || raw.n.length > 60 || raw.e.length > 200) return null;
    const nodes: ForgeNode[] = [];
    const ids = new Set<string>();
    const cells = new Set<string>();
    for (const item of raw.n) {
      if (!Array.isArray(item) || item.length !== 4) return null;
      const [id, type, x, z] = item as [unknown, unknown, unknown, unknown];
      if (typeof id !== "string" || !/^[a-z0-9]{1,12}$/.test(id) || typeof type !== "string" || !TYPES.has(type)) return null;
      if (!Number.isInteger(x) || !Number.isInteger(z)) return null;
      const xi = x as number, zi = z as number;
      if (xi < 0 || zi < 0 || xi >= GRID.cols || zi >= GRID.rows) return null;
      if (ids.has(id) || cells.has(`${xi},${zi}`)) return null;
      ids.add(id);
      cells.add(`${xi},${zi}`);
      nodes.push({ id, type: type as NodeType, x: xi, z: zi });
    }
    if (nodes.filter((n) => n.type === "users").length !== 1) return null;
    const edges: [string, string][] = [];
    for (const item of raw.e) {
      if (!Array.isArray(item) || item.length !== 2) return null;
      const [a, b] = item as [unknown, unknown];
      if (typeof a !== "string" || typeof b !== "string" || !ids.has(a) || !ids.has(b) || b === "users" || a === b) return null;
      if (edges.some(([p, q]) => p === a && q === b)) return null;
      edges.push([a, b]);
    }
    return { nodes, edges };
  } catch {
    return null;
  }
}

/** A plain-text brief the contact form can start from. */
export function designBrief(design: Design, scenario: Scenario, report: Report): string {
  const counts = new Map<string, number>();
  for (const n of design.nodes) if (n.type !== "users") counts.set(n.type, (counts.get(n.type) ?? 0) + 1);
  const parts = [...counts.entries()].map(([t, c]) => `${c} x ${BLOCKS[t as BlockType].label}`).join(", ") || "nothing yet";
  return [
    "Hi Chandrakant, I designed a system in The Forge and would like to talk about building it.",
    "",
    `Scenario: ${scenario.name} (${scenario.avg} rps average, ${Math.round(scenario.avg * scenario.burst)} rps peak)`,
    `Design: ${parts}`,
    `Result: grade ${report.grade} (${report.score}/100), ${(report.availability * 100).toFixed(1)}% of requests served, ~${report.p99} ms p99, about $${report.cost}/month`,
    "",
    "What I actually want to build: ",
  ].join("\n");
}

/** Reads a shared design from a URL hash like #forge=abc123. */
export function designFromHash(hash: string): Design | null {
  const m = /^#forge=([A-Za-z0-9_-]+)$/.exec(hash);
  return m ? decodeDesign(m[1]) : null;
}

/* ---------- Contracts: client briefs with a budget ---------- */

export interface Contract {
  id: string;
  client: string;
  title: string;
  brief: string;
  scenario: string;
  /** Share of requests that must be served, 0..1. */
  minServed: number;
  maxCost: number;
  maxP99: number;
}

export const CONTRACTS: readonly Contract[] = [
  { id: "tuesday", client: "A bakery with a website", title: "First client", brief: "Quiet traffic, tight budget. They mostly want the menu to load, for under $200 a month.", scenario: "tuesday", minServed: 0.99, maxCost: 200, maxP99: 120 },
  { id: "launch", client: "A startup with a launch date", title: "Launch day", brief: "Marketing promised a soft launch. Plan for 3,600 requests a second anyway, on $420 a month.", scenario: "launch", minServed: 0.98, maxCost: 420, maxP99: 160 },
  { id: "viral", client: "Someone who got very lucky", title: "Going viral", brief: "16,000 requests a second at peak. Survive it for under $1,000 a month without selling the office chairs.", scenario: "viral", minServed: 0.95, maxCost: 1000, maxP99: 220 },
];

export interface ContractResult {
  served: boolean;
  budget: boolean;
  fast: boolean;
  stars: 0 | 1 | 2 | 3;
}

/** One star for serving the traffic, then one each for staying on budget and staying fast. */
export function scoreContract(contract: Contract, report: Report): ContractResult {
  const served = report.valid && report.availability >= contract.minServed;
  const budget = report.cost <= contract.maxCost;
  const fast = report.p99 <= contract.maxP99;
  const stars = (served ? 1 + (budget ? 1 : 0) + (fast ? 1 : 0) : 0) as ContractResult["stars"];
  return { served, budget, fast, stars };
}

/** Run the same design at a fraction of the scenario's traffic, for the load-test ramp. */
export function simulateAt(design: Design, scenario: Scenario, fraction: number): Report {
  const f = Math.max(0.01, Math.min(1, fraction));
  return simulate(design, { ...scenario, avg: scenario.avg * f });
}
