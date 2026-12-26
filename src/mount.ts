import { attachCases, type AttachedCases } from "./dialog";
import { loadCreateCaseViewer } from "./load";
import type {
  CaseItem,
  CaseViewerHooks,
  CaseViewerOptions,
  SuspendableViewer,
} from "./types";

const NEARBY = "200px";
const KEPT_CASES = 8;
const MAX_NEARBY = 15;

export interface GameCaseOptions extends CaseViewerOptions, CaseViewerHooks {
  item: CaseItem | null | undefined;
}

export interface CaseShelfOptions extends Omit<
  CaseViewerOptions,
  "dismissible"
> {
  items: readonly CaseItem[];
}

export interface Mounted<Options> {
  update(options: Options): void;
  destroy(): void;
}

function settingsOf(options: CaseViewerOptions) {
  const { fonts, pace, autoFocus, warmUp, dismissible } = options;
  return JSON.stringify([
    fonts?.sans,
    fonts?.mono,
    pace,
    autoFocus,
    warmUp,
    dismissible,
  ]);
}

function contentOf(item: CaseItem | null | undefined) {
  if (!item) return { art: null, finish: null };
  const { plastic, translucent, ...art } = item;
  return {
    art: JSON.stringify(art),
    finish: JSON.stringify([plastic, translucent]),
  };
}

interface Slot {
  isNear(): boolean;
  isUsed(): boolean;
  distance(): number;
  start(): void;
  suspend(release: boolean): void;
}

const slots = new Set<Slot>();
let sharing = 0;

function shareContexts() {
  sharing = 0;
  const ranked = [...slots]
    .filter((slot) => slot.isUsed())
    .map((slot) => ({
      slot,
      near: slot.isNear(),
      distance: slot.distance(),
    }))
    .sort((a, b) => Number(b.near) - Number(a.near) || a.distance - b.distance);
  const starting: Slot[] = [];
  ranked.forEach(({ slot, near, distance }, rank) => {
    if (near && (rank < MAX_NEARBY || distance === 0)) starting.push(slot);
    else slot.suspend(rank >= KEPT_CASES);
  });
  for (const slot of starting) slot.start();
}

function scheduleSharing() {
  sharing ||= window.setTimeout(shareContexts);
}

function distanceToView(element: HTMLElement) {
  const { left, right, top, bottom } = element.getBoundingClientRect();
  return Math.hypot(
    Math.max(left - window.innerWidth, -right, 0),
    Math.max(top - window.innerHeight, -bottom, 0)
  );
}

export function mountCase(container: HTMLElement): Mounted<GameCaseOptions> {
  let options: GameCaseOptions = { item: null };
  let settings = settingsOf(options);
  let content = contentOf(null);
  let viewer: SuspendableViewer | null = null;
  let presented: CaseItem | null = null;
  let presentation = 0;
  let near = false;
  let wanted = false;
  let loading = false;
  let failed = false;
  let destroyed = false;

  const present = () => {
    if (!viewer || !options.item) return;
    const id = ++presentation;
    presented = { ...options.item };
    viewer.show(presented, undefined, {
      onChange: (state) => options.onChange?.(state),
      onShown: () => options.onShown?.(),
      onStep: (direction) => options.onStep?.(direction),
      onClosing: () => options.onClosing?.(),
      onClosed: () => {
        if (id === presentation) options.onClosed?.();
      },
    });
  };

  const load = async () => {
    if (loading || failed || !options.item) return;
    loading = true;
    try {
      const createCaseViewer = await loadCreateCaseViewer();
      if (destroyed || !wanted) return;
      viewer = createCaseViewer(container, {
        fonts: options.fonts,
        pace: options.pace,
        warmUp: options.warmUp,
        autoFocus: options.autoFocus ?? false,
        dismissible: options.dismissible ?? false,
        loadDetails: async (id) => options.loadDetails?.(id),
        onActiveChange: (id) => options.onActiveChange?.(id),
        onError: (error) => options.onError?.(error),
      });
    } catch (error) {
      failed = true;
      if (!destroyed) options.onError?.(error);
      return;
    } finally {
      loading = false;
    }
    present();
  };

  const slot: Slot = {
    isNear: () => near,
    isUsed: () => Boolean(viewer || loading || (near && options.item)),
    distance: () => distanceToView(container),
    start() {
      wanted = true;
      if (viewer) viewer.resume();
      else void load();
    },
    suspend(release) {
      wanted = false;
      viewer?.suspend(release);
    },
  };
  slots.add(slot);

  const nearby = new IntersectionObserver(
    (entries) => {
      near = entries[entries.length - 1].isIntersecting;
      scheduleSharing();
    },
    { rootMargin: NEARBY, scrollMargin: NEARBY }
  );
  const visible = new IntersectionObserver(scheduleSharing);
  nearby.observe(container);
  visible.observe(container);

  return {
    update(next) {
      if (destroyed) return;
      const previous = content;
      const restyled = settings !== settingsOf(next);
      options = next;
      settings = settingsOf(next);
      content = contentOf(next.item);

      if (viewer && restyled) {
        viewer.destroy();
        viewer = null;
        failed = false;
        scheduleSharing();
      } else if (content.art !== previous.art) {
        if (!next.item) viewer?.requestClose();
        else if (viewer) present();
        else {
          failed = false;
          scheduleSharing();
        }
      } else if (viewer && presented && content.finish !== previous.finish) {
        const { plastic, translucent } = next.item!;
        Object.assign(presented, { plastic, translucent });
        viewer.setPlastic({ color: plastic, translucent });
      }
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      slots.delete(slot);
      nearby.disconnect();
      visible.disconnect();
      viewer?.destroy();
      viewer = null;
    },
  };
}

export function mountShelf(container: HTMLElement): Mounted<CaseShelfOptions> {
  let options: CaseShelfOptions = { items: [] };
  let settings = "";
  let cases: AttachedCases | null = null;

  const triggers = () => container.querySelectorAll<HTMLElement>("[data-case]");

  const observer = new MutationObserver(() => cases?.setTriggers(triggers()));
  observer.observe(container, {
    childList: true,
    subtree: true,
    attributeFilter: ["data-case"],
  });

  return {
    update(next) {
      const previous = settings;
      options = next;
      settings = settingsOf(next);
      if (settings === previous) return;
      cases?.destroy();
      cases = attachCases(triggers(), {
        fonts: next.fonts,
        pace: next.pace,
        warmUp: next.warmUp,
        autoFocus: next.autoFocus,
        item: (trigger) =>
          options.items.find(({ id }) => id === trigger.dataset.case),
        details: async (id) => options.loadDetails?.(id),
        onActiveChange: (id) => options.onActiveChange?.(id),
        onError: (error) => options.onError?.(error),
      });
    },
    destroy() {
      observer.disconnect();
      cases?.destroy();
      cases = null;
    },
  };
}
