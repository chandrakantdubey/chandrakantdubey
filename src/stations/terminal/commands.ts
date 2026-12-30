import { experience, links, profile, projects, skills } from "../../content/site.ts";

export type TerminalAction =
  | { type: "clear" }
  | { type: "open"; url: string }
  | { type: "contact" }
  | { type: "close" }
  | { type: "station"; id: "game" | "chaos" | "forge" };

export interface CommandResult {
  lines: string[];
  action?: TerminalAction;
}

export const COMMANDS = [
  "help", "whoami", "about", "projects", "project", "experience", "skills", "contact", "resume",
  "github", "linkedin", "play", "ls", "cat", "pwd", "date", "uptime", "neofetch", "coffee", "sudo", "clear", "exit",
] as const;

const FILES: Record<string, () => string[]> = {
  "about.txt": () => [profile.pitch],
  "skills.txt": () => skills.map((g) => `${g.title}: ${g.tools.join(", ")}`),
  "experience.txt": () => experience.map((e) => `${e.period}  ${e.company}, ${e.title}`),
  "projects.txt": () => projects.map((p) => `${p.id.padEnd(13)} ${p.name}`),
  "secrets.txt": () => ["Permission denied. Nice try, though."],
};

const pad = (s: string, n: number) => s.padEnd(n, " ");

export function run(input: string, now: Date = new Date()): CommandResult {
  const raw = input.trim();
  if (!raw) return { lines: [] };
  const [cmdRaw, ...rest] = raw.split(/\s+/);
  const cmd = cmdRaw.toLowerCase();
  const arg = rest.join(" ").toLowerCase();

  switch (cmd) {
    case "help":
      return {
        lines: [
          "Available commands:",
          "  whoami        who is this person",
          "  projects      the six things that escaped localhost",
          "  project <id>  details, e.g. project reanimate",
          "  experience    where I have been paid to break things",
          "  skills        what I know, grouped",
          "  play          open a station: game, chaos or forge",
          "  contact       jump to the contact form",
          "  resume        download the PDF",
          "  github | linkedin",
          "  ls | cat <file> | neofetch | coffee | clear | exit",
          "There may be one or two commands not listed here.",
        ],
      };
    case "whoami":
    case "about":
      return { lines: [`${profile.name}. ${profile.role}, based in ${profile.location}.`, profile.headline, profile.pitch] };
    case "projects":
      return {
        lines: [
          ...projects.map((p) => `${pad(p.id, 13)} ${pad(p.name, 22)} ${p.label}${p.status ? ` (${p.status.toLowerCase()})` : ""}`),
          "Type: project <id> for details.",
        ],
      };
    case "project": {
      if (!arg) return { lines: ["Usage: project <id>. Try: project reanimate"] };
      const p = projects.find((x) => x.id === arg || x.name.toLowerCase() === arg);
      if (!p) return { lines: [`No such project: ${arg}. Try the \`projects\` command.`] };
      return {
        lines: [
          `${p.name}${p.status ? ` [${p.status}]` : ""}`,
          p.summary,
          p.detail,
          `Stack: ${p.stack.join(", ")}`,
          `Source: ${p.repository}`,
        ],
      };
    }
    case "experience":
      return { lines: experience.map((e) => `${pad(e.period, 22)} ${pad(e.company, 10)} ${e.title}`) };
    case "skills":
      return { lines: skills.map((g) => `${pad(g.title, 20)} ${g.tools.join(", ")}`) };
    case "contact":
      return { lines: ["Opening the contact form. Please be kind to the inbox."], action: { type: "contact" } };
    case "resume":
      return { lines: ["Downloading the résumé. It is one page. I am very proud of that."], action: { type: "open", url: links.resume } };
    case "github":
      return { lines: [links.github], action: { type: "open", url: links.github } };
    case "linkedin":
      return { lines: [links.linkedin], action: { type: "open", url: links.linkedin } };
    case "play": {
      const map: Record<string, "game" | "chaos" | "forge"> = { game: "game", oncall: "game", "on-call": "game", chaos: "chaos", forge: "forge", build: "forge" };
      const id = map[arg];
      if (!id) return { lines: ["Pick one: play game, play chaos, play forge."] };
      return { lines: [`Launching ${id}...`], action: { type: "station", id } };
    }
    case "ls":
      return { lines: Object.keys(FILES) };
    case "cat": {
      if (!arg) return { lines: ["Usage: cat <file>. Try: ls"] };
      const file = FILES[arg];
      return { lines: file ? file() : [`cat: ${arg}: No such file or directory`] };
    }
    case "pwd":
      return { lines: ["/home/visitor/chandrakant"] };
    case "date":
      return { lines: [now.toString()] };
    case "uptime":
      return { lines: ["up 99.9%, which is the number we put in the contract and the number we measure."] };
    case "neofetch":
      return {
        lines: [
          `visitor@${profile.name.split(" ")[0].toLowerCase()}`,
          "OS:        Human 1.0 (Mumbai build)",
          "Shell:     bash, zsh when feeling fancy",
          "Editor:    whichever one is open",
          "Languages: TypeScript, Python, SQL",
          "Uptime:    depends on the coffee",
        ],
      };
    case "coffee":
      return { lines: ["Brewing...", "Error 418: I am a teapot. Switching to coffee anyway."] };
    case "sudo": {
      if (arg === "hire-me" || arg === "hire me") {
        return { lines: ["[sudo] password for visitor: ********", "Permission granted. Excellent decision. Opening the contact form."], action: { type: "contact" } };
      }
      if (/^rm\s+-rf\s+\/?\*?$/.test(arg)) return { lines: ["Nice try. This site is read-only and so is my sense of humour about that."] };
      return { lines: ["visitor is not in the sudoers file. This incident will be reported.", "Hint: some sudo commands are friendlier than others."] };
    }
    case "rm":
      return { lines: ["rm: nothing here is yours to delete. Nothing here is mine either, it is all in git."] };
    case "echo":
      return { lines: [rest.join(" ")] };
    case "ping":
      return { lines: ["64 bytes from chandrakant: icmp_seq=1 ttl=64 time=0.2 ms", "Hire latency: excellent."] };
    case "vim":
    case "vi":
    case "nano":
    case "emacs":
      return { lines: ["You can open it. Leaving is the hard part. Try `exit` instead."] };
    case "clear":
      return { lines: [], action: { type: "clear" } };
    case "exit":
    case "quit":
      return { lines: ["Closing the terminal. The machine will miss you."], action: { type: "close" } };
    default:
      return { lines: [`${cmd}: command not found. Try \`help\`.`] };
  }
}

/** Tab completion: returns the single completion, or null when ambiguous or none. */
export function complete(partial: string): string | null {
  const text = partial.trimStart();
  if (!text || /\s/.test(text.trim()) ) {
    const m = /^project\s+(\S*)$/.exec(text);
    if (m) {
      const hits = projects.filter((p) => p.id.startsWith(m[1].toLowerCase()));
      return hits.length === 1 ? `project ${hits[0].id}` : null;
    }
    return null;
  }
  const hits = COMMANDS.filter((c) => c.startsWith(text.toLowerCase()));
  return hits.length === 1 ? hits[0] : null;
}
