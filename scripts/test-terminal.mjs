import assert from "node:assert/strict";
import { COMMANDS, complete, run } from "../src/stations/terminal/commands.ts";
import { projects } from "../src/content/site.ts";

assert.deepEqual(run("").lines, []);
assert.match(run("help").lines.join("\n"), /projects/);
assert.match(run("whoami").lines[0], /Chandrakant Dubey/);
assert.match(run("project reanimate").lines[0], /Project Reanimate/);
assert.equal(run("projects").lines.length, projects.length + 1);
for (const p of projects) {
  const r = run(`project ${p.id}`);
  assert.ok(r.lines[0].startsWith(p.name));
  assert.ok(p.repository ? r.lines.join("\n").includes(p.repository) : /private/.test(r.lines.join("\n")));
  assert.equal(r.action, undefined, "reading about a project must not open tabs");
}
assert.match(run("project nope").lines[0], /No such project/);
assert.match(run("project").lines[0], /Usage/);
assert.deepEqual(run("sudo hire-me").action, { type: "contact" });
assert.match(run("sudo rm -rf /").lines[0], /Nice try/);
assert.match(run("sudo anything").lines[0], /sudoers/);
assert.equal(run("clear").action.type, "clear");
assert.equal(run("exit").action.type, "close");
assert.deepEqual(run("play game").action, { type: "station", id: "game" });
assert.match(run("play").lines[0], /Pick one/);
assert.match(run("cat secrets.txt").lines[0], /Permission denied/);
assert.match(run("cat nothing").lines[0], /No such file/);
assert.match(run("xyzzy").lines[0], /command not found/);
assert.equal(run("RESUME").action, undefined, "the site no longer links a résumé");
// Input is never executed or interpolated as HTML: lines are plain strings.
assert.equal(run("echo <img src=x onerror=alert(1)>").lines[0], "<img src=x onerror=alert(1)>");
assert.equal(complete("proj"), null, "projects and project are ambiguous");
assert.equal(complete("whoa"), "whoami");
assert.equal(complete("project bl"), "project blast-radius");
assert.equal(complete("zzz"), null);
for (const c of COMMANDS) assert.ok(run(c).lines.length >= 0);
console.log("terminal: all tests passed");
