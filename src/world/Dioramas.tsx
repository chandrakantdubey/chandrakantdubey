import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Line, RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { THEME } from "../theme";
import { glow } from "./glow";
import Islet from "./Islet";
import { Charger, Phone, Planet, Radar, Target } from "./Buildings";
import { Anvil, Arcade, Desk, Reactor } from "./Stations";

export type DioramaId = "everest-qnx" | "loomix" | "mercury" | "blast-radius" | "skybreak" | "play" | "contact";

interface Props { animate: boolean }

/* ---------- EVerest on QNX: a depot charging under a site limit ---------- */
function Depot({ animate }: Props) {
  const tint = "#5aa8ff";
  const bars = useRef<(THREE.Mesh | null)[]>([]);
  const vans = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    const t = animate ? clock.elapsedTime : 2;
    // Site draw stays under the limit line even when the grid drops (the DepotReady promise).
    const limit = Math.sin(t * 0.5) > 0.3 ? 0.55 : 1;
    bars.current.forEach((b, i) => {
      if (!b) return;
      const h = Math.min(limit, 0.35 + 0.6 * Math.abs(Math.sin(t * 0.9 + i * 0.7))) * 1.6;
      b.scale.y = Math.max(0.05, h);
      b.position.y = 1.6 + h / 2;
    });
    vans.current.forEach((v, i) => {
      if (!v) return;
      const f = (t * (0.12 + i * 0.05) + i * 0.3) % 1;
      v.scale.x = Math.max(0.05, f);
      v.position.x = -0.34 + 0.34 * f;
    });
  });
  return (
    <Islet radius={3.4} tint={tint}>
      <group position={[0, 0, 0.3]}><Charger tint={tint} lit={false} animate={animate} /></group>
      {[-2.0, 2.0].map((x, i) => (
        <group key={x} position={[x, 0, 0.9]} rotation={[0, i ? -0.4 : 0.4, 0]}>
          <mesh position={[0, 0.4, 0]}><boxGeometry args={[0.95, 0.5, 0.55]} /><meshStandardMaterial color="#e3e8f8" flatShading /></mesh>
          <mesh position={[0.3, 0.56, 0]}><boxGeometry args={[0.34, 0.26, 0.56]} /><meshStandardMaterial color="#9aa7d6" flatShading /></mesh>
          <group position={[0, 0.85, 0]}>
            <mesh ref={(el) => { vans.current[i] = el; }}><boxGeometry args={[0.68, 0.06, 0.06]} /><meshBasicMaterial color={glow(THEME.ok, 2.6)} toneMapped={false} /></mesh>
          </group>
        </group>
      ))}
      {/* Site power chart floating behind the depot */}
      <group position={[0, 0, -1.9]}>
        {Array.from({ length: 7 }, (_, i) => (
          <mesh key={i} ref={(el) => { bars.current[i] = el; }} position={[-1.5 + i * 0.5, 2, 0]}>
            <boxGeometry args={[0.3, 1, 0.12]} />
            <meshBasicMaterial color={glow(tint, 1.8)} toneMapped={false} transparent opacity={0.9} />
          </mesh>
        ))}
        <mesh position={[0, 2.5, 0.07]}><boxGeometry args={[3.7, 0.03, 0.03]} /><meshBasicMaterial color={glow(THEME.warn, 2.4)} toneMapped={false} /></mesh>
        <mesh position={[0, 1.58, 0]}><boxGeometry args={[3.8, 0.04, 0.2]} /><meshStandardMaterial color="#2a3060" /></mesh>
      </group>
      {/* Power line from a pylon */}
      <group position={[-2.6, 0, -0.9]}>
        <mesh position={[0, 1.2, 0]}><cylinderGeometry args={[0.05, 0.12, 2.4, 4]} /><meshStandardMaterial color="#5b6399" /></mesh>
        <mesh position={[0, 2.3, 0]}><boxGeometry args={[0.8, 0.06, 0.06]} /><meshStandardMaterial color="#5b6399" /></mesh>
      </group>
      <Line points={[[-2.6, 2.3, -0.9], [-1.2, 1.9, -0.2], [-0.4, 1.8, 0.3]]} color={tint} lineWidth={1.2} transparent opacity={0.6} />
    </Islet>
  );
}

