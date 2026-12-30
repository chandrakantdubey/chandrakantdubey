import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Stars } from "@react-three/drei";
import * as THREE from "three";
import { DioramaScene, type DioramaId } from "./Dioramas";
import Bloom from "./Bloom";
import { THEME } from "../theme";
import { prefersReducedMotion } from "./support";

/** Slow orbit around the islet, leaning toward the pointer. */
function Orbit({ distance, height, animate, start }: { distance: number; height: number; animate: boolean; start: number }) {
  const { camera, size } = useThree();
  const az = useRef(start);
  const lean = useRef({ x: 0, y: 0 });
  const target = useMemo(() => new THREE.Vector3(), []);
  useEffect(() => {
    const move = (e: PointerEvent) => {
      lean.current.x = (e.clientX / window.innerWidth - 0.5) * 2;
      lean.current.y = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    window.addEventListener("pointermove", move, { passive: true });
    return () => window.removeEventListener("pointermove", move);
  }, []);
  useFrame((_, dt) => {
    if (animate) az.current += dt * 0.12;
    const fit = Math.min(1.5, Math.max(1, 1.1 / (size.width / Math.max(1, size.height))));
    const a = az.current + lean.current.x * 0.25;
    target.set(Math.cos(a) * distance * fit, (height - lean.current.y * 0.8) * fit, Math.sin(a) * distance * fit);
    camera.position.lerp(target, 1 - Math.exp(-dt * 3));
    camera.lookAt(0, 1.3, 0);
  });
  return null;
}

interface Props {
  id: DioramaId;
  /** Starting angle, so neighbouring scenes do not all face the same way. */
  start?: number;
  distance?: number;
  height?: number;
  label: string;
}

/**
 * A small 3D scene that exists only while it is near the screen. Mounting and unmounting
 * keeps the page to one or two live WebGL contexts however far you scroll.
 */
export default function Diorama({ id, start = 0.8, distance = 9.5, height = 5.2, label }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [visible, setVisible] = useState(false);
  const [ready, setReady] = useState(false);
  const [reduce] = useState(prefersReducedMotion);
  const [fancy] = useState(() => (navigator.hardwareConcurrency ?? 8) > 4 && window.innerWidth > 760);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const mount = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "300px 0px" });
    const play = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0 });
    mount.observe(el);
    play.observe(el);
    return () => { mount.disconnect(); play.disconnect(); };
  }, []);

  useEffect(() => { if (!near) setReady(false); }, [near]);

  return (
    <div ref={host} className={"diorama" + (ready ? " is-ready" : "")} role="img" aria-label={label}>
      {near && (
        <Canvas
          frameloop={visible && !document.hidden ? "always" : "never"}
          dpr={[1, fancy ? 1.75 : 1.5]}
          camera={{ position: [6, 5, 7], fov: 38, near: 0.1, far: 100 }}
          gl={{ antialias: !fancy, powerPreference: "high-performance" }}
          onCreated={() => setReady(true)}
        >
          <color attach="background" args={[THEME.bg]} />
          <hemisphereLight args={["#9fb2ff", "#120a30", 1.15]} />
          <directionalLight position={[-6, 9, 5]} intensity={1.3} color="#e9efff" />
          <directionalLight position={[6, 4, -6]} intensity={0.7} color={THEME.secondary} />
          <Stars radius={30} depth={12} count={300} factor={2} saturation={0} fade speed={reduce ? 0 : 0.4} />
          <DioramaScene id={id} animate={!reduce} />
          <Orbit distance={distance} height={height} animate={!reduce} start={start} />
          {fancy && <Bloom strength={0.55} radius={0.45} threshold={1.0} />}
        </Canvas>
      )}
    </div>
  );
}
