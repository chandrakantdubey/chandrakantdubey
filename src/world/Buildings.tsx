import { useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { BuildingKind } from "../content/site";
import { glow } from "./glow";

/** Each project gets a small piece of architecture that says what it does. Footprint is about 2 x 2. */

interface P { tint: string; lit: boolean; animate: boolean }

const BODY = "#1d2240";
const BODY_2 = "#272d52";
const TRIM = "#363e6e";

function Base({ children }: { children?: ReactNode }) {
  return (
    <>
      <mesh position={[0, 0.08, 0]}>
        <cylinderGeometry args={[1.25, 1.35, 0.16, 8]} />
        <meshStandardMaterial color="#161a30" flatShading />
      </mesh>
      {children}
    </>
  );
}

function Windows({ rows, width, y0, z, tint, k }: { rows: number; width: number; y0: number; z: number; tint: string; k: number }) {
  return (
    <>
      {Array.from({ length: rows }, (_, i) => (
        <mesh key={i} position={[0, y0 + i * 0.42, z]}>
          <planeGeometry args={[width, 0.14]} />
          <meshBasicMaterial color={glow(tint, k * (0.75 + ((i * 37) % 5) * 0.08))} toneMapped={false} />
        </mesh>
      ))}
    </>
  );
}

/** Project Reanimate: a lab with a Tesla coil that crackles. */
export function Lab({ tint, lit, animate }: P) {
  const arcs = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!arcs.current || !animate) return;
    const t = clock.elapsedTime;
    arcs.current.children.forEach((c, i) => {
      c.visible = Math.sin(t * 23 + i * 7.3) > 0.2;
      c.rotation.y = t * 3 + i * 2;
    });
  });
  const k = lit ? 3 : 1.8;
  return (
    <Base>
      <mesh position={[0, 0.95, 0]}><boxGeometry args={[1.8, 1.6, 1.3]} /><meshStandardMaterial color={BODY} flatShading /></mesh>
      <mesh position={[0, 1.85, 0]}><boxGeometry args={[1.95, 0.2, 1.45]} /><meshStandardMaterial color={BODY_2} flatShading /></mesh>
      <group rotation={[0, Math.PI, 0]}><Windows rows={3} width={1.4} y0={0.5} z={0.66} tint={tint} k={k} /></group>
      <mesh position={[0.4, 2.5, 0]}><cylinderGeometry args={[0.06, 0.16, 1.2, 6]} /><meshStandardMaterial color={TRIM} /></mesh>
      <mesh position={[0.4, 3.2, 0]}><torusGeometry args={[0.28, 0.08, 8, 20]} /><meshStandardMaterial color="#8c93c4" metalness={0.7} roughness={0.3} /></mesh>
      <mesh position={[0.4, 3.2, 0]}><sphereGeometry args={[0.13, 10, 8]} /><meshBasicMaterial color={glow(tint, 4)} toneMapped={false} /></mesh>
      <group ref={arcs} position={[0.4, 3.2, 0]}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} rotation={[0.6 * i, 0, 0.9]}>
            <torusGeometry args={[0.55 + i * 0.12, 0.012, 3, 12, 1.4]} />
            <meshBasicMaterial color={glow("#d8ffe0", 4)} toneMapped={false} />
          </mesh>
        ))}
      </group>
      <pointLight position={[0.4, 3.2, 0]} color={tint} intensity={lit ? 10 : 5} distance={5} />
    </Base>
  );
}

