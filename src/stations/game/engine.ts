/**
 * On Call: a twin-stick arcade game. You fly a drone around a server core while bugs crawl in.
 * Pure and deterministic (seeded RNG, fixed steps) so it can be balance-tested in Node.
 * World units: the arena is a disc of radius ARENA in the x/z plane, the core sits at the origin.
 */

export const ARENA = 11;
export const CORE_RADIUS = 1.3;
export const CORE_MAX = 100;
export const STEP = 1 / 60;

export type EnemyType = "bug" | "swarm" | "retry" | "mini" | "leak" | "boss";
export type PickupType = "hotfix" | "autoscale" | "cache" | "rollback";

export interface EnemySpec {
  name: string;
  hp: number;
  speed: number;
  radius: number;
  damage: number;
  score: number;
  color: string;
}

export const ENEMIES: Record<EnemyType, EnemySpec> = {
  bug: { name: "Bug", hp: 2, speed: 2.3, radius: 0.42, damage: 5, score: 10, color: "#ff5d73" },
  swarm: { name: "DDoS packet", hp: 1, speed: 4.4, radius: 0.26, damage: 2, score: 5, color: "#ff8f6b" },
  retry: { name: "Retry storm", hp: 3, speed: 2.0, radius: 0.48, damage: 5, score: 15, color: "#e9e45c" },
  mini: { name: "Retry", hp: 1, speed: 3.0, radius: 0.28, damage: 3, score: 5, color: "#e9e45c" },
  leak: { name: "Memory leak", hp: 14, speed: 0.95, radius: 0.7, damage: 18, score: 60, color: "#c792ff" },
  boss: { name: "Friday deploy", hp: 160, speed: 0.55, radius: 1.9, damage: 45, score: 600, color: "#ff2e63" },
};

export const PICKUPS: Record<PickupType, { name: string; color: string; blurb: string }> = {
  hotfix: { name: "Hotfix", color: "#7be07b", blurb: "+15 uptime" },
  autoscale: { name: "Autoscale", color: "#6fb1ff", blurb: "Triple shot for 8 s" },
  cache: { name: "Cache", color: "#3ddccb", blurb: "Orbiting shield for 10 s" },
  rollback: { name: "Rollback", color: "#ffb454", blurb: "+1 rollback (Space)" },
};

export interface Vec { x: number; z: number }

export interface Enemy {
  id: number;
  type: EnemyType;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  radius: number;
  /** Phase used for wobble and spawn timers. */
  t: number;
  flash: number;
}

export interface Bullet { id: number; x: number; z: number; vx: number; vz: number; life: number }
export interface Pickup { id: number; type: PickupType; x: number; z: number; life: number }

export type GameEvent =
  | { kind: "shot"; x: number; z: number }
  | { kind: "hit"; x: number; z: number }
  | { kind: "kill"; x: number; z: number; type: EnemyType; score: number }
  | { kind: "core"; damage: number }
  | { kind: "pickup"; type: PickupType; x: number; z: number }
  | { kind: "drop"; type: PickupType }
  | { kind: "rollback" }
  | { kind: "bump" }
  | { kind: "wave"; index: number; name: string; boss: boolean }
  | { kind: "over" };

export interface Input {
  /** Desired movement, any length; it is clamped to 1. */
  move: Vec;
  /** World point to aim at, or null to aim at the nearest enemy. */
  aim: Vec | null;
  /** True on the frame the rollback key is pressed. */
  rollback: boolean;
}

export const NO_INPUT: Input = { move: { x: 0, z: 0 }, aim: null, rollback: false };

const WAVE_NAMES = [
  "Monday standup",
  "First real users",
  "Bots found the API",
  "Retry with no backoff",
  "Friday deploy",
  "Marketing sent the newsletter",
  "Memory is not free",
  "Hacker News front page",
  "Cron jobs, all at midnight",
  "Friday deploy, again",
];

export function waveName(index: number): string {
  return WAVE_NAMES[index] ?? `Incident #${index + 1}. It never ends.`;
}

export const isBossWave = (index: number) => index % 5 === 4;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Spawn { at: number; type: EnemyType; angle: number }

