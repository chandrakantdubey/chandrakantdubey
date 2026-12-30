import { useMemo, useRef, type ReactNode } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Stars } from "@react-three/drei";
import { Label } from "./Label";
import * as THREE from "three";
import { projects, stations, type StationId } from "../content/site";
import { useSite } from "../store";
import { projectPosition, stationPosition, PROJECT_RADIUS } from "./support";

const AMBER = "#ffb454";
const TEAL = "#3ddccb";
const DANGER = "#ff5d73";
const VIOLET = "#c792ff";

/* ---------- Shared pieces ---------- */

let glowTexture: THREE.Texture | null = null;
function getGlowTexture() {
  if (glowTexture) return glowTexture;
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.35, "rgba(255,255,255,0.35)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  glowTexture = new THREE.CanvasTexture(canvas);
  return glowTexture;
}

/** A soft additive halo. Cheap stand-in for bloom. */
function Glow({ position, color, size = 3, opacity = 0.5 }: { position: [number, number, number]; color: string; size?: number; opacity?: number }) {
  const map = useMemo(getGlowTexture, []);
  return (
    <sprite position={position} scale={[size, size, 1]}>
      <spriteMaterial map={map} color={color} transparent opacity={opacity} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </sprite>
  );
}

function Tag({ children, active, position }: { children: ReactNode; active?: boolean; position: [number, number, number] }) {
  return (
    <Label position={position} center distanceFactor={14} zIndexRange={[5, 0]} style={{ pointerEvents: "none" }}>
      <div className={"world-tag" + (active ? " is-active" : "")}>{children}</div>
    </Label>
  );
}

function useInteractive(id: string, onSelect: () => void) {
  const hover = useSite((s) => s.hover);
  return {
    onPointerOver: (e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation();
      hover(id);
      document.body.style.cursor = "pointer";
    },
    onPointerOut: () => {
      hover(null);
      document.body.style.cursor = "";
    },
    onClick: (e: ThreeEvent<MouseEvent>) => {
      e.stopPropagation();
      if (e.delta > 4) return; // that was a drag, not a click
      onSelect();
    },
  };
}

/* ---------- Island ---------- */

function Island({ animate }: { animate: boolean }) {
  const rock = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (animate && rock.current) rock.current.position.y = Math.sin(clock.elapsedTime * 0.5) * 0.12;
  });
  return (
    <group ref={rock}>
      <mesh position={[0, -0.35, 0]} receiveShadow>
        <cylinderGeometry args={[8.4, 8.0, 0.7, 10]} />
        <meshStandardMaterial color="#1c2036" flatShading roughness={0.9} />
      </mesh>
      <mesh position={[0, -0.02, 0]}>
        <cylinderGeometry args={[8.1, 8.1, 0.06, 10]} />
        <meshStandardMaterial color="#252a45" flatShading roughness={0.8} />
      </mesh>
      <mesh position={[0, -3.3, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[8.0, 5.2, 10]} />
        <meshStandardMaterial color="#161a2c" flatShading roughness={1} />
      </mesh>
      {/* Circuit rings */}
      {[2.7, 6.1].map((r) => (
        <mesh key={r} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
          <ringGeometry args={[r - 0.025, r + 0.025, 96]} />
          <meshBasicMaterial color={AMBER} transparent opacity={0.28} toneMapped={false} />
        </mesh>
      ))}
      {/* Spokes from the centre to each station and project */}
      {[...Object.keys(stationLayoutAngles)].map((key) => (
        <Spoke key={key} angle={stationLayoutAngles[key as StationId]} from={0.5} to={2.5} color={TEAL} />
      ))}
      {projects.map((_, i) => (
        <Spoke key={i} angle={i * 60 + 15} from={3.0} to={PROJECT_RADIUS - 0.8} color={AMBER} />
      ))}
      <Glow position={[0, 0.1, 0]} color={AMBER} size={5} opacity={0.18} />
    </group>
  );
}

const stationLayoutAngles: Record<StationId, number> = { blast: 45, chaos: 135, forge: 225, terminal: 315 };

