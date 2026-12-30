export const profile = {
  name: "Chandrakant Dubey",
  role: "Full-stack engineer",
  location: "Mumbai, India",
  headline: "I build software that keeps working after the demo.",
  pitch:
    "EV charging on a real-time OS, AI that runs entirely on a phone, voice companions and the occasional game. Usually with the tests, the evidence and a sarcastic README.",
} as const;

export const links = {
  email: "919chandrakant@gmail.com",
  github: "https://github.com/chandrakantdubey",
  linkedin: "https://www.linkedin.com/in/chandra-kant-dubey/",
} as const;

/** Shape of the building that represents a project on the island. */
export type BuildingKind = "lab" | "charger" | "radar" | "phone" | "planet" | "crane" | "pharmacy" | "target" | "library" | "terminal";

export interface Project {
  id: string;
  name: string;
  label: string;
  /** One sentence, sarcastic where it helps. */
  summary: string;
  /** How it works, in plain technical terms. */
  detail: string;
  /** Short verified numbers or claims, each traceable to the project's README. */
  facts: readonly string[];
  stack: readonly string[];
  /** Public source. Omitted for private repositories. */
  repository?: string;
  links: readonly { label: string; url: string }[];
  image?: { src: string; alt: string; tall?: boolean; logo?: boolean };
  flagship?: boolean;
  status?: string;
  tint: string;
  building: BuildingKind;
}

