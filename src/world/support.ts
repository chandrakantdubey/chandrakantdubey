import type { StationId } from "../content/site";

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

export const ISLAND_RADIUS = 10.4;
export const STATION_RADIUS = 3.6;
export const PROJECT_RADIUS = 7.7;

/** Stations sit on an inner ring, projects on an outer ring. */
export const STATION_ANGLE: Record<StationId, number> = { game: 45, chaos: 135, forge: 225, terminal: 315 };

export function polar(angleDeg: number, radius: number): [number, number] {
  const a = (angleDeg * Math.PI) / 180;
  return [Math.cos(a) * radius, Math.sin(a) * radius];
}

export function stationPosition(id: StationId): [number, number, number] {
  const [x, z] = polar(STATION_ANGLE[id], STATION_RADIUS);
  return [x, 0, z];
}

export function projectAngle(index: number, count: number): number {
  return (360 / count) * index + 90;
}

export function projectPosition(index: number, count: number): [number, number, number] {
  const [x, z] = polar(projectAngle(index, count), PROJECT_RADIUS);
  return [x, 0, z];
}
