import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { glow } from "./glow";
import { THEME } from "../theme";

/** The four station models. Shared by the island and the Play section diorama. */

const AMBER = THEME.secondary;
const TEAL = THEME.primary;
const DANGER = "#ff5d73";

export function Arcade({ animate }: { animate: boolean }) {
  const screen = useRef<THREE.MeshBasicMaterial>(null);
  const dots = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (screen.current) screen.current.color.copy(glow("#0b2a4a", 1)).lerp(glow("#1d4f8a", 1), animate ? (Math.sin(t * 6) + 1) * 0.1 : 0);
    dots.current.forEach((d, i) => {
      if (!d) return;
      d.position.x = Math.sin(t * (1.5 + i) + i) * 0.3;
      d.position.y = 0.05 + Math.cos(t * (1.2 + i * 0.7)) * 0.2;
    });
  });
  return (
    <group>
      <mesh position={[0, 0.75, 0]}><boxGeometry args={[1.1, 1.5, 0.9]} /><meshStandardMaterial color="#2a1f5e" flatShading /></mesh>
      <mesh position={[0, 1.9, -0.05]}><boxGeometry args={[1.1, 0.8, 0.8]} /><meshStandardMaterial color="#2a1f5e" flatShading /></mesh>
      <mesh position={[0, 2.42, 0.05]}><boxGeometry args={[1.12, 0.3, 0.9]} /><meshBasicMaterial color={glow(DANGER, 2.2)} toneMapped={false} /></mesh>
      <group position={[0, 1.85, 0.36]} rotation={[-0.25, 0, 0]}>
        <mesh><planeGeometry args={[0.85, 0.6]} /><meshBasicMaterial ref={screen} toneMapped={false} /></mesh>
        {[0, 1, 2].map((i) => (
          <mesh key={i} ref={(el) => { dots.current[i] = el; }} position={[0, 0, 0.01]}><planeGeometry args={[0.07, 0.07]} /><meshBasicMaterial color={glow(i ? DANGER : AMBER, 3)} toneMapped={false} /></mesh>
        ))}
      </group>
      <mesh position={[0, 1.35, 0.55]} rotation={[-0.9, 0, 0]}><boxGeometry args={[1.1, 0.06, 0.4]} /><meshStandardMaterial color="#1a1440" /></mesh>
      <mesh position={[-0.25, 1.45, 0.6]}><cylinderGeometry args={[0.03, 0.03, 0.2, 6]} /><meshStandardMaterial color="#ddd" /></mesh>
      <mesh position={[-0.25, 1.57, 0.6]}><sphereGeometry args={[0.07, 8, 6]} /><meshBasicMaterial color={glow(DANGER, 2.4)} toneMapped={false} /></mesh>
      {[0.12, 0.3].map((x) => <mesh key={x} position={[x, 1.42, 0.62]}><sphereGeometry args={[0.05, 8, 6]} /><meshBasicMaterial color={glow(AMBER, 2.6)} toneMapped={false} /></mesh>)}
      <pointLight position={[0, 1.9, 1]} color="#7a5cff" intensity={6} distance={4} />
    </group>
  );
}

export function Reactor({ animate }: { animate: boolean }) {
  const core = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.Mesh>(null);
  useFrame(({ clock }, dt) => {
    if (!animate) return;
    if (core.current) { core.current.rotation.y += dt * 0.9; core.current.rotation.x += dt * 0.5; core.current.position.y = 1.5 + Math.sin(clock.elapsedTime * 1.6) * 0.12; }
    if (halo.current) halo.current.rotation.z -= dt * 1.5;
  });
  return (
    <group>
      <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.85, 1.0, 0.4, 6]} /><meshStandardMaterial color="#2c335e" flatShading /></mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[Math.cos((i * 2 * Math.PI) / 3) * 0.65, 0.85, Math.sin((i * 2 * Math.PI) / 3) * 0.65]} rotation={[0, 0, 0.15]}>
          <boxGeometry args={[0.1, 1.2, 0.1]} /><meshStandardMaterial color="#3a4270" flatShading />
        </mesh>
      ))}
      <mesh ref={core} position={[0, 1.5, 0]}><octahedronGeometry args={[0.48, 0]} /><meshBasicMaterial color={glow(DANGER, 2.6)} toneMapped={false} /></mesh>
      <mesh ref={halo} position={[0, 1.5, 0]} rotation={[Math.PI / 2.4, 0, 0]}><torusGeometry args={[0.85, 0.03, 6, 40]} /><meshBasicMaterial color={glow(TEAL, 2.5)} toneMapped={false} /></mesh>
      <pointLight position={[0, 1.6, 0]} color={DANGER} intensity={8} distance={5} />
    </group>
  );
}

