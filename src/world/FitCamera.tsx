import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";

/** Moves the camera back on narrow canvases so a board that fits on desktop is not cropped on a phone. */
export default function FitCamera({ base, wideAspect = 1.05 }: { base: [number, number, number]; wideAspect?: number }) {
  const { camera, size } = useThree();
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height);
    const k = Math.min(2.7, Math.max(1, wideAspect / aspect));
    camera.position.set(base[0] * k, base[1] * k, base[2] * k);
    camera.lookAt(new THREE.Vector3(0, 0, 0));
    camera.updateProjectionMatrix();
  }, [camera, size.width, size.height, base, wideAspect]);
  return null;
}
