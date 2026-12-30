import { useMemo, useRef, type MutableRefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { ARENA, CORE_MAX, CORE_RADIUS, ENEMIES, PICKUPS, STEP, type EnemyType, type Game, type GameEvent, type Input } from "./engine";
import Bloom from "../../world/Bloom";
import { glow } from "../../world/glow";
import { THEME } from "../../theme";

export interface Controls {
  keys: Set<string>;
  joy: { x: number; z: number };
  mouse: boolean; // the mouse is over the arena
  mouseAt: number; // last time it moved, in ms
  rollback: boolean;
}

interface Props {
  gameRef: MutableRefObject<Game>;
  controls: MutableRefObject<Controls>;
  running: MutableRefObject<boolean>;
  popups: MutableRefObject<(HTMLDivElement | null)[]>;
  onEvents: (events: GameEvent[]) => void;
  bloom: boolean;
}

const CAP: Record<EnemyType, number> = { bug: 220, swarm: 220, retry: 80, mini: 160, leak: 24, boss: 4 };
const TYPES = Object.keys(CAP) as EnemyType[];
const MAX_BULLETS = 320;
const MAX_PARTS = 520;
const MAX_PICKUPS = 16;

function geometryFor(type: EnemyType): THREE.BufferGeometry {
  switch (type) {
    case "bug": { const g = new THREE.OctahedronGeometry(1, 0); g.scale(1.1, 0.55, 0.8); return g; }
    case "swarm": return new THREE.TetrahedronGeometry(1, 0);
    case "retry": return new THREE.IcosahedronGeometry(1, 0);
    case "mini": return new THREE.IcosahedronGeometry(1, 0);
    case "leak": return new THREE.SphereGeometry(1, 18, 14);
    case "boss": return new THREE.DodecahedronGeometry(1, 0);
  }
}

const WHITE = new THREE.Color("#ffffff");

export default function Arena({ gameRef, controls, running, popups, onEvents, bloom }: Props) {
  const { camera, size, pointer, raycaster } = useThree();
  const acc = useRef(0);
  const shake = useRef(0);
  const coreFlash = useRef(0);
  const enemyMeshes = useRef<Partial<Record<EnemyType, THREE.InstancedMesh | null>>>({});
  const bullets = useRef<THREE.InstancedMesh>(null);
  const parts = useRef<THREE.InstancedMesh>(null);
  const pickupRefs = useRef<(THREE.Group | null)[]>([]);
  const player = useRef<THREE.Group>(null);
  const orbs = useRef<(THREE.Mesh | null)[]>([]);
  const core = useRef<THREE.Group>(null);
  const coreMat = useRef<THREE.MeshStandardMaterial>(null);
  const coreRings = useRef<THREE.Group>(null);
  const wave = useRef<THREE.Mesh>(null);
  const waveLife = useRef(0);
  const thruster = useRef<THREE.Mesh>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(() => new THREE.Color(), []);
  const plane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), []);
  const hit = useMemo(() => new THREE.Vector3(), []);
  const proj = useMemo(() => new THREE.Vector3(), []);
  const camTarget = useMemo(() => new THREE.Vector3(), []);
  const geos = useMemo(() => Object.fromEntries(TYPES.map((t) => [t, geometryFor(t)])) as Record<EnemyType, THREE.BufferGeometry>, []);
  const p = useMemo(() => ({
    pos: new Float32Array(MAX_PARTS * 3), vel: new Float32Array(MAX_PARTS * 3), life: new Float32Array(MAX_PARTS),
    max: new Float32Array(MAX_PARTS), col: Array.from({ length: MAX_PARTS }, () => new THREE.Color()), cursor: 0,
  }), []);
  const pops = useMemo(() => ({ life: new Float32Array(16), x: new Float32Array(16), z: new Float32Array(16), cursor: 0 }), []);
  const healthy = useMemo(() => new THREE.Color(THEME.primary), []);
  const warn = useMemo(() => new THREE.Color(THEME.secondary), []);
  const danger = useMemo(() => new THREE.Color("#ff5d73"), []);
  const grid = useMemo(() => {
    const g = new THREE.PolarGridHelper(ARENA, 16, 6, 64, "#2a3156", "#1c2140");
    g.position.y = 0.01;
    return g;
  }, []);

  const burst = (x: number, z: number, hex: string, n: number, speed = 6) => {
    for (let i = 0; i < n; i++) {
      const k = p.cursor++ % MAX_PARTS;
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.4 + Math.random());
      p.pos.set([x, 0.5, z], k * 3);
      p.vel.set([Math.cos(a) * s, 2 + Math.random() * 5, Math.sin(a) * s], k * 3);
      p.life[k] = p.max[k] = 0.5 + Math.random() * 0.5;
      p.col[k].set(hex).multiplyScalar(1.9);
    }
  };

  const popup = (x: number, z: number, text: string, big = false) => {
    const k = pops.cursor++ % 16;
    const el = popups.current[k];
    if (!el) return;
    pops.life[k] = big ? 1.4 : 0.8;
    pops.x[k] = x; pops.z[k] = z;
    el.textContent = text;
    el.dataset.big = big ? "1" : "0";
  };

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05);
    const game = gameRef.current;
    const c = controls.current;

    // ----- simulation
    if (running.current && !game.over) {
      acc.current += dt;
      let aim: Input["aim"] = null;
      // Aim with the mouse while it is in use; after 1.5 s of stillness, fall back to auto-aim.
      if (c.mouse && performance.now() - c.mouseAt < 1500) {
        raycaster.setFromCamera(pointer, camera);
        if (raycaster.ray.intersectPlane(plane, hit)) {
          // Aim assist: lock onto the bug nearest the cursor, so aiming feels good without pixel precision.
          let best = 3.2 * 3.2, tx = hit.x, tz = hit.z;
          for (const e of game.enemies) {
            const d = (e.x - hit.x) ** 2 + (e.z - hit.z) ** 2;
            if (d < best) { best = d; tx = e.x; tz = e.z; }
          }
          aim = { x: tx, z: tz };
        }
      }
      let mx = c.joy.x, mz = c.joy.z;
      if (c.keys.has("left")) mx -= 1;
      if (c.keys.has("right")) mx += 1;
      if (c.keys.has("up")) mz -= 1;
      if (c.keys.has("down")) mz += 1;
      let steps = 0;
      while (acc.current >= STEP && steps++ < 5) {
        game.step({ move: { x: mx, z: mz }, aim, rollback: c.rollback });
        c.rollback = false;
        acc.current -= STEP;
      }
    }

    // ----- events to effects
    const events = game.events.splice(0);
    for (const ev of events) {
      if (ev.kind === "kill") {
        const big = ev.type === "boss" || ev.type === "leak";
        burst(ev.x, ev.z, ENEMIES[ev.type].color, big ? 90 : ev.type === "swarm" || ev.type === "mini" ? 8 : 16, big ? 10 : 6);
        if (big || ev.score >= 40) popup(ev.x, ev.z, `+${ev.score}`, big);
        if (ev.type === "boss") shake.current = Math.max(shake.current, 1.2);
      } else if (ev.kind === "core") {
        shake.current = Math.max(shake.current, 0.35 + ev.damage / 40);
        coreFlash.current = 1;
        burst(0, 0, "#ff5d73", 14, 5);
      } else if (ev.kind === "pickup") {
        burst(ev.x, ev.z, PICKUPS[ev.type].color, 24, 4);
        popup(ev.x, ev.z, PICKUPS[ev.type].name);
      } else if (ev.kind === "rollback") {
        shake.current = 0.8;
        waveLife.current = 1;
      } else if (ev.kind === "bump") {
        shake.current = Math.max(shake.current, 0.25);
      } else if (ev.kind === "over") {
        burst(0, 0, "#ff5d73", 160, 12);
        shake.current = 1.5;
      }
    }
    if (events.length) onEvents(events);

    // ----- camera: framed for the aspect ratio, leaning toward the player, with shake
    const aspect = size.width / Math.max(1, size.height);
    const dist = Math.max(1, 1.25 / Math.min(aspect, 1.25));
    const pl = game.player;
    shake.current = Math.max(0, shake.current - dt * 2.4);
    const s = shake.current * shake.current * 0.6;
    const tx = pl.x * 0.12 + (Math.random() - 0.5) * s;
    const tz = pl.z * 0.08 + (Math.random() - 0.5) * s;
    camera.position.lerp(camTarget.set(tx, 25 * dist, 13 * dist + tz), 1 - Math.exp(-dt * 6));
    camera.lookAt(tx * 0.6, 0, 0.6 + tz * 0.6);

    // ----- player
    if (player.current) {
      player.current.position.set(pl.x, 0.6 + Math.sin(state.clock.elapsedTime * 3) * 0.06, pl.z);
      player.current.rotation.set(pl.vz * 0.04, -Math.atan2(pl.aimZ, pl.aimX), -pl.vx * 0.03, "YXZ");
      player.current.visible = !game.over;
    }
    if (thruster.current) thruster.current.scale.setScalar(0.7 + Math.min(1, Math.hypot(pl.vx, pl.vz) / 9) * 0.8 + Math.random() * 0.15);
    orbs.current.forEach((m, i) => {
      if (!m) return;
      m.visible = game.cache > 0 && !game.over;
      const a = game.time * 5 + i * Math.PI;
      m.position.set(pl.x + Math.cos(a) * 1.4, 0.6, pl.z + Math.sin(a) * 1.4);
    });

    // ----- core
    const hp = game.core / CORE_MAX;
    coreFlash.current = Math.max(0, coreFlash.current - dt * 3);
    if (coreMat.current) {
      color.copy(hp > 0.5 ? warn : danger).lerp(hp > 0.5 ? healthy : warn, hp > 0.5 ? (hp - 0.5) * 2 : hp * 2);
      coreMat.current.emissive.copy(color).lerp(WHITE, coreFlash.current * 0.7);
      coreMat.current.emissiveIntensity = 0.55 + coreFlash.current * 2.5 + Math.sin(state.clock.elapsedTime * (hp < 0.3 ? 10 : 2)) * 0.3;
    }
    if (coreRings.current) coreRings.current.rotation.y += dt * (0.6 + (1 - hp) * 2);
    if (core.current) core.current.scale.setScalar(1 + coreFlash.current * 0.08);

    // ----- enemies
    const counts: Record<EnemyType, number> = { bug: 0, swarm: 0, retry: 0, mini: 0, leak: 0, boss: 0 };
    for (const e of game.enemies) {
      const mesh = enemyMeshes.current[e.type];
      const i = counts[e.type];
      if (!mesh || i >= CAP[e.type]) continue;
      counts[e.type]++;
      const r = e.radius * (1 + e.flash * 2);
      dummy.position.set(e.x, e.type === "boss" ? 1.6 : e.type === "leak" ? r * 0.8 : 0.45 + Math.sin(e.t * 8) * (e.type === "swarm" ? 0.1 : 0.04), e.z);
      dummy.rotation.set(e.type === "retry" || e.type === "mini" || e.type === "boss" ? e.t * 2 : 0, e.type === "bug" ? Math.atan2(-e.x, -e.z) : e.t * 3, 0);
      if (e.type === "leak") dummy.scale.set(r, r * (0.9 + Math.sin(e.t * 3) * 0.08), r);
      else dummy.scale.setScalar(r);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      color.set(ENEMIES[e.type].color).multiplyScalar(e.flash > 0 ? 3 : 1.35);
      mesh.setColorAt(i, color);
    }
    for (const t of TYPES) {
      const mesh = enemyMeshes.current[t];
      if (!mesh) continue;
      mesh.count = counts[t];
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    // ----- bullets
    if (bullets.current) {
      let n = 0;
      for (const b of game.bullets) {
        if (n >= MAX_BULLETS) break;
        dummy.position.set(b.x, 0.6, b.z);
        dummy.rotation.set(0, -Math.atan2(b.vz, b.vx), 0);
        dummy.scale.set(0.55, 0.09, 0.09);
        dummy.updateMatrix();
        bullets.current.setMatrixAt(n++, dummy.matrix);
      }
      bullets.current.count = n;
      bullets.current.instanceMatrix.needsUpdate = true;
    }

    // ----- pickups
    pickupRefs.current.forEach((g, i) => {
      if (!g) return;
      const k = game.pickups[i];
      g.visible = !!k && (k.life > 2 || Math.floor(k.life * 8) % 2 === 0);
      if (!k) return;
      g.position.set(k.x, 0.7 + Math.sin(state.clock.elapsedTime * 4 + i) * 0.15, k.z);
      g.rotation.y = state.clock.elapsedTime * 2;
      const m = g.children[0] as THREE.Mesh;
      (m.material as THREE.MeshBasicMaterial).color.set(PICKUPS[k.type].color).multiplyScalar(2.4);
    });

    // ----- particles
    if (parts.current) {
      let n = 0;
      for (let k = 0; k < MAX_PARTS; k++) {
        if (p.life[k] <= 0) continue;
        p.life[k] -= dt;
        p.vel[k * 3 + 1] -= 14 * dt;
        p.pos[k * 3] += p.vel[k * 3] * dt;
        p.pos[k * 3 + 1] = Math.max(0.05, p.pos[k * 3 + 1] + p.vel[k * 3 + 1] * dt);
        p.pos[k * 3 + 2] += p.vel[k * 3 + 2] * dt;
        const f = Math.max(0, p.life[k] / p.max[k]);
        dummy.position.set(p.pos[k * 3], p.pos[k * 3 + 1], p.pos[k * 3 + 2]);
        dummy.rotation.set(k, k * 2, 0);
        dummy.scale.setScalar(0.16 * f + 0.02);
        dummy.updateMatrix();
        parts.current.setMatrixAt(n, dummy.matrix);
        parts.current.setColorAt(n, p.col[k]);
        n++;
      }
      parts.current.count = n;
      parts.current.instanceMatrix.needsUpdate = true;
      if (parts.current.instanceColor) parts.current.instanceColor.needsUpdate = true;
    }

    // ----- rollback shockwave
    if (wave.current) {
      waveLife.current = Math.max(0, waveLife.current - dt * 1.4);
      wave.current.visible = waveLife.current > 0;
      const r = (1 - waveLife.current) * ARENA * 1.2 + 0.5;
      wave.current.scale.set(r, r, r);
      (wave.current.material as THREE.MeshBasicMaterial).opacity = waveLife.current;
    }

    // ----- floating text, projected to screen
    for (let k = 0; k < 16; k++) {
      const el = popups.current[k];
      if (!el) continue;
      if (pops.life[k] <= 0) { el.style.opacity = "0"; continue; }
      pops.life[k] -= dt;
      proj.set(pops.x[k], 1.2 + (1 - pops.life[k]) * 1.5, pops.z[k]).project(camera);
      el.style.opacity = String(Math.min(1, pops.life[k] * 2));
      el.style.transform = `translate(-50%, -50%) translate(${((proj.x + 1) / 2) * size.width}px, ${((1 - proj.y) / 2) * size.height}px)`;
    }
  });

  return (
    <>
      <color attach="background" args={[THEME.bg]} />
      <fog attach="fog" args={[THEME.bg, 30, 60]} />
      <ambientLight intensity={0.9} color="#8f98d8" />
      <directionalLight position={[6, 14, 8]} intensity={1.4} color="#dbe2ff" />
      <pointLight position={[0, 3, 0]} intensity={14} distance={12} color={THEME.primary} />

      {/* Arena */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
        <circleGeometry args={[ARENA, 64]} />
        <meshStandardMaterial color="#0f1220" roughness={0.9} />
      </mesh>
      <primitive object={grid} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
        <ringGeometry args={[ARENA - 0.08, ARENA + 0.08, 128]} />
        <meshBasicMaterial color={glow(THEME.secondary, 1.25)} toneMapped={false} />
      </mesh>
      <mesh position={[0, -0.6, 0]}>
        <cylinderGeometry args={[ARENA, ARENA - 0.6, 1.2, 64, 1, true]} />
        <meshStandardMaterial color="#151a2e" side={THREE.DoubleSide} />
      </mesh>

      {/* Core: a server rack with spinning rings */}
      <group ref={core}>
        <mesh position={[0, 1.1, 0]}>
          <boxGeometry args={[CORE_RADIUS * 1.2, 2.2, CORE_RADIUS * 1.2]} />
          <meshStandardMaterial ref={coreMat} color="#1a1f36" emissive={THEME.primary} emissiveIntensity={1.4} flatShading toneMapped={false} />
        </mesh>
        {[0.45, 0.9, 1.35, 1.8].map((y) => (
          <mesh key={y} position={[0, y, CORE_RADIUS * 0.61]}>
            <planeGeometry args={[CORE_RADIUS * 0.9, 0.12]} />
            <meshBasicMaterial color={glow("#ffffff", 1.1)} toneMapped={false} />
          </mesh>
        ))}
        <group ref={coreRings} position={[0, 1.2, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[CORE_RADIUS + 0.4, 0.04, 6, 64]} /><meshBasicMaterial color={glow(THEME.primary, 1.6)} toneMapped={false} /></mesh>
          <mesh rotation={[Math.PI / 2.6, 0.4, 0]}><torusGeometry args={[CORE_RADIUS + 0.7, 0.03, 6, 64]} /><meshBasicMaterial color={glow(THEME.secondary, 1.4)} toneMapped={false} /></mesh>
        </group>
      </group>

      {/* Player drone */}
      <group ref={player}>
        <mesh rotation={[0, 0, -Math.PI / 2]}><coneGeometry args={[0.32, 0.95, 4]} /><meshStandardMaterial color="#e8ecff" emissive={THEME.secondary} emissiveIntensity={0.6} flatShading /></mesh>
        <mesh position={[-0.15, 0, 0]}><boxGeometry args={[0.35, 0.08, 1.1]} /><meshStandardMaterial color="#b9c1e6" flatShading /></mesh>
        <mesh position={[0.15, 0.12, 0]}><sphereGeometry args={[0.13, 10, 8]} /><meshBasicMaterial color={glow(THEME.primary, 3)} toneMapped={false} /></mesh>
        <mesh ref={thruster} position={[-0.55, 0, 0]}><sphereGeometry args={[0.14, 8, 6]} /><meshBasicMaterial color={glow(THEME.secondary, 4)} toneMapped={false} /></mesh>
        <pointLight color={THEME.secondary} intensity={6} distance={4} />
      </group>
      {[0, 1].map((i) => (
        <mesh key={i} ref={(el) => { orbs.current[i] = el; }} visible={false}>
          <icosahedronGeometry args={[0.28, 0]} />
          <meshBasicMaterial color={glow(THEME.primary, 3)} toneMapped={false} />
        </mesh>
      ))}

      {/* Enemies, one instanced mesh per type */}
      {TYPES.map((t) => (
        <instancedMesh key={t} ref={(el) => { enemyMeshes.current[t] = el; }} args={[geos[t], undefined, CAP[t]]} frustumCulled={false}>
          <meshStandardMaterial flatShading toneMapped={false} transparent={t === "leak"} opacity={t === "leak" ? 0.85 : 1} emissive="#000000" roughness={0.5} />
        </instancedMesh>
      ))}

      <instancedMesh ref={bullets} args={[undefined, undefined, MAX_BULLETS]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color={glow("#b8f6ff", 2.2)} toneMapped={false} />
      </instancedMesh>

      {Array.from({ length: MAX_PICKUPS }, (_, i) => (
        <group key={i} ref={(el) => { pickupRefs.current[i] = el; }} visible={false}>
          <mesh><octahedronGeometry args={[0.36, 0]} /><meshBasicMaterial toneMapped={false} /></mesh>
          <mesh rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.55, 0.03, 6, 24]} /><meshBasicMaterial color={glow("#ffffff", 1.5)} toneMapped={false} /></mesh>
        </group>
      ))}

      <instancedMesh ref={parts} args={[undefined, undefined, MAX_PARTS]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>

      <mesh ref={wave} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.3, 0]} visible={false}>
        <ringGeometry args={[0.92, 1, 96]} />
        <meshBasicMaterial color={glow(THEME.secondary, 3)} transparent toneMapped={false} depthWrite={false} />
      </mesh>

      {bloom && <Bloom strength={0.55} radius={0.35} threshold={1.0} />}
    </>
  );
}
