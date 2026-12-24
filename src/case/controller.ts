import { loadHandFont, loadPrimaryFonts, resolveFonts } from "../fonts";
import { loadImage } from "../images";
import type {
  CaseBackDetails,
  CaseDock,
  CaseItem,
  CaseViewer,
  CaseViewerHooks,
  CaseViewerOptions,
} from "../types";
import { createViewerInput } from "./input";
import type { Stage } from "./poses";
import { createCaseScene } from "./scene";
import { squareUp } from "./spring";

const HOLD_MS = 60;
const PULL_MS = 150;
const RETURN_MS = 220;
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function createBox() {
  const box = document.createElement("div");
  box.setAttribute("role", "button");
  box.tabIndex = -1;
  box.setAttribute("aria-pressed", "false");
  box.className = "game-case-stage";
  return box;
}

function createLiveNote() {
  const liveNote = document.createElement("p");
  liveNote.className = "game-case-sr-only";
  liveNote.setAttribute("aria-live", "polite");
  return liveNote;
}

function loadSpineImages(item: CaseItem): Promise<HTMLImageElement[]> {
  const sheets = item.spine?.sprite?.sheets;
  if (sheets?.length) {
    return Promise.all(sheets.map((src) => loadImage(src, { cache: true })));
  }
  if (item.spine?.image) {
    return loadImage(item.spine.image).then((img) => [img]);
  }
  return Promise.resolve([]);
}

