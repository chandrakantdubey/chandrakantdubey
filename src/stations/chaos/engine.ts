/**
 * Chaos Lab: failure propagation for a small, realistic architecture.
 *
 * Statuses only ever move down (healthy > degraded > down), so the fixed-point
 * loop is guaranteed to terminate. Each service's status is the worst of its own
 * injected fault and the effect of every dependency edge, shaped by the
 * mitigation the visitor chose on that edge.
 */

export type Status = "healthy" | "degraded" | "down";
export type Fault = "kill" | "slow" | "flood";
export type Mitigation = "none" | "breaker" | "retry" | "fallback";
export type EdgeKind = "hard" | "soft" | "optional-sync";

const RANK: Record<Status, number> = { down: 0, degraded: 1, healthy: 2 };
const worst = (a: Status, b: Status): Status => (RANK[a] <= RANK[b] ? a : b);

export interface Service {
  id: string;
  name: string;
  role: string;
  /** Normal utilisation, 0..1. A flood multiplies this by 5. */
  baseLoad: number;
  /** Layout position in the 3D scene. */
  pos: [number, number, number];
}

export interface Edge {
  from: string;
  to: string;
  kind: EdgeKind;
  /** Whether a stale-data fallback makes sense on this edge. */
  cacheable: boolean;
  note: string;
}

export interface Feature {
  id: string;
  name: string;
  needs: string[];
}

export interface Architecture {
  id: string;
  name: string;
  services: Service[];
  edges: Edge[];
  features: Feature[];
}

export const edgeKey = (e: Pick<Edge, "from" | "to">) => `${e.from}>${e.to}`;

export const BLACKOUT: Architecture = {
  id: "blackout",
  name: "Blackout Protocol",
  services: [
    { id: "gateway", name: "Gateway", role: "Terminates connections, routes everything", baseLoad: 0.3, pos: [0, 0, 3.2] },
    { id: "auth", name: "Auth", role: "Sessions and sign-in", baseLoad: 0.2, pos: [-3.6, 0, 1.2] },
    { id: "matchmaker", name: "Matchmaker", role: "Puts six players in a city", baseLoad: 0.35, pos: [-1.2, 0, 0] },
    { id: "rooms", name: "Game rooms", role: "Authoritative game state", baseLoad: 0.5, pos: [3.4, 0, 0.4] },
    { id: "redis", name: "Redis", role: "Presence and room registry", baseLoad: 0.25, pos: [-2.8, 0, -2.6] },
    { id: "postgres", name: "Postgres", role: "Profiles and progress", baseLoad: 0.35, pos: [0.6, 0, -3.2] },
    { id: "analytics", name: "Analytics", role: "Optional event tracking", baseLoad: 0.2, pos: [4.2, 0, -2.4] },
  ],
  edges: [
    { from: "gateway", to: "auth", kind: "hard", cacheable: true, note: "Every request is authenticated." },
    { from: "gateway", to: "matchmaker", kind: "hard", cacheable: false, note: "Joining a match goes through here." },
    { from: "gateway", to: "rooms", kind: "hard", cacheable: false, note: "Live play is proxied to the room." },
    { from: "auth", to: "postgres", kind: "hard", cacheable: true, note: "Looks up accounts and sessions." },
    { from: "matchmaker", to: "redis", kind: "hard", cacheable: false, note: "Finds open rooms in the registry." },
    { from: "rooms", to: "redis", kind: "soft", cacheable: true, note: "Publishes presence. Nice to have." },
    { from: "rooms", to: "postgres", kind: "soft", cacheable: false, note: "Writes progress in the background after each wave." },
    { from: "rooms", to: "analytics", kind: "optional-sync", cacheable: false, note: "Sends events synchronously. Nobody wrote a timeout." },
  ],
  features: [
    { id: "signin", name: "Sign in", needs: ["gateway", "auth"] },
    { id: "join", name: "Join a match", needs: ["gateway", "matchmaker"] },
    { id: "play", name: "Play a match", needs: ["gateway", "rooms"] },
    { id: "save", name: "Save progress", needs: ["rooms", "postgres"] },
  ],
};

export interface Setup {
  faults: Partial<Record<string, Fault>>;
  mitigations: Partial<Record<string, Mitigation>>;
  /** Services with autoscaling switched on (triples capacity). */
  scaled: Partial<Record<string, boolean>>;
}

export const emptySetup = (): Setup => ({ faults: {}, mitigations: {}, scaled: {} });

export interface Outcome {
  status: Record<string, Status>;
  features: Record<string, Status>;
  log: string[];
  /** Edges whose mitigation is "none" and that are actively spreading damage. */
  spreading: string[];
  retryStorms: string[];
}

const FLOOD = 5;
const RETRY_FACTOR = 3;

