import { afterEach, beforeEach, expect, mock, test } from "bun:test";
import { item, loader, settle } from "./fakes";

const { attachCases } = await import("../src/dialog");

const games = ["a", "b", "c"].map((id) => item(id));
const button = (id: string) =>
  document.querySelector<HTMLElement>(`[data-game="${id}"]`)!;
const dialog = () => document.querySelector("dialog")!;

const attach = (
  extra: Partial<Parameters<typeof attachCases>[1]> = {},
  target = "[data-game]"
) =>
  attachCases(target, {
    item: (el) => games.find(({ id }) => id === el.dataset.game),
    ...extra,
  });

beforeEach(() => {
  loader.reset();
  document.body.innerHTML = games
    .map(({ id }) => `<button data-game="${id}">${id}</button>`)
    .join("");
});

afterEach(() => {
  document.body.replaceChildren();
});

test("nothing loads until a trigger is used", async () => {
  const cases = attach();
  await settle();
  expect(loader.viewers).toHaveLength(0);
  button("a").click();
  await settle();
  expect(loader.viewers).toHaveLength(1);
  expect(dialog().open).toBe(true);
  expect(dialog().getAttribute("aria-label")).toBe("Game a");
  cases.destroy();
});

test("stepping walks the shelf and stops at the ends", async () => {
  const cases = attach();
  button("b").click();
  await settle();
  const [viewer] = loader.viewers;
  viewer.last.hooks.onStep?.(1);
  expect(viewer.last.item.id).toBe("c");
  viewer.last.hooks.onStep?.(1);
  expect(viewer.shown).toHaveLength(2);
  expect(dialog().open).toBe(true);
  expect(button("b").className).toBe("");
  expect(button("c").className).toBe("keepcase-lifted");
  cases.destroy();
});

test("closing hands focus back to the trigger", async () => {
  const cases = attach();
  button("a").click();
  await settle();
  dialog().querySelector<HTMLElement>("[data-case-close]")!.click();
  await settle();
  expect(dialog().open).toBe(false);
  expect(document.activeElement).toBe(button("a"));
  cases.destroy();
});

test("a failed load closes the dialog and can be retried", async () => {
  loader.error = new Error("offline");
  const onError = mock(() => {});
  const cases = attach({ onError });
  button("a").click();
  await settle();
  expect(onError).toHaveBeenCalledTimes(1);
  expect(dialog().open).toBe(false);
  loader.error = null;
  button("a").click();
  await settle();
  expect(dialog().open).toBe(true);
  cases.destroy();
});

test("setTriggers adds, removes and never binds twice", async () => {
  const cases = attach({}, '[data-game="a"]');
  button("b").click();
  await settle();
  expect(loader.viewers).toHaveLength(0);
  cases.setTriggers([button("b")]);
  cases.setTriggers([button("b")]);
  button("a").click();
  await settle();
  expect(loader.viewers).toHaveLength(0);
  button("b").click();
  await settle();
  expect(loader.viewers[0].shown).toHaveLength(1);
  cases.destroy();
});

test("destroying while loading leaves nothing behind", async () => {
  const onError = mock(() => {});
  const cases = attach({ onError });
  button("a").click();
  cases.destroy();
  await settle();
  expect(loader.viewers).toHaveLength(0);
  expect(onError).not.toHaveBeenCalled();
  expect(document.querySelector("dialog")).toBeNull();
  button("a").click();
  await settle();
  expect(loader.viewers).toHaveLength(0);
});