/* ---------- Loomix: a phone speaking, ringed by a live voice meter ---------- */
function Voice({ animate }: Props) {
  const tint = "#38e8ff";
  const bars = useRef<(THREE.Mesh | null)[]>([]);
  const bubbles = useRef<THREE.Group>(null);
  const N = 28;
  useFrame(({ clock }, dt) => {
    const t = animate ? clock.elapsedTime : 1;
    bars.current.forEach((b, i) => {
      if (!b) return;
      const h = 0.15 + Math.abs(Math.sin(t * 3 + i * 0.6) * Math.sin(t * 1.3 + i * 0.25)) * 1.1;
      b.scale.y = h;
      b.position.y = 0.05 + h / 2;
    });
    if (bubbles.current && animate) bubbles.current.rotation.y += dt * 0.35;
  });
  return (
    <Islet radius={3.3} tint={tint}>
      <group scale={1.15}><Phone tint={tint} lit animate={animate} /></group>
      {Array.from({ length: N }, (_, i) => {
        const a = (i / N) * Math.PI * 2;
        return (
          <mesh key={i} ref={(el) => { bars.current[i] = el; }} position={[Math.cos(a) * 2.5, 0.3, Math.sin(a) * 2.5]} rotation={[0, -a, 0]}>
            <boxGeometry args={[0.12, 1, 0.12]} />
            <meshBasicMaterial color={glow(i % 3 ? tint : THEME.secondary, 2)} toneMapped={false} />
          </mesh>
        );
      })}
      <group ref={bubbles} position={[0, 3.4, 0]}>
        {[0, 1, 2].map((i) => {
          const a = (i / 3) * Math.PI * 2;
          return (
            <group key={i} position={[Math.cos(a) * 1.7, Math.sin(i * 2) * 0.3, Math.sin(a) * 1.7]}>
              <RoundedBox args={[0.9, 0.42, 0.12]} radius={0.12} smoothness={3}>
                <meshStandardMaterial color={i === 1 ? "#1d2a5c" : "#e8f6ff"} emissive={i === 1 ? THEME.secondary : tint} emissiveIntensity={0.35} />
              </RoundedBox>
              {[0, 1, 2].map((d) => (
                <mesh key={d} position={[-0.2 + d * 0.2, 0, 0.07]}><sphereGeometry args={[0.045, 8, 6]} /><meshBasicMaterial color={i === 1 ? glow("#ffffff", 1.5) : "#0a1430"} /></mesh>
              ))}
            </group>
          );
        })}
      </group>
    </Islet>
  );
}

/* ---------- Mercury: the planet, on-device ---------- */
function OnDevice({ animate }: Props) {
  const tint = "#b9c6ff";
  const sparks = useRef<THREE.Points>(null);
  const positions = useMemo(() => {
    const arr = new Float32Array(90 * 3);
    let s = 7;
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 90; i++) {
      const a = rnd() * Math.PI * 2, r = 0.9 + rnd() * 1.6;
      arr.set([Math.cos(a) * r, 1.4 + rnd() * 2.6, Math.sin(a) * r], i * 3);
    }
    return arr;
  }, []);
  useFrame((_, dt) => { if (sparks.current && animate) sparks.current.rotation.y -= dt * 0.25; });
  return (
    <Islet radius={3.1} tint={tint}>
      <group scale={1.35}><Planet tint={tint} lit animate={animate} /></group>
      <points ref={sparks}>
        <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions, 3]} /></bufferGeometry>
        <pointsMaterial color={glow(tint, 2)} size={0.06} sizeAttenuation transparent opacity={0.9} depthWrite={false} toneMapped={false} />
      </points>
      {/* "No cloud" sign: a little crossed-out cloud */}
      <group position={[2.0, 0.6, 0.8]}>
        {[[-0.2, 0, 0.22], [0.12, 0.08, 0.28], [0.36, -0.02, 0.18]].map(([x, y, r], i) => (
          <mesh key={i} position={[x, y, 0]}><sphereGeometry args={[r, 12, 10]} /><meshStandardMaterial color="#c9d2f0" flatShading /></mesh>
        ))}
        <mesh rotation={[0, 0, 0.7]} position={[0.08, 0.02, 0.3]}><boxGeometry args={[0.9, 0.06, 0.06]} /><meshBasicMaterial color={glow(THEME.danger, 2.4)} toneMapped={false} /></mesh>
      </group>
    </Islet>
  );
}

