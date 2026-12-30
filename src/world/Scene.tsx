import { useMemo, useRef, type ReactNode } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Stars } from "@react-three/drei";
import * as THREE from "three";
import { projects, stations, type StationId } from "../content/site";
import { useSite } from "../store";
import { Label } from "./Label";
import Bloom from "./Bloom";
import { glow } from "./glow";
import { Building } from "./Buildings";
import { Anvil, Arcade, Desk, Reactor } from "./Stations";
import { BUILDING_HEIGHT } from "./buildingHeights";
import { ISLAND_RADIUS, PROJECT_RADIUS, STATION_ANGLE, STATION_RADIUS, projectAngle, projectPosition, stationPosition } from "./support";
import { THEME } from "../theme";

const AMBER = THEME.secondary;
const TEAL = THEME.primary;
const DANGER = "#ff5d73";

function Tag({ children, active, position }: { children: ReactNode; active?: boolean; position: [number, number, number] }) {
  return (
    <Label position={position} center distanceFactor={16} zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
      <div className={"world-tag" + (active ? " is-active" : "")}>{children}</div>
    </Label>
  );
}

function useInteractive(id: string, onSelect: () => void) {
  const hover = useSite((s) => s.hover);
  return {
    onPointerOver: (e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); hover(id); document.body.style.cursor = "pointer"; },
    onPointerOut: () => { hover(null); document.body.style.cursor = ""; },
    onClick: (e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); if (e.delta > 4) return; onSelect(); },
  };
}

/** Rotation that makes local +z face away from the island centre, toward the orbiting camera. */
const outward = (x: number, z: number) => -Math.atan2(z, x) + Math.PI / 2 + Math.PI;

/* ---------- Island ---------- */

function Path({ angle, from, to, color }: { angle: number; from: number; to: number; color: string }) {
  const a = (angle * Math.PI) / 180;
  const mid = (from + to) / 2;
  return (
    <group position={[Math.cos(a) * mid, 0.03, Math.sin(a) * mid]} rotation={[0, -a, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[to - from, 0.5]} /><meshStandardMaterial color="#20253f" /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}><planeGeometry args={[to - from, 0.05]} /><meshBasicMaterial color={glow(color, 1.4)} toneMapped={false} /></mesh>
    </group>
  );
}

function Island() {
  const rocks = useMemo(() => {
    // Rocky underside: a ring of jagged boulders hanging below the rim
    const list: { p: [number, number, number]; s: number; r: number }[] = [];
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      const r = ISLAND_RADIUS * (0.55 + ((i * 7) % 5) * 0.08);
      list.push({ p: [Math.cos(a) * r, -1.6 - ((i * 13) % 7) * 0.35, Math.sin(a) * r], s: 1.2 + ((i * 5) % 4) * 0.4, r: i });
    }
    return list;
  }, []);
  const count = projects.length;
  return (
    <group>
      <mesh position={[0, -0.45, 0]}><cylinderGeometry args={[ISLAND_RADIUS, ISLAND_RADIUS - 0.5, 0.9, 14]} /><meshStandardMaterial color="#23284a" flatShading roughness={0.95} /></mesh>
      <mesh position={[0, -0.02, 0]}><cylinderGeometry args={[ISLAND_RADIUS - 0.1, ISLAND_RADIUS - 0.1, 0.06, 14]} /><meshStandardMaterial color="#2b3158" flatShading roughness={0.9} /></mesh>
      <mesh position={[0, -4.2, 0]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[ISLAND_RADIUS - 0.4, 6.5, 14]} /><meshStandardMaterial color="#1b1f3a" flatShading roughness={1} /></mesh>
      {rocks.map((r, i) => (
        <mesh key={i} position={r.p} rotation={[r.r, r.r * 2, 0]} scale={r.s}><dodecahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#1e2240" flatShading /></mesh>
      ))}
      {/* Rim lights */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[ISLAND_RADIUS - 0.22, ISLAND_RADIUS - 0.12, 14]} />
        <meshBasicMaterial color={glow(AMBER, 1.6)} toneMapped={false} />
      </mesh>
      {/* Plaza */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}><circleGeometry args={[STATION_RADIUS + 1.4, 48]} /><meshStandardMaterial color="#262c50" /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}><ringGeometry args={[STATION_RADIUS + 1.36, STATION_RADIUS + 1.42, 96]} /><meshBasicMaterial color={glow(TEAL, 1.6)} toneMapped={false} /></mesh>
      {projects.map((_, i) => <Path key={i} angle={projectAngle(i, count)} from={STATION_RADIUS + 1.4} to={PROJECT_RADIUS - 1.2} color={projects[i].tint} />)}
    </group>
  );
}

