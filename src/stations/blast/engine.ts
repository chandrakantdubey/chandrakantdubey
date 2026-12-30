/**
 * Blast Radius: a tower-defense engine with infrastructure for weapons.
 * Deterministic and framework-free so it can be balance-tested in Node.
 * Units: tile coordinates (tile centres at integers), seconds.
 */

export type TowerType = "limiter" | "cache" | "breaker" | "scaler";
export type EnemyType = "read" | "write" | "burst" | "retry" | "ddos";
export type Phase = "build" | "wave" | "won" | "lost";

export interface TowerSpec {
  name: string;
  cost: number;
  range: number;
  damage: number;
  cooldown: number;
  blurb: string;
  color: string;
}

export const TOWERS: Record<TowerType, TowerSpec> = {
  limiter: { name: "Rate limiter", cost: 50, range: 2.6, damage: 3, cooldown: 0.55, color: "#ffb454", blurb: "Hits one request hard. Dropped requests come back as retries, though." },
  cache: { name: "Cache", cost: 70, range: 2.2, damage: 1.6, cooldown: 0.7, color: "#c792ff", blurb: "Answers a whole cluster of reads at once. Weak against writes." },
  breaker: { name: "Circuit breaker", cost: 80, range: 2.4, damage: 0, cooldown: 1, color: "#3ddccb", blurb: "Slows everything in range by half. Does not hurt it. Buys everyone time." },
  scaler: { name: "Autoscaler", cost: 110, range: 2.1, damage: 0, cooldown: 1, color: "#7be07b", blurb: "Nearby towers attack 50% faster. Does not shoot. Still earns its keep." },
};

export const TOWER_ORDER: readonly TowerType[] = ["limiter", "cache", "breaker", "scaler"];
export const UPGRADE_COST_RATIO = 0.8;
export const SELL_RATIO = 0.7;

export interface EnemySpec {
  name: string;
  hp: number;
  speed: number; // tiles per second
  reward: number;
  leak: number; // uptime lost when it reaches the core
  color: string;
  blurb: string;
}

export const ENEMIES: Record<EnemyType, EnemySpec> = {
  read: { name: "Read request", hp: 10, speed: 2.0, reward: 4, leak: 1, color: "#6fb1ff", blurb: "A person looking at a page. Adorable." },
  write: { name: "Write request", hp: 27, speed: 1.5, reward: 7, leak: 2, color: "#ff8f6b", blurb: "Wants to change something. Caches do not care for these." },
  burst: { name: "Bot burst", hp: 8, speed: 3.6, reward: 3, leak: 1, color: "#ff5d73", blurb: "Fast, fragile and in a hurry." },
  retry: { name: "Retry", hp: 20, speed: 1.8, reward: 6, leak: 1, color: "#e9e45c", blurb: "Splits into two reads when a limiter drops it. Caches serve it instead." },
  ddos: { name: "DDoS", hp: 480, speed: 0.9, reward: 60, leak: 10, color: "#ff2e63", blurb: "Not subtle." },
};

export interface WaveGroup {
  type: EnemyType;
  count: number;
  gap: number; // seconds between spawns
  delay?: number; // seconds before the group starts
}

export interface WaveDef {
  name: string;
  story: string;
  groups: WaveGroup[];
}