/** EVerest on QNX: a charging canopy and a van whose battery fills. */
export function Charger({ tint, lit, animate }: P) {
  const bar = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!bar.current) return;
    const f = animate ? (clock.elapsedTime * 0.18) % 1 : 0.8;
    bar.current.scale.x = Math.max(0.05, f);
    bar.current.position.x = -0.45 + 0.45 * f;
  });
  return (
    <Base>
      <mesh position={[0, 1.75, 0]}><boxGeometry args={[2.1, 0.12, 1.5]} /><meshStandardMaterial color={BODY_2} flatShading /></mesh>
      <mesh position={[0, 1.68, 0]}><boxGeometry args={[2.0, 0.03, 1.4]} /><meshBasicMaterial color={glow(tint, lit ? 2.6 : 1.6)} toneMapped={false} /></mesh>
      {[-0.9, 0.9].map((x) => (
        <mesh key={x} position={[x, 0.9, -0.6]}><boxGeometry args={[0.12, 1.65, 0.12]} /><meshStandardMaterial color={TRIM} /></mesh>
      ))}
      {[-0.55, 0.55].map((x) => (
        <group key={x} position={[x, 0, 0.45]}>
          <mesh position={[0, 0.55, 0]}><boxGeometry args={[0.28, 0.9, 0.22]} /><meshStandardMaterial color={BODY} flatShading /></mesh>
          <mesh position={[0, 0.8, -0.115]} rotation={[0, Math.PI, 0]}><planeGeometry args={[0.18, 0.18]} /><meshBasicMaterial color={glow(tint, 3)} toneMapped={false} /></mesh>
        </group>
      ))}
      <group position={[0, 0, -0.1]}>
        <mesh position={[0, 0.5, 0]}><boxGeometry args={[1.1, 0.55, 0.6]} /><meshStandardMaterial color="#dfe4f7" flatShading /></mesh>
        <mesh position={[0.35, 0.68, 0]}><boxGeometry args={[0.4, 0.3, 0.62]} /><meshStandardMaterial color="#9aa7d6" flatShading /></mesh>
        {[-0.35, 0.35].map((x) => (
          <mesh key={x} position={[x, 0.22, 0.31]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.13, 0.13, 0.04, 10]} /><meshStandardMaterial color="#111" /></mesh>
        ))}
        <mesh ref={bar} position={[0, 0.98, 0]}><boxGeometry args={[0.9, 0.07, 0.07]} /><meshBasicMaterial color={glow("#7be07b", 3)} toneMapped={false} /></mesh>
      </group>
    </Base>
  );
}

/** Blast Radius: a radar tower sending pulse rings across the ground. */
export function Radar({ tint, lit, animate }: P) {
  const dish = useRef<THREE.Group>(null);
  const rings = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ clock }, dt) => {
    if (!animate) return;
    if (dish.current) dish.current.rotation.y += dt * 1.1;
    const t = clock.elapsedTime;
    rings.current.forEach((r, i) => {
      if (!r) return;
      const f = (t * 0.45 + i / 3) % 1;
      r.scale.setScalar(0.4 + f * 2.4);
      (r.material as THREE.MeshBasicMaterial).opacity = (1 - f) * 0.8;
    });
  });
  return (
    <Base>
      {[0, 1, 2].map((i) => (
        <mesh key={i} ref={(el) => { rings.current[i] = el; }} position={[0, 0.19, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.92, 1, 48]} />
          <meshBasicMaterial color={glow(tint, 2.4)} transparent toneMapped={false} depthWrite={false} />
        </mesh>
      ))}
      <mesh position={[0, 1.2, 0]}><cylinderGeometry args={[0.18, 0.45, 2.2, 6]} /><meshStandardMaterial color={BODY} flatShading /></mesh>
      <mesh position={[0, 1.2, 0]}><cylinderGeometry args={[0.2, 0.2, 0.1, 6]} /><meshBasicMaterial color={glow(tint, lit ? 3 : 2)} toneMapped={false} /></mesh>
      <group ref={dish} position={[0, 2.45, 0]}>
        <mesh rotation={[-0.5, 0, 0]}><sphereGeometry args={[0.75, 16, 8, 0, Math.PI * 2, 0, 1.0]} /><meshStandardMaterial color="#c8cdea" side={THREE.DoubleSide} flatShading /></mesh>
        <mesh position={[0, 0.25, 0.35]} rotation={[-0.5, 0, 0]}><cylinderGeometry args={[0.02, 0.02, 0.7, 4]} /><meshStandardMaterial color={TRIM} /></mesh>
        <mesh position={[0, 0.55, 0.52]}><sphereGeometry args={[0.07, 8, 6]} /><meshBasicMaterial color={glow(tint, 4)} toneMapped={false} /></mesh>
      </group>
    </Base>
  );
}