export function Anvil({ animate }: { animate: boolean }) {
  const fire = useRef<THREE.Mesh>(null);
  const sparks = useRef<(THREE.Mesh | null)[]>([]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (fire.current && animate) fire.current.scale.setScalar(1 + Math.sin(t * 7) * 0.08);
    sparks.current.forEach((s, i) => {
      if (!s) return;
      const f = animate ? (t * 0.9 + i * 0.21) % 1 : 0;
      s.position.set(-0.4 + Math.sin(i * 3) * f * 0.6, 0.9 + f * 1.6, Math.cos(i * 5) * f * 0.4);
      s.scale.setScalar((1 - f) * 0.06 + 0.005);
    });
  });
  return (
    <group>
      <mesh position={[0, 0.35, 0]}><boxGeometry args={[1.5, 0.7, 1.0]} /><meshStandardMaterial color="#2c335e" flatShading /></mesh>
      <mesh position={[0.35, 0.95, 0]}><boxGeometry args={[0.9, 0.3, 0.5]} /><meshStandardMaterial color="#454e82" flatShading /></mesh>
      <mesh position={[0.35, 1.2, 0]}><boxGeometry args={[0.45, 0.22, 0.4]} /><meshStandardMaterial color="#5a6399" flatShading /></mesh>
      <mesh ref={fire} position={[-0.4, 0.78, 0]}><boxGeometry args={[0.4, 0.2, 0.7]} /><meshBasicMaterial color={glow("#ff8f3d", 3)} toneMapped={false} /></mesh>
      {Array.from({ length: 8 }, (_, i) => (
        <mesh key={i} ref={(el) => { sparks.current[i] = el; }}><boxGeometry args={[1, 1, 1]} /><meshBasicMaterial color={glow("#c9f8ff", 4)} toneMapped={false} /></mesh>
      ))}
      <pointLight position={[-0.4, 1.0, 0.2]} color="#ff8f3d" intensity={8} distance={6} />
    </group>
  );
}

export function Desk({ animate }: { animate: boolean }) {
  const cursor = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => { if (cursor.current) cursor.current.visible = !animate || Math.floor(clock.elapsedTime * 2) % 2 === 0; });
  return (
    <group>
      <mesh position={[0, 0.4, 0]}><boxGeometry args={[1.7, 0.1, 0.9]} /><meshStandardMaterial color="#454e82" flatShading /></mesh>
      {[[-0.75, -0.35], [0.75, -0.35], [-0.75, 0.35], [0.75, 0.35]].map(([x, z], i) => (
        <mesh key={i} position={[x, 0.2, z]}><boxGeometry args={[0.08, 0.4, 0.08]} /><meshStandardMaterial color="#2c335e" flatShading /></mesh>
      ))}
      <group position={[0, 0.98, -0.15]} rotation={[-0.12, 0, 0]}>
        <mesh><boxGeometry args={[1.2, 0.85, 0.1]} /><meshStandardMaterial color="#2c335e" flatShading /></mesh>
        <mesh position={[0, 0, 0.056]}><planeGeometry args={[1.05, 0.7]} /><meshBasicMaterial color="#0c2a26" /></mesh>
        {[0.22, 0.1, -0.02].map((y, i) => (
          <mesh key={i} position={[-0.2 + i * 0.05, y, 0.06]}><planeGeometry args={[0.45 - i * 0.08, 0.04]} /><meshBasicMaterial color={glow(TEAL, 2.4)} toneMapped={false} /></mesh>
        ))}
        <mesh ref={cursor} position={[-0.4, -0.18, 0.06]}><planeGeometry args={[0.07, 0.07]} /><meshBasicMaterial color={glow(AMBER, 3)} toneMapped={false} /></mesh>
      </group>
      <mesh position={[0, 0.48, 0.25]}><boxGeometry args={[0.8, 0.04, 0.25]} /><meshStandardMaterial color="#5a6399" flatShading /></mesh>
      <pointLight position={[0, 1.1, 0.8]} color={TEAL} intensity={6} distance={5} />
    </group>
  );
}