export const WAVES: readonly WaveDef[] = [
  { name: "Quiet Tuesday", story: "A few users, one cup of tea. Enjoy this.", groups: [{ type: "read", count: 10, gap: 0.9 }] },
  { name: "A real user, allegedly", story: "Somebody is actually using the product. Alert the press.", groups: [{ type: "read", count: 14, gap: 0.7 }, { type: "write", count: 4, gap: 1.5, delay: 4 }] },
  { name: "Bots discover your API", story: "They found the endpoint you swore was internal.", groups: [{ type: "burst", count: 20, gap: 0.35 }, { type: "read", count: 8, gap: 0.8, delay: 8 }] },
  { name: "The retry loop", story: "Someone configured retries with no backoff. Naturally.", groups: [{ type: "retry", count: 8, gap: 1.2 }, { type: "read", count: 10, gap: 0.7, delay: 5 }] },
  { name: "Marketing sent the newsletter", story: "\"It is only a small list,\" they said.", groups: [{ type: "read", count: 40, gap: 0.4 }, { type: "write", count: 12, gap: 1.0, delay: 3 }, { type: "burst", count: 22, gap: 0.35, delay: 12 }] },
  { name: "Friday deploy", story: "Write-heavy, retry-heavy and absolutely your fault.", groups: [{ type: "write", count: 22, gap: 0.8 }, { type: "retry", count: 12, gap: 1.0, delay: 4 }, { type: "read", count: 20, gap: 0.5, delay: 10 }] },
  { name: "Hacker News front page", story: "Four hundred comments say they could build it in a weekend.", groups: [{ type: "burst", count: 40, gap: 0.25 }, { type: "retry", count: 16, gap: 0.8, delay: 3 }, { type: "read", count: 32, gap: 0.4, delay: 8 }] },
  { name: "Distributed denial of lunch", story: "It is a DDoS. It also took your lunch.", groups: [{ type: "ddos", count: 3, gap: 12 }, { type: "burst", count: 28, gap: 0.4, delay: 2 }, { type: "write", count: 14, gap: 1.0, delay: 6 }] },
];

export const MAP = {
  cols: 11,
  rows: 7,
  /** Corner points of the route, in tile coordinates. */
  waypoints: [[0, 1], [9, 1], [9, 3], [1, 3], [1, 5], [10, 5]] as [number, number][],
};

export type GameEvent =
  | { kind: "shot"; tower: TowerType; fx: number; fz: number; tx: number; tz: number }
  | { kind: "kill"; x: number; z: number; type: EnemyType }
  | { kind: "leak"; type: EnemyType }
  | { kind: "split"; x: number; z: number }
  | { kind: "wave"; index: number }
  | { kind: "place"; x: number; z: number };

export interface Tower {
  id: number;
  type: TowerType;
  x: number;
  z: number;
  level: 1 | 2;
  cooldown: number;
  invested: number;
}

export interface Enemy {
  id: number;
  type: EnemyType;
  hp: number;
  maxHp: number;
  progress: number; // tiles travelled along the route
  mini?: boolean;
}

export const START_CREDITS = 180;
export const CORE_HP = 20;

interface Spawn {
  at: number;
  type: EnemyType;
}

export class Game {
  readonly cols = MAP.cols;
  readonly rows = MAP.rows;
  readonly segments: { a: [number, number]; b: [number, number]; len: number; start: number }[] = [];
  readonly length: number;
  readonly pathTiles = new Set<string>();
  credits = START_CREDITS;
  core = CORE_HP;
  wave = 0; // index of the next wave to start
  phase: Phase = "build";
  towers: Tower[] = [];
  enemies: Enemy[] = [];
  events: GameEvent[] = [];
  time = 0;
  kills = 0;
  private nextId = 1;
  private spawns: Spawn[] = [];
  private waveTime = 0;