/** Loomix: a tall phone with a voice halo that breathes. */
export function Phone({ tint, lit, animate }: P) {
  const halo = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    halo.current.forEach((m, i) => {
      if (!m) return;
      const s = 1 + (animate ? Math.sin(t * 3 - i * 0.8) * 0.12 : 0);
      m.scale.setScalar(s);
    });
  });
  return (
    <Base>
      <group position={[0, 1.55, 0]} rotation={[0, 0, 0]}>
        <mesh><boxGeometry args={[1.3, 2.7, 0.2]} /><meshStandardMaterial color="#14182b" flatShading /></mesh>
        <mesh position={[0, 0, -0.105]} rotation={[0, Math.PI, 0]}><planeGeometry args={[1.15, 2.45]} /><meshBasicMaterial color="#04121a" /></mesh>
        <group position={[0, 0.25, -0.12]}>
          {[0, 1, 2].map((i) => (
            <mesh key={i} ref={(el) => { halo.current[i] = el; }} rotation={[0, Math.PI, 0]}>
              <ringGeometry args={[0.22 + i * 0.14, 0.25 + i * 0.14, 40]} />
              <meshBasicMaterial color={glow(tint, (lit ? 3.4 : 2.4) - i * 0.5)} toneMapped={false} />
            </mesh>
          ))}
          <mesh rotation={[0, Math.PI, 0]}><circleGeometry args={[0.16, 24]} /><meshBasicMaterial color={glow(tint, 3)} toneMapped={false} /></mesh>
        </group>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} position={[-0.32 + i * 0.16, -0.75, -0.12]} rotation={[0, Math.PI, 0]}>
            <planeGeometry args={[0.07, 0.12 + ((i * 3) % 4) * 0.08]} />
            <meshBasicMaterial color={glow(tint, 2.2)} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </Base>
  );
}

/** Mercury: the logo's silver planet and orbit, hovering over a phone with an on-device chip. */
export function Planet({ tint, lit, animate }: P) {
  const orbit = useRef<THREE.Group>(null);
  const globe = useRef<THREE.Group>(null);
  useFrame(({ clock }, dt) => {
    if (!animate) return;
    if (orbit.current) orbit.current.rotation.y += dt * 1.2;
    if (globe.current) globe.current.position.y = 2.35 + Math.sin(clock.elapsedTime * 1.4) * 0.1;
  });
  return (
    <Base>
      {/* Phone lying back on a stand */}
      <group position={[0, 0.55, 0.1]} rotation={[-0.35, 0, 0]}>
        <mesh><boxGeometry args={[1.0, 0.08, 1.7]} /><meshStandardMaterial color="#14182b" flatShading /></mesh>
        <mesh position={[0, 0.045, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.9, 1.55]} /><meshBasicMaterial color="#060a1c" /></mesh>
        {/* On-device chip */}
        <mesh position={[0, 0.07, 0.15]}><boxGeometry args={[0.42, 0.05, 0.42]} /><meshStandardMaterial color="#2a3060" metalness={0.6} roughness={0.3} /></mesh>
        <mesh position={[0, 0.1, 0.15]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.24, 0.24]} /><meshBasicMaterial color={glow(tint, lit ? 3 : 2.2)} toneMapped={false} /></mesh>
        {[-0.15, -0.05, 0.05, 0.15].map((o) => (
          <group key={o}>
            <mesh position={[o, 0.075, 0.42]}><boxGeometry args={[0.03, 0.02, 0.12]} /><meshBasicMaterial color={glow(tint, 1.6)} toneMapped={false} /></mesh>
            <mesh position={[o, 0.075, -0.12]}><boxGeometry args={[0.03, 0.02, 0.12]} /><meshBasicMaterial color={glow(tint, 1.6)} toneMapped={false} /></mesh>
          </group>
        ))}
      </group>
      <mesh position={[0, 0.3, -0.45]}><boxGeometry args={[0.5, 0.45, 0.12]} /><meshStandardMaterial color={TRIM} /></mesh>
      {/* Planet with orbit and satellite */}
      <group ref={globe} position={[0, 2.35, 0]}>
        <mesh><sphereGeometry args={[0.62, 32, 24]} /><meshStandardMaterial color="#dfe5f5" metalness={0.35} roughness={0.25} emissive="#7d8bc4" emissiveIntensity={lit ? 0.5 : 0.3} /></mesh>
        <group ref={orbit} rotation={[0.35, 0, 0.25]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.05, 0.035, 8, 64]} /><meshBasicMaterial color={glow(tint, 2)} toneMapped={false} /></mesh>
          <mesh position={[1.05, 0, 0]}><sphereGeometry args={[0.1, 12, 10]} /><meshBasicMaterial color={glow("#ffffff", 3)} toneMapped={false} /></mesh>
        </group>
      </group>
      <pointLight position={[0, 2.3, 0.8]} color={tint} intensity={lit ? 8 : 4} distance={5} />
    </Base>
  );
}

