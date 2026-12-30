import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { ENEMIES, MAP, TOWERS, type EnemyType, type Game, type Tower, type TowerType } from "./engine";

const ox = (x: number) => x - (MAP.cols - 1) / 2;
const oz = (z: number) => z - (MAP.rows - 1) / 2;

const ENEMY_SCALE: Record<EnemyType, number> = { read: 0.3, write: 0.4, burst: 0.22, retry: 0.34, ddos: 0.85 };
const MAX_ENEMIES = 220;

export interface BoardProps {
  game: Game;
  speedRef: { current: number };
  pausedRef: { current: boolean };
  selectedType: TowerType | null;
  selectedTowerId: number | null;
  onTile: (x: number, z: number) => void;
  onStep: () => void;
  tick: number; // changes when React-side state (towers) changes
}

function TowerModel({ tower, selected }: { tower: Tower; selected: boolean }) {
  const spec = TOWERS[tower.type];
  const lvl2 = tower.level === 2;
  const color = spec.color;
  const head = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (head.current && (tower.type === "scaler" || tower.type === "breaker")) head.current.rotation.y = clock.elapsedTime * 0.8;
  });
  return (
    <group position={[ox(tower.x), 0, oz(tower.z)]}>
      <mesh position={[0, 0.1, 0]}><cylinderGeometry args={[0.38, 0.42, 0.2, 8]} /><meshStandardMaterial color="#3a4270" flatShading /></mesh>
      {tower.type === "limiter" && (
        <group ref={head} position={[0, 0.4, 0]} rotation={[0, ((tower.id * 37) % 360) * (Math.PI / 180), 0]}>
          <mesh><boxGeometry args={[0.4, 0.34, 0.4]} /><meshStandardMaterial color="#454e82" flatShading /></mesh>
          <mesh position={[0.3, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.06, 0.08, 0.5, 6]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={lvl2 ? 2 : 1.2} toneMapped={false} /></mesh>
        </group>
      )}
      {tower.type === "cache" && (
        <group position={[0, 0.4, 0]}>
          <mesh><boxGeometry args={[0.5, 0.3, 0.5]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={lvl2 ? 1.2 : 0.6} flatShading toneMapped={false} /></mesh>
          <mesh position={[0, 0.28, 0]}><boxGeometry args={[0.34, 0.22, 0.34]} /><meshStandardMaterial color="#454e82" flatShading /></mesh>
        </group>
      )}
      {tower.type === "breaker" && (
        <group ref={head} position={[0, 0.55, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.3, 0.05, 6, 20]} /><meshBasicMaterial color={color} toneMapped={false} /></mesh>
          <mesh><octahedronGeometry args={[0.16]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.4} toneMapped={false} /></mesh>
        </group>
      )}
      {tower.type === "scaler" && (
        <group ref={head} position={[0, 0.6, 0]}>
          <mesh><coneGeometry args={[0.28, 0.6, 4]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={lvl2 ? 1.6 : 0.9} flatShading toneMapped={false} /></mesh>
        </group>
      )}
      {lvl2 && <mesh position={[0, 0.22, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.36, 0.025, 6, 20]} /><meshBasicMaterial color="#ffffff" toneMapped={false} /></mesh>}
      {selected && <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.46, 0.54, 24]} /><meshBasicMaterial color="#ffffff" toneMapped={false} /></mesh>}
    </group>
  );
}

function RangeRing({ x, z, range, color, valid = true }: { x: number; z: number; range: number; color: string; valid?: boolean }) {
  return (
    <group position={[ox(x), 0.06, oz(z)]} rotation={[-Math.PI / 2, 0, 0]}>
      <mesh><circleGeometry args={[range, 48]} /><meshBasicMaterial color={valid ? color : "#ff5d73"} transparent opacity={0.1} depthWrite={false} toneMapped={false} /></mesh>
      <mesh><ringGeometry args={[range - 0.03, range, 64]} /><meshBasicMaterial color={valid ? color : "#ff5d73"} transparent opacity={0.6} toneMapped={false} /></mesh>
    </group>
  );
}

