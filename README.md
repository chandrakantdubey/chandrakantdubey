# Chandrakant Dubey, portfolio

A portfolio built as a small floating 3D island. The six projects are buildings. Four stations hold things you can use:

| Station | What it is |
| :--- | :--- |
| **Blast Radius** | A 3D tower-defense game. Rate limiters, caches, circuit breakers and autoscalers defend a core from eight waves of traffic. |
| **Chaos Lab** | The architecture of Blackout Protocol. Kill, slow or flood services, change how they protect themselves, and read what actually happened. |
| **The Forge** | A system-design builder with a load test. Share the design as a link, export it as a PNG, or send it to me as a project brief. |
| **Operator Terminal** | A working terminal. `help` is a good start. `sudo hire-me` is a better one. |

[Live site](https://chandrakantdubey.vercel.app/) · [LinkedIn](https://www.linkedin.com/in/chandra-kant-dubey/) · [Résumé](https://chandrakantdubey.vercel.app/Chandrakant_Dubey.pdf) · [Email](mailto:919chandrakant@gmail.com)

## Stack

React 19, TypeScript, Vite, Tailwind CSS 4, three.js through `@react-three/fiber` and `drei`, Zustand. The contact form posts to a Vercel Function that sends mail through Resend (see [`api/README.md`](./api/README.md)).

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # engine, balance and contact API tests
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
    blast/       game engine (pure, tested), 3D board, HUD
    chaos/       failure-propagation engine (pure, tested), 3D board, panel
    forge/       load-test model (pure, tested), 3D board, share and export
    terminal/    command engine (pure, tested), UI
  contact/       contact form and mailto fallback
api/contact.ts   serverless contact endpoint
scripts/         tests and the bundle-budget check
```

Each station's rules live in a framework-free `engine.ts` or `model.ts`, so they run in Node tests without a browser. `scripts/test-blast.mjs` plays the game with scripted players to keep the difficulty honest: no towers loses early, a lazy player loses, and a sensible build wins.

## Performance and accessibility

- First load is about 70 KiB of gzipped JavaScript. three.js and each station are lazy chunks, enforced by `npm run test:budget`.
- The 3D scene pauses when it is off screen or a station is open.
- Every station opens from a regular button, so the whole site works without using the 3D scene. Lite mode, no WebGL and reduced-motion settings are all handled.
- Station overlays trap focus, close on Escape and return focus to where they were opened.
