import type {
  CaseBackDetails,
  CaseItem,
  CaseViewer,
  CaseViewerOptions,
} from "./types";

const HOVER_MS = 120;

export interface AttachCasesOptions extends Omit<
  CaseViewerOptions,
  "loadDetails"
> {
  item: (trigger: HTMLElement) => CaseItem | undefined;
  details?: CaseViewerOptions["loadDetails"];
  dialog?: HTMLDialogElement;
}

export interface AttachedCases {
  open(trigger: HTMLElement): void;
  close(): void;
  details(id: string): Promise<CaseBackDetails>;
  setNote(id: string, note: string | undefined): void;
  destroy(): void;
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
  const triggers = [
    ...(typeof target === "string"
      ? document.querySelectorAll<HTMLElement>(target)
      : target),
  ];
  const dialog =
    options.dialog ??
    document.body.appendChild(document.createElement("dialog"));
  const root = document.createElement("div");
  root.className = "game-case-root";
  dialog.classList.add("game-case-dialog");
  dialog.prepend(root);
  if (!dialog.querySelector("[data-case-close]")) {
    dialog.append(createCloseButton());
  }

  const listeners = new AbortController();
  const { signal } = listeners;
  const detailsCache = new Map<string, Promise<CaseBackDetails>>();
  let viewer: Promise<CaseViewer> | null = null;
  let queued: HTMLElement | null = null;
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
    viewer ??= import("./case/controller").then(({ createCaseViewer }) =>
      createCaseViewer(root, { ...options, loadDetails: details })
    );
    return viewer;
  };

  const close = () => {
    void viewer?.then((loaded) => loaded.requestClose());
  };

  const onLoadError = (error: unknown) => {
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

  const open = (trigger: HTMLElement) => {
    const item = itemOf(trigger);
    if (!item || dialog.open) return;
    clearTimeout(warmTimer);
    const dock = trigger.getBoundingClientRect();
    dialog.setAttribute("aria-label", item.title);
    dialog.dataset.state = "loading";
    dialog.showModal();
    loadViewer().then((loaded) => {
      loaded.show(item, dock, {
        onShown: () => {
          trigger.classList.add("game-case-lifted");
          dialog.dataset.state = "ready";
        },
        onClosing: () => {
          dialog.dataset.state = "closing";
        },
        onClosed: () => {
          trigger.classList.remove("game-case-lifted");
          dialog.close();
          const next = queued;
          queued = null;
          if (!next) return;
          next.focus();
          open(next);
        },
        onStep: (direction) => {
          const next = triggers[triggers.indexOf(trigger) + direction];
          if (!next || queued) return;
          queued = next;
          loaded.requestClose();
        },
      });
    }, onLoadError);
  };

  for (const trigger of triggers) {
    const on = (type: string, listener: () => void) =>
      trigger.addEventListener(type, listener, { signal });
    on("pointerenter", () => warm(trigger, HOVER_MS));
    on("pointerleave", () => clearTimeout(warmTimer));
    on("pointerdown", () => warm(trigger, 0));
    on("focus", () => warm(trigger, HOVER_MS));
    on("click", () => open(trigger));
  }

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
    setNote(id, note) {
      detailsCache.set(
        id,
        details(id).then((loaded) => ({ ...loaded, note }))
      );
      void viewer?.then((loaded) => loaded.setNote(id, note));
    },
    destroy() {
      listeners.abort();
      clearTimeout(warmTimer);
      void viewer?.then((loaded) => loaded.destroy());
      for (const trigger of triggers) {
        trigger.classList.remove("game-case-lifted");
      }
      root.remove();
      if (options.dialog) dialog.close();
      else dialog.remove();
    },
  };
}