/** The lighthouse at the centre of the island. */
function Beacon({ animate }: { animate: boolean }) {
  const ring = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    if (!animate) return;
    if (ring.current) ring.current.rotation.z += dt * 0.8;
  });
  return (
    <group>
      <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[1.1, 1.3, 0.5, 10]} /><meshStandardMaterial color="#2c335e" flatShading /></mesh>
      <mesh position={[0, 2.0, 0]}><cylinderGeometry args={[0.45, 0.8, 3.2, 10]} /><meshStandardMaterial color="#e7e3da" flatShading /></mesh>
      {[1.2, 2.2].map((y) => (
        <mesh key={y} position={[0, y, 0]}><cylinderGeometry args={[0.78 - y * 0.12, 0.8 - y * 0.12, 0.28, 10]} /><meshStandardMaterial color={DANGER} flatShading /></mesh>
      ))}
      <mesh position={[0, 3.75, 0]}><cylinderGeometry args={[0.55, 0.55, 0.3, 10]} /><meshStandardMaterial color="#2c335e" flatShading /></mesh>
      <mesh position={[0, 4.15, 0]}><cylinderGeometry args={[0.36, 0.36, 0.5, 10]} /><meshBasicMaterial color={glow(AMBER, 3.5)} toneMapped={false} /></mesh>
      <mesh position={[0, 4.6, 0]}><coneGeometry args={[0.5, 0.5, 10]} /><meshStandardMaterial color="#2c335e" flatShading /></mesh>
      <mesh ref={ring} position={[0, 4.15, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.75, 0.03, 6, 40]} /><meshBasicMaterial color={glow(TEAL, 2.5)} toneMapped={false} /></mesh>
      <pointLight position={[0, 4.2, 0]} color={AMBER} intensity={30} distance={12} />
    </group>
  );
}

/* ---------- Stations ---------- */

const STATION_MODELS: Record<StationId, (p: { animate: boolean }) => ReactNode> = {
  game: (p) => <Arcade {...p} />,
  chaos: (p) => <Reactor {...p} />,
  forge: (p) => <Anvil {...p} />,
  terminal: (p) => <Desk {...p} />,
};

function StationObject({ id, animate }: { id: StationId; animate: boolean }) {
  const open = useSite((s) => s.open);
  const hovered = useSite((s) => s.hovered === id);
  const bind = useInteractive(id, () => open(id));
  const info = stations.find((s) => s.id === id)!;
  const pos = stationPosition(id);
  const group = useRef<THREE.Group>(null);
  const target = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dt) => {
    if (!group.current) return;
    const s = hovered ? 1.1 : 1;
    group.current.scale.lerp(target.set(s, s, s), 1 - Math.exp(-dt * 10));
  });
  return (
    <group position={pos} rotation={[0, outward(pos[0], pos[2]), 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]}><ringGeometry args={[1.15, 1.25, 40]} /><meshBasicMaterial color={glow(hovered ? AMBER : "#7a83c4", hovered ? 2.4 : 1.1)} toneMapped={false} /></mesh>
      <group ref={group} {...bind}>
        {STATION_MODELS[id]({ animate })}
        <mesh position={[0, 1.1, 0]} visible={false}><boxGeometry args={[2.2, 2.6, 2.2]} /><meshBasicMaterial /></mesh>
      </group>
      <Tag position={[0, 3.0, 0]} active={hovered}>
        <span className="world-tag-kind">{info.kind}</span>
        {info.name}
      </Tag>
    </group>
  );
}

/* ---------- Projects ---------- */

function ProjectSite({ index, animate }: { index: number; animate: boolean }) {
  const project = projects[index];
  const select = useSite((s) => s.selectProject);
  const selected = useSite((s) => s.selectedProject === project.id);
  const hovered = useSite((s) => s.hovered === project.id);
  const bind = useInteractive(project.id, () => select(selected ? null : project.id));
  const pos = projectPosition(index, projects.length);
  const lit = selected || hovered;
  const h = BUILDING_HEIGHT[project.building];
  return (
    <group position={pos} rotation={[0, outward(pos[0], pos[2]), 0]}>
      <group {...bind}>
        <Building kind={project.building} tint={project.tint} lit={lit} animate={animate} />
        <mesh position={[0, h / 2, 0]} visible={false}><boxGeometry args={[2.2, h + 0.4, 2.2]} /><meshBasicMaterial /></mesh>
      </group>
      {lit && <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.2, 0]}><ringGeometry args={[1.4, 1.5, 40]} /><meshBasicMaterial color={glow(project.tint, 2.4)} toneMapped={false} /></mesh>}
      <Tag position={[0, h + 0.9, 0]} active={lit}>
        {project.flagship && <span className="world-tag-kind">Featured</span>}
        {project.name}
      </Tag>
    </group>
  );
}

/* ---------- Atmosphere ---------- */