export default function Board({ game, speedRef, pausedRef, selectedType, selectedTowerId, onTile, onStep, tick }: BoardProps) {
  const { camera, size } = useThree();
  const enemies = useRef<THREE.InstancedMesh>(null);
  const beams = useRef<(THREE.Mesh | null)[]>([]);
  const beamLife = useRef<number[]>(Array(28).fill(0));
  const beamCursor = useRef(0);
  const pops = useRef<(THREE.Mesh | null)[]>([]);
  const popLife = useRef<number[]>(Array(32).fill(0));
  const popCursor = useRef(0);
  const [hovered, setHovered] = useState<{ x: number; z: number } | null>(null);
  const acc = useRef(0);
  const sinceHud = useRef(0);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);

  // Frame the whole board on any aspect ratio.
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    const d = Math.max(15, 15.5 / Math.min(aspect, 1.6));
    camera.position.set(0, d * 0.88, d * 0.5);
    camera.lookAt(0, 0, 0.3);
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height]);

  const tiles = useMemo(() => {
    const list: { x: number; z: number; path: boolean }[] = [];
    for (let x = 0; x < MAP.cols; x++) for (let z = 0; z < MAP.rows; z++) list.push({ x, z, path: game.pathTiles.has(`${x},${z}`) });
    return list;
  }, [game]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1);
    if (!pausedRef.current) {
      acc.current += dt * speedRef.current;
      let guard = 0;
      while (acc.current >= 0.05 && guard++ < 12) {
        game.step(0.05);
        acc.current -= 0.05;
      }
    }
    sinceHud.current += dt;
    if (sinceHud.current > 0.2) { sinceHud.current = 0; onStep(); }

    // Consume events into visual effects.
    for (const ev of game.events.splice(0)) {
      if (ev.kind === "shot") {
        const i = beamCursor.current++ % beamLife.current.length;
        const m = beams.current[i];
        if (m) {
          const fx = ox(ev.fx), fz = oz(ev.fz), tx = ox(ev.tx), tz = oz(ev.tz);
          const len = Math.hypot(tx - fx, tz - fz);
          m.position.set((fx + tx) / 2, 0.5, (fz + tz) / 2);
          m.rotation.set(0, -Math.atan2(tz - fz, tx - fx), 0);
          m.scale.set(len, 1, 1);
          (m.material as THREE.MeshBasicMaterial).color.set(TOWERS[ev.tower].color);
          beamLife.current[i] = 0.12;
          m.visible = true;
        }
      } else if (ev.kind === "kill" || ev.kind === "split") {
        const i = popCursor.current++ % popLife.current.length;
        const m = pops.current[i];
        if (m) {
          m.position.set(ox(ev.x), 0.35, oz(ev.z));
          (m.material as THREE.MeshBasicMaterial).color.set(ev.kind === "split" ? "#e9e45c" : ev.type === "ddos" ? "#ff2e63" : "#ffffff");
          popLife.current[i] = ev.kind === "kill" && ev.type === "ddos" ? 0.8 : 0.35;
          m.visible = true;
        }
      }
    }
    for (let i = 0; i < beamLife.current.length; i++) {
      if (beamLife.current[i] > 0) {
        beamLife.current[i] -= dt;
        if (beamLife.current[i] <= 0 && beams.current[i]) beams.current[i]!.visible = false;
      }
    }
    for (let i = 0; i < popLife.current.length; i++) {
      const m = pops.current[i];
      if (popLife.current[i] > 0 && m) {
        popLife.current[i] -= dt;
        const s = 0.2 + (0.5 - Math.max(0, popLife.current[i])) * 1.4;
        m.scale.set(s, s, s);
        (m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, popLife.current[i] / 0.5);
        if (popLife.current[i] <= 0) m.visible = false;
      }
    }

    // Enemies
    const mesh = enemies.current;
    if (mesh) {
      let n = 0;
      for (const e of game.enemies) {
        if (n >= MAX_ENEMIES) break;
        const [x, z] = game.pointAt(e.progress);
        const s = ENEMY_SCALE[e.type] * (e.mini ? 0.75 : 1);
        dummy.position.set(ox(x), 0.2 + s * 0.5, oz(z));
        dummy.rotation.set(0, e.progress * 2, 0);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        mesh.setMatrixAt(n, dummy.matrix);
        color.set(ENEMIES[e.type].color).multiplyScalar(0.45 + 0.55 * (e.hp / e.maxHp));
        mesh.setColorAt(n, color);
        n++;
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

  });

  const selectedTower = game.towers.find((t) => t.id === selectedTowerId);
  void tick;

  const onMove = (x: number, z: number) => (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    setHovered((h) => (h && h.x === x && h.z === z ? h : { x, z }));
  };

  return (
    <>
      <color attach="background" args={["#0a0b12"]} />
      <fog attach="fog" args={["#0a0b12", 18, 40]} />
      <ambientLight intensity={1.3} color="#9aa3d8" />
      <directionalLight position={[6, 12, 4]} intensity={1.8} color="#d3dbff" />

      {/* Ground */}
      <mesh position={[0, -0.2, 0.0]}><boxGeometry args={[MAP.cols + 1.2, 0.3, MAP.rows + 1.2]} /><meshStandardMaterial color="#10121d" flatShading /></mesh>
      {tiles.map((t) => (
        <mesh
          key={`${t.x},${t.z}`}
          position={[ox(t.x), t.path ? -0.01 : 0, oz(t.z)]}
          onPointerMove={onMove(t.x, t.z)}
          onPointerOut={() => setHovered(null)}
          onClick={(e) => { e.stopPropagation(); if (e.delta < 6) onTile(t.x, t.z); }}
        >
          <boxGeometry args={[0.94, t.path ? 0.04 : 0.1, 0.94]} />
          <meshStandardMaterial color={t.path ? "#3a2f1a" : "#222742"} emissive={t.path ? "#ffb454" : "#000000"} emissiveIntensity={t.path ? 0.18 : 0} flatShading />
        </mesh>
      ))}

      {/* Spawn and core */}
      <group position={[ox(0) - 0.7, 0.4, oz(1)]}>
        <mesh rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.45, 0.06, 8, 24]} /><meshBasicMaterial color="#6fb1ff" toneMapped={false} /></mesh>
        <mesh rotation={[0, Math.PI / 2, 0]} position={[0, 0, 0]}><circleGeometry args={[0.38, 20]} /><meshBasicMaterial color="#6fb1ff" transparent opacity={0.25} side={THREE.DoubleSide} toneMapped={false} /></mesh>
      </group>
      <group position={[ox(10) + 0.85, 0.45, oz(5)]}>
        <mesh><dodecahedronGeometry args={[0.42]} /><meshStandardMaterial color="#3ddccb" emissive="#3ddccb" emissiveIntensity={game.core / 20 * 1.6 + 0.2} flatShading toneMapped={false} /></mesh>
        <pointLight color="#3ddccb" intensity={4} distance={4} />
      </group>

      {game.towers.map((t) => <TowerModel key={t.id} tower={t} selected={t.id === selectedTowerId} />)}
      {selectedTower && <RangeRing x={selectedTower.x} z={selectedTower.z} range={game.rangeOf(selectedTower)} color={TOWERS[selectedTower.type].color} />}

      {/* Placement ghost */}
      {hovered && <group position={[ox(hovered.x), 0, oz(hovered.z)]}>
        {selectedType && (
          <RangeRing x={0} z={0} range={TOWERS[selectedType].range} color={TOWERS[selectedType].color} valid={game.canPlace(hovered.x, hovered.z) && game.credits >= TOWERS[selectedType].cost} />
        )}
        <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.96, 0.96]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.16} toneMapped={false} /></mesh>
      </group>}

      <instancedMesh ref={enemies} args={[undefined, undefined, MAX_ENEMIES]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial emissiveIntensity={0.6} flatShading toneMapped={false} />
      </instancedMesh>

      {Array.from({ length: 28 }, (_, i) => (
        <mesh key={i} ref={(el) => { beams.current[i] = el; }} visible={false}>
          <boxGeometry args={[1, 0.05, 0.05]} /><meshBasicMaterial toneMapped={false} />
        </mesh>
      ))}
      {Array.from({ length: 32 }, (_, i) => (
        <mesh key={i} ref={(el) => { pops.current[i] = el; }} visible={false}>
          <sphereGeometry args={[0.5, 8, 8]} /><meshBasicMaterial transparent toneMapped={false} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
      ))}
    </>
  );
}
