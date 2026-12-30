import { useMemo, type ReactNode } from "react";
import { THEME } from "../theme";
import { glow } from "./glow";

/** A small floating island: the same look as the hero island, sized for a single scene. */
export default function Islet({ radius = 3.2, tint = THEME.primary, children }: { radius?: number; tint?: string; children?: ReactNode }) {
  const rocks = useMemo(() => {
    const list: { p: [number, number, number]; s: number; r: number }[] = [];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3;
      const r = radius * (0.45 + ((i * 7) % 4) * 0.1);
      list.push({ p: [Math.cos(a) * r, -1.0 - ((i * 13) % 5) * 0.25, Math.sin(a) * r], s: 0.45 + ((i * 5) % 3) * 0.2, r: i });
    }
    return list;
  }, [radius]);
  return (
    <group>
      <mesh position={[0, -0.3, 0]}><cylinderGeometry args={[radius, radius - 0.3, 0.6, 12]} /><meshStandardMaterial color={THEME.ground} flatShading roughness={0.95} /></mesh>
      <mesh position={[0, 0.005, 0]}><cylinderGeometry args={[radius - 0.08, radius - 0.08, 0.04, 12]} /><meshStandardMaterial color={THEME.groundTop} flatShading /></mesh>
      <mesh position={[0, -2.2, 0]} rotation={[Math.PI, 0, 0]}><coneGeometry args={[radius - 0.3, 3.4, 12]} /><meshStandardMaterial color={THEME.rock} flatShading roughness={1} /></mesh>
      {rocks.map((r, i) => (
        <mesh key={i} position={r.p} rotation={[r.r, r.r * 2, 0]} scale={r.s}><dodecahedronGeometry args={[1, 0]} /><meshStandardMaterial color={THEME.rock} flatShading /></mesh>
      ))}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.03, 0]}>
        <ringGeometry args={[radius - 0.2, radius - 0.12, 12]} />
        <meshBasicMaterial color={glow(tint, 1.4)} toneMapped={false} />
      </mesh>
      {children}
    </group>
  );
}
