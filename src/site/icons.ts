import { Gamepad2, Hammer, Terminal, Zap } from "lucide-react";
import type { StationId } from "../content/site";

export const STATION_ICONS: Record<StationId, typeof Gamepad2> = { game: Gamepad2, chaos: Zap, forge: Hammer, terminal: Terminal };
