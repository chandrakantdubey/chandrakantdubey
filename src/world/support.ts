export function hasWebGL(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return !!(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

export function prefersReducedMotion(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Layout of the island. Stations sit on an inner ring, projects on an outer ring. */
export const STATION_LAYOUT = {
  blast: { angle: 45, radius: 2.7 },
  chaos: { angle: 135, radius: 2.7 },
  forge: { angle: 225, radius: 2.7 },
  terminal: { angle: 315, radius: 2.7 },
} as const;

export const PROJECT_RADIUS = 6.1;

export function polar(angleDeg: number, radius: number): [number, number] {
  const a = (angleDeg * Math.PI) / 180;
  return [Math.cos(a) * radius, Math.sin(a) * radius];
}

export function stationPosition(id: keyof typeof STATION_LAYOUT): [number, number, number] {
  const { angle, radius } = STATION_LAYOUT[id];
  const [x, z] = polar(angle, radius);
  return [x, 0, z];
}

export function projectPosition(index: number): [number, number, number] {
  const [x, z] = polar(index * 60 + 15, PROJECT_RADIUS);
  return [x, 0, z];
}