/* ---------- Blast Radius: a dependency graph with one bad path ---------- */
function Graph({ animate }: Props) {
  const tint = "#ff5fa2";
  const nodes: [number, number, number][] = useMemo(() => [[-2.1, 0.35, 1.2], [-2.3, 0.35, -0.8], [-0.9, 0.35, 1.8], [0.9, 0.35, 1.9], [2.2, 0.35, 0.6], [2.0, 0.35, -1.3], [0.2, 0.35, -2.0]], []);
  const path = useMemo(() => [0, 2, 3, 4], []);
  const pulse = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!pulse.current) return;
    const t = animate ? (clock.elapsedTime * 0.35) % 1 : 0.5;
    const seg = Math.min(path.length - 2, Math.floor(t * (path.length - 1)));
    const f = t * (path.length - 1) - seg;
    const a = nodes[path[seg]], b = nodes[path[seg + 1]];
    pulse.current.position.set(a[0] + (b[0] - a[0]) * f, 0.5, a[2] + (b[2] - a[2]) * f);
  });
  const edges: [number, number][] = [[0, 2], [2, 3], [3, 4], [1, 6], [6, 5], [5, 4], [1, 0], [3, 6]];
  return (
    <Islet radius={3.4} tint={tint}>
      <group scale={0.95}><Radar tint={tint} lit animate={animate} /></group>
      {edges.map(([a, b], i) => {
        const hot = path.includes(a) && path.includes(b) && Math.abs(path.indexOf(a) - path.indexOf(b)) === 1;
        return <Line key={i} points={[nodes[a], nodes[b]]} color={hot ? tint : "#5b6399"} lineWidth={hot ? 2.4 : 1.2} transparent opacity={0.9} />;
      })}
      {nodes.map((n, i) => (
        <mesh key={i} position={n}>
          <icosahedronGeometry args={[i === 4 ? 0.28 : 0.2, 0]} />
          <meshBasicMaterial color={glow(i === 4 ? THEME.danger : path.includes(i) ? tint : "#8d97d6", i === 4 ? 3 : 1.8)} toneMapped={false} />
        </mesh>
      ))}
      <mesh ref={pulse}><sphereGeometry args={[0.12, 10, 8]} /><meshBasicMaterial color={glow("#ffffff", 3)} toneMapped={false} /></mesh>
    </Islet>
  );
}

