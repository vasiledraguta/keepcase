import { loadCreateCaseViewer } from "./load";
import type {
  CaseBackDetails,
  CaseItem,
  CaseViewer,
  CaseViewerOptions,
} from "./types";

const HOVER_MS = 120;
const LIFTED = "keepcase-lifted";
const ignore = () => {};

export interface AttachCasesOptions extends Omit<
  CaseViewerOptions,
  "loadDetails" | "dismissible"
> {
  item: (trigger: HTMLElement) => CaseItem | undefined;
  details?: CaseViewerOptions["loadDetails"];
  dialog?: HTMLDialogElement;
}

export interface AttachedCases {
  open(trigger: HTMLElement): void;
  close(): void;
  details(id: string): Promise<CaseBackDetails>;
  setTriggers(target: string | Iterable<HTMLElement>): void;
  destroy(): void;
}

function findTriggers(target: string | Iterable<HTMLElement>) {
  return [
    ...(typeof target === "string"
      ? document.querySelectorAll<HTMLElement>(target)
      : target),
  ];
}

function createCloseButton() {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.caseClose = "";
  button.textContent = "close";
  return button;
}

export function attachCases(
  target: string | Iterable<HTMLElement>,
  { item: itemOf, details: fetchDetails, ...options }: AttachCasesOptions
): AttachedCases {
  const bound = new Map<HTMLElement, AbortController>();
  let triggers: HTMLElement[] = [];
  const dialog =
    options.dialog ??
    document.body.appendChild(document.createElement("dialog"));
  const root = document.createElement("div");
  root.className = "keepcase-root";
  dialog.classList.add("keepcase-dialog");
  dialog.prepend(root);
  if (!dialog.querySelector("[data-case-close]")) {
    dialog.append(createCloseButton());
  }

  const listeners = new AbortController();
  const { signal } = listeners;
  const detailsCache = new Map<string, Promise<CaseBackDetails>>();
  let viewer: Promise<CaseViewer> | null = null;
  let active: HTMLElement | null = null;
  let warmTimer = 0;

  const details = (id: string) => {
    let pending = detailsCache.get(id);
    if (!pending) {
      pending = (async () => {
        try {
          return (await fetchDetails?.(id)) ?? {};
        } catch {
          detailsCache.delete(id);
          return {};
        }
      })();
      detailsCache.set(id, pending);
    }
    return pending;
  };

  const loadViewer = () => {
    viewer ??= loadCreateCaseViewer().then((createCaseViewer) => {
      signal.throwIfAborted();
      return createCaseViewer(root, { ...options, loadDetails: details });
    });
    return viewer;
  };

  const close = () => {
    viewer?.then((loaded) => loaded.requestClose(), ignore);
  };

  const onLoadError = (error: unknown) => {
    if (signal.aborted) return;
    viewer = null;
    dialog.close();
    options.onError?.(error);
  };

  const warm = (trigger: HTMLElement, delay: number) => {
    clearTimeout(warmTimer);
    warmTimer = window.setTimeout(() => {
      const item = itemOf(trigger);
      if (!item) return;
      void details(item.id);
      loadViewer().then((loaded) => loaded.preload(item), onLoadError);
    }, delay);
  };

  const neighbour = (trigger: HTMLElement, direction: 1 | -1) =>
    triggers[triggers.indexOf(trigger) + direction];

  const preload = (loaded: CaseViewer, trigger: HTMLElement | undefined) => {
    const item = trigger && itemOf(trigger);
    if (item) loaded.preload(item);
  };

  const show = (loaded: CaseViewer, trigger: HTMLElement) => {
    const item = itemOf(trigger);
    if (!item) return;
    active = trigger;
    dialog.setAttribute("aria-label", item.title);
    loaded.show(item, () => trigger.getBoundingClientRect(), {
      onShown: () => {
        trigger.classList.add(LIFTED);
        dialog.dataset.state = "ready";
        preload(loaded, neighbour(trigger, 1));
        preload(loaded, neighbour(trigger, -1));
      },
      onClosing: () => {
        dialog.dataset.state = "closing";
      },
      onClosed: () => {
        trigger.classList.remove(LIFTED);
        if (active !== trigger) return;
        active = null;
        dialog.close();
        trigger.focus({ preventScroll: true });
      },
      onStep: (direction) => {
        const next = neighbour(trigger, direction);
        if (!next) return;
        next.scrollIntoView({ block: "nearest", inline: "nearest" });
        show(loaded, next);
      },
    });
  };

  const open = (trigger: HTMLElement) => {
    if (!itemOf(trigger) || dialog.open) return;
    clearTimeout(warmTimer);
    dialog.dataset.state = "loading";
    dialog.showModal();
    loadViewer().then((loaded) => show(loaded, trigger), onLoadError);
  };

  const bind = (trigger: HTMLElement) => {
    const binding = new AbortController();
    bound.set(trigger, binding);
    const on = (type: string, listener: () => void) =>
      trigger.addEventListener(type, listener, { signal: binding.signal });
    on("pointerenter", () => warm(trigger, HOVER_MS));
    on("pointerleave", () => clearTimeout(warmTimer));
    on("pointerdown", () => warm(trigger, 0));
    on("focus", () => warm(trigger, HOVER_MS));
    on("click", () => open(trigger));
  };

  const setTriggers = (next: string | Iterable<HTMLElement>) => {
    triggers = findTriggers(next);
    for (const [trigger, binding] of bound) {
      if (triggers.includes(trigger)) continue;
      binding.abort();
      bound.delete(trigger);
    }
    for (const trigger of triggers) {
      if (!bound.has(trigger)) bind(trigger);
    }
  };
  setTriggers(target);

  dialog.addEventListener(
    "cancel",
    (event) => {
      event.preventDefault();
      close();
    },
    { signal }
  );
  dialog.addEventListener(
    "close",
    () => {
      if (!dialog.open) close();
    },
    { signal }
  );
  dialog.addEventListener(
    "click",
    (event) => {
      if ((event.target as Element).closest("[data-case-close]")) close();
    },
    { signal }
  );

  return {
    open,
    close,
    details,
    setTriggers,
    destroy() {
      listeners.abort();
      clearTimeout(warmTimer);
      viewer?.then((loaded) => loaded.destroy(), ignore);
      for (const trigger of triggers) {
        trigger.classList.remove(LIFTED);
      }
      setTriggers([]);
      root.remove();
      if (options.dialog) dialog.close();
      else dialog.remove();
    },
  };
}
