import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { plugin } from "bun";
import { compile, compileModule } from "svelte/compiler";

GlobalRegistrator.register({ url: "https://shop.test/games" });
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

plugin({
  name: "svelte",
  setup(build) {
    build.onLoad({ filter: /\.svelte(\?server)?$/ }, async ({ path }) => {
      const [filename, server] = path.split("?");
      const { js } = compile(await Bun.file(filename).text(), {
        filename,
        generate: server ? "server" : "client",
      });
      return { contents: js.code, loader: "js" };
    });
    build.onLoad({ filter: /\.svelte\.ts$/ }, async ({ path }) => {
      const transpiler = new Bun.Transpiler({ loader: "ts" });
      const source = transpiler.transformSync(await Bun.file(path).text());
      const { js } = compileModule(source, { filename: path });
      return { contents: js.code, loader: "js" };
    });
  },
});