export function createCaseViewer(
  container: HTMLElement,
  options: CaseViewerOptions = {}
): CaseViewer {
  const fonts = resolveFonts(options.fonts);
  const box = createBox();
  const liveNote = createLiveNote();
  const scene = createCaseScene(box, fonts);
  if (options.warmUp !== false) {
    void scene.warmUp();
  }
  box.appendChild(liveNote);
  container.appendChild(box);

  let destroyed = false;
  let active = false;
  let ready = false;
  let closing = false;
  let open = false;
  let hasDock = false;
  let stage: Stage = "dock";
  let session = 0;
  let currentItem: CaseItem | null = null;
  let currentImg: HTMLImageElement | null = null;
  let currentNote: string | undefined;
  let hooks: CaseViewerHooks = {};
  const timers: number[] = [];

  const isBusy = () => stage !== "present" || closing;

  const clearTimers = () => {
    for (const timer of timers) clearTimeout(timer);
    timers.length = 0;
  };

  const goTo = (next: Stage) => {
    stage = next;
    scene.setStage(next);
  };

  const schedule = (steps: [number, Stage][]) => {
    clearTimers();
    let at = 0;
    for (const [ms, next] of steps) {
      at += ms;
      timers.push(window.setTimeout(() => goTo(next), at));
    }
  };

  const updateAria = () => {
    if (!currentItem) {
      box.removeAttribute("aria-label");
      liveNote.textContent = "";
      return;
    }
    box.setAttribute("aria-pressed", String(open));
    box.setAttribute(
      "aria-label",
      `${currentItem.title} case${currentNote ? ", with a note inside" : ""}. drag or use a and d to spin, left and right arrows for the previous or next game, enter to open, escape to put it back`
    );
    liveNote.textContent =
      currentNote && open ? `note inside: ${currentNote}` : "";
  };

  const announce = (id: string | null) => {
    options.onActiveChange?.(id);
  };

  const applyNote = (id: string, note: string | undefined) => {
    currentNote = note;
    updateAria();
    if (!note) {
      scene.setNote(id, undefined);
      return;
    }
    const token = session;
    void loadHandFont(fonts).then(() => {
      if (!destroyed && session === token && active) scene.setNote(id, note);
    });
  };

  const applyBack = (
    token: number,
    item: CaseItem,
    details: CaseBackDetails
  ) => {
    if (details.note !== undefined) {
      applyNote(item.id, details.note || undefined);
    }
    void Promise.all(
      (details.shots ?? []).map((src) => loadImage(src).catch(() => null))
    ).then((loaded) => {
      if (destroyed || session !== token || !active || !currentImg) return;
      const shots = loaded.filter(
        (shot): shot is HTMLImageElement => shot !== null
      );
      scene.setBack(currentImg, item, details, shots);
    });
  };

  const setOpen = (next: boolean) => {
    open = next;
    scene.setOpen(next);
    updateAria();
  };

  const turn = (radians: number) => {
    if (!isBusy()) scene.setSpin(scene.getSpin() + radians);
  };

  const toggle = () => {
    if (isBusy()) return;
    scene.setSpin(squareUp(scene.getSpin()));
    setOpen(!open);
  };

  const finish = () => {
    if (!active) return;
    clearTimers();
    input.stopSpin();
    active = false;
    closing = false;
    ready = false;
    hasDock = false;
    currentItem = null;
    currentImg = null;
    currentNote = undefined;
    scene.hideCase();
    updateAria();
    announce(null);
    hooks.onClosed?.();
  };

  const requestClose = () => {
    if (destroyed || !active || closing) return;
    closing = true;
    clearTimers();
    input.stopSpin();
    hooks.onClosing?.();
    announce(null);

    if (!ready || !hasDock) {
      finish();
      return;
    }

    scene.setSpin(squareUp(scene.getSpin()));
    setOpen(false);
    goTo("pull");
    schedule([[RETURN_MS, "dock"]]);
  };

  const input = createViewerInput(box, {
    isBusy,
    isOpen: () => open,
    hitTest: scene.hitTest,
    onTurn: turn,
    onToggle: toggle,
    onCloseLid: () => setOpen(false),
    onCloseViewer: requestClose,
    onHoverChange: scene.setLifted,
    onStep: (direction) => hooks.onStep?.(direction),
  });

  const motionQuery = window.matchMedia(REDUCED_MOTION_QUERY);
  const onMotionChange = () => scene.setReducedMotion(motionQuery.matches);
  onMotionChange();
  motionQuery.addEventListener("change", onMotionChange);

  const resizeObserver = new ResizeObserver((entries) => {
    const rect = entries[0]?.contentRect;
    if (rect && rect.width > 0 && rect.height > 0) {
      scene.resize(rect.width, rect.height);
    }
  });
  resizeObserver.observe(box);

  const show = (
    item: CaseItem,
    dock?: CaseDock,
    nextHooks: CaseViewerHooks = {}
  ) => {
    if (destroyed) return;
    clearTimers();
    input.stopSpin();
    const token = ++session;

    active = true;
    ready = false;
    closing = false;
    open = false;
    hasDock = Boolean(dock);
    stage = dock ? "dock" : "present";
    currentItem = item;
    currentImg = null;
    currentNote = undefined;
    hooks = nextHooks;
    updateAria();
    announce(item.id);

    scene.resize(
      box.clientWidth || window.innerWidth,
      box.clientHeight || window.innerHeight
    );

    const detailsPromise = options.loadDetails
      ? options.loadDetails(item.id).catch(() => null)
      : Promise.resolve(null);

    void Promise.all([
      loadImage(item.cover),
      loadSpineImages(item),
      loadPrimaryFonts(fonts),
    ]).then(
      ([img, spineImages]) => {
        if (destroyed || session !== token || !active) return;
        currentImg = img;

        scene.showCase(item, img, spineImages, dock, () => {
          if (!destroyed && session === token && closing) finish();
        });

        ready = true;
        hooks.onShown?.();
        box.focus();

        if (dock) {
          schedule([
            [HOLD_MS, "pull"],
            [PULL_MS, "present"],
          ]);
        }

        void detailsPromise.then((details) => {
          if (destroyed || session !== token || !active || !currentImg) return;
          applyBack(token, item, details ?? {});
        });
      },
      () => {
        if (!destroyed && session === token && active) finish();
      }
    );
  };

  const setNote = (id: string, note: string | undefined) => {
    if (destroyed || !active || currentItem?.id !== id) return;
    if (note !== currentNote) applyNote(id, note);
  };

  const setBack = (id: string, details: CaseBackDetails) => {
    if (destroyed || !active || !currentImg || currentItem?.id !== id) return;
    applyBack(session, currentItem, details);
  };

  const preload = (urls: string[], preloadOptions?: { cache?: boolean }) => {
    if (destroyed) return;
    for (const url of urls) {
      if (url) void loadImage(url, preloadOptions).catch(() => null);
    }
    void loadPrimaryFonts(fonts);
  };

  const warmUp = () => scene.warmUp();

  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    clearTimers();
    input.destroy();
    resizeObserver.disconnect();
    motionQuery.removeEventListener("change", onMotionChange);
    scene.dispose();
    box.remove();
  };

  return {
    show,
    requestClose,
    setNote,
    setBack,
    preload,
    warmUp,
    destroy,
  };
}
