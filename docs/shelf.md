# Shelves

A shelf opens cases in a dialog from a list of games. It handles preloading on hover, the animation out of and back into the list, previous and next, and closing. Three.js is only downloaded once a visitor hovers, focuses, or opens a case.

Give each trigger the `id` of its item as `data-case`, and use `<button>` elements so they work from the keyboard. Shelves also take a [back cover](case.md#back-cover) and the other [options](options.md#options).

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

Needs Astro 5 or later.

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

`attachCases` takes a selector or a list of elements. `item` returns the item for a trigger. To use your own `<dialog>`, pass it as `dialog` and mark its close button with `data-case-close`, or a plain one is added.

It returns:

- **`setTriggers(target)`**: replaces the triggers. Call it when the list changes. The framework shelves do this for you.
- **`open(trigger)`** and **`close()`**: open or close the dialog yourself.
- **`details(id)`**: the cached result of the `details` option.
- **`destroy()`**: removes the listeners, the viewer, and the dialog. A dialog you passed in is closed but stays on the page.
