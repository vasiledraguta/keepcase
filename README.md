# `@draguta/game-case`

Framework-agnostic interactive 3D physical game case and optical disc viewer built with Three.js. Works with Astro, React, Vue, Svelte, or plain HTML.

## Install

```bash
bun add @draguta/game-case
# or
npm install @draguta/game-case
```

## Quick Start

The viewer mounts into a positioned container with an explicit size (for example `position: relative; width: 100%; height: 100vh;` or an inset modal/dialog root).

```ts
import "@draguta/game-case/styles.css";
import { createCaseViewer } from "@draguta/game-case";

const viewer = createCaseViewer(document.getElementById("viewer-root")!, {
  fonts: {
    sans: "Inter, system-ui, sans-serif",
    mono: "JetBrains Mono, ui-monospace, monospace",
    hand: "Caveat, cursive",
  },
  loadDetails: async (id) => {
    const res = await fetch(`/games/${id}.json`);
    return res.ok ? res.json() : {};
  },
  onError: (err) => console.error("Failed to load case cover:", err),
});

viewer.show({
  id: "tekken-3",
  title: "Tekken 3",
  cover: "/covers/tekken-3.webp",
  meta: "1998",
  color: "#1e2a38",
  developer: "Namco",
  publisher: "Namco",
  disc: {
    ink: "#1b1b1b",
    logo: "/discs/tekken-3.webp",
  },
});

// Clean up when unmounting (e.g. React useEffect cleanup)
// viewer.destroy();
```

### CORS for Cross-Origin Images

Because cover art, disc logos, and screenshots are uploaded to WebGL textures and drawn onto 2D canvases, any cross-origin image URL is loaded with `crossOrigin = "anonymous"` and **must** serve a valid `Access-Control-Allow-Origin` header.

### Docking to a Shelf Element

Pass a `CaseDock` (`{ x, y, width, height }` from `element.getBoundingClientRect()`) as the second argument to `viewer.show(item, dock, hooks)` to animate the case pulling out of and returning to a spine on a shelf. Coordinates are automatically converted relative to the viewer container.

### Note Wrapping Helpers (Zero Three.js)

If you build a note editor alongside the viewer, import the layout constants and `wrapNote` from the lightweight `@draguta/game-case/notes` entry point (safe for Node/SSR and client):

```ts
import {
  NOTE_COLS,
  NOTE_ROWS,
  MAX_NOTE,
  wrapNote,
  noteRows,
} from "@draguta/game-case/notes";
```

## Local Development

```bash
bun install
bun run dev       # Launch the standalone 3D playground
bun run check     # Typecheck + Oxlint + Oxfmt check
bun run build     # Build dist/ (ESM + .d.ts + styles.css)
```

## Publishing to npm

```bash
npm pack --dry-run          # Runs check + build via prepack and lists shipped files
npm login                   # Once per machine
npm publish --access public
```
