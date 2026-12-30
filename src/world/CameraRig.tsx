import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useSite } from "../store";
import { projects } from "../content/site";
import { projectPosition, stationPosition } from "./support";

const HOME_RADIUS = 28;
const HOME_HEIGHT = 13.5;

/**
 * Slow idle orbit, drag to look around, and a fly-in when a station or project is focused.
 * All motion is damped. Reduced motion stops the idle orbit.
 */
export default function CameraRig({ reduceMotion }: { reduceMotion: boolean }) {
  const { camera, gl, size } = useThree();
  const state = useRef({ azimuth: 1.1, dragging: false, lastX: 0, pointerY: 0 });
  const look = useRef(new THREE.Vector3(0, 1, 0));
  const desired = useMemo(() => new THREE.Vector3(), []);
  const target = useMemo(() => new THREE.Vector3(), []);

  // On wide screens, shift the island right so the headline has room.
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    if (size.width > 900) cam.setViewOffset(size.width, size.height, -size.width * 0.21, size.height * 0.04, size.width, size.height);
    else cam.clearViewOffset();
    cam.updateProjectionMatrix();
  }, [camera, size.width, size.height]);

  useEffect(() => {
    const el = gl.domElement;
    const s = state.current;
    const down = (e: PointerEvent) => { s.dragging = true; s.lastX = e.clientX; };
    const move = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      s.pointerY = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height - 0.5) * 2));
      if (s.dragging) { s.azimuth -= (e.clientX - s.lastX) * 0.006; s.lastX = e.clientX; }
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
    let focus: [number, number, number] | null = active ? stationPosition(active) : null;
    if (!focus && selectedProject) {
      const i = projects.findIndex((p) => p.id === selectedProject);
      if (i >= 0) focus = projectPosition(i, projects.length);
    }
    if (!s.dragging && !focus && !reduceMotion) s.azimuth += dt * 0.04;

    const aspect = size.width / Math.max(1, size.height);
    const fit = Math.min(1.7, Math.max(1, 1.2 / aspect)); // narrow screens step back
    if (focus) {
      const [fx, , fz] = focus;
      const len = Math.hypot(fx, fz) || 1;
      desired.set(fx + (fx / len) * 6 * fit, 4.2 * fit, fz + (fz / len) * 6 * fit);
      target.set(fx * 0.85, 1.4, fz * 0.85);
    } else {
      const r = (HOME_RADIUS + s.pointerY * 0.6) * fit;
      desired.set(Math.cos(s.azimuth) * r, (HOME_HEIGHT - s.pointerY * 1.2) * fit, Math.sin(s.azimuth) * r);
      target.set(0, 0.5, 0);
    }
    const k = 1 - Math.exp(-dt * (focus ? 2.4 : 2));
    camera.position.lerp(desired, k);
    look.current.lerp(target, k);
    camera.lookAt(look.current);
  });

  return null;
}
