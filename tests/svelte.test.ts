import { beforeEach, expect, mock, test } from "bun:test";
import { createClassComponent } from "svelte/legacy";
import { render } from "svelte/server";
import { item, loader, scrollNear, settle } from "./fakes";

const { default: Page } = await import("./Page.svelte");
const { default: ServerCase } =
  await import("../src/svelte/GameCase.svelte?server");

beforeEach(loader.reset);

test("svelte renders an empty container on the server", () => {
  const { body } = render(ServerCase, {
    props: { item: item("a"), class: "hero" },
  });
  expect(body).toContain('<div class="keepcase-view hero"></div>');
});

test("svelte shows a case, follows its item and frees everything", async () => {
  const page = createClassComponent({
    component: Page,
    target: document.body,
    props: { item: item("a"), items: [item("a")] },
  });
  await settle();
  await scrollNear();
  page.$set({ item: item("b"), items: [item("a"), item("b")] });
  await settle();
  expect(loader.viewers).toHaveLength(1);
  expect(loader.viewers[0].shown.map(({ item }) => item.id)).toEqual([
    "a",
    "b",
  ]);
  document.querySelector<HTMLElement>('[data-case="b"]')!.click();
  await settle();
  expect(loader.viewers[1].last.item.id).toBe("b");
  page.$destroy();
  await settle();
  for (const viewer of loader.viewers) {
    expect(viewer.destroy).toHaveBeenCalledTimes(1);
  }
  expect(document.querySelector("dialog")).toBeNull();
});

test("a svelte shelf loads details only for the case that is needed", async () => {
  const loadDetails = mock(async (_id: string) => ({}));
  const page = createClassComponent({
    component: Page,
    target: document.body,
    props: { item: item("a"), items: [item("a"), item("b")], loadDetails },
  });
  await settle();
  expect(loadDetails).not.toHaveBeenCalled();
  const trigger = document.querySelector('[data-case="b"]')!;
  trigger.dispatchEvent(new Event("pointerdown"));
  await settle();
  expect(loadDetails.mock.calls).toEqual([["b"]]);
  page.$destroy();
});
