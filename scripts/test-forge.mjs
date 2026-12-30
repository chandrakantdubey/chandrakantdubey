import assert from "node:assert/strict";
import {
  SCENARIOS, addBlock, decodeDesign, emptyDesign, encodeDesign, removeBlock, simulate, toggleEdge, designBrief,
} from "../src/stations/forge/model.ts";

const tuesday = SCENARIOS.find((s) => s.id === "tuesday");
const launch = SCENARIOS.find((s) => s.id === "launch");
const viral = SCENARIOS.find((s) => s.id === "viral");

function build(spec) {
  let d = emptyDesign();
  const ids = { users: "users" };
  let x = 1;
  for (const [key, type, col, row] of spec.nodes) {
    d = addBlock(d, type, col ?? x++, row ?? 3);
    ids[key] = d.nodes[d.nodes.length - 1].id;
  }
  for (const [a, b] of spec.edges) d = toggleEdge(d, ids[a], ids[b]);
  return d;
}

// An empty design is invalid, with a readable reason.
{
  const r = simulate(emptyDesign(), tuesday);
  assert.equal(r.valid, false);
  assert.match(r.problems[0], /Connect Users/);
}

// Minimal pipeline works on a quiet day and collapses under launch traffic.
{
  const d = build({ nodes: [["api", "api"], ["db", "db"]], edges: [["users", "api"], ["api", "db"]] });
  const calm = simulate(d, tuesday);
  assert.equal(calm.valid, true);
  assert.ok(calm.availability > 0.9, "450 rps should fit in one api and one db");
  const busy = simulate(d, launch);
  assert.ok(busy.availability < 0.3, "3600 rps cannot fit through one 800 rps api");
  assert.equal(busy.bottleneck, d.nodes.find((n) => n.type === "api").id);
}

// A well-built design scores clearly higher than the minimal one under the same load.
{
  const minimal = build({ nodes: [["api", "api"], ["db", "db"]], edges: [["users", "api"], ["api", "db"]] });
  const strong = build({
    nodes: [["cdn", "cdn", 1, 3], ["lb", "lb", 2, 3], ["a1", "api", 3, 2], ["a2", "api", 3, 4], ["a3", "api", 3, 3], ["c", "cache", 4, 3], ["db", "db", 5, 3]],
    edges: [["users", "cdn"], ["cdn", "lb"], ["lb", "a1"], ["lb", "a2"], ["lb", "a3"], ["a1", "c"], ["a2", "c"], ["a3", "c"], ["c", "db"]],
  });
  const a = simulate(minimal, launch);
  const b = simulate(strong, launch);
  assert.ok(b.availability > 0.95, `strong design should serve nearly everything, got ${b.availability}`);
  assert.ok(b.score > a.score + 30);
}

// A queue flattens bursts so a small database survives.
{
  const noQueue = build({
    nodes: [["lb", "lb"], ["a1", "api", 2, 2], ["a2", "api", 2, 4], ["db", "db", 4, 3]],
    edges: [["users", "lb"], ["lb", "a1"], ["lb", "a2"], ["a1", "db"], ["a2", "db"]],
  });
  const withQueue = build({
    nodes: [["lb", "lb"], ["a1", "api", 2, 2], ["a2", "api", 2, 4], ["q", "queue", 3, 3], ["w", "worker", 4, 3], ["db", "db", 5, 3]],
    edges: [["users", "lb"], ["lb", "a1"], ["lb", "a2"], ["a1", "q"], ["a2", "q"], ["q", "w"], ["w", "db"]],
  });
  const a = simulate(noQueue, launch);
  const b = simulate(withQueue, launch);
  assert.ok(b.availability >= a.availability, "queue must not make availability worse");
  assert.ok(b.p99 > a.p99, "queue adds latency");
}

// Cycles are rejected rather than looping forever.
{
  let d = build({ nodes: [["a", "api"], ["b", "api"]], edges: [["users", "a"], ["a", "b"], ["b", "a"]] });
  const r = simulate(d, tuesday);
  assert.equal(r.valid, false);
  assert.match(r.problems[0], /loop/);
}