function Spoke({ angle, from, to, color }: { angle: number; from: number; to: number; color: string }) {
  const a = (angle * Math.PI) / 180;
  const mid = (from + to) / 2;
  return (
    <mesh position={[Math.cos(a) * mid, 0.05, Math.sin(a) * mid]} rotation={[-Math.PI / 2, 0, -a]}>
      <planeGeometry args={[to - from, 0.05]} />
      <meshBasicMaterial color={color} transparent opacity={0.22} toneMapped={false} />
    </mesh>
  );
}

/* ---------- Stations ---------- */

function Blast({ animate }: { animate: boolean }) {
  const ring = useRef<THREE.Mesh>(null);
  const head = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (!animate) return;
    if (ring.current) ring.current.rotation.z += dt * 1.2;
    if (head.current) head.current.rotation.y += dt * 0.8;
  });
  return (
    <group>
      <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[0.7, 0.85, 0.5, 8]} /><meshStandardMaterial color="#1d2136" flatShading /></mesh>
      <mesh position={[0, 0.9, 0]}><cylinderGeometry args={[0.28, 0.4, 0.9, 6]} /><meshStandardMaterial color="#262b45" flatShading /></mesh>
      <group ref={head} position={[0, 1.5, 0]}>
        <mesh><boxGeometry args={[0.7, 0.35, 0.7]} /><meshStandardMaterial color="#2c3250" flatShading /></mesh>
        <mesh position={[0.55, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.07, 0.1, 0.8, 6]} /><meshStandardMaterial color={AMBER} emissive={AMBER} emissiveIntensity={1.4} toneMapped={false} /></mesh>
      </group>
      <mesh ref={ring} position={[0, 1.05, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.85, 0.03, 6, 32]} /><meshBasicMaterial color={AMBER} toneMapped={false} /></mesh>
      <Glow position={[0, 1.2, 0]} color={AMBER} size={3.2} opacity={0.35} />
      <pointLight position={[0, 1.6, 0]} color={AMBER} intensity={6} distance={6} />
    </group>
  );
}

function Chaos({ animate }: { animate: boolean }) {
  const core = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.Mesh>(null);
  useFrame(({ clock }, dt) => {
    if (!animate) return;
    if (core.current) { core.current.rotation.y += dt * 0.9; core.current.rotation.x += dt * 0.5; }
    if (halo.current) halo.current.rotation.z -= dt * 1.5;
    if (core.current) core.current.position.y = 1.35 + Math.sin(clock.elapsedTime * 1.6) * 0.1;
  });
  return (
    <group>
      <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.8, 0.95, 0.4, 6]} /><meshStandardMaterial color="#1d2136" flatShading /></mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[Math.cos((i * 2 * Math.PI) / 3) * 0.6, 0.75, Math.sin((i * 2 * Math.PI) / 3) * 0.6]} rotation={[0, 0, 0.15]}>
          <boxGeometry args={[0.1, 1.0, 0.1]} /><meshStandardMaterial color="#2c3250" flatShading />
        </mesh>
      ))}
      <mesh ref={core} position={[0, 1.35, 0]}>
        <octahedronGeometry args={[0.45, 0]} />
        <meshStandardMaterial color={DANGER} emissive={DANGER} emissiveIntensity={1.6} flatShading toneMapped={false} />
      </mesh>
      <mesh ref={halo} position={[0, 1.35, 0]} rotation={[Math.PI / 2.4, 0, 0]}><torusGeometry args={[0.8, 0.025, 6, 40]} /><meshBasicMaterial color={TEAL} toneMapped={false} /></mesh>
      <Glow position={[0, 1.35, 0]} color={DANGER} size={3.2} opacity={0.4} />
      <pointLight position={[0, 1.5, 0]} color={DANGER} intensity={6} distance={6} />
    </group>
  );
}