export const projects: readonly Project[] = [
  {
    id: "everest-qnx",
    name: "EVerest on QNX",
    label: "EV charging on a real-time OS",
    summary: "Ported the Linux Foundation's EV charging stack to QNX 8.0, then taught it when the vans actually leave.",
    detail:
      "34 upstream-ready patches cover epoll that cannot nest, an allocator that does not survive fork() and parent-death signals rebuilt on QNX pulses. DepotReady, a C++17 planner, charges vehicles in departure order and reports which one will be short, and by how much.",
    facts: ["34 patches, one logical change each", "6 of 6 vans ready where the even split gets 4", "Three independent implementations agree"],
    stack: ["C++17", "QNX 8.0", "EVerest", "Python", "CMake"],
    repository: "https://github.com/chandrakantdubey/everest-qnx",
    links: [
      { label: "Demo video", url: "https://youtu.be/S7zTNn9mS7A" },
      { label: "Devpost", url: "https://devpost.com/software/everest-qnx-everest-ev-charging-stack-on-qnx-8-0" },
    ],
    image: { src: "/work/everest-qnx.webp", alt: "DepotReady dispatcher view: site power against the limit during a grid drop, and all six vans ready at departure" },
    status: "Work in progress",
    flagship: true,
    tint: "#5aa8ff",
    building: "charger",
  },
  {
    id: "loomix",
    name: "Loomix",
    label: "Voice AI on Android",
    summary: "A voice companion that rehearses interviews and hard conversations with you, then tells you how many times you said \"basically\".",
    detail:
      "Talks and listens in 11 Indian languages and English on Sarvam speech-to-text, chat and text-to-speech. Coaching measures pace and filler words from word timestamps. There is no server and no shared key, and anything that sends, opens or deletes waits for your tap.",
    facts: ["11 Indian languages and English", "No backend: bring your own key", "Signed APK on GitHub Releases"],
    stack: ["Kotlin", "Android", "Sarvam AI", "Speech"],
    repository: "https://github.com/chandrakantdubey/loomix-android",
    links: [{ label: "Download APK", url: "https://github.com/chandrakantdubey/loomix-android/releases/latest" }],
    image: { src: "/work/loomix.webp", alt: "Loomix on Android: a glowing companion portrait speaking a reply in Marathi", tall: true },
    flagship: true,
    tint: "#38e8ff",
    building: "phone",
  },
  {
    id: "mercury",
    name: "Mercury",
    label: "On-device AI for Android",
    summary: "A private AI assistant where the model, the voice and the image generator all run on your phone. Your chats are not anybody's training data.",
    detail:
      "Native llama.cpp and stable-diffusion.cpp engines behind a Jetpack Compose app, with a persistent KV cache, Arm dot-product kernels and offline voices. Vision models read photos, tools include web search, a sandboxed file system, memory, document search and any MCP server. API keys for optional cloud models are encrypted with the Android Keystore.",
    facts: ["28 tokens/s for a 0.5B model on a mid-range phone", "Images drawn on the phone with SD-Turbo", "Never use every core: 6 threads read a prompt in 0.25 s, 8 took 39 s"],
    stack: ["Kotlin", "C++", "llama.cpp", "stable-diffusion.cpp", "Jetpack Compose", "MCP"],
    links: [],
    image: { src: "/work/mercury.webp", alt: "Mercury logo: a silver planet with an M, circled by an orbit" , logo: true },
    flagship: true,
    status: "Private repo",
    tint: "#b9c6ff",
    building: "planet",
  },
  {
    id: "blast-radius",
    name: "Blast Radius",
    label: "Supply-chain security",
    summary: "A new advisory drops. Which services are exposed, through which chain, and which single upgrade fixes the most?",
    detail:
      "Cypher queries on an embedded Relate graph trace every dependency path from each service to the vulnerable version, then rank the smallest set of upgrades that clears the most exposure. No LLM and no paid API, just a graph doing graph things.",
    facts: ["Exact dependency path per service", "Fix plan ranked by exposure cleared", "Runs locally in four commands"],
    stack: ["Python", "FastAPI", "Relate (Cypher)", "React", "Cytoscape"],
    repository: "https://github.com/chandrakantdubey/blast-radius",
    links: [
      { label: "Live demo", url: "https://13.232.35.33.sslip.io" },
      { label: "Demo video", url: "https://www.youtube.com/watch?v=1A-RNhI3bAE" },
    ],
    image: { src: "/work/blast-radius.webp", alt: "Blast Radius tracing a glob advisory through three services with one dependency path highlighted" },
    flagship: true,
    tint: "#ff5fa2",
    building: "radar",
  },
  {
    id: "skybreak",
    name: "Skybreak",
    label: "Esports booth game",
    summary: "A 90-second aim lab for an event booth that survives power cuts, because booth laptops love power cuts.",
    detail: "Flick, track and react, then get a rank. The server recomputes every score and rejects impossible ones. The append-only log is tested by killing the writer mid-write, and a bot soak-tests hundreds of runs at 20x speed.",
    facts: ["Every sound synthesized, no assets", "Score log tested with SIGKILL"],
    stack: ["TypeScript", "Phaser 3", "Fastify", "WebAudio"],
    repository: "https://github.com/chandrakantdubey/skybreak",
    links: [],
    flagship: true,
    tint: "#8b7bff",
    building: "target",
  },
  {
    id: "reanimate",
    name: "Project Reanimate",
    label: "AI incident response",
    summary: "An AI that investigates production incidents and is not allowed to fix production.",
    detail:
      "A Prometheus alert becomes a durable incident. Reanimate gathers bounded evidence from metrics, logs, traces, deploys and diffs, and a schema-bound model returns hypotheses that must cite it. Only an evidence-backed config regression gets a patch, which is verified in a credential-free sandbox, approved by a human against its exact identity and opened as a draft PR.",
    facts: ["Alert to diagnosis in about 30 s", "Both blind test faults diagnosed correctly on every hosted run", "Alert cleared 64 s after a human merged the fix"],
    stack: ["TypeScript", "Prometheus", "Loki", "Tempo", "OpenTelemetry", "LLMs", "AWS"],
    repository: "https://github.com/chandrakantdubey/project-reanimate",
    links: [
      { label: "Demo video", url: "https://youtu.be/kapCVUyWxAY" },
      { label: "Write-up", url: "https://dev.to/chandrakantdubey/i-built-an-ai-that-isnt-allowed-to-fix-production-kiro-built-it-with-me-jc7" },
    ],
    image: { src: "/work/reanimate.webp", alt: "Reanimate incident room showing a resolved CheckoutHigh5xx incident, the cited diagnosis and the activity log" },
    tint: "#59f0a7",
    building: "lab",
  },
  {
    id: "repoready",
    name: "RepoReady",
    label: "Developer tools",
    summary: "Tells you why a repo will not run on your machine, with evidence, without running a single one of its scripts.",
    detail: "Compares Node, Python, CI and Compose declarations with what is actually installed. Read-only by design, and also available to coding agents as an MCP server.",
    facts: ["Never opens .env files", "Terminal, JSON and GitHub Actions output"],
    stack: ["TypeScript", "Node.js", "MCP", "GitHub Actions"],
    repository: "https://github.com/chandrakantdubey/repoready",
    links: [{ label: "Docs and demo", url: "https://chandrakantdubey.github.io/repoready/" }],
    image: { src: "/work/repoready.webp", alt: "RepoReady landing page with a scan finding a missing Compose env file and runtime mismatches" },
    tint: "#ffcf5c",
    building: "crane",
  },
  {
    id: "jan-aushadhi",
    name: "Jan Aushadhi Counter",
    label: "Public health, agentic web",
    summary: "Type what is printed on a medicine strip and see the official generic price and the rupee gap. Code does the maths. The AI is not allowed to.",
    detail: "2,453 rows from the official list, hashed and verified in the browser. Two sites on two origins talk through consented agent bridges.",
    facts: ["2,453 official rows", "Works with no AI key"],
    stack: ["JavaScript", "Agentic web", "Playwright"],
    repository: "https://github.com/chandrakantdubey/jan-aushadhi-counter",
    links: [{ label: "Live site", url: "https://chandrakantdubey.github.io/jan-aushadhi-counter/" }],
    image: { src: "/work/jan-aushadhi.webp", alt: "Jan Aushadhi counter form asking for the salt, strength, pack and price on a medicine strip" },
    tint: "#4fd18b",
    building: "pharmacy",
  },
  {
    id: "atlas",
    name: "AI Concepts Atlas",
    label: "Learning reference",
    summary: "316 connected lessons, from linear algebra to agents in production, each one readable or listenable.",
    detail: "Every article has a stable ID, examples, limitations and sources. Content integrity is checked by tests, not by hope.",
    facts: ["316 lessons", "Neural audio for every article"],
    stack: ["Next.js", "TypeScript", "Neural TTS"],
    repository: "https://github.com/chandrakantdubey/ai-concepts-atlas",
    links: [{ label: "Read it", url: "https://ai-concepts-atlas.vercel.app/" }],
    image: { src: "/work/atlas.webp", alt: "AI Concepts Atlas home page with six learning paths" },
    tint: "#e9e45c",
    building: "library",
  },
  {
    id: "cli-silly",
    name: "cli-silly",
    label: "Terminal learning platform",
    summary: "Teaches Linux, Git, Bash and Docker in a real shell, then grades what you actually did instead of what you meant to do.",
    detail: "A terminal UI with demos, hands-on labs and scoring. The whole course ships with the binary, so it works offline.",
    facts: ["Offline course bundled", "Installer plus GitHub releases"],
    stack: ["Go", "Bash", "Docker"],
    repository: "https://github.com/chandrakantdubey/cli",
    links: [],
    tint: "#ff8f6b",
    building: "terminal",
  },
];

