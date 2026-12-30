import { createContext, useContext, type ComponentProps, type MutableRefObject } from "react";
import { Html } from "@react-three/drei";

/**
 * drei's Html appends a DOM node next to the canvas and removes it on unmount. When the whole
 * canvas goes away first (closing a station), that removal throws. Giving every label a stable
 * layer element that we own avoids it.
 */
const LayerContext = createContext<MutableRefObject<HTMLElement | null> | null>(null);
export const LabelLayer = LayerContext.Provider;

export function Label(props: ComponentProps<typeof Html>) {
  const layer = useContext(LayerContext);
  return <Html {...props} portal={(layer ?? undefined) as MutableRefObject<HTMLElement> | undefined} />;
}
