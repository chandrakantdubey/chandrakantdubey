import { useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Line, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { BLOCKS, GRID, type BlockType, type Design, type ForgeNode, type Report } from "./model";
import { Label, LabelLayer } from "../../world/Label";
import FitCamera from "../../world/FitCamera";
import Bloom from "../../world/Bloom";
import { glow } from "../../world/glow";
import { THEME } from "../../theme";

const S = 1.4; // tile spacing
const wx = (x: number) => (x - (GRID.cols - 1) / 2) * S;
const wz = (z: number) => (z - (GRID.rows - 1) / 2) * S;
const CAMERA: [number, number, number] = [0, 12.5, 10.5];
const HEIGHT: Record<string, number> = { users: 0.3, cdn: 0.45, lb: 0.4, api: 0.85, cache: 0.5, queue: 0.55, worker: 0.75, db: 1.05 };
const USERS = "#6fb1ff";

function utilColor(u: number | undefined): string {
  if (u === undefined || u === 0) return "#4a5290";
  if (u > 1) return "#ff5d73";
  if (u > 0.75) return THEME.secondary;
  return "#7be07b";
}

export interface BoardProps {
  design: Design;
  report: Report | null;
  /** 0..1 traffic level during a load test, 0 when idle. */
  load: number;
  selected: string | null;
  armed: BlockType | null;
  onCell: (x: number, z: number) => void;
  onNode: (id: string) => void;
  onRemove: (id: string) => void;
  bloom: boolean;
}

function Packets({ a, b, hot, load }: { a: THREE.Vector3; b: THREE.Vector3; hot: boolean; load: number }) {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const phase = useRef(Math.random());
  useFrame((_, dt) => {
    phase.current += dt * (0.25 + load * 1.4);
    refs.current.forEach((m, i) => {
      if (!m) return;
      const t = (phase.current + i / refs.current.length) % 1;
      m.position.lerpVectors(a, b, t);
      m.visible = load > 0.02 || i < 2;
    });
  });
  const n = 5;
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <mesh key={i} ref={(el) => { refs.current[i] = el; }}>
          <boxGeometry args={[0.11, 0.11, 0.11]} />
          <meshBasicMaterial color={glow(hot ? "#ff5d73" : "#b8f6ff", 3)} toneMapped={false} />
        </mesh>
      ))}
    </>
  );
}

function Block({ node, report, load, selected, onNode, onRemove }: { node: ForgeNode; report: Report | null; load: number; selected: boolean; onNode: (id: string) => void; onRemove: (id: string) => void }) {
  const group = useRef<THREE.Group>(null);
  const ring = useRef<THREE.MeshBasicMaterial>(null);
  const h = HEIGHT[node.type];
  const color = node.type === "users" ? USERS : BLOCKS[node.type].color;
  const rep = report?.nodes[node.id];
  const util = rep?.utilization;
  const over = (util ?? 0) > 1 && load > 0;
  const label = node.type === "users" ? "Users" : BLOCKS[node.type].label;
  useFrame(({ clock }) => {
    const g = group.current;
    if (!g) return;
    const t = clock.elapsedTime;
    g.position.x = wx(node.x) + (over ? Math.sin(t * 60) * 0.04 : 0);
    g.position.y = selected ? 0.12 + Math.sin(t * 4) * 0.04 : 0;
    if (ring.current) ring.current.color.copy(glow(utilColor(load > 0 ? util : undefined), over ? 2.5 + Math.sin(t * 12) : 2));
  });
  return (
    <group ref={group} position={[wx(node.x), 0, wz(node.z)]}
      onClick={(e) => { e.stopPropagation(); if (e.delta < 6) onNode(node.id); }}
      onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = "pointer"; }}
      onPointerOut={() => { document.body.style.cursor = ""; }}>
      {node.type === "users" ? (
        <>
          <mesh position={[0, 0.15, 0]}><cylinderGeometry args={[0.52, 0.58, 0.3, 12]} /><meshStandardMaterial color="#1c2745" flatShading /></mesh>
          {[-0.22, 0, 0.22].map((x, i) => (
            <group key={i} position={[x, 0.3, (i % 2) * 0.1]}>
              <mesh position={[0, 0.22, 0]}><capsuleGeometry args={[0.08, 0.2, 4, 8]} /><meshStandardMaterial color={color} /></mesh>
              <mesh position={[0, 0.48, 0]}><sphereGeometry args={[0.08, 10, 8]} /><meshBasicMaterial color={glow(color, 2.2)} toneMapped={false} /></mesh>
            </group>
          ))}
        </>
      ) : (
        <>
          <mesh position={[0, h / 2 + 0.06, 0]}>
            <boxGeometry args={[0.9, h, 0.9]} />
            <meshStandardMaterial color="#1d2240" flatShading />
          </mesh>
          <mesh position={[0, h + 0.07, 0]}><boxGeometry args={[0.92, 0.04, 0.92]} /><meshBasicMaterial color={glow(color, over ? 2.2 : 1.5)} toneMapped={false} /></mesh>
          {Array.from({ length: Math.max(1, Math.floor(h / 0.28)) }, (_, i) => (
            <mesh key={i} position={[0, 0.2 + i * 0.26, 0.455]}>
              <planeGeometry args={[0.6, 0.06]} />
              <meshBasicMaterial color={glow(over ? "#ff5d73" : color, 1.3)} toneMapped={false} />
            </mesh>
          ))}
        </>
      )}
      <mesh position={[0, 0.07, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.58, 0.68, 4, 1, Math.PI / 4]} />
        <meshBasicMaterial ref={ring} toneMapped={false} />
      </mesh>
      {selected && <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.76, 0.84, 4, 1, Math.PI / 4]} /><meshBasicMaterial color={glow("#ffffff", 2)} toneMapped={false} /></mesh>}
      <Label position={[0, h + 0.5, 0]} center distanceFactor={11} zIndexRange={[6, 0]} style={{ pointerEvents: selected && node.type !== "users" ? "auto" : "none" }}>
        <div className={"forge-tag" + (over ? " is-hot" : "") + (selected ? " is-selected" : "")}>
          <span>{label}</span>
          {rep && load > 0 && <small style={{ color: utilColor(util) }}>{Math.round(rep.inflow).toLocaleString()} rps</small>}
          {selected && node.type !== "users" && (
            <button type="button" className="tag-btn" onClick={(e) => { e.stopPropagation(); onRemove(node.id); }}>Remove</button>
          )}
        </div>
      </Label>
    </group>
  );
}

