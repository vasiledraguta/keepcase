import { beforeEach, expect, mock, test } from "bun:test";
import { item, loader, scrollNear, settle } from "./fakes";
import manifest from "../package.json";

const { defineCaseShelf, defineGameCase } =
  await import("../src/astro/elements");
defineGameCase();
defineCaseShelf();

beforeEach(loader.reset);

function add(name: string, props: object) {
  const element = document.createElement(name);
  element.dataset.props = JSON.stringify(props);
  return document.body.appendChild(element);
}

test("an astro case follows its props and frees its viewer", async () => {
  const details = { blurb: "A classic" };
  const element = add("keepcase-case", { item: item("a"), details });
  await scrollNear();
  const [viewer] = loader.viewers;
  expect(await viewer.options.loadDetails?.("a")).toEqual(details);
  element.dataset.props = JSON.stringify({ item: item("b") });
  expect(viewer.shown.map((shown) => shown.item.id)).toEqual(["a", "b"]);
  element.remove();
  expect(viewer.destroy).toHaveBeenCalledTimes(1);
});

test("an astro case reports errors as an event", async () => {
  loader.error = new Error("offline");
  const element = add("keepcase-case", { item: item("a") });
  const onError = mock((_event: Event) => {});
  element.addEventListener("keepcase-error", onError);
  await scrollNear();
  expect(onError).toHaveBeenCalledTimes(1);
});

test("an astro shelf opens its triggers and frees everything", async () => {
  const element = add("keepcase-shelf", { items: [item("a")] });
  element.innerHTML = '<button data-case="a"></button>';
  await settle();
  element.querySelector("button")!.click();
  await settle();
  expect(loader.viewers[0].last.item.id).toBe("a");
  element.remove();
  await settle();
  expect(loader.viewers[0].destroy).toHaveBeenCalledTimes(1);
  expect(document.querySelector("dialog")).toBeNull();
});

test("Astro compiles the package without a dependency on astro", () => {
  expect(manifest.keywords).toContain("astro-component");
  expect(manifest.peerDependencies).not.toHaveProperty("astro");
});