/** RepoReady: shipping containers and a gantry crane. */
export function Crane({ tint, lit, animate }: P) {
  const hook = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (hook.current && animate) hook.current.position.x = Math.sin(clock.elapsedTime * 0.6) * 0.6;
  });
  const boxes: [number, number, number, string][] = [[-0.45, 0.4, 0.3, "#3a5bd9"], [0.45, 0.4, 0.3, tint], [-0.45, 0.4, -0.35, "#d94f6a"], [0, 0.88, 0.0, "#2fb6a6"]];
  return (
    <Base>
      {boxes.map(([x, y, z, c], i) => (
        <mesh key={i} position={[x, y, z]}><boxGeometry args={[0.85, 0.46, 0.55]} /><meshStandardMaterial color={c} flatShading roughness={0.6} /></mesh>
      ))}
      {[-0.95, 0.95].map((x) => (
        <mesh key={x} position={[x, 1.2, 0]}><boxGeometry args={[0.1, 2.4, 0.1]} /><meshStandardMaterial color={TRIM} /></mesh>
      ))}
      <mesh position={[0, 2.4, 0]}><boxGeometry args={[2.1, 0.14, 0.18]} /><meshStandardMaterial color={tint} emissive={tint} emissiveIntensity={lit ? 0.8 : 0.4} /></mesh>
      <group ref={hook} position={[0, 2.3, 0]}>
        <mesh position={[0, -0.35, 0]}><boxGeometry args={[0.02, 0.7, 0.02]} /><meshStandardMaterial color="#8c93c4" /></mesh>
        <mesh position={[0, -0.75, 0]}><boxGeometry args={[0.5, 0.1, 0.35]} /><meshBasicMaterial color={glow(tint, 2.6)} toneMapped={false} /></mesh>
      </group>
    </Base>
  );
}

/** Jan Aushadhi Counter: a pharmacy with a turning green cross. */
export function Pharmacy({ tint, lit, animate }: P) {
  const cross = useRef<THREE.Group>(null);
  useFrame((_, dt) => { if (cross.current && animate) cross.current.rotation.y += dt * 0.9; });
  return (
    <Base>
      <mesh position={[0, 0.75, 0]}><boxGeometry args={[1.8, 1.2, 1.3]} /><meshStandardMaterial color="#e9ecf7" flatShading /></mesh>
      <mesh position={[0, 1.42, 0]}><boxGeometry args={[1.95, 0.14, 1.45]} /><meshStandardMaterial color={tint} flatShading /></mesh>
      <mesh position={[0, 1.0, -0.66]} rotation={[0, Math.PI, 0]}><planeGeometry args={[1.5, 0.2]} /><meshBasicMaterial color={glow(tint, lit ? 3 : 2)} toneMapped={false} /></mesh>
      <mesh position={[0, 0.55, -0.66]} rotation={[0, Math.PI, 0]}><planeGeometry args={[0.5, 0.7]} /><meshBasicMaterial color="#163a2a" /></mesh>
      <group ref={cross} position={[0, 2.25, 0]}>
        <mesh><boxGeometry args={[0.8, 0.26, 0.14]} /><meshBasicMaterial color={glow(tint, 3.2)} toneMapped={false} /></mesh>
        <mesh><boxGeometry args={[0.26, 0.8, 0.14]} /><meshBasicMaterial color={glow(tint, 3.2)} toneMapped={false} /></mesh>
      </group>
      <mesh position={[0, 1.75, 0]}><cylinderGeometry args={[0.03, 0.03, 0.6, 4]} /><meshStandardMaterial color={TRIM} /></mesh>
    </Base>
  );
}

/** Skybreak: a target stand with orbs that pop in and out. */
export function Target({ tint, lit, animate }: P) {
  const orbs = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    orbs.current.forEach((m, i) => {
      if (!m) return;
      const f = animate ? (t * 0.7 + i * 0.33) % 1 : 0.5;
      m.scale.setScalar(f < 0.8 ? 0.6 + Math.sin(f * Math.PI) * 0.5 : Math.max(0.01, (1 - f) * 3));
      m.position.y = 1.6 + Math.sin(i * 2.1) * 0.9;
      m.position.x = Math.cos(i * 2.1) * 0.9;
    });
  });
  return (
    <Base>
      <mesh position={[0, 0.9, 0]}><boxGeometry args={[0.12, 1.6, 0.12]} /><meshStandardMaterial color={TRIM} /></mesh>
      <group position={[0, 1.7, 0]}>
        {[0.85, 0.62, 0.4, 0.18].map((r, i) => (
          <mesh key={r} position={[0, 0, -0.06 - i * 0.01]} rotation={[0, Math.PI, 0]}>
            <circleGeometry args={[r, 32]} />
            <meshBasicMaterial color={i % 2 ? "#1d2240" : glow(tint, lit ? 2.6 : 1.8)} toneMapped={false} />
          </mesh>
        ))}
      </group>
      {[0, 1, 2].map((i) => (
        <mesh key={i} ref={(el) => { orbs.current[i] = el; }} position={[0, 1.6, -0.4]}>
          <sphereGeometry args={[0.12, 12, 10]} />
          <meshBasicMaterial color={glow("#ffffff", 2.6)} toneMapped={false} />
        </mesh>
      ))}
    </Base>
  );
}

