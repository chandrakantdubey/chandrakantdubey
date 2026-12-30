import * as THREE from "three";

/** A colour pushed above 1.0 so the bloom pass picks it up. Use with toneMapped={false}. */
export function glow(hex: string, intensity = 2.2): THREE.Color {
  return new THREE.Color(hex).multiplyScalar(intensity);
}
