import { beforeEach, expect, mock, test } from "bun:test";
import { item, loader, scrollNear, settle } from "./fakes";

const { mountCase } = await import("../src/mount");

beforeEach(loader.reset);

async function started(options: Parameters<Mounted["update"]>[0]) {
  const mounted = mountCase(document.body);
  mounted.update(options);
  await scrollNear();
  return { mounted, viewer: loader.viewers[0] };
}

type Mounted = ReturnType<typeof mountCase>;

test("nothing loads until the case is near", async () => {
  mountCase(document.body).update({ item: item("a") });
  await settle();
  expect(loader.viewers).toHaveLength(0);
  await scrollNear();
  expect(loader.viewers).toHaveLength(1);
});

test("a case unmounted while loading never gets a viewer", async () => {
  const mounted = mountCase(document.body);
  mounted.update({ item: item("a") });
  const near = scrollNear();
  mounted.destroy();
  await near;
  expect(loader.viewers).toHaveLength(0);
});

test("a new finish recolours the case without showing it again", async () => {
  const { mounted, viewer } = await started({ item: item("a") });
  mounted.update({ item: item("a", { plastic: "#ff0000" }) });
  expect(viewer.shown).toHaveLength(1);
  expect(viewer.setPlastic).toHaveBeenCalledTimes(1);
});

test("onClosed fires for a dismissal but not for a swap", async () => {
  const onClosed = mock(() => {});
  const { mounted } = await started({ item: item("a"), onClosed });
  mounted.update({ item: item("b"), onClosed });
  expect(onClosed).not.toHaveBeenCalled();
  mounted.update({ item: null, onClosed });
  expect(onClosed).toHaveBeenCalledTimes(1);
});

test("new settings replace the viewer, equal ones do not", async () => {
  const fonts = () => ({ sans: "Inter" });
  const { mounted, viewer } = await started({
    item: item("a"),
    fonts: fonts(),
  });
  mounted.update({ item: item("a"), fonts: fonts() });
  expect(viewer.destroy).not.toHaveBeenCalled();
  mounted.update({ item: item("a"), fonts: { sans: "Arial" } });
  await settle();
  expect(viewer.destroy).toHaveBeenCalledTimes(1);
  expect(loader.viewers).toHaveLength(2);
});

test("a failed load is reported once", async () => {
  loader.error = new Error("offline");
  const onError = mock(() => {});
  const { mounted } = await started({ item: item("a"), onError });
  mounted.update({ item: item("a"), onError });
  await settle();
  expect(onError).toHaveBeenCalledTimes(1);
});

test("a long page releases far cases and brings them back as they were", async () => {
  let scrolled = 0;
  const onShown = mock(() => {});
  const mounts = Array.from({ length: 18 }, (_, i) => {
    const container = document.createElement("div");
    container.getBoundingClientRect = () =>
      new DOMRect(0, i * window.innerHeight - scrolled, 100, 100);
    const mounted = mountCase(container);
    mounted.update({ item: item(`${i}`), onShown });
    return mounted;
  });
  for (let i = 0; i < 18; i++) {
    scrolled = i * window.innerHeight;
    await scrollNear();
  }
  const [first] = loader.viewers;
  expect(first.suspend).toHaveBeenLastCalledWith(true);
  first.resume.mockClear();
  scrolled = 0;
  await scrollNear();
  expect(first.resume).toHaveBeenCalled();
  expect(loader.viewers).toHaveLength(18);
  expect(onShown).toHaveBeenCalledTimes(18);
  for (const mounted of mounts) mounted.destroy();
});
