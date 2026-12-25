# `@draguta/keepcase`

Interactive 3D game cases and discs for React, Svelte, Astro, and plain JavaScript, built with Three.js.

<img src="https://raw.githubusercontent.com/vasiledraguta/keepcase/main/.github/demo.webp" alt="A game case being spun, opened, and its disc taken out and flipped" width="540">

## Install

```bash
npm install @draguta/keepcase
```

## Show a Case

A case needs an `id`, a `title`, and a front `cover` image.

### React

```tsx
import "@draguta/keepcase/styles.css";
import { GameCase } from "@draguta/keepcase/react";

const game = { id: "tekken-3", title: "Tekken 3", cover: "/tekken-3.webp" };

export function Game() {
  return <GameCase item={game} />;
}
```

### Svelte

```svelte
<script>
  import "@draguta/keepcase/styles.css";
  import { GameCase } from "@draguta/keepcase/svelte";

  const game = { id: "tekken-3", title: "Tekken 3", cover: "/tekken-3.webp" };
</script>

<GameCase item={game} />
```

### Astro

```astro
---
import "@draguta/keepcase/styles.css";
import { GameCase } from "@draguta/keepcase/astro";

const game = { id: "tekken-3", title: "Tekken 3", cover: "/tekken-3.webp" };
---

<GameCase item={game} />
```

### Plain JavaScript

```html
<div id="case" style="position: relative; aspect-ratio: 1"></div>
```

```js
import "@draguta/keepcase/styles.css";
import { createCaseViewer } from "@draguta/keepcase";

const viewer = createCaseViewer(document.querySelector("#case"));
viewer.show({ id: "tekken-3", title: "Tekken 3", cover: "/tekken-3.webp" });
```

The components need React 18, Svelte 5.29, or Astro 5, or later. `GameCase` is a square as wide as its parent until you size it with `style` or a class. It loads Three.js when it gets near the viewport, and cleans up after itself.

## Open Cases from a Shelf

Turn a list of covers, spines, or links into buttons that open a case in a dialog. Three.js is only downloaded once a visitor hovers, focuses, or opens one.

Wrap the list, pass the items, and give each button the `id` of its item. In React:

```tsx
<div ref={useCaseShelf({ items: games })}>
  <button data-case="tekken-3">Tekken 3</button>
</div>
```

|            | Import from                | Use                                                   |
| ---------- | -------------------------- | ----------------------------------------------------- |
| React      | `@draguta/keepcase/react`  | `<div ref={useCaseShelf({ items: games })}>`          |
| Svelte     | `@draguta/keepcase/svelte` | `<div {@attach caseShelf(() => ({ items: games }))}>` |
| Astro      | `@draguta/keepcase/astro`  | `<CaseShelf items={games}>`                           |
| JavaScript | `@draguta/keepcase/dialog` | `attachCases("[data-case]", { item })`                |

