/**
 * The site's palette, shared by the 3D scenes. The CSS custom properties in styles.css
 * mirror these values, so a theme change is these two places.
 */
export const THEME = {
  bg: "#050816",
  primary: "#38e8ff", // electric cyan: buttons, links, glow
  secondary: "#8b7bff", // violet: second accent
  hot: "#ff5fa2", // pink: highlights and energy
  ok: "#59f0a7",
  warn: "#ffcf5c",
  danger: "#ff5d73",
  ground: "#1a2148",
  groundTop: "#222b5c",
  rock: "#141a3a",
} as const;
