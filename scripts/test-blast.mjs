import assert from "node:assert/strict";
import { Game, TOWERS, WAVES, ENEMIES, MAP } from "../src/stations/blast/engine.ts";

/** Best free tile for a tower, by how much route it can see. */
function bestTile(game, type, bonus = 0) {
  let best = null;
  for (let x = 0; x < game.cols; x++) {
    for (let z = 0; z < game.rows; z++) {
      if (!game.canPlace(x, z)) continue;
      const score = game.coverage(x, z, TOWERS[type].range + bonus);
      if (!best || score > best.score) best = { x, z, score };
    }
  }
  return best;
}

function run(plan, { maxWaveSeconds = 400 } = {}) {
  const game = new Game();
  const history = [];
  while (game.phase === "build" || game.phase === "wave") {
    if (game.phase === "build") {
      plan(game);
      history.push({ wave: game.wave, core: game.core, credits: game.credits });
      assert.ok(game.startWave());
    }
    let t = 0;
    while (game.phase === "wave") {
      game.step(0.05);
      t += 0.05;
      assert.ok(t < maxWaveSeconds, `wave ${game.wave} did not end`);
    }
  }
  return { game, history };
}

// A decent player: buys a mix in a sensible order, upgrades when it can.
const ORDER = ["limiter", "limiter", "cache", "breaker", "limiter", "cache", "scaler", "limiter", "cache", "breaker", "limiter", "cache", "scaler", "limiter"];
function decent(game) {
  let progress = true;
  while (progress) {
    progress = false;
    const bought = game.towers.length;
    const want = ORDER[bought];
    if (want && game.credits >= TOWERS[want].cost) {
      const spot = bestTile(game, want);
      if (spot && game.place(want, spot.x, spot.z)) progress = true;
      continue;
    }
    if (!want) {
      const t = game.towers.find((x) => x.level === 1 && x.type !== "scaler" && game.credits >= game.upgradeCost(x));
      if (t && game.upgrade(t.id)) progress = true;
    }
  }
}

// A lazy player: three limiters, then nothing.
function lazy(game) {
  while (game.towers.length < 3 && game.credits >= TOWERS.limiter.cost) {
    const spot = bestTile(game, "limiter");
    game.place("limiter", spot.x, spot.z);
  }
}

// Sanity of the data.
assert.equal(WAVES.length, 8);
for (const w of WAVES) for (const g of w.groups) assert.ok(ENEMIES[g.type] && g.count > 0 && g.gap > 0);
{
  const g = new Game();
  assert.equal(g.length, 9 + 2 + 8 + 2 + 9);
  assert.ok(g.pathTiles.has("0,1") && g.pathTiles.has("10,5"));
  assert.equal(g.canPlace(0, 1), false, "route tiles are not buildable");
  assert.equal(g.canPlace(-1, 0), false);
  assert.equal(g.canPlace(MAP.cols, 0), false);
  assert.equal(g.canPlace(0.5, 0), false);
}

// Economy rules.
{
  const g = new Game();
  const start = g.credits;
  assert.ok(g.place("limiter", 1, 0));
  assert.equal(g.credits, start - TOWERS.limiter.cost);
  assert.equal(g.place("cache", 1, 0), false, "tile is occupied");
  const t = g.towers[0];
  assert.ok(g.upgrade(t.id));
  assert.equal(g.upgrade(t.id), false, "one upgrade per tower");
  const before = g.credits;
  assert.ok(g.sell(t.id));
  assert.ok(g.credits > before && g.towers.length === 0);
  g.credits = 0;
  assert.equal(g.place("scaler", 1, 0), false, "cannot afford");
}

// Specific mechanics.
{
  // A cache barely hurts writes compared with reads.
  const mk = (type) => {
    const g = new Game();
    g.place("cache", 2, 0);
    g.startWave();
    g.enemies.push({ id: 900, type, hp: 100, maxHp: 100, progress: 2.0 });
    g.spawns = [];
    g.step(0.05);
    return 100 - g.enemies.find((e) => e.id === 900).hp;
  };
  const readDmg = mk("read");
  const writeDmg = mk("write");
  assert.ok(readDmg > 0 && writeDmg > 0 && writeDmg < readDmg * 0.5);
}
{
  // A limiter killing a retry spawns two reads. A cache does not.
  const mk = (tower) => {
    const g = new Game();
    g.place(tower, 2, 0);
    g.startWave();
    g.spawns = [];
    g.enemies.push({ id: 901, type: "retry", hp: 0.5, maxHp: 8, progress: 2.0 });
    g.step(0.05);
    return g.enemies.filter((e) => e.mini).length;
  };
  assert.equal(mk("limiter"), 2);
  assert.equal(mk("cache"), 0);
}
{
  // Breaker slows, scaler speeds up neighbours.
  const g = new Game();
  g.place("breaker", 2, 0);
  g.startWave();
  g.spawns = [];
  g.enemies.push({ id: 902, type: "read", hp: 5, maxHp: 5, progress: 2.0 });
  g.step(1);
  const moved = g.enemies[0].progress - 2.0;
  assert.ok(Math.abs(moved - ENEMIES.read.speed * 0.5) < 1e-9);
}

// Balance.
const empty = run(() => {});
assert.equal(empty.game.phase, "lost");
assert.ok(empty.game.wave <= 2, `no towers must lose early, lasted until wave ${empty.game.wave}`);

const lazyRun = run(lazy);
assert.equal(lazyRun.game.phase, "lost", "three limiters and no effort must not win");

const good = run(decent);
console.log("decent run:", good.game.phase, "core", good.game.core, "stars", good.game.stars(), "towers", good.game.towers.length, "kills", good.game.kills);
console.log("core by wave:", good.history.map((h) => h.core).join(","));
assert.equal(good.game.phase, "won", "a sensible build must be able to win");
assert.ok(good.game.stars() >= 1);
// And it must not be trivial: the decent player should drop some uptime along the way.
assert.ok(good.game.core < 20 || good.game.towers.length >= 10, "winning should require real investment");

// Determinism.
const again = run(decent);
assert.equal(again.game.core, good.game.core);
assert.equal(again.game.kills, good.game.kills);

console.log("blast: all tests passed");