function Forge({ animate }: { animate: boolean }) {
  const fire = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (animate && fire.current) fire.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 7) * 0.06);
  });
  return (
    <group>
      <mesh position={[0, 0.35, 0]}><boxGeometry args={[1.5, 0.7, 1.0]} /><meshStandardMaterial color="#1d2136" flatShading /></mesh>
      <mesh position={[0.35, 0.95, 0]}><boxGeometry args={[0.9, 0.3, 0.5]} /><meshStandardMaterial color="#2c3250" flatShading /></mesh>
      <mesh position={[0.35, 1.2, 0]}><boxGeometry args={[0.45, 0.22, 0.4]} /><meshStandardMaterial color="#353c5e" flatShading /></mesh>
      <mesh ref={fire} position={[-0.4, 0.78, 0]}><boxGeometry args={[0.4, 0.2, 0.7]} /><meshStandardMaterial color="#ff8f3d" emissive="#ff7a1a" emissiveIntensity={2.2} toneMapped={false} /></mesh>
      <mesh position={[-0.45, 1.3, -0.3]}><boxGeometry args={[0.25, 1.1, 0.25]} /><meshStandardMaterial color="#262b45" flatShading /></mesh>
      <Glow position={[-0.4, 0.9, 0]} color="#ff8f3d" size={3} opacity={0.5} />
      <pointLight position={[-0.4, 1.0, 0.2]} color="#ff8f3d" intensity={7} distance={6} />
    </group>
  );
}

function Terminal({ animate }: { animate: boolean }) {
  const cursor = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (animate && cursor.current) cursor.current.visible = Math.floor(clock.elapsedTime * 2) % 2 === 0;
  });
  return (
    <group>
      <mesh position={[0, 0.4, 0]}><boxGeometry args={[1.7, 0.1, 0.9]} /><meshStandardMaterial color="#2c3250" flatShading /></mesh>
      {[[-0.75, -0.35], [0.75, -0.35], [-0.75, 0.35], [0.75, 0.35]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.2, z]}><boxGeometry args={[0.08, 0.4, 0.08]} /><meshStandardMaterial color="#1d2136" flatShading /></mesh>
      ))}
      <group position={[0, 0.95, -0.15]} rotation={[-0.12, 0, 0]}>
        <mesh><boxGeometry args={[1.15, 0.8, 0.1]} /><meshStandardMaterial color="#1d2136" flatShading /></mesh>
        <mesh position={[0, 0, 0.056]}><planeGeometry args={[1.0, 0.65]} /><meshBasicMaterial color="#0c2a26" toneMapped={false} /></mesh>
        {[0.2, 0.08, -0.04].map((y, i) => (
          <mesh key={i} position={[-0.2 + i * 0.05, y, 0.06]}><planeGeometry args={[0.45 - i * 0.08, 0.04]} /><meshBasicMaterial color={TEAL} toneMapped={false} /></mesh>
        ))}
        <mesh ref={cursor} position={[-0.38, -0.17, 0.06]}><planeGeometry args={[0.07, 0.07]} /><meshBasicMaterial color={AMBER} toneMapped={false} /></mesh>
      </group>
      <mesh position={[0, 0.48, 0.25]}><boxGeometry args={[0.8, 0.04, 0.25]} /><meshStandardMaterial color="#353c5e" flatShading /></mesh>
      <Glow position={[0, 1.0, 0.2]} color={TEAL} size={2.8} opacity={0.35} />
      <pointLight position={[0, 1.1, 0.8]} color={TEAL} intensity={5} distance={5} />
    </group>
  );
}

const STATION_MODELS: Record<StationId, (p: { animate: boolean }) => ReactNode> = {
  blast: (p) => <Blast {...p} />,
  chaos: (p) => <Chaos {...p} />,
  forge: (p) => <Forge {...p} />,
  terminal: (p) => <Terminal {...p} />,
};