export class Game {
  readonly rand: () => number;
  time = 0;
  core = CORE_MAX;
  score = 0;
  combo = 1;
  comboTimer = 0;
  bestCombo = 1;
  kills = 0;
  wave = -1;
  over = false;
  player = { x: 0, z: 4, vx: 0, vz: 0, aimX: 0, aimZ: -1, stun: 0 };
  rollbacks = 1;
  autoscale = 0;
  cache = 0;
  enemies: Enemy[] = [];
  bullets: Bullet[] = [];
  pickups: Pickup[] = [];
  events: GameEvent[] = [];
  /** Seconds until the next wave starts (breather between waves). */
  breather = 2.5;
  private spawns: Spawn[] = [];
  private waveClock = 0;
  private fireCooldown = 0;
  private nextId = 1;

  constructor(seed = 1) {
    this.rand = mulberry32(seed);
  }

  get multiplier() { return this.combo; }

  /** Plan the enemies for wave `index`. Budget grows every wave, composition shifts. */
  private planWave(index: number): Spawn[] {
    const list: Spawn[] = [];
    const duration = 12 + Math.min(index, 10) * 1.2;
    const add = (type: EnemyType, count: number, start = 0, span = duration) => {
      for (let i = 0; i < count; i++) {
        list.push({ at: start + (span * (i + this.rand() * 0.6)) / Math.max(1, count), type, angle: this.rand() * Math.PI * 2 });
      }
    };
    const n = index;
    add("bug", 7 + n * 3);
    if (n >= 2) {
      // DDoS packets come in tight bursts from one direction
      const bursts = 1 + Math.floor(n / 2);
      for (let b = 0; b < bursts; b++) {
        const at = 2 + this.rand() * (duration - 3);
        const angle = this.rand() * Math.PI * 2;
        for (let i = 0; i < 6 + n; i++) list.push({ at: at + i * 0.08, type: "swarm", angle: angle + (this.rand() - 0.5) * 0.5 });
      }
    }
    if (n >= 3) add("retry", 2 + n, 1);
    if (n >= 6 || n === 3) add("leak", n >= 6 ? 1 + Math.floor((n - 5) / 2) : 1, 4, duration - 4);
    if (isBossWave(n)) add("boss", 1 + Math.floor(n / 10), 1.5, 1);
    return list.sort((a, b) => a.at - b.at);
  }

  private spawn(type: EnemyType, x: number, z: number) {
    const spec = ENEMIES[type];
    const hp = spec.hp * (type === "boss" ? 1 + Math.max(0, this.wave - 4) * 0.12 : 1);
    this.enemies.push({ id: this.nextId++, type, x, z, hp, maxHp: hp, radius: spec.radius, t: this.rand() * 10, flash: 0 });
  }

  private startWave() {
    this.wave++;
    this.spawns = this.planWave(this.wave);
    this.waveClock = 0;
    this.events.push({ kind: "wave", index: this.wave, name: waveName(this.wave), boss: isBossWave(this.wave) });
  }

