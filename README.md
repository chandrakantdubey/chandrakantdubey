# Chandrakant Dubey, portfolio

A portfolio built as a floating 3D island at night. Each project is a building that says what it does, from a Frankenstein lab for Project Reanimate to an EV charging canopy for EVerest on QNX. Four stations on the island hold things you can use:

| Station | What it is |
| :--- | :--- |
| **On Call** | A twin-stick arcade game. Fly a drone around a server core and fix bugs, DDoS packets, retry storms and memory leaks before they reach production. A Friday deploy boss turns up every fifth wave. |
| **Chaos Lab** | An incident puzzle on the architecture of Blackout Protocol. Break services, change protections on each connection, and fix each incident in as few changes as possible. |
| **The Forge** | A system builder with client contracts, a live load test and 1 to 3 stars. Share the design as a link, export a PNG, or send it to me as a project brief. |
| **Terminal** | A working shell. `help` is a good start. `sudo hire-me` is a better one. |

Featured work: EVerest on QNX, Loomix, Mercury, Blast Radius and Skybreak, each with its own small 3D islet further down the page. Also on the island: Project Reanimate, RepoReady, Jan Aushadhi Counter, AI Concepts Atlas and cli-silly.

Colors live in `src/theme.ts` (cyan, violet and hot pink on deep navy) and are mirrored as CSS variables in `src/styles.css`.

[Live site](https://chandrakantdubey.vercel.app/) · [LinkedIn](https://www.linkedin.com/in/chandra-kant-dubey/) · [Email](mailto:919chandrakant@gmail.com)

## Stack

React 19, TypeScript, Vite, Tailwind CSS 4, three.js through `@react-three/fiber` and `drei` (bloom uses the passes that ship with three.js), Zustand. Every game sound is synthesized with WebAudio. The contact form posts to a Vercel Function that sends mail through Resend (see [`api/README.md`](./api/README.md)).

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # engine, balance, scoring and contact API tests
npm run lint
npm run build      # typecheck, build, bundle-budget check
```

The contact API needs `RESEND_API_KEY` on Vercel. Without it the form falls back to opening your email app.

## How it is organised

```
src/
  content/       copy and project data (one place to edit text)
  world/         the 3D island: scene, camera rig, WebGL detection
  site/          header, hero and page sections
  stations/
    game/        On Call engine (pure, tested), 3D arena, HUD, synthesized sound
    chaos/       failure-propagation engine (pure, tested), 3D board, panel
    forge/       load-test model (pure, tested), 3D board, share and export
    terminal/    command engine (pure, tested), UI
  contact/       contact form and mailto fallback
api/contact.ts   serverless contact endpoint
scripts/         tests and the bundle-budget check
```

Each station's rules live in a framework-free `engine.ts` or `model.ts`, so they run in Node tests without a browser. `scripts/test-game.mjs` plays On Call with scripted bots to keep the difficulty honest: doing nothing loses fast, standing still dies at the first boss, and a skilled bot reaches wave 15. The Forge and Chaos Lab tests check that every contract and incident is solvable, and that brute force does not earn three stars.

## Performance and accessibility

- First load is about 75 KiB of gzipped JavaScript. three.js and each station are lazy chunks, enforced by `npm run test:budget`.
- The 3D scene pauses when it is off screen or a station is open.
- Every station opens from a regular button, so the whole site works without using the 3D scene. Lite mode, no WebGL and reduced-motion settings are all handled.
- Station overlays trap focus, close on Escape and return focus to where they were opened.
