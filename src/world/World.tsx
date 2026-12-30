import { useEffect, useRef, useState } from "react";
import { LabelLayer } from "./Label";
import { Canvas } from "@react-three/fiber";
import Scene from "./Scene";
import CameraRig from "./CameraRig";
import { useSite } from "../store";
import { prefersReducedMotion } from "./support";

/**
 * The 3D island. Renders only while it is on screen and no station overlay is open,
 * so a visitor who is playing a game is not also paying for a second GPU scene.
 */
export default function World() {
  const wrap = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const overlayOpen = useSite((s) => s.active !== null);
  const [reduce] = useState(prefersReducedMotion);
  const [lowPower] = useState(() => (navigator.hardwareConcurrency ?? 8) <= 4 || window.innerWidth < 700);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const paused = !visible || overlayOpen || document.hidden;
  return (
    <div ref={wrap} className="world-canvas" aria-hidden="true">
      <Canvas
        frameloop={paused ? "never" : "always"}
        dpr={lowPower ? [1, 1.5] : [1, 1.75]}
        camera={{ position: [12, 13.5, 24], fov: 40, near: 0.1, far: 160 }}
        gl={{ antialias: !lowPower, powerPreference: "high-performance" }}
      >
        <LabelLayer value={layer}>
          <Scene animate={!reduce} lowPower={lowPower} />
          <CameraRig reduceMotion={reduce} />
        </LabelLayer>
      </Canvas>
      <div ref={layer} className="label-layer" />
    </div>
  );
}
