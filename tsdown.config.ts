import { defineConfig } from "tsdown";

export default defineConfig({
  entry: {
    index: "src/index.ts",
    notes: "src/notes.ts",
  },
  format: ["esm"],
  fixedExtension: false,
  dts: {
    sourcemap: false,
  },
  clean: true,
  sourcemap: true,
  deps: {
    neverBundle: [/^three($|\/)/],
  },
  copy: [{ from: "src/styles.css", to: "dist" }],
});
