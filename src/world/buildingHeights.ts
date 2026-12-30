import type { BuildingKind } from "../content/site";

/** Height of each project building, used to place its label. */
export const BUILDING_HEIGHT: Record<BuildingKind, number> = {
  lab: 3.6, charger: 2.0, radar: 3.0, phone: 3.0, planet: 3.4, crane: 2.6, pharmacy: 2.7, target: 2.7, library: 3.2, terminal: 2.6,
};