/** AI Concepts Atlas: a columned library with a wireframe globe. */
export function Library({ tint, lit, animate }: P) {
  const globe = useRef<THREE.Group>(null);
  useFrame((_, dt) => { if (globe.current && animate) { globe.current.rotation.y += dt * 0.5; globe.current.rotation.x += dt * 0.2; } });
  return (
    <Base>
      <mesh position={[0, 0.25, 0]}><boxGeometry args={[1.9, 0.18, 1.4]} /><meshStandardMaterial color="#e1dccb" flatShading /></mesh>
      {[-0.7, -0.23, 0.23, 0.7].map((x) => (
        <mesh key={x} position={[x, 0.85, -0.5]}><cylinderGeometry args={[0.08, 0.09, 1.0, 8]} /><meshStandardMaterial color="#ece7d6" /></mesh>
      ))}
      <mesh position={[0, 0.85, 0.15]}><boxGeometry args={[1.6, 1.0, 0.9]} /><meshStandardMaterial color={BODY} flatShading /></mesh>
      <mesh position={[0, 1.45, -0.05]}><boxGeometry args={[1.9, 0.18, 1.4]} /><meshStandardMaterial color="#e1dccb" flatShading /></mesh>
      <mesh position={[0, 1.72, -0.05]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[1.2, 0.4, 4]} /><meshStandardMaterial color="#d6d0bd" flatShading /></mesh>
      <mesh position={[0, 0.85, -0.29]} rotation={[0, Math.PI, 0]}><planeGeometry args={[1.2, 0.7]} /><meshBasicMaterial color={glow(tint, lit ? 2.4 : 1.4)} toneMapped={false} /></mesh>
      <group ref={globe} position={[0, 2.6, 0]}>
        <mesh><icosahedronGeometry args={[0.5, 1]} /><meshBasicMaterial color={glow(tint, 2.6)} wireframe toneMapped={false} /></mesh>
        <mesh><sphereGeometry args={[0.2, 12, 8]} /><meshBasicMaterial color={glow(tint, 3)} toneMapped={false} /></mesh>
      </group>
    </Base>
  );
}

/** cli-silly: a tall server tower with a glowing prompt. */
export function PromptTower({ tint, lit, animate }: P) {
  const cursor = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => { if (cursor.current) cursor.current.visible = !animate || Math.floor(clock.elapsedTime * 2) % 2 === 0; });
  return (
    <Base>
      <mesh position={[0, 1.3, 0]}><boxGeometry args={[1.3, 2.4, 1.1]} /><meshStandardMaterial color={BODY} flatShading /></mesh>
      <group position={[0, 1.6, -0.56]} rotation={[0, Math.PI, 0]}>
        <mesh><planeGeometry args={[1.1, 0.7]} /><meshBasicMaterial color="#0a0d18" /></mesh>
        <mesh position={[-0.28, 0.08, 0.01]} rotation={[0, 0, -0.7]}><planeGeometry args={[0.24, 0.07]} /><meshBasicMaterial color={glow(tint, 3)} toneMapped={false} /></mesh>
        <mesh position={[-0.28, -0.08, 0.01]} rotation={[0, 0, 0.7]}><planeGeometry args={[0.24, 0.07]} /><meshBasicMaterial color={glow(tint, 3)} toneMapped={false} /></mesh>
        <mesh ref={cursor} position={[0.1, -0.15, 0.01]}><planeGeometry args={[0.3, 0.07]} /><meshBasicMaterial color={glow(tint, 3)} toneMapped={false} /></mesh>
      </group>
      <group rotation={[0, Math.PI, 0]}><Windows rows={2} width={0.9} y0={0.5} z={0.56} tint={tint} k={lit ? 2.4 : 1.4} /></group>
    </Base>
  );
}

export function Building({ kind, ...p }: P & { kind: BuildingKind }) {
  switch (kind) {
    case "lab": return <Lab {...p} />;
    case "charger": return <Charger {...p} />;
    case "radar": return <Radar {...p} />;
    case "phone": return <Phone {...p} />;
    case "planet": return <Planet {...p} />;
    case "crane": return <Crane {...p} />;
    case "pharmacy": return <Pharmacy {...p} />;
    case "target": return <Target {...p} />;
    case "library": return <Library {...p} />;
    case "terminal": return <PromptTower {...p} />;
  }
}
