import { useCallback, useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { Canvas } from "@react-three/fiber";
import { Pause, Play, RotateCcw, Volume2, VolumeX } from "lucide-react";
import Arena, { type Controls } from "./Arena";
import { CORE_MAX, ENEMIES, Game, PICKUPS, waveName, type GameEvent } from "./engine";
import { Sfx } from "./sound";
import { useSite } from "../../store";

type Phase = "ready" | "playing" | "paused" | "over";

interface Hud {
  core: number;
  score: number;
  combo: number;
  wave: number;
  rollbacks: number;
  autoscale: number;
  cache: number;
  boss: number | null;
}

const BEST_KEY = "cd-oncall-best";

function readBest(): number {
  try { return Math.max(0, Number(localStorage.getItem(BEST_KEY)) || 0); } catch { return 0; }
}

const KEYMAP: Record<string, string> = {
  w: "up", arrowup: "up", s: "down", arrowdown: "down", a: "left", arrowleft: "left", d: "right", arrowright: "right",
};

function snapshot(g: Game): Hud {
  const boss = g.enemies.find((e) => e.type === "boss");
  return {
    core: g.core, score: g.score, combo: g.combo, wave: g.wave, rollbacks: g.rollbacks,
    autoscale: g.autoscale, cache: g.cache, boss: boss ? boss.hp / boss.maxHp : null,
  };
}

const TOUCH = typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches;

export default function OnCall({ onClose }: { onClose: () => void }) {
  const gameRef = useRef(new Game(Date.now() % 100000));
  const controls = useRef<Controls>({ keys: new Set(), joy: { x: 0, z: 0 }, mouse: false, mouseAt: 0, rollback: false });
  const running = useRef(false);
  const popups = useRef<(HTMLDivElement | null)[]>([]);
  const sfx = useRef<Sfx | null>(null);
  const [phase, setPhase] = useState<Phase>("ready");
  const [hud, setHud] = useState<Hud>(() => snapshot(gameRef.current));
  const [banner, setBanner] = useState<{ title: string; sub: string; boss: boolean; key: number } | null>(null);
  const [toast, setToast] = useState<{ text: string; key: number } | null>(null);
  const [muted, setMuted] = useState(false);
  const [best, setBest] = useState(readBest);
  const [newBest, setNewBest] = useState(false);
  const [hit, setHit] = useState(0);
  const joyRef = useRef<{ id: number; ox: number; oy: number } | null>(null);
  const [joy, setJoy] = useState<{ ox: number; oy: number; x: number; y: number } | null>(null);
  const setContactDraft = useSite((s) => s.setContactDraft);
  const [bloom] = useState(() => !TOUCH && (navigator.hardwareConcurrency ?? 8) > 4);

  if (!sfx.current && typeof window !== "undefined") sfx.current = new Sfx();
  useEffect(() => {
    setMuted(sfx.current?.muted ?? false);
    return () => sfx.current?.dispose();
  }, []);

  running.current = phase === "playing";

  const start = useCallback(() => {
    sfx.current?.unlock();
    if (phase === "over" || gameRef.current.over) {
      gameRef.current = new Game(Date.now() % 100000);
      setHud(snapshot(gameRef.current));
      setNewBest(false);
    }
    setPhase("playing");
  }, [phase]);

  const onEvents = useCallback((events: GameEvent[]) => {
    const s = sfx.current;
    for (const ev of events) {
      if (ev.kind === "shot") s?.play("shot");
      else if (ev.kind === "hit") s?.play("hit");
      else if (ev.kind === "kill") s?.play(ev.type === "boss" || ev.type === "leak" ? "bigkill" : "kill");
      else if (ev.kind === "core") { s?.play("core"); setHit((n) => n + 1); }
      else if (ev.kind === "bump") s?.play("bump");
      else if (ev.kind === "pickup") { s?.play("pickup"); setToast({ text: `${PICKUPS[ev.type].name}: ${PICKUPS[ev.type].blurb}`, key: Date.now() }); }
      else if (ev.kind === "rollback") { s?.play("rollback"); setToast({ text: "Rolled back. Everything is fine. For now.", key: Date.now() }); }
      else if (ev.kind === "wave") {
        s?.play(ev.boss ? "boss" : "wave");
        setBanner({ title: `Wave ${ev.index + 1}`, sub: ev.boss ? `${ev.name}. Boss incoming: ${ENEMIES.boss.name}.` : ev.name, boss: ev.boss, key: Date.now() });
      } else if (ev.kind === "over") {
        s?.play("over");
        const g = gameRef.current;
        const prev = readBest();
        if (g.score > prev) {
          try { localStorage.setItem(BEST_KEY, String(g.score)); } catch { /* storage unavailable */ }
          setBest(g.score);
          setNewBest(true);
        }
        setPhase("over");
      }
    }
  }, []);

  // HUD refresh at 10 Hz: cheap, and React does not re-render per frame.
  useEffect(() => {
    const id = setInterval(() => setHud(snapshot(gameRef.current)), 100);
    return () => clearInterval(id);
  }, []);

  useEffect(() => { if (!banner) return; const t = setTimeout(() => setBanner(null), 2600); return () => clearTimeout(t); }, [banner]);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 1800); return () => clearTimeout(t); }, [toast]);

  // Keyboard
  useEffect(() => {
    const keys = controls.current.keys;
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (KEYMAP[k]) { keys.add(KEYMAP[k]); e.preventDefault(); }
      if (e.key === " " || k === "e") {
        e.preventDefault();
        if (phase === "playing") controls.current.rollback = true;
        else if (phase !== "paused") start();
      }
      if (k === "p" && (phase === "playing" || phase === "paused")) setPhase(phase === "playing" ? "paused" : "playing");
      if (k === "enter" && (phase === "ready" || phase === "over")) start();
    };
    const up = (e: KeyboardEvent) => { const k = KEYMAP[e.key.toLowerCase()]; if (k) keys.delete(k); };
    const blur = () => { keys.clear(); if (phase === "playing") setPhase("paused"); };
    const vis = () => { if (document.hidden) blur(); };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("blur", blur);
    document.addEventListener("visibilitychange", vis);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("blur", blur);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [phase, start]);

  // Touch joystick: press anywhere on the arena and drag
  const onPointerDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse") return;
    if (joyRef.current) return;
    joyRef.current = { id: e.pointerId, ox: e.clientX, oy: e.clientY };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    setJoy({ ox: e.clientX, oy: e.clientY, x: 0, y: 0 });
  };
  const onPointerMove = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse") { controls.current.mouse = true; controls.current.mouseAt = performance.now(); return; }
    const j = joyRef.current;
    if (!j || j.id !== e.pointerId) return;
    let dx = e.clientX - j.ox, dy = e.clientY - j.oy;
    const len = Math.hypot(dx, dy);
    const max = 56;
    if (len > max) { dx = (dx / len) * max; dy = (dy / len) * max; }
    controls.current.joy = { x: dx / max, z: dy / max };
    setJoy({ ox: j.ox, oy: j.oy, x: dx, y: dy });
  };
  const onPointerUp = (e: RPointerEvent<HTMLDivElement>) => {
    if (joyRef.current?.id !== e.pointerId) return;
    joyRef.current = null;
    controls.current.joy = { x: 0, z: 0 };
    setJoy(null);
  };

  const toggleMute = () => {
    const m = !muted;
    setMuted(m);
    sfx.current?.setMuted(m);
    sfx.current?.unlock();
  };

  const hire = () => {
    const g = gameRef.current;
    setContactDraft(`Hi Chandrakant, I kept production alive until wave ${g.wave + 1} of On Call (${g.score.toLocaleString()} points). Let's talk about a project.\n\n`);
    onClose();
    setTimeout(() => document.getElementById("contact")?.scrollIntoView({ behavior: "smooth" }), 50);
  };

  const g = gameRef.current;
  const uptime = Math.round((hud.core / CORE_MAX) * 100);

  return (
    <div className="oncall">
      <div className={"oncall-stage" + (hit ? " hit-" + (hit % 2) : "")}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
        onMouseLeave={() => { controls.current.mouse = false; }}>
        <Canvas dpr={[1, bloom ? 1.5 : 2]} camera={{ fov: 42, near: 0.1, far: 120, position: [0, 25, 13] }} gl={{ antialias: !bloom, powerPreference: "high-performance" }}>
          <Arena gameRef={gameRef} controls={controls} running={running} popups={popups} onEvents={onEvents} bloom={bloom} />
        </Canvas>

        <div className="oncall-popups" aria-hidden="true">
          {Array.from({ length: 16 }, (_, i) => <div key={i} ref={(el) => { popups.current[i] = el; }} className="popup" />)}
        </div>

        {/* HUD */}
        <div className="oncall-hud" aria-live="off">
          <div className="hud-block">
            <span className="hud-label">Uptime</span>
            <div className={"uptime" + (uptime < 30 ? " is-low" : "")} role="meter" aria-label="Uptime" aria-valuemin={0} aria-valuemax={100} aria-valuenow={uptime}>
              <i style={{ width: `${uptime}%` }} />
            </div>
            <b className="hud-num">{uptime}%</b>
          </div>
          <div className="hud-block hud-score">
            <span className="hud-label">Score</span>
            <b className="hud-num">{hud.score.toLocaleString()}</b>
            {hud.combo > 1 && <span key={hud.combo} className="combo">x{hud.combo}</span>}
          </div>
          <div className="hud-block">
            <span className="hud-label">Wave</span>
            <b className="hud-num">{Math.max(1, hud.wave + 1)}</b>
          </div>
          <div className="hud-tools">
            <button type="button" className="icon-btn" onClick={toggleMute} aria-pressed={muted} aria-label={muted ? "Unmute" : "Mute"}>{muted ? <VolumeX size={16} /> : <Volume2 size={16} />}</button>
            {(phase === "playing" || phase === "paused") && (
              <button type="button" className="icon-btn" onClick={() => setPhase(phase === "playing" ? "paused" : "playing")} aria-label={phase === "playing" ? "Pause" : "Resume"}>{phase === "playing" ? <Pause size={16} /> : <Play size={16} />}</button>
            )}
          </div>
        </div>

        {hud.boss !== null && phase !== "over" && (
          <div className="boss-bar" role="meter" aria-label={`${ENEMIES.boss.name} health`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(hud.boss * 100)}>
            <span>{ENEMIES.boss.name}</span>
            <div><i style={{ width: `${hud.boss * 100}%` }} /></div>
          </div>
        )}

        <div className="oncall-powers">
          <span className={"power" + (hud.rollbacks ? " is-on" : "")} title="Rollback clears the screen">
            <kbd>{TOUCH ? "Tap" : "Space"}</kbd> Rollback <b>{"◆".repeat(hud.rollbacks)}{"◇".repeat(Math.max(0, 3 - hud.rollbacks))}</b>
          </span>
          {hud.autoscale > 0 && <span className="power is-on blue">Autoscale {hud.autoscale.toFixed(0)}s</span>}
          {hud.cache > 0 && <span className="power is-on teal">Cache {hud.cache.toFixed(0)}s</span>}
        </div>

        {TOUCH && phase === "playing" && (
          <button type="button" className="rollback-btn" onPointerDown={(e) => { e.stopPropagation(); controls.current.rollback = true; }} disabled={!hud.rollbacks} aria-label="Rollback">
            Rollback
          </button>
        )}
        {joy && <div className="joy" style={{ left: joy.ox, top: joy.oy }} aria-hidden="true"><i style={{ transform: `translate(${joy.x}px, ${joy.y}px)` }} /></div>}

        {banner && phase === "playing" && (
          <div key={banner.key} className={"wave-banner" + (banner.boss ? " is-boss" : "")} role="status">
            <span>{banner.title}</span>
            <b>{banner.sub}</b>
          </div>
        )}
        {toast && phase === "playing" && <div key={toast.key} className="toast" role="status">{toast.text}</div>}

        {phase === "ready" && (
          <div className="oncall-card">
            <span className="eyebrow">Arcade game · about 3 minutes</span>
            <h3>You are on call.</h3>
            <p>Bugs are crawling toward production. Your drone fires on its own. Keep the server alive.</p>
            <ul className="legend">
              {(["bug", "swarm", "retry", "leak", "boss"] as const).map((t) => (
                <li key={t}><i style={{ background: ENEMIES[t].color }} />{ENEMIES[t].name}<small>{t === "retry" ? "splits when killed" : t === "leak" ? "grows over time" : t === "boss" ? "every fifth wave" : t === "swarm" ? "fast, in packs" : "crawls straight in"}</small></li>
              ))}
            </ul>
            <p className="controls">{TOUCH ? "Drag anywhere to fly. Aim is automatic. Tap Rollback to clear the screen." : "WASD or arrows to fly · point near a bug to aim · Space to roll back · P to pause"}</p>
            <button type="button" className="btn primary big" onClick={start} autoFocus>Start your shift <Play size={16} /></button>
            {best > 0 && <p className="muted">Your best: {best.toLocaleString()}</p>}
          </div>
        )}

        {phase === "paused" && (
          <div className="oncall-card small">
            <h3>Paused</h3>
            <p>Production is waiting. Production does not like waiting.</p>
            <button type="button" className="btn primary" onClick={() => setPhase("playing")} autoFocus>Resume <Play size={16} /></button>
          </div>
        )}

        {phase === "over" && (
          <div className="oncall-card">
            <span className="eyebrow">Post-mortem</span>
            <h3>Production is down.</h3>
            <p>It fell over on wave {g.wave + 1}, {waveName(g.wave).toLowerCase()}. Root cause: there were a lot of bugs.</p>
            <dl className="stats">
              <div><dt>Score</dt><dd>{g.score.toLocaleString()}{newBest && <small className="new-best">New best</small>}</dd></div>
              <div><dt>Wave</dt><dd>{g.wave + 1}</dd></div>
              <div><dt>Bugs fixed</dt><dd>{g.kills.toLocaleString()}</dd></div>
              <div><dt>Best combo</dt><dd>x{g.bestCombo}</dd></div>
            </dl>
            <div className="row">
              <button type="button" className="btn primary" onClick={start} autoFocus><RotateCcw size={16} /> Take another shift</button>
              <button type="button" className="btn" onClick={hire}>Hire the person who wrote it</button>
            </div>
            {!newBest && best > 0 && <p className="muted">Your best: {best.toLocaleString()}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