  constructor() {
    let acc = 0;
    const pts = MAP.waypoints;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const len = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
      this.segments.push({ a, b, len, start: acc });
      acc += len;
      const steps = len;
      for (let s = 0; s <= steps; s++) {
        const x = a[0] + Math.sign(b[0] - a[0]) * s;
        const z = a[1] + Math.sign(b[1] - a[1]) * s;
        this.pathTiles.add(`${x},${z}`);
      }
    }
    this.length = acc;
  }

  get totalWaves() { return WAVES.length; }

  pointAt(progress: number): [number, number] {
    const p = Math.max(0, Math.min(this.length, progress));
    for (const seg of this.segments) {
      if (p <= seg.start + seg.len) {
        const t = (p - seg.start) / seg.len;
        return [seg.a[0] + (seg.b[0] - seg.a[0]) * t, seg.a[1] + (seg.b[1] - seg.a[1]) * t];
      }
    }
    const last = MAP.waypoints[MAP.waypoints.length - 1];
    return [last[0], last[1]];
  }

  towerAt(x: number, z: number): Tower | undefined {
    return this.towers.find((t) => t.x === x && t.z === z);
  }

  canPlace(x: number, z: number): boolean {
    if (!Number.isInteger(x) || !Number.isInteger(z)) return false;
    if (x < 0 || z < 0 || x >= this.cols || z >= this.rows) return false;
    return !this.pathTiles.has(`${x},${z}`) && !this.towerAt(x, z);
  }

  place(type: TowerType, x: number, z: number): boolean {
    if (this.phase === "won" || this.phase === "lost") return false;
    const spec = TOWERS[type];
    if (!this.canPlace(x, z) || this.credits < spec.cost) return false;
    this.credits -= spec.cost;
    this.towers.push({ id: this.nextId++, type, x, z, level: 1, cooldown: 0, invested: spec.cost });
    this.events.push({ kind: "place", x, z });
    return true;
  }

  upgradeCost(t: Tower): number {
    return Math.round(TOWERS[t.type].cost * UPGRADE_COST_RATIO);
  }

  upgrade(id: number): boolean {
    const t = this.towers.find((x) => x.id === id);
    if (!t || t.level === 2 || this.phase === "won" || this.phase === "lost") return false;
    const cost = this.upgradeCost(t);
    if (this.credits < cost) return false;
    this.credits -= cost;
    t.level = 2;
    t.invested += cost;
    return true;
  }

  sell(id: number): boolean {
    const i = this.towers.findIndex((x) => x.id === id);
    if (i < 0 || this.phase === "won" || this.phase === "lost") return false;
    this.credits += Math.floor(this.towers[i].invested * SELL_RATIO);
    this.towers.splice(i, 1);
    return true;
  }

  rangeOf(t: Tower): number {
    return TOWERS[t.type].range + (t.level === 2 ? 0.4 : 0);
  }

  damageOf(t: Tower): number {
    return TOWERS[t.type].damage * (t.level === 2 ? 1.5 : 1);
  }

  slowOf(t: Tower): number {
    return t.level === 2 ? 0.65 : 0.5; // fraction of speed removed
  }

  boostOf(t: Tower): number {
    return t.level === 2 ? 1.75 : 1.5;
  }

  startWave(): boolean {
    if (this.phase !== "build" || this.wave >= WAVES.length) return false;
    const def = WAVES[this.wave];
    const list: Spawn[] = [];
    for (const g of def.groups) {
      for (let i = 0; i < g.count; i++) list.push({ at: (g.delay ?? 0) + i * g.gap, type: g.type });
    }
    list.sort((a, b) => a.at - b.at);
    this.spawns = list;
    this.waveTime = 0;
    this.phase = "wave";
    this.events.push({ kind: "wave", index: this.wave });
    return true;
  }

  private spawn(type: EnemyType, progress = 0, hp?: number, mini = false) {
    const spec = ENEMIES[type];
    const h = hp ?? spec.hp;
    this.enemies.push({ id: this.nextId++, type, hp: h, maxHp: h, progress, mini });
  }

  /** Advance the simulation by dt seconds (use small fixed steps, e.g. 0.05). */
  step(dt: number) {
    if (this.phase !== "wave") return;
    this.time += dt;
    this.waveTime += dt;
    while (this.spawns.length && this.spawns[0].at <= this.waveTime) {
      this.spawn(this.spawns.shift()!.type);
    }

    // Slow aura: strongest breaker in range applies.
    for (const e of this.enemies) {
      const [ex, ez] = this.pointAt(e.progress);
      let slow = 0;
      for (const t of this.towers) {
        if (t.type !== "breaker") continue;
        if (Math.hypot(t.x - ex, t.z - ez) <= this.rangeOf(t)) slow = Math.max(slow, this.slowOf(t));
      }
      e.progress += ENEMIES[e.type].speed * (1 - slow) * dt;
    }

    // Towers
    for (const t of this.towers) {
      if (t.type === "breaker" || t.type === "scaler") continue;
      let boost = 1;
      for (const s of this.towers) {
        if (s.type === "scaler" && s !== t && Math.hypot(s.x - t.x, s.z - t.z) <= this.rangeOf(s)) boost = Math.max(boost, this.boostOf(s));
      }
      t.cooldown -= dt * boost;
      if (t.cooldown > 0) continue;
      const range = this.rangeOf(t);
      let target: Enemy | undefined;
      let tp: [number, number] = [0, 0];
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        const p = this.pointAt(e.progress);
        if (Math.hypot(t.x - p[0], t.z - p[1]) <= range && (!target || e.progress > target.progress)) {
          target = e;
          tp = p;
        }
      }
      if (!target) { t.cooldown = 0; continue; }
      t.cooldown = TOWERS[t.type].cooldown;
      this.events.push({ kind: "shot", tower: t.type, fx: t.x, fz: t.z, tx: tp[0], tz: tp[1] });
      const dmg = this.damageOf(t);
      if (t.type === "limiter") {
        this.hit(target, dmg, true);
      } else {
        // Cache: absorbs every request near the target. Writes barely register.
        for (const e of this.enemies) {
          if (e.hp <= 0) continue;
          const p = this.pointAt(e.progress);
          if (Math.hypot(p[0] - tp[0], p[1] - tp[1]) <= 1.1) this.hit(e, dmg * (e.type === "write" ? 0.4 : 1), false);
        }
      }
    }

    // Leaks
    for (const e of this.enemies) {
      if (e.hp > 0 && e.progress >= this.length) {
        e.hp = 0;
        this.core = Math.max(0, this.core - ENEMIES[e.type].leak);
        this.events.push({ kind: "leak", type: e.type });
      }
    }
    this.enemies = this.enemies.filter((e) => e.hp > 0);
    if (this.events.length > 400) this.events.splice(0, this.events.length - 400);

    if (this.core <= 0) { this.phase = "lost"; return; }
    if (!this.spawns.length && !this.enemies.length) {
      this.credits += 30 + 8 * this.wave;
      this.wave++;
      this.phase = this.wave >= WAVES.length ? "won" : "build";
    }
  }

  private hit(e: Enemy, dmg: number, byLimiter: boolean) {
    e.hp -= dmg;
    if (e.hp > 0) return;
    const spec = ENEMIES[e.type];
    const [x, z] = this.pointAt(e.progress);
    this.kills++;
    this.credits += e.mini ? 2 : spec.reward;
    this.events.push({ kind: "kill", x, z, type: e.type });
    if (e.type === "retry" && byLimiter) {
      // A dropped request gets retried, twice. Nobody configured backoff.
      this.events.push({ kind: "split", x, z });
      this.spawn("read", Math.max(0, e.progress - 0.2), 3, true);
      this.spawn("read", Math.max(0, e.progress - 0.6), 3, true);
    }
  }

  /** Total route tiles a tower at (x,z) with this range could reach. Used by hints and tests. */
  coverage(x: number, z: number, range: number): number {
    let n = 0;
    for (let p = 0; p <= this.length; p += 0.5) {
      const [px, pz] = this.pointAt(p);
      if (Math.hypot(px - x, pz - z) <= range) n += 0.5;
    }
    return n;
  }

  /** Stars for the end screen. */
  stars(): number {
    if (this.phase !== "won") return 0;
    if (this.core >= 18) return 3;
    if (this.core >= 10) return 2;
    return 1;
  }
}