function Ghost({ type, cell }: { type: BlockType; cell: { x: number; z: number } }) {
  const h = HEIGHT[type];
  return (
    <group position={[wx(cell.x), 0, wz(cell.z)]}>
      <mesh position={[0, h / 2 + 0.06, 0]}>
        <boxGeometry args={[0.9, h, 0.9]} />
        <meshBasicMaterial color={glow(BLOCKS[type].color, 1.4)} transparent opacity={0.35} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

export default function ForgeBoard({ design, report, load, selected, armed, onCell, onNode, onRemove, bloom }: BoardProps) {
  const layer = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<{ x: number; z: number } | null>(null);
  const byId = useMemo(() => new Map(design.nodes.map((n) => [n.id, n])), [design]);
  const occupied = useMemo(() => new Set(design.nodes.map((n) => `${n.x},${n.z}`)), [design]);
  const cells = useMemo(() => {
    const list: { x: number; z: number }[] = [];
    for (let x = 0; x < GRID.cols; x++) for (let z = 0; z < GRID.rows; z++) list.push({ x, z });
    return list;
  }, []);
  return (
    <div className="canvas-host">
      <Canvas dpr={[1, bloom ? 1.5 : 2]} camera={{ position: CAMERA, fov: 40, near: 0.1, far: 80 }}>
        <LabelLayer value={layer}>
          <FitCamera base={CAMERA} wideAspect={1.15} />
          <color attach="background" args={[THEME.bg]} />
          <fog attach="fog" args={[THEME.bg, 45, 110]} />
          <hemisphereLight args={["#8d98e8", "#1a1030", 1.2]} />
          <directionalLight position={[5, 10, 6]} intensity={1.4} color="#e4e8ff" />
          <mesh position={[0, -0.16, 0]}><boxGeometry args={[GRID.cols * S + 0.9, 0.24, GRID.rows * S + 0.9]} /><meshStandardMaterial color="#141830" flatShading /></mesh>
          <mesh position={[0, -0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[GRID.cols * S + 0.9, GRID.rows * S + 0.9]} />
            <meshBasicMaterial color={glow(THEME.primary, 0.1)} toneMapped={false} />
          </mesh>
          {cells.map((c) => {
            const isHover = hover && hover.x === c.x && hover.z === c.z;
            return (
              <mesh key={`${c.x},${c.z}`} position={[wx(c.x), 0, wz(c.z)]}
                onClick={(e) => { e.stopPropagation(); if (e.delta < 6) onCell(c.x, c.z); }}
                onPointerOver={() => setHover(c)} onPointerOut={() => setHover((h) => (h === c ? null : h))}>
                <boxGeometry args={[S * 0.92, 0.06, S * 0.92]} />
                <meshStandardMaterial color={isHover && armed && !occupied.has(`${c.x},${c.z}`) ? "#2e3766" : "#1f2444"} flatShading />
              </mesh>
            );
          })}
          {design.edges.map(([from, to]) => {
            const a = byId.get(from), b = byId.get(to);
            if (!a || !b) return null;
            const pa = new THREE.Vector3(wx(a.x), 0.45, wz(a.z));
            const pb = new THREE.Vector3(wx(b.x), 0.45, wz(b.z));
            const hot = load > 0 && (report?.nodes[to]?.dropped ?? 0) > 0;
            return (
              <group key={`${from}>${to}`}>
                <Line points={[pa, pb]} color={hot ? "#ff5d73" : THEME.primary} lineWidth={2} transparent opacity={0.75} />
                <Packets a={pa} b={pb} hot={hot} load={load} />
              </group>
            );
          })}
          {design.nodes.map((n) => <Block key={n.id} node={n} report={report} load={load} selected={selected === n.id} onNode={onNode} onRemove={onRemove} />)}
          {armed && hover && !occupied.has(`${hover.x},${hover.z}`) && <Ghost type={armed} cell={hover} />}
          <OrbitControls enablePan={false} minDistance={9} maxDistance={48} maxPolarAngle={Math.PI / 2.4} minPolarAngle={Math.PI / 6} />
          {bloom && <Bloom strength={0.45} radius={0.4} threshold={1.0} />}
        </LabelLayer>
      </Canvas>
      <div ref={layer} className="label-layer" />
    </div>
  );
}
