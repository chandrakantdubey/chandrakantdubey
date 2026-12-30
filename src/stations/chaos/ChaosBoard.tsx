import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Line, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { edgeKey, type Architecture, type Edge, type Fault, type Mitigation, type Outcome, type Service, type Setup, type Status } from "./engine";
import { Label, LabelLayer } from "../../world/Label";
import FitCamera from "../../world/FitCamera";
import Bloom from "../../world/Bloom";
import { glow } from "../../world/glow";
import { THEME } from "../../theme";

const CAMERA: [number, number, number] = [0, 14.5, 14.5];
const COLORS: Record<Status, string> = { healthy: THEME.primary, degraded: THEME.secondary, down: "#ff5d73" };
const MIT_SHORT: Record<Mitigation, string> = { none: "Unprotected", breaker: "Breaker", retry: "Retry x3", fallback: "Stale cache" };

interface Props {
  arch: Architecture;
  setup: Setup;
  outcome: Outcome;
  selected: string | null;
  onSelect: (id: string | null) => void;
  onCycle: (edge: Edge) => void;
  onFault: (id: string, fault: Fault | undefined) => void;
  onScale: (id: string) => void;
  bloom: boolean;
}

function Rack({ svc, status, fault, scaled, selected, onSelect, onFault, onScale }: {
  svc: Service; status: Status; fault?: Fault; scaled: boolean; selected: boolean;
  onSelect: (id: string) => void; onFault: Props["onFault"]; onScale: Props["onScale"];
}) {
  const body = useRef<THREE.Group>(null);
  const lights = useRef<THREE.MeshBasicMaterial>(null);
  const color = COLORS[status];
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (body.current) body.current.rotation.z = status === "down" ? Math.sin(t * 40) * 0.015 : 0;
    if (lights.current) {
      const k = status === "down" ? (Math.sin(t * 20) > 0.3 ? 2.2 : 0.3) : status === "degraded" ? 1.3 + Math.sin(t * 5) * 0.5 : 1.5;
      lights.current.color.copy(glow(color, k));
    }
  });
  const units = scaled ? [-0.62, 0, 0.62] : [0];
  return (
    <group position={svc.pos}>
      <group ref={body}
        onClick={(e) => { e.stopPropagation(); if (e.delta < 6) onSelect(svc.id); }}
        onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = "pointer"; }}
        onPointerOut={() => { document.body.style.cursor = ""; }}>
        {units.map((x, i) => (
          <group key={i} position={[x, 0, i === 0 ? 0 : -0.15]} scale={scaled && i ? 0.8 : 1}>
            <mesh position={[0, 0.7, 0]}><boxGeometry args={[0.9, 1.4, 0.9]} /><meshStandardMaterial color={status === "down" ? "#2a1620" : "#1d2240"} flatShading /></mesh>
            {[0.3, 0.6, 0.9, 1.2].map((y) => (
              <mesh key={y} position={[0, y, 0.455]}><planeGeometry args={[0.66, 0.08]} /><meshBasicMaterial ref={i === 0 && y === 0.3 ? lights : undefined} color={glow(color, 1.4)} toneMapped={false} /></mesh>
            ))}
            <mesh position={[0, 1.42, 0]}><boxGeometry args={[0.92, 0.04, 0.92]} /><meshBasicMaterial color={glow(color, 1.1)} toneMapped={false} /></mesh>
          </group>
        ))}
        <mesh position={[0, 0.8, 0]} visible={false}><boxGeometry args={[2, 1.8, 1.6]} /><meshBasicMaterial /></mesh>
      </group>
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.0, selected ? 1.12 : 1.06, 40]} />
        <meshBasicMaterial color={glow(selected ? "#ffffff" : color, selected ? 2 : 1.2)} toneMapped={false} />
      </mesh>
      <Label position={[0, 2.05, 0]} center distanceFactor={11} zIndexRange={[8, 0]} style={{ pointerEvents: selected ? "auto" : "none" }}>
        <div className={"chaos-tag s-" + status + (selected ? " is-selected" : "")}>
          <span>{svc.name}</span>
          <small>{fault ? `${fault === "flood" ? "flooded" : fault === "kill" ? "killed" : "slow"} · ` : ""}{status}{scaled ? " · x3" : ""}</small>
          {selected && (
            <div className="tag-tools" onPointerDown={(e) => e.stopPropagation()}>
              {(["kill", "slow", "flood"] as Fault[]).map((f) => (
                <button key={f} type="button" className={fault === f ? "is-on" : ""} onClick={(e) => { e.stopPropagation(); onFault(svc.id, fault === f ? undefined : f); }}>
                  {f === "kill" ? "Kill" : f === "slow" ? "Slow" : "Flood"}
                </button>
              ))}
              <button type="button" className={scaled ? "is-on good" : "good"} onClick={(e) => { e.stopPropagation(); onScale(svc.id); }}>Autoscale</button>
            </div>
          )}
        </div>
      </Label>
    </group>
  );
}

