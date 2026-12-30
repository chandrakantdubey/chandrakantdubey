export const profile = {
  name: "Chandrakant Dubey",
  role: "Full-Stack Engineer",
  location: "Mumbai, India",
  headline: "I build the parts of software that have to keep working at 3 a.m.",
  pitch:
    "React and TypeScript up front, Python and Node behind it, and cloud infrastructure underneath. I like the gap between \"it works on my machine\" and \"it works in production.\"",
} as const;

export const links = {
  email: "919chandrakant@gmail.com",
  github: "https://github.com/chandrakantdubey",
  linkedin: "https://www.linkedin.com/in/chandra-kant-dubey/",
  resume: "/Chandrakant_Dubey.pdf",
} as const;

export type ProjectCategory = "realtime" | "operations" | "creative" | "mobile" | "fullstack" | "platform";

export interface Project {
  id: string;
  name: string;
  label: string;
  summary: string;
  detail: string;
  stack: readonly string[];
  repository: string;
  secondary?: { label: string; url: string };
  status?: string;
  /** Hex colour used for this project's building in the 3D world. */
  tint: string;
}

export const projects: readonly Project[] = [
  {
    id: "blackout",
    name: "Blackout Protocol",
    label: "Real-time multiplayer",
    summary: "Six operator roles, live relay maps and three repair waves. Teamwork turned out to be harder than WebSockets.",
    detail: "Authoritative Colyseus rooms, validated tile actions and reconnect grace periods, so a dropped player does not wreck the city.",
    stack: ["Next.js", "TypeScript", "Colyseus", "WebSockets"],
    repository: "https://github.com/chandrakantdubey/blackout-protocol",
    tint: "#ffb454",
  },
  {
    id: "timesheet",
    name: "Timesheet",
    label: "Enterprise application",
    summary: "Timesheets, leave, attendance and a browser extension. Paperwork needed a backend, so it got two.",
    detail: "Independent Express and HRMS services, Oracle persistence, role-based access and a Manifest V3 companion extension.",
    stack: ["React", "Node.js", "Oracle DB", "Chrome MV3"],
    repository: "https://github.com/chandrakantdubey/timesheet",
    status: "Prototype",
    tint: "#3ddccb",
  },
  {
    id: "stylescape",
    name: "StyleScape",
    label: "Rendering and creative tools",
    summary: "Procedural backgrounds, editable layers and seeded patterns with SVG, CSS and PNG export. One gradient was never going to be enough.",
    detail: "A pure SVG renderer over serializable scene primitives, with migrations for persisted state.",
    stack: ["React", "TypeScript", "SVG", "Zustand"],
    repository: "https://github.com/chandrakantdubey/style-scape",
    secondary: { label: "Live demo", url: "https://style-scape-flax.vercel.app/" },
    tint: "#c792ff",
  },
  {
    id: "pokedex",
    name: "Pokédex RPG",
    label: "Mobile and game backend",
    summary: "Trainer accounts, encounters, battles and persistent inventory. Yes, I built an API for imaginary creatures.",
    detail: "An Expo client on top of layered FastAPI routes, game logic and PostgreSQL models.",
    stack: ["React Native", "FastAPI", "PostgreSQL", "SQLAlchemy"],
    repository: "https://github.com/chandrakantdubey/pokedex-backend",
    secondary: { label: "Mobile client", url: "https://github.com/chandrakantdubey/pokedex" },
    tint: "#ff5d73",
  },
  {
    id: "fitstream",
    name: "FitStream",
    label: "Product engineering",
    summary: "Workout plans, activity tracking, GPS routes and progress charts. Thinking about cardio still does not count.",
    detail: "A React PWA with Leaflet route mapping over a FastAPI and SQLite data layer.",
    stack: ["React", "FastAPI", "Leaflet", "SQLite"],
    repository: "https://github.com/chandrakantdubey/fitstream",
    tint: "#7be07b",
  },
  {
    id: "farmpulse",
    name: "FarmPulse",
    label: "Time-series platform",
    summary: "Synthetic farm sensor data behind a modular API. The telemetry is real. The crops are not.",
    detail: "Next.js and FastAPI with request IDs, health checks and a TimescaleDB schema with migrations.",
    stack: ["Next.js", "FastAPI", "TimescaleDB", "Docker"],
    repository: "https://github.com/chandrakantdubey/farmpulse",
    status: "In development",
    tint: "#6fb1ff",
  },
];

export const experience = [
  {
    company: "Adeptken",
    title: "Full Stack Engineer",
    period: "Jan 2026 to now",
    detail: "Enterprise workflow platforms, backend services and cloud infrastructure.",
  },
  {
    company: "Nutriiya",
    title: "Full Stack Engineer (contract)",
    period: "Sep 2025 to Jan 2026",
    detail: "Product interfaces, caching and application features for nutrition software.",
  },
  {
    company: "Kintree",
    title: "Full Stack Developer",
    period: "Nov 2024 to Jan 2026",
    detail: "Collaborative family-graph interfaces, real-time features and API development.",
  },
  {
    company: "Uvation",
    title: "Software Engineer, Frontend",
    period: "Aug 2023 to Oct 2024",
    detail: "Commerce experiences, frontend systems and customer-facing web applications.",
  },
] as const;

export const skills = [
  { title: "Frontend", tools: ["React", "TypeScript", "Next.js", "React Native", "Tailwind CSS", "Zustand"] },
  { title: "Backend and data", tools: ["Python", "FastAPI", "Node.js", "PostgreSQL", "Redis", "SQLAlchemy"] },
  { title: "Cloud and delivery", tools: ["AWS", "Docker", "Kubernetes", "GitHub Actions", "Terraform", "Linux"] },
  { title: "Systems and AI", tools: ["Distributed systems", "Caching", "Observability", "LLM applications", "ML pipelines", "System design"] },
] as const;

export type StationId = "terminal" | "forge" | "chaos" | "blast";

export interface StationInfo {
  id: StationId;
  name: string;
  tagline: string;
  blurb: string;
  kind: string;
}

export const stations: readonly StationInfo[] = [
  {
    id: "blast",
    name: "Blast Radius",
    kind: "Game",
    tagline: "Defend the core from eight waves of traffic.",
    blurb: "Place rate limiters, caches, circuit breakers and autoscalers. Marketing just sent the newsletter.",
  },
  {
    id: "chaos",
    name: "Chaos Lab",
    kind: "Experiment",
    tagline: "Break a real architecture and watch it fall over.",
    blurb: "Kill services, add latency, flood queues. Then read what actually happened and how you would fix it.",
  },
  {
    id: "forge",
    name: "The Forge",
    kind: "Builder",
    tagline: "Design your own system, load test it, send me the brief.",
    blurb: "Drag in an API, a database, a cache and a queue. Get a score, a cost estimate and a shareable design.",
  },
  {
    id: "terminal",
    name: "Operator Terminal",
    kind: "Terminal",
    tagline: "Ask the machine about me. It has opinions.",
    blurb: "A working terminal with real commands, a few secrets and a very honest sudo.",
  },
];