function ownStatus(svc: Service, setup: Setup, retryLoad: number): Status {
  const fault = setup.faults[svc.id];
  if (fault === "kill") return "down";
  const capacity = setup.scaled[svc.id] ? 3 : 1;
  const load = (svc.baseLoad * (fault === "flood" ? FLOOD : 1) * retryLoad) / capacity;
  if (load > 1.6) return "down";
  if (fault === "slow" || load > 1) return "degraded";
  return "healthy";
}

/** What dependency `to` being in status `ds` does to the calling service. */
function edgeEffect(edge: Edge, ds: Status, mit: Mitigation): Status {
  if (ds === "healthy") return "healthy";
  const effective: Mitigation = mit === "fallback" && !edge.cacheable ? "none" : mit;
  if (effective === "fallback") return "healthy"; // serves stale data, nobody notices yet
  // A breaker sheds slow calls and fails fast on dead ones: the caller loses that feature but stays up.
  if (effective === "breaker") return edge.kind === "hard" && ds === "down" ? "degraded" : "healthy";
  // none or retry
  if (edge.kind === "hard") return ds;
  if (edge.kind === "soft") return "healthy";
  // optional-sync: a refused connection is harmless, a hung one blocks the caller
  return ds === "degraded" ? "degraded" : "healthy";
}

export function evaluate(arch: Architecture, setup: Setup): Outcome {
  const byId = new Map(arch.services.map((s) => [s.id, s]));
  const mitOf = (e: Edge): Mitigation => setup.mitigations[edgeKey(e)] ?? "none";
  const status: Record<string, Status> = {};
  const retryLoad: Record<string, number> = {};
  for (const s of arch.services) {
    retryLoad[s.id] = 1;
    status[s.id] = ownStatus(s, setup, 1);
  }

  for (let round = 0; round < 40; round++) {
    let changed = false;
    // Retry storms: retrying callers multiply load on a struggling dependency.
    for (const s of arch.services) {
      let load = 1;
      for (const e of arch.edges) {
        if (e.to === s.id && mitOf(e) === "retry" && status[e.from] !== "healthy") load = RETRY_FACTOR;
      }
      retryLoad[s.id] = load;
    }
    for (const s of arch.services) {
      let next = ownStatus(s, setup, retryLoad[s.id]);
      for (const e of arch.edges) {
        if (e.from !== s.id) continue;
        next = worst(next, edgeEffect(e, status[e.to], mitOf(e)));
      }
      if (RANK[next] < RANK[status[s.id]]) {
        status[s.id] = next;
        changed = true;
      }
    }
    if (!changed) break;
  }

  const features: Record<string, Status> = {};
  for (const f of arch.features) {
    features[f.id] = f.needs.reduce<Status>((acc, id) => worst(acc, status[id] ?? "healthy"), "healthy");
  }

  const log: string[] = [];
  const spreading: string[] = [];
  const retryStorms: string[] = [];
  for (const s of arch.services) {
    if (status[s.id] === "healthy") continue;
    const own = ownStatus(s, setup, retryLoad[s.id]);
    const fault = setup.faults[s.id];
    if (RANK[own] === RANK[status[s.id]]) {
      if (retryLoad[s.id] > 1 && fault !== "kill" && own !== "healthy" && !(fault === "slow" && own === "degraded")) {
        retryStorms.push(s.id);
        log.push(`${s.name} is ${status[s.id]} under a retry storm. Callers retried a struggling service, which made it struggle more.`);
      } else if (fault === "kill") log.push(`${s.name} was killed.`);
      else if (fault === "slow") log.push(`${s.name} is slow. Latency is up on every call into it.`);
      else if (fault === "flood") log.push(`${s.name} is ${status[s.id]} under a 5x traffic flood${setup.scaled[s.id] ? " even with autoscaling" : ""}.`);
      else log.push(`${s.name} is ${status[s.id]}.`);
      continue;
    }
    for (const e of arch.edges) {
      if (e.from !== s.id) continue;
      const effect = edgeEffect(e, status[e.to], mitOf(e));
      if (RANK[effect] !== RANK[status[s.id]] || effect === "healthy") continue;
      const dep = byId.get(e.to)!;
      const mit = mitOf(e);
      if (mit === "none" || mit === "retry") spreading.push(edgeKey(e));
      const how =
        mit === "breaker" ? "A circuit breaker turned the failure into a fast, clean error for that feature."
        : mit === "retry" ? "Retries did not help because the dependency stayed unhealthy."
        : e.kind === "optional-sync" ? "It calls this synchronously with no timeout, so a hung dependency hangs the caller."
        : "There is no protection on this call, so the failure passes straight through.";
      log.push(`${s.name} is ${status[s.id]} because ${dep.name} is ${status[e.to]}. ${how}`);
      break;
    }
  }
  if (!log.length) log.push("Everything is healthy. Suspiciously quiet.");
  return { status, features, log, spreading, retryStorms };
}

/* ---------- Challenges ---------- */

