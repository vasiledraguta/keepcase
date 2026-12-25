import { defineConfig } from "tsdown";

export default defineConfig({
  entry: {
    index: "src/index.ts",
    dialog: "src/dialog.ts",
    mount: "src/mount.ts",
    react: "src/react.tsx",
    "svelte/index": "src/svelte/index.ts",
    "svelte/shelf.svelte": "src/svelte/shelf.svelte.ts",
    "astro/index": "src/astro/index.ts",
    "astro/elements": "src/astro/elements.ts",
  },
  format: ["esm"],
  fixedExtension: false,
  dts: {
    sourcemap: true,
  },
  clean: true,
  sourcemap: true,
  deps: {
    neverBundle: [
      /^(three|react|svelte|astro)($|\/)/,
      /^\.\/\w+\.(svelte|astro)$/,
    ],
  },
  copy: [
    { from: "src/styles.css", to: "dist" },
    { from: "src/svelte/*.{svelte,d.ts}", to: "dist/svelte" },
    { from: "src/astro/*.astro", to: "dist/astro" },
  ],
});
