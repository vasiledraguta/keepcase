# JavaScript Viewer

Use `createCaseViewer` without a framework, or to build your own UI around a case. The container needs a position, such as `relative`, and a size.

```html
<div id="case" style="position: relative; aspect-ratio: 1"></div>
```

```js
import "@draguta/keepcase/styles.css";
import { createCaseViewer } from "@draguta/keepcase";

const viewer = createCaseViewer(document.querySelector("#case"));
viewer.show({ id: "tekken-3", title: "Tekken 3", cover: "/tekken-3.webp" });
```

The second argument takes the [options](options.md#options). To open cases in a dialog instead, use [`attachCases`](shelf.md#plain-javascript).

## Methods

| Method                               | What it does                                                                                          |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| `show(item, dock?, hooks?)`          | Shows a case. If one is already out, it spins around into the new one, and stays open if it was open. |
| `toggle()`, `flip()`, `toggleDisc()` | The same as `Enter`, `F`, and `E`.                                                                    |
| `setPlastic({ color, translucent })` | Changes the plastic of the current case.                                                              |
| `setBack(id, details)`               | Replaces the [back cover](case.md#back-cover) of the current case.                                    |
| `preload(item)`                      | Loads the images of a case before you show it.                                                        |
| `warmUp()`                           | Compiles the shaders, if you turned the `warmUp` option off.                                          |
| `requestClose()`                     | Puts the case away.                                                                                   |
| `destroy()`                          | Frees everything. Call it when you remove the container.                                              |

## Many Viewers

Each viewer keeps a WebGL canvas until you destroy it, and browsers allow a page [about 16](options.md#many-cases-on-one-page). Past that, the browser drops one and the `onError` option is called for its viewer. Reuse one viewer with `show`, or destroy the ones you no longer need.

## Hooks

| Hook                             | When it runs                                                    |
| -------------------------------- | --------------------------------------------------------------- |
| `onChange({ open, inspecting })` | The case opens or closes, or the disc comes out (`inspecting`). |
| `onShown()`                      | The case is on screen.                                          |
| `onClosing()`, `onClosed()`      | The case starts to go away, and is gone.                        |
| `onStep(direction)`              | An arrow key is pressed. `direction` is `-1` or `1`.            |
| `onError(error)`                 | The cover fails to load.                                        |

## Docking

Pass a rect as `dock` to pull the case out of an element, such as a spine, and return it there:

```js
viewer.show(game, () => spine.getBoundingClientRect());
```

A function is measured again on the way back, in case the page has moved. A plain `{ x, y, width, height }` in viewport coordinates works too.

## Padding

Add CSS `padding` to the container to keep the case clear of your own UI. The canvas still fills the container, but the case is sized and centered inside the padding.

## Touch

On a touch screen, a vertical swipe on the case scrolls the page. If the container fills the screen and there is nothing to scroll, set `touch-action: none` on it, so that a vertical drag tilts the case instead.
