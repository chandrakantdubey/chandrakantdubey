import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { Pause, Play, RotateCcw, Star } from "lucide-react";
import Board from "./Board";
import { ENEMIES, Game, TOWERS, TOWER_ORDER, WAVES, CORE_HP, type TowerType } from "./engine";
import { useSite } from "../../store";

const BEST_KEY = "cd-blast-best";

function loadBest(): { stars: number; core: number } | null {
  try {
    const raw = JSON.parse(localStorage.getItem(BEST_KEY) ?? "null") as { stars?: unknown; core?: unknown } | null;
    if (raw && typeof raw.stars === "number" && typeof raw.core === "number") return { stars: raw.stars, core: raw.core };
  } catch { /* ignore corrupt storage */ }
  return null;
}

function saveBest(stars: number, core: number) {
  const best = loadBest();
  if (best && (best.stars > stars || (best.stars === stars && best.core >= core))) return;
  try { localStorage.setItem(BEST_KEY, JSON.stringify({ stars, core })); } catch { /* storage unavailable */ }
}

export default function BlastRadius({ onClose }: { onClose: () => void }) {
  const [game, setGame] = useState(() => new Game());
  const [, force] = useReducer((n: number) => n + 1, 0);
  const [tick, setTick] = useState(0);
  const [type, setType] = useState<TowerType | null>("limiter");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [speed, setSpeed] = useState(1);
  const [paused, setPaused] = useState(false);
  const [flash, setFlash] = useState(false);
  const [best, setBest] = useState(loadBest);
  const speedRef = useRef(1);
  const pausedRef = useRef(false);
  const lastCore = useRef(game.core);
  const savedFor = useRef<Game | null>(null);
  const setContactDraft = useSite((s) => s.setContactDraft);

  speedRef.current = speed;
  pausedRef.current = paused;

  const refresh = useCallback(() => {
    force();
    setTick((n) => n + 1);
  }, []);

  const onStep = useCallback(() => {
    if (game.core < lastCore.current) {
      setFlash(true);
      setTimeout(() => setFlash(false), 250);
    }
    lastCore.current = game.core;
    refresh();
  }, [game, refresh]);

  const onTile = useCallback((x: number, z: number) => {
    const existing = game.towerAt(x, z);
    if (existing) { setSelectedId(existing.id); setType(null); refresh(); return; }
    if (type && game.place(type, x, z)) { setSelectedId(null); refresh(); }
    else setSelectedId(null);
  }, [game, type, refresh]);

  const startWave = useCallback(() => { if (game.startWave()) { setSelectedId(null); refresh(); } }, [game, refresh]);

  const restart = useCallback(() => {
    const g = new Game();
    lastCore.current = g.core;
    setGame(g);
    setSelectedId(null);
    setType("limiter");
    setPaused(false);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea, select")) return;
      const n = Number(e.key);
      if (n >= 1 && n <= TOWER_ORDER.length) { setType(TOWER_ORDER[n - 1]); setSelectedId(null); }
      else if (e.key === " " && game.phase === "build") { e.preventDefault(); startWave(); }
      else if (e.key.toLowerCase() === "p") setPaused((p) => !p);
      else if (e.key === "u" && selectedId) { game.upgrade(selectedId); refresh(); }
      else if (e.key === "s" && selectedId) { game.sell(selectedId); setSelectedId(null); refresh(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [game, selectedId, startWave, refresh]);

  const over = game.phase === "won" || game.phase === "lost";
  useEffect(() => {
    if (game.phase === "won" && savedFor.current !== game) {
      savedFor.current = game;
      saveBest(game.stars(), game.core);
      setBest(loadBest());
    }
  }, [game, game.phase]);

  const wave = WAVES[Math.min(game.wave, WAVES.length - 1)];
  const selected = game.towers.find((t) => t.id === selectedId);
  const counts = useMemo(() => {
    const c = new Map<string, number>();
    for (const g of wave.groups) c.set(g.type, (c.get(g.type) ?? 0) + g.count);
    return [...c.entries()];
  }, [wave]);

  const hire = () => {
    setContactDraft("Hi Chandrakant, I got through Blast Radius and would like to talk about a project.\n\n");
    onClose();
    setTimeout(() => document.getElementById("contact")?.scrollIntoView({ behavior: "smooth" }), 50);
  };

  return (
    <div className={"blast" + (flash ? " is-hit" : "")}>
      <div className="blast-hud">
        <div className="stat"><span>Uptime</span><div className="meter" role="meter" aria-valuemin={0} aria-valuemax={CORE_HP} aria-valuenow={game.core} aria-label="Uptime"><i style={{ width: `${(game.core / CORE_HP) * 100}%` }} /></div><b>{Math.round((game.core / CORE_HP) * 100)}%</b></div>
        <div className="stat"><span>Credits</span><b>${game.credits}</b></div>
        <div className="stat"><span>Wave</span><b>{Math.min(game.wave + (game.phase === "wave" ? 1 : 0), WAVES.length)}/{WAVES.length}</b></div>
        <div className="blast-controls">
          <button type="button" className="icon-btn" onClick={() => setPaused((p) => !p)} aria-pressed={paused} aria-label={paused ? "Resume" : "Pause"}>{paused ? <Play size={16} /> : <Pause size={16} />}</button>
          {[1, 2, 3].map((s) => (
            <button key={s} type="button" className={"chip" + (speed === s ? " is-on" : "")} onClick={() => setSpeed(s)} aria-pressed={speed === s}>{s}x</button>
          ))}
          <button type="button" className="icon-btn" onClick={restart} aria-label="Restart"><RotateCcw size={16} /></button>
        </div>
      </div>

      <div className="blast-stage">
        <Canvas dpr={[1, 2]} camera={{ fov: 40, near: 0.1, far: 80, position: [0, 10, 7] }}>
          <Board game={game} speedRef={speedRef} pausedRef={pausedRef} selectedType={type} selectedTowerId={selectedId} onTile={onTile} onStep={onStep} tick={tick} />
        </Canvas>
        {paused && !over && <div className="blast-banner">Paused. Press P to continue.</div>}

        {over && (
          <div className="blast-end" role="status">
            <h3>{game.phase === "won" ? "You kept it up." : "Total outage."}</h3>
            {game.phase === "won" ? (
              <>
                <div className="stars" aria-label={`${game.stars()} of 3 stars`}>
                  {[1, 2, 3].map((n) => <Star key={n} size={32} className={n <= game.stars() ? "on" : ""} />)}
                </div>
                <p>Survived all {WAVES.length} waves with {Math.round((game.core / CORE_HP) * 100)}% uptime. {game.stars() === 3 ? "Flawless. Please take my job." : "The post-mortem will be gentle."}</p>
              </>
            ) : (
              <p>Went down on wave {game.wave + 1}: {WAVES[game.wave].name}. It was not your fault. It was a little bit your fault.</p>
            )}
            {best && <p className="muted">Best so far: {best.stars} star{best.stars === 1 ? "" : "s"}, {Math.round((best.core / CORE_HP) * 100)}% uptime.</p>}
            <div className="row">
              <button type="button" className="btn primary" onClick={restart}>Play again</button>
              <button type="button" className="btn" onClick={hire}>Hire the person who built this</button>
            </div>
          </div>
        )}
      </div>

      <div className="blast-bottom">
        <div className="palette" role="group" aria-label="Towers">
          {TOWER_ORDER.map((t, i) => {
            const spec = TOWERS[t];
            const affordable = game.credits >= spec.cost;
            return (
              <button key={t} type="button" className={"tower-btn" + (type === t ? " is-on" : "") + (affordable ? "" : " is-poor")} onClick={() => { setType(t); setSelectedId(null); }} aria-pressed={type === t} title={spec.blurb}>
                <i style={{ background: spec.color }} />
                <span><b>{i + 1}. {spec.name}</b><small>${spec.cost}</small></span>
              </button>
            );
          })}
        </div>

        <div className="blast-info">
          {selected ? (
            <>
              <b>{TOWERS[selected.type].name}{selected.level === 2 ? " II" : ""}</b>
              <p>{TOWERS[selected.type].blurb}</p>
              <div className="row">
                <button type="button" className="btn small" disabled={selected.level === 2 || game.credits < game.upgradeCost(selected)} onClick={() => { game.upgrade(selected.id); refresh(); }}>
                  {selected.level === 2 ? "Maxed" : `Upgrade $${game.upgradeCost(selected)} (U)`}
                </button>
                <button type="button" className="btn small" onClick={() => { game.sell(selected.id); setSelectedId(null); refresh(); }}>Sell +${Math.floor(selected.invested * 0.7)} (S)</button>
              </div>
            </>
          ) : type ? (
            <>
              <b>{TOWERS[type].name}</b>
              <p>{TOWERS[type].blurb}</p>
            </>
          ) : <p>Select a tower and click a free tile.</p>}
        </div>

        <div className="blast-wave">
          <b>{game.phase === "wave" ? `Wave ${game.wave + 1}: ${wave.name}` : over ? "Finished" : `Next: wave ${game.wave + 1}, ${wave.name}`}</b>
          <p>{wave.story}</p>
          <div className="enemy-chips">
            {counts.map(([t, n]) => <span key={t} title={ENEMIES[t as keyof typeof ENEMIES].blurb}><i style={{ background: ENEMIES[t as keyof typeof ENEMIES].color }} />{n} {ENEMIES[t as keyof typeof ENEMIES].name}</span>)}
          </div>
          <button type="button" className="btn primary" disabled={game.phase !== "build"} onClick={startWave}>
            {game.phase === "wave" ? "Wave in progress…" : `Start wave ${Math.min(game.wave + 1, WAVES.length)} (Space)`}
          </button>
        </div>
      </div>
    </div>
  );
}
