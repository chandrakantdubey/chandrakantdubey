import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useSite } from "../store";
import { projects } from "../content/site";
import { projectPosition, stationPosition } from "./support";

const HOME_RADIUS = 22;
const HOME_HEIGHT = 11;

/**
 * Slow idle orbit, drag to look around, and fly-ins for a focused station or project.
 * All motion is damped so there are no hard cuts, and reduced motion stops the idle orbit.
 */
export default function CameraRig({ reduceMotion }: { reduceMotion: boolean }) {
  const { camera, gl, size } = useThree();
  const state = useRef({ azimuth: 0.9, drag: 0, dragging: false, lastX: 0, pointerX: 0, pointerY: 0 });
  const look = useRef(new THREE.Vector3(0, 0.8, 0));
  const desired = useRef(new THREE.Vector3());
  const target = useRef(new THREE.Vector3());

  // On wide screens, push the island to the right so the headline has room.
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    if (size.width > 900) cam.setViewOffset(size.width, size.height, -size.width * 0.17, size.height * 0.02, size.width, size.height);
    else cam.clearViewOffset();
    cam.updateProjectionMatrix();
  }, [camera, size.width, size.height]);

  useEffect(() => {
    const el = gl.domElement;
    const s = state.current;
    const down = (e: PointerEvent) => { s.dragging = true; s.lastX = e.clientX; };
    const move = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      s.pointerX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      s.pointerY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      if (s.dragging) {
        s.azimuth -= (e.clientX - s.lastX) * 0.006;
        s.lastX = e.clientX;
      }
    };
    const up = () => { s.dragging = false; };
    el.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  }, [gl]);

  useFrame((_, dt) => {
    const s = state.current;
    const { active, selectedProject } = useSite.getState();
    let focus: [number, number, number] | null = null;
    if (active) focus = stationPosition(active);
    if (!focus && selectedProject) {
      const i = projects.findIndex((p) => p.id === selectedProject);
      if (i >= 0) focus = projectPosition(i);
    }

    if (!s.dragging && !focus && !reduceMotion) s.azimuth += dt * 0.045;

    if (focus) {
      // Approach from outside the ring, looking toward the middle of the island.
      const [fx, , fz] = focus;
      const len = Math.hypot(fx, fz) || 1;
      desired.current.set(fx + (fx / len) * 4.2, 3.2, fz + (fz / len) * 4.2);
      target.current.set(fx, 1.0, fz);
    } else {
      const aspect = size.width / Math.max(1, size.height);
      const fit = Math.min(1.6, Math.max(1, 1.15 / aspect)); // phones are narrow: step back
      const r = (HOME_RADIUS + s.pointerY * 0.5) * fit;
      desired.current.set(Math.cos(s.azimuth) * r, (HOME_HEIGHT - s.pointerY * 0.9) * fit, Math.sin(s.azimuth) * r);
      target.current.set(0, 0.8, 0);
    }
    const k = 1 - Math.exp(-dt * (focus ? 2.4 : 2.0));
    camera.position.lerp(desired.current, k);
    look.current.lerp(target.current, k);
    camera.lookAt(look.current);
  });

  return null;
}
