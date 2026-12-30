import { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Line, OrbitControls } from "@react-three/drei";
import { Label, LabelLayer } from "../../world/Label";
import FitCamera from "../../world/FitCamera";
import * as THREE from "three";
import { BLOCKS, GRID, type Design, type ForgeNode, type Report } from "./model";

const FORGE_CAMERA: [number, number, number] = [0, 13, 12];
const S = 1.35; // tile spacing
const wx = (x: number) => (x - (GRID.cols - 1) / 2) * S;
const wz = (z: number) => (z - (GRID.rows - 1) / 2) * S;

const HEIGHT: Record<string, number> = { users: 0.3, cdn: 0.5, lb: 0.45, api: 0.8, cache: 0.5, queue: 0.55, worker: 0.7, db: 1.0 };

interface Props {
  design: Design;
  report: Report;
  tool: "place" | "link" | "erase";
  linkFrom: string | null;
  onCell: (x: number, z: number) => void;
  onNode: (id: string) => void;
}

function utilColor(u: number | undefined): string {
  if (u === undefined) return "#3ddccb";
  if (u > 1) return "#ff5d73";
  if (u > 0.7) return "#ffb454";
  return "#7be07b";
}

function Packets({ a, b, hot }: { a: THREE.Vector3; b: THREE.Vector3; hot: boolean }) {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    refs.current.forEach((m, i) => {
      if (!m) return;
      const t = (clock.elapsedTime * 0.35 + i / 3) % 1;
      m.position.lerpVectors(a, b, t);
    });
  });
  return (
    <>
      {[0, 1, 2].map((i) => (
        <mesh key={i} ref={(el) => { refs.current[i] = el; }}>
          <boxGeometry args={[0.1, 0.1, 0.1]} />
          <meshBasicMaterial color={hot ? "#ff5d73" : "#ffb454"} toneMapped={false} />
        </mesh>
      ))}
    </>
  );
}

function Block({ node, report, selected, tool, onNode }: { node: ForgeNode; report: Report; selected: boolean; tool: Props["tool"]; onNode: (id: string) => void }) {
  const h = HEIGHT[node.type];
  const color = node.type === "users" ? "#6fb1ff" : BLOCKS[node.type].color;
  const rep = report.nodes[node.id];
  const util = rep?.utilization;
  const label = node.type === "users" ? "Users" : BLOCKS[node.type].label;
  return (
    <group
      position={[wx(node.x), 0, wz(node.z)]}
      onClick={(e) => { e.stopPropagation(); if (e.delta < 6) onNode(node.id); }}
      onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = "pointer"; }}
      onPointerOut={() => { document.body.style.cursor = ""; }}
    >
      {node.type === "users" ? (
        <>
          <mesh position={[0, 0.15, 0]}><cylinderGeometry args={[0.5, 0.55, 0.3, 10]} /><meshStandardMaterial color="#1c2745" flatShading /></mesh>
          {[-0.22, 0, 0.22].map((x, i) => (
            <mesh key={i} position={[x, 0.55 + (i % 2) * 0.08, 0]}><capsuleGeometry args={[0.07, 0.22, 4, 8]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={1} toneMapped={false} /></mesh>
          ))}
        </>
      ) : (
        <mesh position={[0, h / 2 + 0.06, 0]}>
          <boxGeometry args={[0.85, h, 0.85]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} flatShading toneMapped={false} />
        </mesh>
      )}
      {/* Utilisation ring */}
      <mesh position={[0, 0.07, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.55, 0.65, 4, 1, Math.PI / 4]} />
        <meshBasicMaterial color={utilColor(util)} toneMapped={false} />
      </mesh>
      {selected && <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.74, 0.8, 4, 1, Math.PI / 4]} /><meshBasicMaterial color="#ffffff" toneMapped={false} /></mesh>}
      <Label position={[0, h + 0.45, 0]} center distanceFactor={12} style={{ pointerEvents: "none" }} zIndexRange={[5, 0]}>
        <div className={"forge-tag" + (tool === "erase" && node.type !== "users" ? " is-erase" : "")}>
          {label}
          {rep && <small style={{ color: utilColor(util) }}>{Math.round(rep.inflow)} rps</small>}
        </div>
      </Label>
    </group>
  );
}

function Edges({ design, report }: { design: Design; report: Report }) {
  const byId = useMemo(() => new Map(design.nodes.map((n) => [n.id, n])), [design]);
  return (
    <>
      {design.edges.map(([from, to]) => {
        const a = byId.get(from), b = byId.get(to);
        if (!a || !b) return null;
        const pa = new THREE.Vector3(wx(a.x), 0.55, wz(a.z));
        const pb = new THREE.Vector3(wx(b.x), 0.55, wz(b.z));
        const hot = (report.nodes[to]?.dropped ?? 0) > 0;
        return (
          <group key={`${from}>${to}`}>
            <Line points={[pa, pb]} color={hot ? "#ff5d73" : "#3ddccb"} lineWidth={1.6} transparent opacity={0.7} />
            <Packets a={pa} b={pb} hot={hot} />
          </group>
        );
      })}
    </>
  );
}

export default function ForgeBoard({ design, report, tool, linkFrom, onCell, onNode }: Props) {
  const cells = useMemo(() => {
    const list: { x: number; z: number }[] = [];
    for (let x = 0; x < GRID.cols; x++) for (let z = 0; z < GRID.rows; z++) list.push({ x, z });
    return list;
  }, []);
  const layer = useRef<HTMLDivElement>(null);
  return (
    <div className="canvas-host">
    <Canvas dpr={[1, 2]} camera={{ position: [0, 13, 12], fov: 40, near: 0.1, far: 80 }}>
      <LabelLayer value={layer}>
        <FitCamera base={FORGE_CAMERA} />
      <color attach="background" args={["#0a0b12"]} />
      <fog attach="fog" args={["#0a0b12", 20, 40]} />
      <ambientLight intensity={1.2} color="#9aa3d8" />
      <directionalLight position={[5, 10, 6]} intensity={1.6} color="#d3dbff" />
      <mesh position={[0, -0.12, 0]}><boxGeometry args={[GRID.cols * S + 0.8, 0.2, GRID.rows * S + 0.8]} /><meshStandardMaterial color="#10121d" flatShading /></mesh>
      {cells.map((c) => (
        <mesh
          key={`${c.x},${c.z}`}
          position={[wx(c.x), 0, wz(c.z)]}
          onClick={(e) => { e.stopPropagation(); if (e.delta < 6) onCell(c.x, c.z); }}
          onPointerOver={() => { if (tool === "place") document.body.style.cursor = "copy"; }}
          onPointerOut={() => { document.body.style.cursor = ""; }}
        >
          <boxGeometry args={[S * 0.92, 0.06, S * 0.92]} />
          <meshStandardMaterial color="#232845" flatShading />
        </mesh>
      ))}
      <Edges design={design} report={report} />
      {design.nodes.map((n) => (
        <Block key={n.id} node={n} report={report} selected={linkFrom === n.id} tool={tool} onNode={onNode} />
      ))}
      <OrbitControls enablePan={false} minDistance={8} maxDistance={24} maxPolarAngle={Math.PI / 2.3} minPolarAngle={Math.PI / 5} target={[0, 0, 0]} />
      </LabelLayer>
    </Canvas>
    <div ref={layer} className="label-layer" />
    </div>
  );
}