// Editing helpers refuse nonsense.
{
  let d = emptyDesign();
  d = addBlock(d, "api", 2, 2);
  const same = addBlock(d, "db", 2, 2);
  assert.equal(same.nodes.length, d.nodes.length, "cannot stack two blocks on one cell");
  assert.equal(addBlock(d, "db", 99, 0).nodes.length, d.nodes.length);
  assert.equal(toggleEdge(d, "api1", "users").edges.length, 0, "nothing flows into Users");
  assert.equal(toggleEdge(d, "api1", "api1").edges.length, 0);
  assert.equal(removeBlock(d, "users").nodes.length, d.nodes.length);
  const linked = toggleEdge(d, "users", "api1");
  assert.equal(removeBlock(linked, "api1").edges.length, 0, "removing a block removes its edges");
}

// Share links round-trip and reject tampering.
{
  const d = build({ nodes: [["api", "api"], ["db", "db"]], edges: [["users", "api"], ["api", "db"]] });
  const text = encodeDesign(d);
  assert.match(text, /^[A-Za-z0-9_-]+$/);
  assert.deepEqual(decodeDesign(text), d);
  assert.equal(decodeDesign("not-a-design"), null);
  assert.equal(decodeDesign(""), null);
  const evil = encodeDesign({ nodes: [{ id: "users", type: "users", x: 0, z: 0 }, { id: "x", type: "api", x: 50, z: 0 }], edges: [] });
  assert.equal(decodeDesign(evil), null, "out-of-grid blocks are rejected");
  const dupe = encodeDesign({ nodes: [{ id: "users", type: "users", x: 0, z: 0 }, { id: "users", type: "users", x: 1, z: 0 }], edges: [] });
  assert.equal(decodeDesign(dupe), null);
}

// Viral traffic: a naive design must fail and the brief must describe it honestly.
{
  const d = build({ nodes: [["api", "api"], ["db", "db"]], edges: [["users", "api"], ["api", "db"]] });
  const r = simulate(d, viral);
  assert.ok(["D", "F"].includes(r.grade));
  const brief = designBrief(d, viral, r);
  assert.match(brief, /Went viral/);
  assert.match(brief, /1 x API server/);
}

console.log("forge: all tests passed");

// Contracts: a naive design fails launch day, a sensible one earns all three stars, and overspending costs a star.
import { CONTRACTS, scoreContract, simulateAt } from "../src/stations/forge/model.ts";
{
  const launchC = CONTRACTS.find((c) => c.id === "launch");
  const naive = build({ nodes: [["api", "api"], ["db", "db"]], edges: [["users", "api"], ["api", "db"]] });
  assert.equal(scoreContract(launchC, simulate(naive, launch)).stars, 0);
  const good = build({
    nodes: [["cdn", "cdn", 1, 3], ["lb", "lb", 2, 3], ["a1", "api", 3, 2], ["a2", "api", 3, 4], ["c", "cache", 4, 3], ["db", "db", 5, 3]],
    edges: [["users", "cdn"], ["cdn", "lb"], ["lb", "a1"], ["lb", "a2"], ["a1", "c"], ["a2", "c"], ["c", "db"]],
  });
  assert.equal(scoreContract(launchC, simulate(good, launch)).stars, 3);
  let pricey = good;
  for (let x = 6; x < 9; x++) pricey = toggleEdge(addBlock(pricey, "db", x, 0), "c1", `db${x - 4}`);
  const r = scoreContract(launchC, simulate(pricey, launch));
  assert.equal(r.budget, false);
  assert.ok(r.stars <= 2);
  // The ramp starts gentle and ends at the full scenario.
  assert.ok(simulateAt(naive, launch, 0.1).availability > simulateAt(naive, launch, 1).availability);
  assert.equal(simulateAt(naive, launch, 1).offered, simulate(naive, launch).offered);
  const tuesdayC = CONTRACTS.find((c) => c.id === "tuesday");
  assert.equal(scoreContract(tuesdayC, simulate(naive, tuesday)).stars, 3, "the first contract is meant to be easy");
}
console.log("forge contracts: passed");
