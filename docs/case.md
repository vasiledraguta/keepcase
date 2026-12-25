# Case Design

An item needs an `id`, a `title`, and a front `cover` image. Everything else is optional.

| Field                            | What it does                                                                                  |
| -------------------------------- | --------------------------------------------------------------------------------------------- |
| `plastic`                        | Case color as a hex value, such as `"#1555d6"`. Black by default.                             |
| `translucent`                    | See-through plastic, like a Blu-ray case.                                                     |
| `foil`                           | Black and white image, same shape as the cover. White areas become embossed holographic foil. |
| `meta`, `developer`, `publisher` | Small print on the back cover and disc. `meta` is usually the year.                           |
| `color`                          | Base color of the back cover, and of a spine without an image.                                |
| `spine.image`                    | Spine artwork.                                                                                |
| `spine.hasLogo`                  | Set to `true` when the title is already in the spine image.                                   |
| `spine.lighting`                 | Set to `[]` to skip the painted shine.                                                        |
| `disc.art`                       | Square image printed across the whole disc.                                                   |
| `disc.hasLogo`                   | Set to `true` when `disc.art` is a scan that already has its text.                            |
| `disc.logo`                      | Transparent logo printed above the hub.                                                       |
| `disc.ink`                       | Color of the outer band on a disc without `art`.                                              |
| `disc.hub`                       | Clear center as a share of the disc. `0.28` by default, as on Xbox and DVD. Blu-ray is `0.2`. |
| `disc: false`                    | Empty tray, for games sold as a code in a box.                                                |

Images on another domain must be served with an `Access-Control-Allow-Origin` header that allows your site, because they are drawn into WebGL textures.

## Back Cover

The back cover takes a `blurb`, up to four screenshots as `shots`, and a transparent `logo` to replace the plain title. Return them from `loadDetails`, which runs once per `id`:

```tsx
<GameCase
  item={game}
  loadDetails={async (id) => {
    const res = await fetch(`/games/${id}.json`);
    return res.ok ? res.json() : {};
  }}
/>
```

`useCaseShelf`, `caseShelf`, and `createCaseViewer` take the same function. `attachCases` calls it `details`.

Astro props have to be plain data, so there you give a `detailsUrl` instead. `[id]` is replaced with the `id` of the item, and the URL has to return the back cover as JSON:

```astro
<CaseShelf items={games} detailsUrl="/games/[id].json">
```

Either way, a shelf loads a back cover only when a visitor hovers, focuses, or opens that case, or opens the one next to it.

In Astro you can also pass the back cover itself as `details`, keyed by `id` on `CaseShelf`. It is written into the page, so keep it for a few cases. `detailsUrl` fills in any that are missing.
