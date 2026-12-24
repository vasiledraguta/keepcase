import "../src/styles.css";
import { attachCases } from "../src/dialog";
import { DEMO_ITEMS } from "./items";

const shelf = document.getElementById("shelf")!;

for (const { item } of DEMO_ITEMS) {
  const spine = document.createElement("button");
  spine.type = "button";
  spine.textContent = item.title;
  spine.style.background = item.color!;
  shelf.append(spine);
}

const spines = [...shelf.querySelectorAll("button")];

attachCases(spines, {
  item: (spine) => DEMO_ITEMS[spines.indexOf(spine as HTMLButtonElement)]?.item,
  details: async (id) =>
    DEMO_ITEMS.find((entry) => entry.item.id === id)?.details,
});
