import { mock } from "bun:test";
import type {
  CaseItem,
  CaseViewer,
  CaseViewerHooks,
  CaseViewerOptions,
} from "../src/types";

export function item(id: string, extra: Partial<CaseItem> = {}): CaseItem {
  return { id, title: `Game ${id}`, cover: `/${id}.png`, ...extra };
}

export async function settle() {
  for (let i = 0; i < 4; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

const watching = new Set<() => void>();

globalThis.IntersectionObserver = class {
  notify: () => void;

  constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
    this.notify = () => callback([{ isIntersecting: true }]);
  }

  observe() {
    watching.add(this.notify);
  }

  disconnect() {
    watching.delete(this.notify);
  }
} as unknown as typeof IntersectionObserver;

export function scrollNear() {
  for (const notify of watching) notify();
  return settle();
}

export class FakeViewer implements CaseViewer {
  shown: { item: CaseItem; hooks: CaseViewerHooks }[] = [];
  preload = mock((_item: CaseItem) => {});
  setBack = mock(() => {});
  warmUp = mock(async () => {});
  toggle = mock(() => {});
  flip = mock(() => {});
  toggleDisc = mock(() => {});
  setPlastic = mock((_finish: { color?: string; translucent?: boolean }) => {});
  destroy = mock(() => {});
  requestClose = mock(() => {
    const { hooks } = this.last;
    hooks.onClosing?.();
    hooks.onClosed?.();
  });

  constructor(
    readonly container: HTMLElement,
    readonly options: CaseViewerOptions
  ) {}

  get last() {
    return this.shown[this.shown.length - 1];
  }

  show(shown: CaseItem, _dock?: unknown, hooks: CaseViewerHooks = {}) {
    const previous = this.shown[this.shown.length - 1];
    this.shown.push({ item: shown, hooks });
    previous?.hooks.onClosed?.();
    hooks.onShown?.();
  }
}

export const loader = {
  viewers: [] as FakeViewer[],
  error: null as Error | null,
  reset() {
    loader.viewers = [];
    loader.error = null;
    watching.clear();
    document.body.replaceChildren();
  },
};

await mock.module("../src/load", () => ({
  async loadCreateCaseViewer() {
    if (loader.error) throw loader.error;
    return (container: HTMLElement, options: CaseViewerOptions) => {
      const viewer = new FakeViewer(container, options);
      loader.viewers.push(viewer);
      return viewer;
    };
  },
}));
