import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Line, OrbitControls } from "@react-three/drei";
import { Label, LabelLayer } from "../../world/Label";
import FitCamera from "../../world/FitCamera";
import * as THREE from "three";
import { edgeKey, type Architecture, type Outcome, type Setup, type Status } from "./engine";

const CHAOS_CAMERA: [number, number, number] = [0, 13, 13.5];
const COLORS: Record<Status, string> = { healthy: "#3ddccb", degraded: "#ffb454", down: "#ff5d73" };

function ServiceBox({ id, name, pos, status, fault, selected, onSelect }: {
  id: string; name: string; pos: [number, number, number]; status: Status; fault?: string; selected: boolean; onSelect: (id: string) => void;
}) {
  const mesh = useRef<THREE.Mesh>(null);
  const color = COLORS[status];
  useFrame(({ clock }) => {
    const m = mesh.current;
    if (!m) return;
    const mat = m.material as THREE.MeshStandardMaterial;
    const t = clock.elapsedTime;
    if (status === "down") {
      mat.emissiveIntensity = 0.2 + (Math.sin(t * 22) > 0.6 ? 1.2 : 0);
      m.rotation.z = Math.sin(t * 30) * 0.02;
    } else if (status === "degraded") {
      mat.emissiveIntensity = 0.6 + Math.sin(t * 5) * 0.35;
      m.rotation.z = 0;
    } else {
      mat.emissiveIntensity = 0.55;
      m.rotation.z = 0;
    }
  });
  return (
    <group
      position={pos}
      onClick={(e) => { e.stopPropagation(); if (e.delta < 6) onSelect(id); }}
      onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = "pointer"; }}
      onPointerOut={() => { document.body.style.cursor = ""; }}
    >
      <mesh ref={mesh} position={[0, 0.55, 0]}>
        <boxGeometry args={[1.5, 1.1, 1.1]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.55} flatShading toneMapped={false} />
      </mesh>
      <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.0, 1.08, 32]} />
        <meshBasicMaterial color={selected ? "#ffffff" : "#2a2f4a"} toneMapped={false} />
      </mesh>
      <Label position={[0, 1.6, 0]} center distanceFactor={13} style={{ pointerEvents: "none" }} zIndexRange={[5, 0]}>
        <div className={"chaos-tag s-" + status}>
          {name}
          <small>{fault ? `${fault} · ` : ""}{status}</small>
        </div>
      </Label>
    </group>
  );
}

function Flow({ a, b, active, hot }: { a: THREE.Vector3; b: THREE.Vector3; active: boolean; hot: boolean }) {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    refs.current.forEach((m, i) => {
      if (!m) return;
      m.visible = active;
      const t = (clock.elapsedTime * (hot ? 0.9 : 0.4) + i / 2) % 1;
      m.position.lerpVectors(a, b, t);
    });
  });
  return (
    <>
      {[0, 1].map((i) => (
        <mesh key={i} ref={(el) => { refs.current[i] = el; }}>
          <boxGeometry args={[0.1, 0.1, 0.1]} />
          <meshBasicMaterial color={hot ? "#ff5d73" : "#ffb454"} toneMapped={false} />
        </mesh>
      ))}
    </>
  );
}

interface Props {
  arch: Architecture;
  setup: Setup;
  outcome: Outcome;
  selected: string | null;
  onSelect: (id: string) => void;
}

export default function ChaosBoard({ arch, setup, outcome, selected, onSelect }: Props) {
  const pos = useMemo(() => new Map(arch.services.map((s) => [s.id, s.pos])), [arch]);
  const layer = useRef<HTMLDivElement>(null);
  return (
    <div className="canvas-host">
    <Canvas dpr={[1, 2]} camera={{ position: [0, 13, 13.5], fov: 40, near: 0.1, far: 80 }}>
      <LabelLayer value={layer}>
        <FitCamera base={CHAOS_CAMERA} />
      <color attach="background" args={["#0a0b12"]} />
      <fog attach="fog" args={["#0a0b12", 20, 40]} />
      <ambientLight intensity={1.2} color="#9aa3d8" />
      <directionalLight position={[5, 10, 6]} intensity={1.6} color="#d3dbff" />
      <mesh position={[0, -0.1, 0]}><cylinderGeometry args={[7.4, 7.4, 0.2, 10]} /><meshStandardMaterial color="#10121d" flatShading /></mesh>
      {arch.edges.map((e) => {
        const pa = pos.get(e.from)!, pb = pos.get(e.to)!;
        const a = new THREE.Vector3(pa[0], 0.55, pa[2]);
        const b = new THREE.Vector3(pb[0], 0.55, pb[2]);
        const key = edgeKey(e);
        const spreading = outcome.spreading.includes(key);
        const protectedEdge = (setup.mitigations[key] ?? "none") !== "none";
        const color = spreading ? "#ff5d73" : protectedEdge ? "#3ddccb" : "#4a5073";
        const targetDown = outcome.status[e.to] === "down";
        return (
          <group key={key}>
            <Line points={[a, b]} color={color} lineWidth={spreading ? 2.6 : 1.5} transparent opacity={0.85} dashed={e.kind !== "hard"} dashSize={0.25} gapSize={0.18} />
            <Flow a={a} b={b} active={!targetDown && outcome.status[e.from] !== "down"} hot={spreading} />
          </group>
        );
      })}
      {arch.services.map((s) => (
        <ServiceBox key={s.id} id={s.id} name={s.name} pos={s.pos} status={outcome.status[s.id]} fault={setup.faults[s.id]} selected={selected === s.id} onSelect={onSelect} />
      ))}
      <OrbitControls enablePan={false} minDistance={9} maxDistance={26} maxPolarAngle={Math.PI / 2.3} minPolarAngle={Math.PI / 6} />
      </LabelLayer>
    </Canvas>
    <div ref={layer} className="label-layer" />
    </div>
  );
}
