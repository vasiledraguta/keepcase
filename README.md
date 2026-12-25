# `@draguta/keepcase`

Interactive 3D game cases and discs for React, Svelte, Astro, and plain JavaScript.

<img src="https://raw.githubusercontent.com/vasiledraguta/keepcase/main/.github/demo.webp" alt="A game case being spun, opened, and its disc taken out and flipped" width="540">

## Install

```bash
npm install @draguta/keepcase
```

## Usage

```tsx
import "@draguta/keepcase/styles.css";
import { GameCase } from "@draguta/keepcase/react";

const game = { id: "tekken-3", title: "Tekken 3", cover: "/tekken-3.webp" };

export const Game = () => <GameCase item={game} />;
```

In Svelte and Astro, use the same `<GameCase item={game} />` and import it from `@draguta/keepcase/svelte` or `@draguta/keepcase/astro`. Without a framework, use the [JavaScript viewer](https://github.com/vasiledraguta/keepcase/blob/main/docs/viewer.md).

## Docs

- [Shelves](https://github.com/vasiledraguta/keepcase/blob/main/docs/shelf.md): open cases in a dialog from a list of games
- [Case design](https://github.com/vasiledraguta/keepcase/blob/main/docs/case.md): plastic, foil, spine, disc, and back cover
- [Options and controls](https://github.com/vasiledraguta/keepcase/blob/main/docs/options.md): fonts, speed, focus, and keys
- [JavaScript viewer](https://github.com/vasiledraguta/keepcase/blob/main/docs/viewer.md): build your own UI around a case
- [Contributing](https://github.com/vasiledraguta/keepcase/blob/main/CONTRIBUTING.md)

## License

[MIT](https://github.com/vasiledraguta/keepcase/blob/main/LICENSE) for the code. The game artwork in the demo and playground belongs to its publishers, and is not in the npm package. The playground fonts use the [SIL Open Font License](https://github.com/vasiledraguta/keepcase/tree/main/playground/public/fonts).
