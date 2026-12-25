import { beforeEach, expect, test } from "bun:test";
import { act, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { item, loader, scrollNear, settle } from "./fakes";

const { GameCase, useCaseShelf } = await import("../src/react");

beforeEach(loader.reset);

function Page({ id, ids = [] }: { id: string; ids?: string[] }) {
  const shelf = useCaseShelf({ items: ids.map((each) => item(each)) });
  return (
    <StrictMode>
      <GameCase item={item(id)} className="hero" />
      <div ref={shelf}>
        {ids.map((each) => (
          <button key={each} data-case={each} />
        ))}
      </div>
    </StrictMode>
  );
}

async function render(page: React.ReactNode) {
  const root = createRoot(
    document.body.appendChild(document.createElement("div"))
  );
  await act(async () => root.render(page));
  return root;
}

test("react renders an empty container on the server", () => {
  expect(renderToString(<GameCase item={item("a")} className="hero" />)).toBe(
    '<div class="keepcase-view hero"></div>'
  );
});

test("react shows a case once in strict mode and frees it", async () => {
  const root = await render(<Page id="a" />);
  await scrollNear();
  await act(async () => root.render(<Page id="a" />));
  await act(async () => root.render(<Page id="b" />));
  expect(loader.viewers).toHaveLength(1);
  const [viewer] = loader.viewers;
  expect(viewer.shown.map((shown) => shown.item.id)).toEqual(["a", "b"]);
  await act(async () => root.unmount());
  expect(viewer.destroy).toHaveBeenCalledTimes(1);
});

test("a react shelf opens triggers added later and frees them", async () => {
  const root = await render(<Page id="a" ids={["a"]} />);
  await act(async () => root.render(<Page id="a" ids={["a", "b"]} />));
  document.querySelector<HTMLElement>('[data-case="b"]')!.click();
  await settle();
  expect(loader.viewers[0].last.item.id).toBe("b");
  await act(async () => root.unmount());
  await settle();
  expect(loader.viewers[0].destroy).toHaveBeenCalledTimes(1);
  expect(document.querySelector("dialog")).toBeNull();
});
