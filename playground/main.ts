import "../src/styles.css";
import { createCaseViewer } from "../src";
import { DEMO_GAMES, demoDetails, FINISHES, type DemoGame } from "./items";

const LIFTED = "keepcase-lifted";

const find = <T extends HTMLElement>(id: string) =>
  document.getElementById(id) as T;

const root = document.documentElement;
const info = find("info");
const title = find("title");
const meta = find("meta");
const blurb = find("blurb");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const query = new URLSearchParams(location.search);
const pace = Number(query.get("pace")) || 1;

const finishes = new Map<string, number>();
let current: DemoGame | null = null;

const setOpen = (open: boolean) => root.toggleAttribute("data-open", open);

const spines = DEMO_GAMES.map(({ item }) => {
  const slot = document.createElement("li");
  const spine = document.createElement("button");
  spine.type = "button";
  spine.className = "spine";
  spine.setAttribute("aria-label", item.title);
  spine.style.backgroundImage = `url(${item.spine?.image})`;
  slot.append(spine);
  find("shelf").append(slot);
  return spine;
});

const viewer = createCaseViewer(find("stage"), {
  pace,
  fonts: {
    sans: "Archivo, system-ui, sans-serif",
    hand: '"Reenie Beanie", cursive',
  },
  loadDetails: demoDetails,
});

const swatches = FINISHES.map((finish, index) => {
  const label = document.createElement("label");
  const input = document.createElement("input");
  label.className = "finish";
  label.title = finish.name;
  label.style.setProperty("--plastic", finish.color ?? "#17171a");
  input.type = "radio";
  input.name = "finish";
  input.setAttribute("aria-label", finish.name);
  input.addEventListener("change", () => {
    if (!current) return;
    finishes.set(current.item.id, index);
    viewer.setPlastic(finish);
  });
  label.append(input, document.createElement("span"));
  find("finishes").append(label);
  return input;
});

function finishOf({ item }: DemoGame) {
  return (
    finishes.get(item.id) ??
    FINISHES.findIndex(({ color }) => color === item.plastic)
  );
}

function describe(game: DemoGame) {
  const { item, details } = game;
  title.textContent = item.title;
  meta.textContent = [item.meta, item.developer].join(", ");
  blurb.textContent = details.blurb ?? "";
  swatches[finishOf(game)].checked = true;
  setOpen(false);
  if (reducedMotion.matches) return;
  info.animate([{ opacity: 0 }, {}], { duration: 200, easing: "ease" });
}

function pick(index: number) {
  const game = DEMO_GAMES[index];
  const spine = spines[index];
  if (!game || game === current) return;
  current = game;
  root.dataset.case = "out";
  describe(game);
  const { color, translucent } = FINISHES[finishOf(game)];
  const item = { ...game.item, plastic: color, translucent };

  viewer.show(item, () => spine.getBoundingClientRect(), {
    onShown: () => {
      spine.classList.add(LIFTED);
      for (const step of [1, -1]) {
        const next = DEMO_GAMES[index + step];
        if (next) viewer.preload(next.item);
      }
    },
    onChange: ({ open }) => setOpen(open),
    onClosing: () => {
      root.dataset.case = "away";
    },
    onClosed: () => {
      spine.classList.remove(LIFTED);
      if (current !== game) return;
      current = null;
      spine.focus({ preventScroll: true });
    },
    onStep: (direction) => {
      pick((index + direction + DEMO_GAMES.length) % DEMO_GAMES.length);
    },
  });
}

spines.forEach((spine, index) => {
  spine.addEventListener("click", () => pick(index));
  spine.addEventListener("pointerenter", () =>
    viewer.preload(DEMO_GAMES[index].item)
  );
});

const setPointing = (pointing: boolean) =>
  root.toggleAttribute("data-pointing", pointing);

setPointing(true);
window.addEventListener("pointerdown", () => setPointing(true), true);
window.addEventListener("keydown", () => setPointing(false), true);

const requested = DEMO_GAMES.findIndex(
  ({ item }) => `#${item.id}` === location.hash
);
void viewer.warmUp().then(() => pick(Math.max(0, requested)));