function StationObject({ id, animate }: { id: StationId; animate: boolean }) {
  const open = useSite((s) => s.open);
  const hovered = useSite((s) => s.hovered === id);
  const bind = useInteractive(id, () => open(id));
  const info = stations.find((s) => s.id === id)!;
  const pos = stationPosition(id);
  const group = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (!group.current) return;
    const target = hovered ? 1.08 : 1;
    group.current.scale.lerp(new THREE.Vector3(target, target, target), 1 - Math.exp(-dt * 10));
  });
  return (
    <group position={pos} rotation={[0, -Math.atan2(pos[2], pos[0]) + Math.PI / 2, 0]}>
      <group ref={group} {...bind}>
        {STATION_MODELS[id]({ animate })}
        {/* Invisible hit volume so thin geometry is easy to click */}
        <mesh position={[0, 0.9, 0]} visible={false}><boxGeometry args={[2, 2.2, 2]} /><meshBasicMaterial /></mesh>
      </group>
      <Tag position={[0, 2.5, 0]} active={hovered}>
        <span className="world-tag-kind">{info.kind}</span>
        {info.name}
      </Tag>
    </group>
  );
}

/* ---------- Projects ---------- */

const HEIGHTS = [2.6, 2.0, 3.0, 2.3, 2.7, 2.1];

function Building({ index, animate }: { index: number; animate: boolean }) {
  const project = projects[index];
  const select = useSite((s) => s.selectProject);
  const selected = useSite((s) => s.selectedProject === project.id);
  const hovered = useSite((s) => s.hovered === project.id);
  const bind = useInteractive(project.id, () => select(selected ? null : project.id));
  const pos = projectPosition(index);
  const h = HEIGHTS[index % HEIGHTS.length];
  const lit = selected || hovered;
  const mat = useRef<THREE.MeshStandardMaterial>(null);
  useFrame((_, dt) => {
    if (!mat.current) return;
    const target = lit ? 1.8 : animate ? 0.9 : 0.9;
    mat.current.emissiveIntensity += (target - mat.current.emissiveIntensity) * (1 - Math.exp(-dt * 8));
  });
  return (
    <group position={pos} rotation={[0, -Math.atan2(pos[2], pos[0]) + Math.PI / 2, 0]}>
      <group {...bind}>
        <mesh position={[0, h / 2, 0]}>
          <boxGeometry args={[1.5, h, 1.2]} />
          <meshStandardMaterial color="#262b47" flatShading roughness={0.7} />
        </mesh>
        <mesh position={[0, h + 0.12, 0]}><boxGeometry args={[1.62, 0.24, 1.32]} /><meshStandardMaterial color="#232845" flatShading /></mesh>
        {/* Windows facing the centre of the island */}
        {Array.from({ length: Math.floor(h / 0.55) }, (_, i) => (
          <mesh key={i} position={[0, 0.45 + i * 0.55, -0.605]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[1.15, 0.18]} />
            <meshStandardMaterial ref={i === 0 ? mat : undefined} color={project.tint} emissive={project.tint} emissiveIntensity={0.9} toneMapped={false} />
          </mesh>
        ))}
        {/* Outer-facing windows so the building reads from every angle */}
        {Array.from({ length: Math.floor(h / 0.55) }, (_, i) => (
          <mesh key={"o" + i} position={[0, 0.45 + i * 0.55, 0.605]}>
            <planeGeometry args={[1.15, 0.1]} />
            <meshBasicMaterial color={project.tint} transparent opacity={0.55} toneMapped={false} />
          </mesh>
        ))}
        {/* Antenna */}
        <mesh position={[0.45, h + 0.6, 0]}><cylinderGeometry args={[0.02, 0.03, 0.8, 5]} /><meshStandardMaterial color="#353c5e" /></mesh>
        <mesh position={[0.45, h + 1.0, 0]}><sphereGeometry args={[0.06, 8, 8]} /><meshBasicMaterial color={project.tint} toneMapped={false} /></mesh>
      </group>
      <Glow position={[0, h * 0.6, -0.9]} color={project.tint} size={lit ? 4.2 : 2.6} opacity={lit ? 0.45 : 0.2} />
      <Tag position={[0, h + 1.5, 0]} active={lit}>
        <span className="world-tag-kind">{String(index + 1).padStart(2, "0")}</span>
        {project.name}
      </Tag>
    </group>
  );
}

/* ---------- Atmosphere ---------- */

