import { attachCases, type AttachedCases } from "./dialog";
import { loadCreateCaseViewer } from "./load";
import type {
  CaseItem,
  CaseViewer,
  CaseViewerHooks,
  CaseViewerOptions,
} from "./types";

const NEARBY = "200px";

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

export function mountCase(container: HTMLElement): Mounted<GameCaseOptions> {
  let options: GameCaseOptions = { item: null };
  let settings = settingsOf(options);
  let content = contentOf(null);
  let viewer: CaseViewer | null = null;
  let presented: CaseItem | null = null;
  let presentation = 0;
  let nearby = false;
  let loading = false;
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

  const start = async () => {
    if (loading || !nearby || !options.item) return;
    loading = true;
    try {
      const createCaseViewer = await loadCreateCaseViewer();
      if (destroyed) return;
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
      if (!destroyed) options.onError?.(error);
      return;
    } finally {
      loading = false;
    }
    present();
  };

  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      nearby = true;
      void start();
    },
    { rootMargin: NEARBY }
  );
  observer.observe(container);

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
        void start();
      } else if (content.art !== previous.art) {
        if (!next.item) viewer?.requestClose();
        else if (viewer) present();
        else void start();
      } else if (viewer && presented && content.finish !== previous.finish) {
        const { plastic, translucent } = next.item!;
        Object.assign(presented, { plastic, translucent });
        viewer.setPlastic({ color: plastic, translucent });
      }
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      observer.disconnect();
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