export interface Challenge {
  id: string;
  title: string;
  story: string;
  faults: Partial<Record<string, Fault>>;
  /** Features that must be at least this healthy to pass. */
  require: { feature: string; atLeast: Status }[];
  hint: string;
}

export const CHALLENGES: readonly Challenge[] = [
  {
    id: "analytics-hang",
    title: "The slow analytics vendor",
    story: "Analytics is not even important, and it is slow. Players cannot play.",
    faults: { analytics: "slow" },
    require: [{ feature: "play", atLeast: "healthy" }, { feature: "save", atLeast: "healthy" }],
    hint: "A hung optional dependency takes the caller with it. Give that call a way to fail fast.",
  },
  {
    id: "redis-down",
    title: "Redis took the day off",
    story: "The registry is gone. Matches cannot be found, and everyone is typing angrily in chat.",
    faults: { redis: "kill" },
    require: [{ feature: "join", atLeast: "degraded" }, { feature: "play", atLeast: "healthy" }],
    hint: "Not every feature needs to survive. Make the failure small and honest.",
  },
  {
    id: "newsletter",
    title: "Marketing sent the newsletter",
    story: "Traffic to the gateway and rooms is five times normal and climbing.",
    faults: { gateway: "flood", rooms: "flood" },
    require: [{ feature: "play", atLeast: "healthy" }, { feature: "join", atLeast: "healthy" }],
    hint: "When the problem is load, no amount of error handling will help. Add capacity.",
  },
  {
    id: "db-slow",
    title: "Postgres is having a moment",
    story: "Queries are slow. Sign-in and saving are hurting, and some engineer wants to add retries.",
    faults: { postgres: "slow" },
    require: [{ feature: "signin", atLeast: "degraded" }, { feature: "play", atLeast: "healthy" }],
    hint: "Retries on a slow service make it slower. Try something that lets callers stop waiting.",
  },
];

export function passes(challenge: Challenge, outcome: Outcome): boolean {
  return challenge.require.every((r) => RANK[outcome.features[r.feature]] >= RANK[r.atLeast]);
}

export function setupFor(challenge: Challenge): Setup {
  return { faults: { ...challenge.faults }, mitigations: {}, scaled: {} };
}

/** Advice for whatever is still broken, based on the actual cause. */
export function postmortem(arch: Architecture, setup: Setup, outcome: Outcome): string[] {
  const tips: string[] = [];
  const mitOf = (e: Edge): Mitigation => setup.mitigations[edgeKey(e)] ?? "none";
  for (const k of outcome.spreading) {
    const e = arch.edges.find((x) => edgeKey(x) === k);
    if (!e) continue;
    const from = arch.services.find((s) => s.id === e.from)!.name;
    const to = arch.services.find((s) => s.id === e.to)!.name;
    tips.push(
      mitOf(e) === "retry"
        ? `Remove retries from ${from} to ${to}, or add a circuit breaker so retries stop when the dependency is unhealthy.`
        : e.kind === "optional-sync"
          ? `Put a timeout and a circuit breaker on ${from} to ${to}, or send the events asynchronously.`
          : `Add a circuit breaker${e.cacheable ? " or a stale-data fallback" : ""} on ${from} to ${to} so its failure stays local.`,
    );
  }
  for (const id of outcome.retryStorms) {
    const name = arch.services.find((s) => s.id === id)!.name;
    tips.push(`${name} needs breathing room: add autoscaling and use backoff with a breaker instead of blind retries.`);
  }
  for (const s of arch.services) {
    if (setup.faults[s.id] === "flood" && outcome.status[s.id] !== "healthy" && !setup.scaled[s.id]) {
      tips.push(`Turn on autoscaling for ${s.name}. Error handling does not fix a capacity problem.`);
    }
  }
  return [...new Set(tips)];
}

/* ---------- Puzzle scoring ---------- */

/** Fewest changes that solve each incident. */
export const PAR: Record<string, number> = { "analytics-hang": 1, "redis-down": 2, newsletter: 2, "db-slow": 1 };

/** Protections added plus services scaled. Faults are the incident, not the fix, so they do not count. */
export function changesMade(setup: Setup): number {
  const mits = Object.values(setup.mitigations).filter((m) => m && m !== "none").length;
  const scaled = Object.values(setup.scaled).filter(Boolean).length;
  return mits + scaled;
}

export function starsFor(challenge: Challenge, outcome: Outcome, setup: Setup): 0 | 1 | 2 | 3 {
  if (!passes(challenge, outcome)) return 0;
  const over = changesMade(setup) - (PAR[challenge.id] ?? 1);
  return over <= 0 ? 3 : over <= 2 ? 2 : 1;
}

/** The protections an edge offers, in the order a click cycles through them. */
export function mitigationOptions(edge: Edge): Mitigation[] {
  return edge.cacheable ? ["none", "breaker", "retry", "fallback"] : ["none", "breaker", "retry"];
}
