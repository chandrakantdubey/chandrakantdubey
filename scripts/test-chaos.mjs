import assert from "node:assert/strict";
import {
  BLACKOUT, CHALLENGES, edgeKey, emptySetup, evaluate, passes, postmortem, setupFor,
} from "../src/stations/chaos/engine.ts";

const arch = BLACKOUT;
const challenge = (id) => CHALLENGES.find((c) => c.id === id);

// No faults: everything healthy.
{
  const o = evaluate(arch, emptySetup());
  assert.ok(Object.values(o.status).every((s) => s === "healthy"));
  assert.ok(Object.values(o.features).every((s) => s === "healthy"));
}

// Killing a hard dependency cascades up through callers.
{
  const o = evaluate(arch, { ...emptySetup(), faults: { redis: "kill" } });
  assert.equal(o.status.matchmaker, "down");
  assert.equal(o.status.gateway, "down", "gateway hard-depends on matchmaker");
  assert.equal(o.features.play, "down");
  assert.ok(o.spreading.length > 0);
}

// Slow is worse than dead for an optional synchronous call.
{
  const dead = evaluate(arch, { ...emptySetup(), faults: { analytics: "kill" } });
  const slow = evaluate(arch, { ...emptySetup(), faults: { analytics: "slow" } });
  assert.equal(dead.features.play, "healthy", "a refused connection is harmless");
  assert.notEqual(slow.features.play, "healthy", "a hung call blocks the caller");
}

// Retries on a loaded dependency cause a retry storm.
{
  const setup = { ...emptySetup(), faults: { postgres: "slow" }, mitigations: { [edgeKey({ from: "auth", to: "postgres" })]: "retry" } };
  const o = evaluate(arch, setup);
  assert.ok(o.status.postgres !== "healthy");
  assert.ok(o.status.auth !== "healthy");
}
{
  // Pile on enough retrying callers and the dependency tips from degraded to down.
  const hot = { ...arch, services: arch.services.map((s) => (s.id === "postgres" ? { ...s, baseLoad: 0.7 } : s)) };
  const setup = { ...emptySetup(), faults: { postgres: "slow" }, mitigations: { [edgeKey({ from: "auth", to: "postgres" })]: "retry" } };
  const o = evaluate(hot, setup);
  assert.equal(o.status.postgres, "down");
  assert.deepEqual(o.retryStorms, ["postgres"]);
}

// Fallback only works where a stale answer makes sense.
{
  const bad = evaluate(arch, { ...emptySetup(), faults: { redis: "kill" }, mitigations: { [edgeKey({ from: "matchmaker", to: "redis" })]: "fallback" } });
  assert.equal(bad.status.matchmaker, "down", "matchmaker to redis is not cacheable");
  const good = evaluate(arch, { ...emptySetup(), faults: { postgres: "kill" }, mitigations: { [edgeKey({ from: "auth", to: "postgres" })]: "fallback" } });
  assert.equal(good.status.auth, "healthy");
}

// Every challenge fails with no mitigation and passes with the intended fix.
const solutions = {
  "analytics-hang": { mitigations: { [edgeKey({ from: "rooms", to: "analytics" })]: "breaker" } },
  "redis-down": { mitigations: { [edgeKey({ from: "matchmaker", to: "redis" })]: "breaker", [edgeKey({ from: "gateway", to: "matchmaker" })]: "breaker" } },
  newsletter: { scaled: { gateway: true, rooms: true } },
  "db-slow": { mitigations: { [edgeKey({ from: "auth", to: "postgres" })]: "fallback" } },
};
for (const c of CHALLENGES) {
  const base = setupFor(c);
  assert.equal(passes(c, evaluate(arch, base)), false, `${c.id} must fail untouched`);
  const fixed = { ...base, mitigations: { ...base.mitigations, ...solutions[c.id].mitigations }, scaled: { ...base.scaled, ...solutions[c.id].scaled } };
  assert.equal(passes(c, evaluate(arch, fixed)), true, `${c.id} must be solvable`);
}
// "Add retries to Postgres" is the tempting wrong answer for db-slow.
{
  const c = challenge("db-slow");
  const s = setupFor(c);
  s.mitigations[edgeKey({ from: "auth", to: "postgres" })] = "retry";
  assert.equal(passes(c, evaluate(arch, s)), false);
}

// Advice names the actual problem.
{
  const c = challenge("newsletter");
  const s = setupFor(c);
  const tips = postmortem(arch, s, evaluate(arch, s));
  assert.ok(tips.some((t) => /autoscaling/.test(t)));
  const c2 = challenge("analytics-hang");
  const s2 = setupFor(c2);
  assert.ok(postmortem(arch, s2, evaluate(arch, s2)).some((t) => /timeout/.test(t)));
}

// Termination: random setups always converge and never crash.
{
  let seed = 7;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  const faults = ["kill", "slow", "flood", undefined];
  const mits = ["none", "breaker", "retry", "fallback"];
  for (let i = 0; i < 2000; i++) {
    const setup = emptySetup();
    for (const s of arch.services) {
      const f = faults[Math.floor(rnd() * 4)];
      if (f) setup.faults[s.id] = f;
      if (rnd() < 0.3) setup.scaled[s.id] = true;
    }
    for (const e of arch.edges) setup.mitigations[edgeKey(e)] = mits[Math.floor(rnd() * 4)];
    const o = evaluate(arch, setup);
    assert.ok(o.log.length > 0);
  }
}

console.log("chaos: all tests passed");

// Puzzle scoring: the intended fixes hit par, extra changes cost stars, and the cycle order is sane.
import { PAR, changesMade, starsFor, mitigationOptions } from "../src/stations/chaos/engine.ts";
for (const c of CHALLENGES) {
  const base = setupFor(c);
  const fixed = { ...base, mitigations: { ...solutions[c.id].mitigations }, scaled: { ...solutions[c.id].scaled } };
  assert.equal(changesMade(fixed), PAR[c.id], `${c.id}: par matches the reference fix`);
  assert.equal(starsFor(c, evaluate(arch, fixed), fixed), 3);
  assert.equal(starsFor(c, evaluate(arch, base), base), 0);
  // Pile on every protection: still solved (or not), but never three stars.
  const all = { ...fixed, mitigations: Object.fromEntries(arch.edges.map((e) => [edgeKey(e), "breaker"])), scaled: { ...fixed.scaled } };
  const st = starsFor(c, evaluate(arch, all), all);
  assert.ok(st < 3, `${c.id}: brute force must not earn three stars`);
}
assert.deepEqual(mitigationOptions(arch.edges.find((e) => e.from === "matchmaker")), ["none", "breaker", "retry"]);
assert.ok(mitigationOptions(arch.edges.find((e) => e.from === "auth")).includes("fallback"));
console.log("chaos scoring: passed");
