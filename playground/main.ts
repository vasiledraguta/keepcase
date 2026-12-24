import "../src/styles.css";
import { createCaseViewer } from "../src";
import { DEMO_ITEMS } from "./items";

const stage = document.getElementById("stage")!;
let index = 0;
let noteVisible = true;

const viewer = createCaseViewer(stage, {
  loadDetails: async (id) => {
    const match = DEMO_ITEMS.find((entry) => entry.item.id === id);
    if (!match) return {};
    return {
      ...match.details,
      note: noteVisible ? match.details.note : undefined,
    };
  },
});

function showCurrent() {
  const { item } = DEMO_ITEMS[index];
  viewer.show(item, undefined, {
    onStep: (dir) => {
      index = (index + dir + DEMO_ITEMS.length) % DEMO_ITEMS.length;
      showCurrent();
    },
  });
}

document.getElementById("prev")!.addEventListener("click", () => {
  index = (index - 1 + DEMO_ITEMS.length) % DEMO_ITEMS.length;
  showCurrent();
});

document.getElementById("next")!.addEventListener("click", () => {
  index = (index + 1) % DEMO_ITEMS.length;
  showCurrent();
});

document.getElementById("toggle-note")!.addEventListener("click", () => {
  noteVisible = !noteVisible;
  const current = DEMO_ITEMS[index];
  viewer.setNote(
    current.item.id,
    noteVisible ? current.details.note : undefined
  );
});

showCurrent();
