import assert from "node:assert/strict";
import { ARENA, CORE_MAX, ENEMIES, Game, NO_INPUT, STEP, isBossWave, waveName } from "../src/stations/game/engine.ts";

const MAX_T = 900; // seconds

function play(bot, seed = 7) {
  const g = new Game(seed);
  let frames = 0;
  while (!g.over && g.time < MAX_T) {
    g.step(bot(g), STEP);
    frames++;
  }
  return g;
}

const idle = () => NO_INPUT;
const camper = () => ({ move: { x: 0, z: 0 }, aim: null, rollback: false });

/** A competent player: orbits the core, chases nearby pickups, rolls back when the core is in danger. */
function skilled(g) {
  const p = g.player;
  let tx, tz;
  const pick = g.pickups.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
  if (pick && Math.hypot(pick.x - p.x, pick.z - p.z) < 6) { tx = pick.x; tz = pick.z; }
  else {
    // Stand between the core and the enemy closest to it
    const threat = [...g.enemies].sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
    if (threat) {
      const d = Math.hypot(threat.x, threat.z) || 1;
      const r = Math.min(d - 1.2, 5);
      tx = (threat.x / d) * Math.max(2.6, r); tz = (threat.z / d) * Math.max(2.6, r);
    } else { tx = 0; tz = 4; }
  }
  const close = g.enemies.filter((e) => Math.hypot(e.x, e.z) < 4).length;
  const rollback = g.rollbacks > 0 && (close >= 7 || (g.core < 35 && close >= 3));
  // Aim at the enemy closest to the core rather than the closest to us
  const target = [...g.enemies].sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))[0];
  return { move: { x: (tx - p.x) * 0.8, z: (tz - p.z) * 0.8 }, aim: target ? { x: target.x, z: target.z } : null, rollback };
}

// Data sanity
assert.ok(isBossWave(4) && isBossWave(9) && !isBossWave(3));
assert.equal(waveName(0), "Monday standup");
assert.match(waveName(40), /never ends/);
for (const s of Object.values(ENEMIES)) assert.ok(s.hp > 0 && s.speed > 0 && s.radius > 0);

// The core takes damage, the game ends, and nothing escapes the arena.
{
  const g = play(idle);
  assert.equal(g.over, true);
  assert.equal(g.core, 0);
  assert.ok(g.time < 120, `doing nothing must lose fast, lasted ${g.time.toFixed(0)} s`);
}

// Auto-fire alone (no movement) helps but is not enough.
const camp = play(camper);
console.log(`camper: wave ${camp.wave + 1}, ${camp.time.toFixed(0)} s, score ${camp.score}`);
assert.equal(camp.over, true);
assert.ok(camp.wave < 6, "standing still must not get past the first boss");

// A skilled bot gets well past the first boss and scores far higher.
const pro = play(skilled);
console.log(`skilled: wave ${pro.wave + 1}, ${pro.time.toFixed(0)} s, score ${pro.score}, best combo x${pro.bestCombo}, kills ${pro.kills}`);
assert.ok(pro.wave >= 6, `skilled play must beat the first boss, reached wave ${pro.wave + 1}`);
assert.ok(pro.score > camp.score * 2);
assert.ok(pro.over, "the game must eventually end, even for a good player");

// Determinism: same seed and inputs, same result.
const again = play(skilled);
assert.equal(again.score, pro.score);
assert.equal(again.time, pro.time);

// Mechanics
{
  // Retry storms split into two retries when killed.
  const g = new Game(3);
  g.breather = 999; g.wave = 0;
  g.enemies.push({ id: 1, type: "retry", x: 5, z: 0, hp: 0.5, maxHp: 3, radius: 0.48, t: 0, flash: 0 });
  g.player.x = 3; g.player.z = 0;
  for (let i = 0; i < 20; i++) g.step(NO_INPUT);
  assert.ok(g.events.some((e) => e.kind === "kill" && e.type === "retry"));
  assert.ok(g.enemies.filter((e) => e.type === "mini").length + g.events.filter((e) => e.kind === "kill" && e.type === "mini").length >= 2);
}
{
  // Rollback clears the field and uses a charge.
  const g = new Game(4);
  g.breather = 999; g.wave = 0;
  for (let i = 0; i < 10; i++) g.enemies.push({ id: 100 + i, type: "bug", x: 8, z: i - 5, hp: 2, maxHp: 2, radius: 0.42, t: 0, flash: 0 });
  g.step({ ...NO_INPUT, rollback: true });
  assert.equal(g.enemies.filter((e) => e.type === "bug").length, 0);
  assert.equal(g.rollbacks, 0);
  g.step({ ...NO_INPUT, rollback: true });
  assert.equal(g.rollbacks, 0, "no negative charges");
}
{
  // Memory leaks grow over time.
  const g = new Game(5);
  g.breather = 999; g.wave = 0;
  g.player.x = -10; g.player.z = 0;
  g.enemies.push({ id: 1, type: "leak", x: 0, z: 10, hp: 1e6, maxHp: 1e6, radius: 0.7, t: 0, flash: 0 });
  for (let i = 0; i < 360; i++) g.step({ move: { x: 0, z: 0 }, aim: { x: -10, z: -10 }, rollback: false });
  assert.ok(g.enemies[0].radius > 0.85, "a leak should be visibly bigger after six seconds");
}
{
  // Pickups apply their effect.
  const g = new Game(6);
  g.breather = 999; g.wave = 0; g.core = 50;
  g.pickups.push({ id: 1, type: "hotfix", x: g.player.x, z: g.player.z, life: 5 });
  g.pickups.push({ id: 2, type: "autoscale", x: g.player.x, z: g.player.z, life: 5 });
  g.step(NO_INPUT);
  assert.equal(g.core, 65);
  assert.ok(g.autoscale > 7);
  g.core = CORE_MAX - 1;
  g.pickups.push({ id: 3, type: "hotfix", x: g.player.x, z: g.player.z, life: 5 });
  g.step(NO_INPUT);
  assert.equal(g.core, CORE_MAX, "uptime is capped");
}
{
  // The player cannot leave the arena or sit inside the core.
  const g = new Game(8);
  for (let i = 0; i < 300; i++) g.step({ move: { x: 1, z: 0 }, aim: null, rollback: false });
  assert.ok(Math.hypot(g.player.x, g.player.z) <= ARENA);
  for (let i = 0; i < 300; i++) g.step({ move: { x: -g.player.x, z: -g.player.z }, aim: null, rollback: false });
  assert.ok(Math.hypot(g.player.x, g.player.z) >= 1.5);
}

console.log("game: all tests passed");
