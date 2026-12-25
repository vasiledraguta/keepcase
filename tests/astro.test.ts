import { afterEach, beforeEach, expect, mock, spyOn, test } from "bun:test";
import { item, loader, scrollNear, settle } from "./fakes";
import manifest from "../package.json";

const { defineCaseShelf, defineGameCase } =
  await import("../src/astro/elements");
defineGameCase();
defineCaseShelf();

beforeEach(loader.reset);
afterEach(() => mock.restore());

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

test("an astro shelf reads its props from a script", async () => {
  const element = document.createElement("keepcase-shelf");
  const script = document.createElement("script");
  script.type = "application/json";
  script.dataset.caseProps = "";
  script.textContent = JSON.stringify({ items: [item("a")] });
  const trigger = document.createElement("button");
  trigger.dataset.case = "a";
  element.append(trigger, script);
  document.body.append(element);
  trigger.click();
  await settle();
  expect(loader.viewers[0].last.item.id).toBe("a");
});

async function openShelf(id: string, props: object) {
  const element = add("keepcase-shelf", { items: [item(id)], ...props });
  const trigger = document.createElement("button");
  trigger.dataset.case = id;
  element.append(trigger);
  await settle();
  trigger.click();
  await settle();
  return loader.viewers[0].options.loadDetails!;
}

function respond(...responses: Response[]) {
  const fetched = spyOn(globalThis, "fetch");
  for (const response of responses) fetched.mockResolvedValueOnce(response);
  return fetched;
}

test("an astro shelf fetches details from its url once per item", async () => {
  const details = { blurb: "A classic" };
  const fetched = respond(Response.json(details));
  const load = await openShelf("a/b $&", { detailsUrl: "/games/[id].json" });
  expect(await load("a/b $&")).toEqual(details);
  expect(await load("a/b $&")).toEqual(details);
  expect(fetched.mock.calls).toEqual([["/games/a%2Fb%20%24%26.json"]]);
});

test("an astro shelf fetches nothing until a case is needed", async () => {
  const fetched = respond(Response.json({}));
  const props = { items: [item("a")], detailsUrl: "/games/[id].json" };
  const element = add("keepcase-shelf", props);
  element.innerHTML = '<button data-case="a"></button>';
  await settle();
  expect(fetched).not.toHaveBeenCalled();
  element.querySelector("button")!.dispatchEvent(new Event("pointerdown"));
  await settle();
  expect(fetched.mock.calls).toEqual([["/games/a.json"]]);
});

test("an astro case fetches details from its url", async () => {
  const details = { blurb: "A classic" };
  const fetched = respond(Response.json(details));
  add("keepcase-case", { item: item("a"), detailsUrl: "/games/[id].json" });
  await scrollNear();
  const load = loader.viewers[0].options.loadDetails!;
  expect(await load("a")).toEqual(details);
  expect(fetched.mock.calls).toEqual([["/games/a.json"]]);
});

test("an astro shelf only fetches details it was not given", async () => {
  const given = { blurb: "Given" };
  const fetched = respond(Response.json({ blurb: "Fetched" }));
  const load = await openShelf("a", {
    details: { a: given },
    detailsUrl: "/games/[id].json",
  });
  expect(await load("a")).toEqual(given);
  expect(fetched).not.toHaveBeenCalled();
  expect(await load("b")).toEqual({ blurb: "Fetched" });
});

test("an astro shelf tries again after a failed details request", async () => {
  const details = { blurb: "A classic" };
  respond(new Response("", { status: 503 }), Response.json(details));
  const load = await openShelf("a", { detailsUrl: "/games/[id].json" });
  expect(await load("a")).toEqual({});
  expect(await load("a")).toEqual(details);
});

test("Astro compiles the package without a dependency on astro", () => {
  expect(manifest.keywords).toContain("astro-component");
  expect(manifest.peerDependencies).not.toHaveProperty("astro");
});
