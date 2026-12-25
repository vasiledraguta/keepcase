# `@draguta/keepcase`

Framework-agnostic interactive 3D physical game case and optical disc viewer built with Three.js. Comes with components for React, Svelte, and Astro, and a plain JavaScript API for everything else.

![A game case being spun, opened, and its disc taken out and flipped](https://raw.githubusercontent.com/vasiledraguta/keepcase/main/.github/demo.webp)

## Install

```bash
bun add @draguta/keepcase
# or
npm install @draguta/keepcase
```

## Components

`GameCase` shows one case and follows its `item`. It fills the width of its parent as a square until you give it another size. The shelf wrapper opens a case in a dialog from any element inside it whose `data-case` is the `id` of an item.

### React

```tsx
import "@draguta/keepcase/styles.css";
import { GameCase, useCaseShelf } from "@draguta/keepcase/react";

function Games({ games }) {
  const shelf = useCaseShelf({ items: games });
  return (
    <>
      <GameCase item={games[0]} />
      <div ref={shelf}>
        {games.map((game) => (
          <button key={game.id} data-case={game.id}>
            {game.title}
          </button>
        ))}
      </div>
    </>
  );
}
```

### Svelte

```svelte
<script>
  import "@draguta/keepcase/styles.css";
  import { GameCase, caseShelf } from "@draguta/keepcase/svelte";

  let { games } = $props();
</script>

<GameCase item={games[0]} />
<div {@attach caseShelf(() => ({ items: games }))}>
  {#each games as game (game.id)}
    <button data-case={game.id}>{game.title}</button>
  {/each}
</div>
```

### Astro

```astro
---
import "@draguta/keepcase/styles.css";
import { CaseShelf, GameCase } from "@draguta/keepcase/astro";

const { games } = Astro.props;
---

<GameCase item={games[0]} />
<CaseShelf items={games}>
  {games.map((game) => (
    <button data-case={game.id}>{game.title}</button>
  ))}
</CaseShelf>
```

React and Svelte also take `loadDetails`, `onError`, and the other [viewer options](#custom-viewer). Astro props have to be plain data, so pass the back covers as `details` (keyed by `id` on `CaseShelf`) and listen for the `keepcase-error` event.

## Quick Start

`attachCases` turns a set of elements (book spines, covers, links) into triggers that open a case in a dialog. It handles the dialog, hover preloading, the animation out of and back into the trigger, previous/next, and closing. Three.js is only downloaded once a visitor hovers, focuses, or opens a trigger.

```ts
import "@draguta/keepcase/styles.css";
import { attachCases } from "@draguta/keepcase/dialog";

const cases = attachCases("[data-game]", {
  item: (el) => games.find((game) => game.id === el.dataset.game),
  details: async (id) => {
    const res = await fetch(`/games/${id}.json`);
    return res.ok ? res.json() : {};
  },
  fonts: { sans: "var(--font-sans)" },
});
```

- **`item`** returns the `CaseItem` for a trigger. Only `id`, `title`, and `cover` are required. See [Making a Case Look Real](#making-a-case-look-real) for the rest.
- **`details`** loads the back-cover text and screenshots. Results are cached per id.
- **`fonts`** accepts font stacks or a single CSS variable such as `"var(--font-sans)"`.
- **`dialog`** is an optional `<dialog>` of your own, for adding extra markup. Mark its close button with `data-case-close`; without one, a plain button is added.

Triggers are read once, so call `cases.setTriggers("[data-game]")` if the list changes. The returned object also has `open(el)`, `close()`, and `details(id)`. Use `<button>` elements as triggers so they work from the keyboard.

## Making a Case Look Real

Every field below is optional, and each one adds a printed or moulded detail.

| Field          | What it does                                                                                                          |
| -------------- | --------------------------------------------------------------------------------------------------------------------- |
| `plastic`      | Case color as a hex value, such as `"#1555d6"`. Black by default.                                                     |
| `translucent`  | Turns the plastic see-through, like a Blu-ray case.                                                                   |
| `foil`         | Black and white image, same shape as the cover. White areas become embossed holographic foil.                         |
| `disc.art`     | Square image printed across the whole disc. Add `hasLogo: true` for a scanned disc that already has its text printed. |
| `disc.hub`     | Size of the clear centre as a share of the disc. About `0.2` for Blu-ray, `0.28` (the default) for Xbox and DVD.      |
| `disc.logo`    | Transparent logo printed above the hub.                                                                               |
| `disc: false`  | Leaves the tray empty, for games sold as a code in a box.                                                             |
| `spine.image`  | Spine artwork. Add `hasLogo: true` when the title is already in the image, and `lighting: []` to skip painted shine.  |
| `details.logo` | Transparent logo at the top of the back cover, instead of the title in plain type.                                    |

## Controls

Drag to spin, click to open, and click the disc to take it out. From the keyboard:

| Key       | Action                                                 |
| --------- | ------------------------------------------------------ |
| `Enter`   | Open or close                                          |
| `F`       | Flip the case, or the disc when it is out              |
| `E`       | Take the disc out or put it back                       |
| `A` / `D` | Spin                                                   |
| `←` / `→` | Previous or next case, which opens if this one is open |
| `Esc`     | Put the disc back, close the case, then dismiss        |

## Custom Viewer

Use `createCaseViewer` when you want to control the surrounding UI yourself.

The viewer mounts into a positioned container with an explicit size (for example `position: relative; width: 100%; height: 100vh;` or an inset modal/dialog root).

```ts
import "@draguta/keepcase/styles.css";
import { createCaseViewer } from "@draguta/keepcase";

const viewer = createCaseViewer(document.getElementById("viewer-root")!, {
  fonts: {
    sans: "Inter, system-ui, sans-serif",
    mono: "JetBrains Mono, ui-monospace, monospace",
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

The viewer also has `toggle()`, `flip()`, `toggleDisc()`, and `setPlastic({ color, translucent })` for your own buttons. Pass `onChange` in the `show` hooks to hear when the case opens or the disc comes out. Calling `show` while a case is out spins it around into the next one. If the case was open, the next one opens once it stops moving.

To keep the case clear of your own UI, add CSS `padding` to the container. The canvas still fills the container, but the case is sized and centered inside the padding.

Every move is driven by springs, so it can be interrupted at any point. To slow everything down or speed it up together, pass `pace` in the options: `1.2` is 20% slower, `0.8` is 20% faster. In the playground, try `/?pace=1.2`.

### CORS for Cross-Origin Images

Because cover art, disc logos, and screenshots are uploaded to WebGL textures and drawn onto 2D canvases, any cross-origin image URL is loaded with `crossOrigin = "anonymous"` and **must** serve a valid `Access-Control-Allow-Origin` header.

### Docking to a Shelf Element

Pass a `CaseDock` (`{ x, y, width, height }` from `element.getBoundingClientRect()`) as the second argument to `viewer.show(item, dock, hooks)` to animate the case pulling out of and returning to a spine on a shelf. Pass a function that returns the rect if the page can move while the case is out; it is measured again on the way back. Coordinates are automatically converted relative to the viewer container.

## Local Development

```bash
bun install
bun run dev       # Playground at /, components at /react, /svelte and /astro
bun run check     # Typecheck + Oxlint + Oxfmt check
bun run build     # Build dist/ (ESM + .d.ts + styles.css)
```

## Publishing to npm

```bash
npm pack --dry-run          # Runs check + build via prepack and lists shipped files
npm login                   # Once per machine
npm publish --access public
```

## License

The code is [MIT](LICENSE).

The playground downloads game covers, spines, discs and screenshots while it runs, only to show what the viewer can do. The demo at the top of this page shows some of them too. They belong to their publishers and are not covered by the MIT license. None of them are in the npm package.

The playground fonts, Archivo and Bricolage Grotesque, use the SIL Open Font License. Its text is next to the font files in `playground/public/fonts`.
