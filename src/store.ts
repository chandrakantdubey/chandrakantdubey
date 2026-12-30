import { create } from "zustand";
import type { StationId } from "./content/site";

interface SiteState {
  /** The station overlay that is currently open. */
  active: StationId | null;
  /** Project building the visitor selected in the 3D world. */
  selectedProject: string | null;
  /** Station or project the pointer is over, for 3D highlight. */
  hovered: string | null;
  /** Visitor turned off the 3D world (or it is unavailable). */
  lite: boolean;
  /** Text to start the contact form with, for example a Forge design brief. */
  contactDraft: string;
  open: (id: StationId) => void;
  close: () => void;
  selectProject: (id: string | null) => void;
  hover: (id: string | null) => void;
  setLite: (lite: boolean) => void;
  setContactDraft: (text: string) => void;
}

const LITE_KEY = "cd-lite";

function readLite(): boolean {
  try {
    return localStorage.getItem(LITE_KEY) === "1";
  } catch {
    return false;
  }
}

export const useSite = create<SiteState>((set) => ({
  active: null,
  selectedProject: null,
  hovered: null,
  lite: readLite(),
  contactDraft: "",
  open: (id) => set({ active: id, selectedProject: null }),
  close: () => set({ active: null }),
  selectProject: (id) => set({ selectedProject: id }),
  hover: (id) => set({ hovered: id }),
  setLite: (lite) => {
    try { localStorage.setItem(LITE_KEY, lite ? "1" : "0"); } catch { /* storage unavailable */ }
    set({ lite });
  },
  setContactDraft: (text) => set({ contactDraft: text }),
}));
