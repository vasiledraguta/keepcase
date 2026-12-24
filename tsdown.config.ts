import { defineConfig } from "tsdown";

export default defineConfig({
  entry: {
    index: "src/index.ts",
    dialog: "src/dialog.ts",
    notes: "src/notes.ts",
  },
  format: ["esm"],
  fixedExtension: false,
  dts: {
    sourcemap: true,
  },
  clean: true,
  sourcemap: true,
  deps: {
    neverBundle: [/^three($|\/)/],
  },
  copy: [{ from: "src/styles.css", to: "dist" }],
});
