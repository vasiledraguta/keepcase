import "../src/styles.css";
import { createCaseViewer, type CaseBackDetails, type CaseItem } from "../src";

function makeCover(title: string, accent: string, bg: string): string {
  const canvas = document.createElement("canvas");
  canvas.width = 720;
  canvas.height = 1008;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createLinearGradient(0, 0, 720, 1008);
  grad.addColorStop(0, bg);
  grad.addColorStop(1, "#0e0e11");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 720, 1008);

  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.22;
  ctx.beginPath();
  ctx.arc(360, 440, 260, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(42, 42, 636, 924);

  ctx.fillStyle = "#f4efe4";
  ctx.textAlign = "center";
  ctx.font = '700 68px Georgia, "Times New Roman", serif';
  ctx.fillText(title.toUpperCase(), 360, 470, 560);

  return canvas.toDataURL("image/png");
}

const DEMO_ITEMS: Array<{ item: CaseItem; details: CaseBackDetails }> = [
  {
    item: {
      id: "chrono-demo",
      title: "Chrono Signal",
      cover: makeCover("Chrono Signal", "#e3a64b", "#1e2a38"),
      meta: "1998",
      color: "#1e2a38",
      developer: "Northstar Works",
      publisher: "Vanguard Interactive",
      disc: { ink: "#1b365d" },
    },
    details: {
      blurb:
        "A standalone offline playground sample for tuning shaders, lighting, disc pressing reflections, and spring motion in isolation.",
      note: "Picked up this copy on a rainy Saturday.\nStill one of the best intros ever made.",
    },
  },
  {
    item: {
      id: "solar-drift",
      title: "Solar Drift",
      cover: makeCover("Solar Drift", "#d95b43", "#2b1922"),
      meta: "2004",
      color: "#2b1922",
      developer: "Redline Studio",
      publisher: "Apex Publishing",
      disc: { ink: "#8b2635" },
    },
    details: {
      blurb:
        "High-speed arcade racing across sun-bleached coastal circuits with dynamic weather and full 60fps replay mode.",
    },
  },
];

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