  private nearestEnemy(x: number, z: number): Enemy | undefined {
    let best: Enemy | undefined;
    let bestD = Infinity;
    for (const e of this.enemies) {
      const d = (e.x - x) ** 2 + (e.z - z) ** 2;
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }

  private damageEnemy(e: Enemy, dmg: number) {
    if (e.hp <= 0) return;
    e.hp -= dmg;
    e.flash = 0.08;
    if (e.hp > 0) { this.events.push({ kind: "hit", x: e.x, z: e.z }); return; }
    const spec = ENEMIES[e.type];
    this.kills++;
    this.comboTimer = 2.2;
    if (this.kills % 6 === 0) this.combo = Math.min(8, this.combo + 1);
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    const gained = spec.score * this.combo;
    this.score += gained;
    this.events.push({ kind: "kill", x: e.x, z: e.z, type: e.type, score: gained });
    if (e.type === "retry") {
      // A failed request is retried. Twice. Nobody configured backoff.
      for (const s of [-1, 1]) this.spawn("mini", e.x + s * 0.5, e.z + s * 0.3);
    }
    this.maybeDrop(e);
  }

  private maybeDrop(e: Enemy) {
    const roll = this.rand();
    const chance = e.type === "boss" ? 1 : e.type === "leak" ? 0.7 : e.type === "mini" || e.type === "swarm" ? 0.02 : 0.06;
    if (roll > chance) return;
    const pick = this.rand();
    const type: PickupType = this.core < 50 && pick < 0.45 ? "hotfix" : pick < 0.3 ? "hotfix" : pick < 0.55 ? "autoscale" : pick < 0.8 ? "cache" : "rollback";
    this.pickups.push({ id: this.nextId++, type, x: e.x, z: e.z, life: 9 });
    this.events.push({ kind: "drop", type });
  }

  private doRollback() {
    if (this.rollbacks <= 0) return;
    this.rollbacks--;
    this.events.push({ kind: "rollback" });
    for (const e of [...this.enemies]) this.damageEnemy(e, e.type === "boss" ? 40 : 999);
    this.enemies = this.enemies.filter((e) => e.hp > 0);
  }

  step(input: Input, dt = STEP) {
    if (this.over) return;
    this.time += dt;

    // Waves
    if (this.wave < 0 || (!this.spawns.length && !this.enemies.length)) {
      this.breather -= dt;
      if (this.breather <= 0) { this.startWave(); this.breather = 3; }
    } else {
      this.waveClock += dt;
      while (this.spawns.length && this.spawns[0].at <= this.waveClock) {
        const s = this.spawns.shift()!;
        this.spawn(s.type, Math.cos(s.angle) * (ARENA + 1), Math.sin(s.angle) * (ARENA + 1));
      }
    }

    // Player movement with a little inertia
    const p = this.player;
    const mlen = Math.hypot(input.move.x, input.move.z);
    const mx = mlen > 1 ? input.move.x / mlen : input.move.x;
    const mz = mlen > 1 ? input.move.z / mlen : input.move.z;
    const speed = p.stun > 0 ? 3 : 9.5;
    const k = 1 - Math.exp(-dt * 14);
    p.vx += (mx * speed - p.vx) * k;
    p.vz += (mz * speed - p.vz) * k;
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    const pr = Math.hypot(p.x, p.z);
    if (pr > ARENA - 0.4) { p.x *= (ARENA - 0.4) / pr; p.z *= (ARENA - 0.4) / pr; }
    if (pr < CORE_RADIUS + 0.6 && pr > 0.0001) { p.x *= (CORE_RADIUS + 0.6) / pr; p.z *= (CORE_RADIUS + 0.6) / pr; }
    p.stun = Math.max(0, p.stun - dt);

    if (input.rollback) this.doRollback();

    // Aim and fire
    let ax: number, az: number;
    if (input.aim) { ax = input.aim.x - p.x; az = input.aim.z - p.z; }
    else {
      const t = this.nearestEnemy(p.x, p.z);
      if (t) { ax = t.x - p.x; az = t.z - p.z; } else { ax = p.aimX; az = p.aimZ; }
    }
    const alen = Math.hypot(ax, az) || 1;
    p.aimX = ax / alen; p.aimZ = az / alen;
    this.fireCooldown -= dt;
    if (this.fireCooldown <= 0 && (this.enemies.length || input.aim)) {
      this.fireCooldown = 0.11;
      const spread = this.autoscale > 0 ? [-0.16, 0, 0.16] : [0];
      const base = Math.atan2(p.aimZ, p.aimX);
      for (const s of spread) {
        const a = base + s;
        this.bullets.push({ id: this.nextId++, x: p.x + Math.cos(a) * 0.5, z: p.z + Math.sin(a) * 0.5, vx: Math.cos(a) * 24, vz: Math.sin(a) * 24, life: 0.65 });
      }
      this.events.push({ kind: "shot", x: p.x, z: p.z });
    }
    this.autoscale = Math.max(0, this.autoscale - dt);
    this.cache = Math.max(0, this.cache - dt);

    // Bullets
    for (const b of this.bullets) {
      b.x += b.vx * dt; b.z += b.vz * dt; b.life -= dt;
      for (const e of this.enemies) {
        if (e.hp <= 0) continue;
        if ((e.x - b.x) ** 2 + (e.z - b.z) ** 2 <= (e.radius + 0.15) ** 2) {
          this.damageEnemy(e, 1);
          b.life = 0;
          break;
        }
      }
    }
    this.bullets = this.bullets.filter((b) => b.life > 0);

    // Cache shield: two orbs orbiting the player
    if (this.cache > 0) {
      for (let i = 0; i < 2; i++) {
        const a = this.time * 5 + i * Math.PI;
        const ox = p.x + Math.cos(a) * 1.4, oz = p.z + Math.sin(a) * 1.4;
        for (const e of this.enemies) {
          if (e.hp > 0 && (e.x - ox) ** 2 + (e.z - oz) ** 2 <= (e.radius + 0.35) ** 2) this.damageEnemy(e, (e.type === "boss" ? 6 : 24) * dt);
        }
      }
    }

    // Enemies
    for (const e of this.enemies) {
      if (e.hp <= 0) continue;
      const spec = ENEMIES[e.type];
      e.t += dt;
      e.flash = Math.max(0, e.flash - dt);
      const d = Math.hypot(e.x, e.z) || 0.0001;
      let dx = -e.x / d, dz = -e.z / d;
      if (e.type === "bug" || e.type === "mini") {
        const w = Math.sin(e.t * 4) * 0.6; // they wiggle, it is a bug
        const tx = -dz, tz = dx;
        dx += tx * w; dz += tz * w;
      }
      if (e.type === "leak") e.radius = Math.min(1.7, spec.radius + e.t * 0.035);
      if (e.type === "boss" && Math.floor(e.t / 3.2) !== Math.floor((e.t - dt) / 3.2)) {
        for (let i = 0; i < 3; i++) this.spawn("bug", e.x + (this.rand() - 0.5) * 2, e.z + (this.rand() - 0.5) * 2);
      }
      const n = Math.hypot(dx, dz) || 1;
      e.x += (dx / n) * spec.speed * dt;
      e.z += (dz / n) * spec.speed * dt;

      // Bump into the player: the enemy takes a hit, the player is knocked back
      const pdx = p.x - e.x, pdz = p.z - e.z;
      const pd = Math.hypot(pdx, pdz);
      if (pd < e.radius + 0.45 && p.stun <= 0) {
        p.vx = (pdx / (pd || 1)) * 14; p.vz = (pdz / (pd || 1)) * 14;
        p.stun = 0.5;
        this.combo = 1;
        this.events.push({ kind: "bump" });
        this.damageEnemy(e, e.type === "boss" ? 3 : 2);
      }

      // Reach the core
      if (e.hp > 0 && Math.hypot(e.x, e.z) <= CORE_RADIUS + e.radius * 0.6) {
        const dmg = spec.damage;
        this.core = Math.max(0, this.core - dmg);
        this.combo = 1;
        this.events.push({ kind: "core", damage: dmg });
        e.hp = 0;
      }
    }
    this.enemies = this.enemies.filter((e) => e.hp > 0);

    // Pickups
    for (const k2 of this.pickups) {
      k2.life -= dt;
      if ((k2.x - p.x) ** 2 + (k2.z - p.z) ** 2 <= 1.0) {
        k2.life = 0;
        if (k2.type === "hotfix") this.core = Math.min(CORE_MAX, this.core + 15);
        if (k2.type === "autoscale") this.autoscale = 8;
        if (k2.type === "cache") this.cache = 10;
        if (k2.type === "rollback") this.rollbacks = Math.min(3, this.rollbacks + 1);
        this.events.push({ kind: "pickup", type: k2.type, x: k2.x, z: k2.z });
      }
    }
    this.pickups = this.pickups.filter((k2) => k2.life > 0);

    // Combo decay
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = Math.max(1, this.combo - 1);
        this.comboTimer = this.combo > 1 ? 1.2 : 0;
      }
    }

    if (this.events.length > 600) this.events.splice(0, this.events.length - 600);
    if (this.core <= 0) {
      this.over = true;
      this.events.push({ kind: "over" });
    }
  }
}
