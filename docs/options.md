# Options and Controls

## Options

These work on the components, the shelves, and the JavaScript viewer.

| Option           | What it does                                                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------------------- |
| `fonts`          | `{ sans, mono }` for the printed text. Each is a font stack or a CSS variable such as `"var(--font-sans)"`.   |
| `pace`           | Speed of every move. `1.2` is 20% slower, `0.8` is 20% faster.                                                |
| `autoFocus`      | Moves keyboard focus to a case when it appears. On by default, except in `GameCase`.                          |
| `dismissible`    | Lets `Esc` put the case away. On by default, except in `GameCase`. Shelves are always dismissible.            |
| `warmUp`         | Compiles shaders as soon as the viewer is created. On by default.                                             |
| `onError`        | Called when the viewer or a cover fails to load. In Astro, listen for the `keepcase-error` DOM event instead. |
| `onActiveChange` | Called with the `id` of the case being shown, or `null` when it is put away. Not available in Astro.          |

## `GameCase`

`GameCase` needs React 18, Svelte 5.29, or Astro 5, or later. It is a square as wide as its parent until you size it with `style` or a class, and it loads Three.js when it gets near the viewport.

In React and Svelte it also takes the [viewer hooks](viewer.md#hooks) as props.

## Many Cases on One Page

Each case on screen draws into its own WebGL canvas, and browsers limit how many of those a page can have: usually 16, and 8 in Chrome on Android. On a long page, `GameCase` frees the canvases of cases that are far off screen, and draws them again, as they were, when they get close. On phones and tablets it keeps only about three at a time, because a page that uses too much memory there is closed by the browser.

With more cases on screen at once than the browser allows, some stay blank, and `onError` is called for each of them. Phones can run out of memory before that, so show only a few at once there. For a long list, use a [shelf](shelf.md), which draws every case in one canvas.

## Controls

Drag to spin, click to open, and click the disc to take it out. On a touch screen, a vertical swipe on an inline case scrolls the page instead of tilting the case.

| Key                | Action                                                                |
| ------------------ | --------------------------------------------------------------------- |
| `Enter` or `Space` | Open or close                                                         |
| `F`                | Flip the case, or the disc when it is out                             |
| `E`                | Take the disc out or put it back                                      |
| `A` / `D`          | Spin                                                                  |
| `←` / `→`          | Previous or next case on a shelf. Elsewhere, handle the `onStep` hook |
| `Esc`              | Put the disc back, close the case, then dismiss it                    |