function Flow({ a, b, active, hot }: { a: THREE.Vector3; b: THREE.Vector3; active: boolean; hot: boolean }) {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const phase = useRef(Math.random());
  useFrame((_, dt) => {
    phase.current += dt * (hot ? 0.9 : 0.35);
    refs.current.forEach((m, i) => {
      if (!m) return;
      m.visible = active;
      m.position.lerpVectors(a, b, (phase.current + i / 3) % 1);
    });
  });
  return (
    <>
      {[0, 1, 2].map((i) => (
        <mesh key={i} ref={(el) => { refs.current[i] = el; }}>
          <boxGeometry args={[0.1, 0.1, 0.1]} />
          <meshBasicMaterial color={glow(hot ? "#ff5d73" : "#b8f6ff", 3)} toneMapped={false} />
        </mesh>
      ))}
    </>
  );
}

export default function ChaosBoard({ arch, setup, outcome, selected, onSelect, onCycle, onFault, onScale, bloom }: Props) {
  const layer = useRef<HTMLDivElement>(null);
  const pos = useMemo(() => new Map(arch.services.map((s) => [s.id, s.pos])), [arch]);
  return (
    <div className="canvas-host">
      <Canvas dpr={[1, bloom ? 1.5 : 2]} camera={{ position: CAMERA, fov: 40, near: 0.1, far: 80 }} onPointerMissed={() => onSelect(null)}>
        <LabelLayer value={layer}>
          <FitCamera base={CAMERA} wideAspect={1.0} />
          <color attach="background" args={[THEME.bg]} />
          <fog attach="fog" args={[THEME.bg, 45, 110]} />
          <hemisphereLight args={["#8d98e8", "#1a1030", 1.2]} />
          <directionalLight position={[5, 10, 6]} intensity={1.4} color="#e4e8ff" />
          <mesh position={[0, -0.12, 0]}><cylinderGeometry args={[7.6, 7.2, 0.24, 10]} /><meshStandardMaterial color="#141830" flatShading /></mesh>
          <mesh position={[0, 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[7.48, 7.54, 10]} /><meshBasicMaterial color={glow(THEME.secondary, 0.9)} toneMapped={false} /></mesh>
          {arch.edges.map((e) => {
            const pa = pos.get(e.from)!, pb = pos.get(e.to)!;
            const a = new THREE.Vector3(pa[0], 0.6, pa[2]);
            const b = new THREE.Vector3(pb[0], 0.6, pb[2]);
            const mid = new THREE.Vector3().lerpVectors(a, b, 0.5);
            const key = edgeKey(e);
            const mit = setup.mitigations[key] ?? "none";
            const spreading = outcome.spreading.includes(key);
            const color = spreading ? "#ff5d73" : mit !== "none" ? THEME.primary : "#5b6399";
            return (
              <group key={key}>
                <Line points={[a, b]} color={color} lineWidth={spreading ? 3 : 1.8} transparent opacity={0.9} dashed={e.kind !== "hard"} dashSize={0.25} gapSize={0.18} />
                <Flow a={a} b={b} active={outcome.status[e.to] !== "down" && outcome.status[e.from] !== "down"} hot={spreading} />
                <Label position={[mid.x, mid.y + 0.15, mid.z]} center distanceFactor={11} zIndexRange={[7, 0]} style={{ pointerEvents: "auto" }}>
                  <button type="button" className={"edge-badge m-" + mit + (spreading ? " is-hot" : "")} onClick={(ev) => { ev.stopPropagation(); onCycle(e); }}
                    title={`${e.note} Click to change protection.`}>
                    {MIT_SHORT[mit]}
                  </button>
                </Label>
              </group>
            );
          })}
          {arch.services.map((s) => (
            <Rack key={s.id} svc={s} status={outcome.status[s.id]} fault={setup.faults[s.id]} scaled={!!setup.scaled[s.id]} selected={selected === s.id}
              onSelect={(id) => onSelect(selected === id ? null : id)} onFault={onFault} onScale={onScale} />
          ))}
          <OrbitControls enablePan={false} minDistance={10} maxDistance={48} maxPolarAngle={Math.PI / 2.4} minPolarAngle={Math.PI / 6} />
          {bloom && <Bloom strength={0.45} radius={0.4} threshold={1.0} />}
        </LabelLayer>
      </Canvas>
      <div ref={layer} className="label-layer" />
    </div>
  );
}
