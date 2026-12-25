# Shelves

A shelf turns a list of elements into triggers that open a case in a dialog. It handles the dialog, preloading on hover, the animation out of and back into the trigger, previous and next, and closing. Three.js is only downloaded once a visitor hovers, focuses, or opens a trigger.

Give each trigger the `id` of its item as `data-case`. Use `<button>` elements so they work from the keyboard.

## React

```tsx
import "@draguta/keepcase/styles.css";
import { useCaseShelf, type CaseItem } from "@draguta/keepcase/react";

export function Shelf({ games }: { games: CaseItem[] }) {
  const shelf = useCaseShelf({ items: games });
  return (
    <div ref={shelf}>
      {games.map((game) => (
        <button key={game.id} data-case={game.id}>
          {game.title}
        </button>
      ))}
    </div>
  );
}
```

## Svelte

```svelte
<script>
  import "@draguta/keepcase/styles.css";
  import { caseShelf } from "@draguta/keepcase/svelte";

  let { games } = $props();
</script>

<div {@attach caseShelf(() => ({ items: games }))}>
  {#each games as game (game.id)}
    <button data-case={game.id}>{game.title}</button>
  {/each}
</div>
```

## Astro

```astro
---
import "@draguta/keepcase/styles.css";
import { CaseShelf, type CaseItem } from "@draguta/keepcase/astro";

interface Props {
  games: CaseItem[];
}

const { games } = Astro.props;
---

<CaseShelf items={games}>
  {games.map((game) => (
    <button data-case={game.id}>{game.title}</button>
  ))}
</CaseShelf>
```

## Plain JavaScript

```js
import "@draguta/keepcase/styles.css";
import { attachCases } from "@draguta/keepcase/dialog";

const cases = attachCases("[data-case]", {
  item: (trigger) => games.find((game) => game.id === trigger.dataset.case),
});
```

`item` returns the item for a trigger, so your triggers can use any selector and attribute.

## Back Covers

Every shelf can load the text and screenshots of a [back cover](../README.md#making-a-case-look-real). The result is cached for each `id`.

- **React and Svelte**: pass a `loadDetails` function next to `items`.
- **Astro**: pass a `details` object keyed by `id`.
- **`attachCases`**: pass a `details` function.

The other options are listed [in the README](../README.md#options).

## `attachCases`

`attachCases` accepts a selector or a list of elements, and returns:

- **`setTriggers(target)`**: replaces the triggers. They are read once, so call it when the list changes. The framework shelves do this for you.
- **`open(trigger)`** and **`close()`**: open or close the dialog yourself.
- **`details(id)`**: the cached result of the `details` option.
- **`destroy()`**: removes the listeners, the viewer, and the dialog. A dialog you passed in is closed but stays on the page.

To add your own markup, pass a `<dialog>` element as `dialog`. Mark its close button with `data-case-close`, or a plain one is added.