/* ---------- Skybreak: a reticle hunting orbs ---------- */
function AimLab({ animate }: Props) {
  const tint = "#8b7bff";
  const reticle = useRef<THREE.Group>(null);
  const orbs = useRef<(THREE.Mesh | null)[]>([]);
  const spots: [number, number, number][] = useMemo(() => [[-1.6, 2.3, 1.0], [1.5, 2.8, 0.6], [0.2, 3.4, 1.4], [-0.9, 1.6, 1.8], [1.9, 1.7, 1.5]], []);
  useFrame(({ clock }, dt) => {
    const t = animate ? clock.elapsedTime : 0;
    const i = Math.floor(t / 0.9) % spots.length;
    const f = (t / 0.9) % 1;
    const target = spots[i];
    if (reticle.current) {
      reticle.current.position.lerp(new THREE.Vector3(...target), 1 - Math.exp(-dt * 9));
      reticle.current.rotation.z += dt * 2;
    }
    orbs.current.forEach((o, k) => {
      if (!o) return;
      const popping = k === i && f > 0.6;
      o.scale.setScalar(popping ? Math.max(0.01, 1 - (f - 0.6) * 2.5) * 1.6 : k === i ? 1 : 0.85 + Math.sin(t * 3 + k) * 0.1);
    });
  });
  return (
    <Islet radius={3.1} tint={tint}>
      <group scale={1.1} rotation={[0, Math.PI + 0.7, 0]}><Target tint={tint} lit animate={animate} /></group>
      {spots.map((p, k) => (
        <mesh key={k} ref={(el) => { orbs.current[k] = el; }} position={p}>
          <sphereGeometry args={[0.18, 16, 12]} /><meshBasicMaterial color={glow(k % 2 ? THEME.hot : THEME.primary, 2.4)} toneMapped={false} />
        </mesh>
      ))}
      <group ref={reticle} position={spots[0]}>
        <mesh><torusGeometry args={[0.36, 0.025, 6, 32]} /><meshBasicMaterial color={glow("#ffffff", 2.4)} toneMapped={false} /></mesh>
        {[0, 1, 2, 3].map((q) => (
          <mesh key={q} rotation={[0, 0, (q * Math.PI) / 2]} position={[Math.cos((q * Math.PI) / 2) * 0.5, Math.sin((q * Math.PI) / 2) * 0.5, 0]}>
            <boxGeometry args={[0.18, 0.03, 0.03]} /><meshBasicMaterial color={glow("#ffffff", 2.4)} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </Islet>
  );
}

/* ---------- Play: all four stations on one islet ---------- */
function Plaza({ animate }: Props) {
  const spots: [number, number, number, number][] = [[-1.6, 0, 1.2, 0.5], [1.6, 0, 1.2, -0.5], [-1.6, 0, -1.3, 2.6], [1.6, 0, -1.3, -2.6]];
  return (
    <Islet radius={3.6} tint={THEME.secondary}>
      {spots.map(([x, y, z, r], i) => (
        <group key={i} position={[x, y, z]} rotation={[0, r, 0]} scale={0.95}>
          {i === 0 ? <Arcade animate={animate} /> : i === 1 ? <Reactor animate={animate} /> : i === 2 ? <Anvil animate={animate} /> : <Desk animate={animate} />}
        </group>
      ))}
    </Islet>
  );
}

/* ---------- Contact: a lighthouse sending paper planes ---------- */
function Signal({ animate }: Props) {
  const planes = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const planeGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0.4, -0.3, 0, -0.3, 0, 0.06, -0.15, 0, 0, 0.4, 0, 0.06, -0.15, 0.3, 0, -0.3], 3));
    g.computeVertexNormals();
    return g;
  }, []);
  useFrame(({ clock }, dt) => {
    if (!animate) return;
    if (planes.current) planes.current.rotation.y += dt * 0.5;
    if (ring.current) {
      const f = (clock.elapsedTime * 0.5) % 1;
      ring.current.scale.setScalar(0.5 + f * 3);
      (ring.current.material as THREE.MeshBasicMaterial).opacity = 1 - f;
    }
  });
  return (
    <Islet radius={3} tint={THEME.primary}>
      <mesh position={[0, 0.25, 0]}><cylinderGeometry args={[0.9, 1.1, 0.5, 10]} /><meshStandardMaterial color="#2c335e" flatShading /></mesh>
      <mesh position={[0, 1.9, 0]}><cylinderGeometry args={[0.38, 0.68, 2.9, 10]} /><meshStandardMaterial color="#e7ecf8" flatShading /></mesh>
      {[1.1, 2.0].map((y) => <mesh key={y} position={[0, y, 0]}><cylinderGeometry args={[0.66 - y * 0.1, 0.68 - y * 0.1, 0.24, 10]} /><meshStandardMaterial color={THEME.secondary} flatShading /></mesh>)}
      <mesh position={[0, 3.45, 0]}><cylinderGeometry args={[0.48, 0.48, 0.25, 10]} /><meshStandardMaterial color="#2c335e" flatShading /></mesh>
      <mesh position={[0, 3.8, 0]}><cylinderGeometry args={[0.3, 0.3, 0.45, 10]} /><meshBasicMaterial color={glow(THEME.primary, 3.4)} toneMapped={false} /></mesh>
      <mesh position={[0, 4.2, 0]}><coneGeometry args={[0.42, 0.42, 10]} /><meshStandardMaterial color="#2c335e" flatShading /></mesh>
      <mesh ref={ring} position={[0, 3.8, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.9, 1, 48]} /><meshBasicMaterial color={glow(THEME.primary, 2.4)} transparent depthWrite={false} toneMapped={false} /></mesh>
      <group ref={planes} position={[0, 3.2, 0]}>
        {[0, 1, 2].map((i) => {
          const a = (i / 3) * Math.PI * 2;
          return (
            <mesh key={i} geometry={planeGeo} position={[Math.cos(a) * 2.1, Math.sin(i * 2.2) * 0.4, Math.sin(a) * 2.1]} rotation={[0, -a, 0.2]}>
              <meshStandardMaterial color="#f3f6ff" side={THREE.DoubleSide} flatShading emissive={THEME.primary} emissiveIntensity={0.15} />
            </mesh>
          );
        })}
      </group>
      <pointLight position={[0, 3.8, 0]} color={THEME.primary} intensity={18} distance={9} />
    </Islet>
  );
}

export function DioramaScene({ id, animate }: { id: DioramaId; animate: boolean }) {
  switch (id) {
    case "everest-qnx": return <Depot animate={animate} />;
    case "loomix": return <Voice animate={animate} />;
    case "mercury": return <OnDevice animate={animate} />;
    case "blast-radius": return <Graph animate={animate} />;
    case "skybreak": return <AimLab animate={animate} />;
    case "play": return <Plaza animate={animate} />;
    case "contact": return <Signal animate={animate} />;
  }
}
