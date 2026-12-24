import { createCaseViewer } from "@draguta/keepcase";
import { finishes, type FinishId } from "./finishes";
import { games, type Game } from "./games";

const page = document.documentElement;
const stage = document.querySelector<HTMLElement>("#stage")!;
const spines = document.querySelectorAll<HTMLElement>(".spine");
const infos = document.querySelectorAll<HTMLElement>(".info");
const swatches = document.querySelectorAll<HTMLInputElement>(".finish input");

const pace = new URLSearchParams(location.search).get("pace");
let current: Game | null = null;

const viewer = createCaseViewer(stage, {
  pace: Number(pace) || 1,
  fonts: { sans: "Archivo, system-ui, sans-serif" },
  loadDetails: async (id) => games.find(({ item }) => item.id === id)?.details,
});

function describe({ item, finish }: Game) {
  for (const info of infos) info.hidden = info.dataset.game !== item.id;
  for (const swatch of swatches) swatch.checked = swatch.value === finish;
  page.removeAttribute("data-open");
  page.removeAttribute("data-away");
}

function pick(index: number) {
  const game = games[index];
  const spine = spines[index];
  if (game === current) return;
  current = game;
  describe(game);

  const { color, translucent } = finishes[game.finish];
  const item = { ...game.item, plastic: color, translucent };

  viewer.show(item, () => spine.getBoundingClientRect(), {
    onShown() {
      spine.classList.add("keepcase-lifted");
      for (const neighbour of [games[index + 1], games[index - 1]]) {
        if (neighbour) viewer.preload(neighbour.item);
      }
    },
    onChange({ open }) {
      page.toggleAttribute("data-open", open);
    },
    onStep(direction) {
      pick((index + direction + games.length) % games.length);
    },
    onClosing() {
      page.toggleAttribute("data-away", true);
    },
    onClosed() {
      spine.classList.remove("keepcase-lifted");
      if (current !== game) return;
      current = null;
      spine.focus({ preventScroll: true });
    },
  });
}

spines.forEach((spine, index) => {
  spine.addEventListener("click", () => pick(index));
  spine.addEventListener("pointerenter", () =>
    viewer.preload(games[index].item)
  );
});

for (const swatch of swatches) {
  swatch.addEventListener("change", () => {
    if (!current) return;
    current.finish = swatch.value as FinishId;
    viewer.setPlastic(finishes[current.finish]);
  });
}

await viewer.warmUp();
const linked = games.findIndex(({ item }) => `#${item.id}` === location.hash);
pick(Math.max(linked, 0));