/** Smaller builds, listed without a card. */
export const smallBuilds = [
  { name: "DevKit", note: "Dependency-free developer utilities, built in a weekend", url: "https://github.com/chandrakantdubey/devkit" },
  { name: "Terminal Quest", note: "A sarcastic incident adventure in pure Python", url: "https://github.com/chandrakantdubey/terminal-quest" },
  { name: "Learn Backend", note: "A backend curriculum with executable labs", url: "https://github.com/chandrakantdubey/learn-backend" },
  { name: "Tripwire", note: "VALORANT opponent scouting, in progress", url: "https://github.com/chandrakantdubey/tripwire" },
] as const;

export const experience = [
  { company: "Adeptken", title: "Full Stack Engineer", period: "Jan 2026 to now", detail: "Enterprise workflow platforms, backend services and cloud infrastructure." },
  { company: "Nutriiya", title: "Full Stack Engineer (contract)", period: "Sep 2025 to Jan 2026", detail: "Product interfaces, caching and application features for nutrition software." },
  { company: "Kintree", title: "Full Stack Developer", period: "Nov 2024 to Jan 2026", detail: "Collaborative family-graph interfaces, real-time features and API development." },
  { company: "Uvation", title: "Software Engineer, Frontend", period: "Aug 2023 to Oct 2024", detail: "Commerce experiences, frontend systems and customer-facing web applications." },
] as const;

export const skills = [
  { title: "Product engineering", tools: ["TypeScript", "React", "Next.js", "Node.js", "Python", "FastAPI", "Kotlin"] },
  { title: "Systems", tools: ["C++17", "QNX", "Go", "PostgreSQL", "Redis", "Graph databases"] },
  { title: "Reliability", tools: ["Prometheus", "OpenTelemetry", "Loki", "Tempo", "Testing at every layer"] },
  { title: "AI and cloud", tools: ["LLM applications", "Agents and MCP", "Speech AI", "AWS", "Docker", "GitHub Actions"] },
] as const;

export type StationId = "game" | "chaos" | "forge" | "terminal";

export interface StationInfo {
  id: StationId;
  name: string;
  kind: string;
  tagline: string;
  blurb: string;
}

export const stations: readonly StationInfo[] = [
  { id: "game", name: "On Call", kind: "Arcade game", tagline: "Fly the drone. Shoot the bugs. Keep the server alive.", blurb: "Waves of bugs, retry storms and memory leaks crawl toward production. Grab hotfixes, roll back when it gets ugly." },
  { id: "chaos", name: "Chaos Lab", kind: "Incident puzzle", tagline: "Something is broken. Fix it with as few changes as possible.", blurb: "A live 3D architecture under real failure. Break services, add circuit breakers, and watch the blast radius change." },
  { id: "forge", name: "The Forge", kind: "System builder", tagline: "Build a system, load test it, send me the brief.", blurb: "Place servers, caches and queues, then hit it with launch-day traffic. Take the design with you, or hand it to me." },
  { id: "terminal", name: "Terminal", kind: "Shell", tagline: "Ask the machine about me. It has opinions.", blurb: "Real commands, tab completion and a very honest sudo." },
];