/** Data packets running along the paths between the plaza and the projects. */
function Packets({ animate }: { animate: boolean }) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const count = projects.length * 2;
  const colors = useMemo(() => projects.flatMap((p) => [glow(p.tint, 3), glow(p.tint, 3)]), []);
  const painted = useRef(false);
  useFrame(({ clock }) => {
    const m = mesh.current;
    if (!m) return;
    const t = clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      const proj = Math.floor(i / 2);
      const f = animate ? (t * 0.16 + (i % 2) * 0.5 + proj * 0.13) % 1 : 0.5;
      const dir = i % 2 ? 1 : -1;
      const ff = dir > 0 ? f : 1 - f;
      const a = (projectAngle(proj, projects.length) * Math.PI) / 180;
      const r = STATION_RADIUS + 1.4 + ff * (PROJECT_RADIUS - 1.2 - STATION_RADIUS - 1.4);
      const off = dir * 0.12;
      dummy.position.set(Math.cos(a) * r - Math.sin(a) * off, 0.14, Math.sin(a) * r + Math.cos(a) * off);
      dummy.scale.setScalar(0.12 * Math.sin(f * Math.PI) + 0.02);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      if (!painted.current) m.setColorAt(i, colors[i]);
    }
    m.instanceMatrix.needsUpdate = true;
    if (!painted.current && m.instanceColor) { m.instanceColor.needsUpdate = true; painted.current = true; }
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, count]} frustumCulled={false}>
      <boxGeometry args={[1, 1, 1]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
  );
}

function Fireflies({ count, animate }: { count: number; animate: boolean }) {
  const ref = useRef<THREE.Points>(null);
  const { positions, seeds } = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const seeds = new Float32Array(count * 3);
    let s = 1337;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < count; i++) {
      const r = 2 + rnd() * 10;
      const a = rnd() * Math.PI * 2;
      positions.set([Math.cos(a) * r, 0.8 + rnd() * 5, Math.sin(a) * r], i * 3);
      seeds.set([rnd() * 6.28, rnd() * 6.28, 0.2 + rnd() * 0.5], i * 3);
    }
    return { positions, seeds };
  }, [count]);
  useFrame(({ clock }) => {
    if (!animate || !ref.current) return;
    const attr = ref.current.geometry.attributes.position as THREE.BufferAttribute;
    const t = clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      attr.setY(i, positions[i * 3 + 1] + Math.sin(t * seeds[i * 3 + 2] + seeds[i * 3]) * 0.4);
      attr.setX(i, positions[i * 3] + Math.cos(t * 0.3 + seeds[i * 3 + 1]) * 0.3);
    }
    attr.needsUpdate = true;
  });
  return (
    <points ref={ref}>
      <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions.slice(), 3]} /></bufferGeometry>
      <pointsMaterial color={glow(AMBER, 2.2)} size={0.09} transparent opacity={0.9} sizeAttenuation depthWrite={false} toneMapped={false} />
    </points>
  );
}

/** Soft cloud banks drifting under the island. */
function Clouds({ animate }: { animate: boolean }) {
  const group = useRef<THREE.Group>(null);
  const puffs = useMemo(() => {
    const list: { p: [number, number, number]; s: [number, number, number] }[] = [];
    let seed = 42;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 26; i++) {
      const a = rnd() * Math.PI * 2;
      const r = 9 + rnd() * 18;
      list.push({ p: [Math.cos(a) * r, -7 - rnd() * 5, Math.sin(a) * r], s: [3 + rnd() * 4, 0.9 + rnd() * 0.8, 2 + rnd() * 3] });
    }
    return list;
  }, []);
  useFrame((_, dt) => { if (group.current && animate) group.current.rotation.y += dt * 0.01; });
  return (
    <group ref={group}>
      {puffs.map((c, i) => (
        <mesh key={i} position={c.p} scale={c.s}>
          <icosahedronGeometry args={[1, 1]} />
          <meshStandardMaterial color="#3a3f73" transparent opacity={0.55} flatShading depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

function Moon() {
  return (
    <group position={[-30, 22, -38]}>
      <mesh><sphereGeometry args={[3.2, 32, 24]} /><meshBasicMaterial color={glow("#ffe7c2", 1.25)} toneMapped={false} /></mesh>
    </group>
  );
}

export default function Scene({ animate, lowPower }: { animate: boolean; lowPower: boolean }) {
  return (
    <>
      <color attach="background" args={[THEME.bg]} />
      <fog attach="fog" args={[THEME.bg, 34, 80]} />
      <hemisphereLight args={["#8d98e8", "#1a1030", 1.1]} />
      <directionalLight position={[-12, 16, -10]} intensity={1.2} color="#ffe3bd" />
      <directionalLight position={[10, 8, 12]} intensity={0.9} color="#9fb0ff" />
      <Stars radius={70} depth={30} count={lowPower ? 700 : 2200} factor={3.2} saturation={0} fade speed={animate ? 0.5 : 0} />
      <Moon />
      <Clouds animate={animate} />
      <Island />
      <Beacon animate={animate} />
      {(Object.keys(STATION_ANGLE) as StationId[]).map((id) => <StationObject key={id} id={id} animate={animate} />)}
      {projects.map((p, i) => <ProjectSite key={p.id} index={i} animate={animate} />)}
      <Packets animate={animate} />
      <Fireflies count={lowPower ? 40 : 110} animate={animate} />
      {!lowPower && <Bloom strength={0.6} radius={0.5} threshold={1.0} />}
    </>
  );
}
