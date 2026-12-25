import { fileURLToPath } from "node:url";
import react from "@astrojs/react";
import svelte from "@astrojs/svelte";
import { defineConfig } from "astro/config";

const styles = fileURLToPath(new URL("../src/styles.css", import.meta.url));

export default defineConfig({
  server: { port: 5173 },
  devToolbar: { enabled: false },
  integrations: [react(), svelte()],
  vite: { resolve: { alias: { "@draguta/keepcase/styles.css": styles } } },
});