See [the shelf guide](https://github.com/vasiledraguta/keepcase/blob/main/docs/shelf.md) for a full example of each, and for using your own `<dialog>`.

## Controls

Drag to spin, click to open, and click the disc to take it out.

| Key                | Action                                                |
| ------------------ | ----------------------------------------------------- |
| `Enter` or `Space` | Open or close                                         |
| `F`                | Flip the case, or the disc when it is out             |
| `E`                | Take the disc out or put it back                      |
| `A` / `D`          | Spin                                                  |
| `←` / `→`          | Previous or next case on a shelf                      |
| `Esc`              | Put the disc back, close the case, then dismiss it \* |

\* `GameCase` stays on the page unless you pass `dismissible`.

## Making a Case Look Real

These item fields are all optional.

- **`plastic`**: case color as a hex value, such as `"#1555d6"`. Black by default.
- **`translucent`**: see-through plastic, like a Blu-ray case.
- **`foil`**: black and white image, same shape as the cover. White areas become embossed holographic foil.
- **`meta`**, **`developer`**, **`publisher`**: small print on the back cover and disc. `meta` is usually the year.
- **`color`**: base color of the back cover, and of a spine without an image.
- **`spine.image`**: spine artwork. Add `hasLogo: true` when the title is already in the image, and `lighting: []` to skip the painted shine.
- **`disc.art`**: square image printed across the whole disc. Add `hasLogo: true` for a scanned disc that already has its text printed.
- **`disc.logo`**: transparent logo printed above the hub.
- **`disc.ink`**: color of the outer band on a disc without `art`.
- **`disc.hub`**: size of the clear center as a share of the disc. About `0.2` for Blu-ray, `0.28` (the default) for Xbox and DVD.
- **`disc: false`**: empty tray, for games sold as a code in a box.

The back cover also takes a `blurb`, up to four screenshots as `shots`, and a transparent `logo` to replace the plain title. All of them are optional. Return them from `loadDetails`, which runs once per `id`:

```tsx
<GameCase
  item={game}
  loadDetails={async (id) => {
    const res = await fetch(`/games/${id}.json`);
    return res.ok ? res.json() : {};
  }}
/>
```

`loadDetails` works the same way in `useCaseShelf`, `caseShelf`, and `createCaseViewer`. In `attachCases` it is called `details`. Astro props have to be plain data, so there you pass the object itself as `details`, keyed by `id` on `CaseShelf`.

## Custom Viewer

Use `createCaseViewer` when you want to build the surrounding UI yourself. The container needs a position, such as `relative`, and a size.

```js
import "@draguta/keepcase/styles.css";
import { createCaseViewer } from "@draguta/keepcase";

const viewer = createCaseViewer(document.querySelector("#case"), {
  onError: (error) => console.error("Failed to load the cover:", error),
});
const button = document.querySelector("#open");

viewer.show(game, undefined, {
  onChange: ({ open }) => {
    button.textContent = open ? "Close" : "Open";
  },
});
button.addEventListener("click", () => viewer.toggle());
```

- **`show(item, dock?, hooks?)`**: shows a case. If one is already out, it spins around into the new one, and opens again if it was open.
- **`toggle()`**, **`flip()`**, **`toggleDisc()`**: the same actions as `Enter`, `F`, and `E`.
- **`setPlastic({ color, translucent })`**: changes the plastic of the current case.
- **`setBack(id, details)`**: replaces the back cover of the current case.
- **`preload(item)`**: loads the images of a case before you show it.
- **`warmUp()`**: compiles the shaders, if you turned the `warmUp` option off.
- **`requestClose()`**: puts the case away.
- **`destroy()`**: frees everything. Call it when you remove the container.

The hooks are `onChange({ open, inspecting })`, where `inspecting` means the disc is out, `onShown()`, `onClosing()`, `onClosed()`, `onStep(direction)` for the arrow keys, and `onError(error)`.

## Advanced

- **Docking**: pass a rect as `dock` to pull the case out of an element, such as a spine, and return it there. With `() => spine.getBoundingClientRect()` it is measured again on the way back, in case the page has moved. A plain `{ x, y, width, height }` in viewport coordinates works too.
- **Padding**: add CSS `padding` to the container to keep the case clear of your own UI. The canvas still fills the container, but the case is sized and centered inside the padding.
- **CORS**: images are drawn into WebGL textures, so any image on another domain must be served with an `Access-Control-Allow-Origin` header that allows your site.

### Options

The components, shelves, and plain functions share these options.

| Option           | What it does                                                                                                                  |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `fonts`          | `{ sans, mono }` for the printed text. Each is a font stack or a single CSS variable such as `"var(--font-sans)"`.            |
| `pace`           | Speed of every move. `1.2` is 20% slower, `0.8` is 20% faster.                                                                |
| `autoFocus`      | Moves keyboard focus to a case when it appears. On by default, except in `GameCase`.                                          |
| `dismissible`    | Lets `Esc` put the case away. On by default, except in `GameCase`. Shelves are always dismissible.                            |
| `warmUp`         | Compiles shaders as soon as the viewer is created. On by default.                                                             |
| `onError`        | Called when the viewer or a cover fails to load. In Astro, listen for the `keepcase-error` DOM event and read `event.detail`. |
| `onActiveChange` | Called with the `id` of the case being shown, or `null` when it is put away. Not available in Astro.                          |

`GameCase` in React and Svelte also takes the [viewer hooks](#custom-viewer) as props. The arrow keys do nothing in a `GameCase` until you handle `onStep`.

## Contributing

See [CONTRIBUTING.md](https://github.com/vasiledraguta/keepcase/blob/main/CONTRIBUTING.md) for local development and releases.

## License

The code is [MIT](https://github.com/vasiledraguta/keepcase/blob/main/LICENSE).

The playground downloads game covers, spines, discs and screenshots while it runs, only to show what the viewer can do. The demo at the top of this page shows some of them too. They belong to their publishers and are not covered by the MIT license. None of them are in the npm package.

The playground fonts, Archivo and Bricolage Grotesque, use the SIL Open Font License. Its text is next to the font files in [`playground/public/fonts`](https://github.com/vasiledraguta/keepcase/tree/main/playground/public/fonts).