/** Little packets of data running between the projects and the centre. */
function Packets({ animate }: { animate: boolean }) {
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const count = projects.length * 2;
  useFrame(({ clock }) => {
    if (!animate) return;
    for (let i = 0; i < count; i++) {
      const m = refs.current[i];
      if (!m) continue;
      const proj = i % projects.length;
      const t = (clock.elapsedTime * 0.18 + i * 0.37) % 1;
      const angle = ((proj * 60 + 15) * Math.PI) / 180;
      const r = PROJECT_RADIUS - 0.8 - t * (PROJECT_RADIUS - 0.8 - 3.0);
      m.position.set(Math.cos(angle) * r, 0.12, Math.sin(angle) * r);
      m.scale.setScalar(Math.sin(t * Math.PI) * 1 + 0.05);
    }
  });
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <mesh key={i} ref={(el) => { refs.current[i] = el; }} position={[0, 0.12, 0]}>
          <boxGeometry args={[0.14, 0.14, 0.14]} />
          <meshBasicMaterial color={projects[i % projects.length].tint} toneMapped={false} />
        </mesh>
      ))}
    </>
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
      const r = 3 + rnd() * 7;
      const a = rnd() * Math.PI * 2;
      positions.set([Math.cos(a) * r, 0.6 + rnd() * 4.5, Math.sin(a) * r], i * 3);
      seeds.set([rnd() * 6.28, rnd() * 6.28, 0.2 + rnd() * 0.5], i * 3);
    }
    return { positions, seeds };
  }, [count]);
  useFrame(({ clock }) => {
    if (!animate || !ref.current) return;
    const attr = ref.current.geometry.attributes.position as THREE.BufferAttribute;
    const t = clock.elapsedTime;
    for (let i = 0; i < count; i++) {
      attr.setY(i, positions[i * 3 + 1] + Math.sin(t * seeds[i * 3 + 2] + seeds[i * 3]) * 0.35);
      attr.setX(i, positions[i * 3] + Math.cos(t * 0.3 + seeds[i * 3 + 1]) * 0.25);
    }
    attr.needsUpdate = true;
  });
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions.slice(), 3]} />
      </bufferGeometry>
      <pointsMaterial color={AMBER} size={0.07} transparent opacity={0.85} sizeAttenuation depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </points>
  );
}

function Rocks() {
  const rocks: [number, number, number, number][] = [[-11, -2.5, 4, 0.7], [10, -3.5, -6, 0.5], [-7, -4, -10, 0.6], [12, -1.5, 5, 0.4], [3, -5, 11, 0.55]];
  return (
    <>
      {rocks.map(([x, y, z, s], i) => (
        <mesh key={i} position={[x, y, z]} rotation={[i, i * 2, 0]} scale={s}>
          <dodecahedronGeometry args={[1.2, 0]} />
          <meshStandardMaterial color="#141725" flatShading />
        </mesh>
      ))}
    </>
  );
}

export default function Scene({ animate, lowPower }: { animate: boolean; lowPower: boolean }) {
  return (
    <>
      <color attach="background" args={["#0a0b12"]} />
      <fog attach="fog" args={["#0a0b12", 30, 62]} />
      <ambientLight intensity={1.15} color="#9aa3d8" />
      <directionalLight position={[8, 12, 6]} intensity={1.7} color="#cfd8ff" />
      <directionalLight position={[-9, 5, -8]} intensity={0.8} color={VIOLET} />
      <Stars radius={60} depth={30} count={lowPower ? 600 : 1800} factor={3} saturation={0} fade speed={animate ? 0.6 : 0} />
      <Island animate={animate} />
      <Rocks />
      {(["blast", "chaos", "forge", "terminal"] as StationId[]).map((id) => (
        <StationObject key={id} id={id} animate={animate} />
      ))}
      {projects.map((p, i) => (
        <Building key={p.id} index={i} animate={animate} />
      ))}
      <Packets animate={animate} />
      <Fireflies count={lowPower ? 30 : 80} animate={animate} />
    </>
  );
}
