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
  box.style.position = "absolute";
  box.style.inset = "0";
  return box;
}

function createLiveNote() {
  const liveNote = document.createElement("p");
  liveNote.className = "game-case-sr-only";
  liveNote.setAttribute("aria-live", "polite");
  return liveNote;
}

interface Session {
  item: CaseItem;
  hooks: CaseViewerHooks;
  docked: boolean;
  stage: Stage;
  img: HTMLImageElement | null;
  open: boolean;
  closing: boolean;
  note: string | undefined;
  noteSet: boolean;
  back: CaseBackDetails | null;
}

async function loadImages(urls: string[], options?: { cache?: boolean }) {
  const loaded = await Promise.all(
    urls.map((url) => loadImage(url, options).catch(() => null))
  );
  return loaded.filter((img) => img !== null);
}

function loadSpineImages({ spine }: CaseItem) {
  if (spine?.sprite?.sheets.length) {
    return loadImages(spine.sprite.sheets, { cache: true });
  }
  return loadImages(spine?.image ? [spine.image] : []);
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
  let current: Session | null = null;
  let announcedId: string | null = null;
  const timers: number[] = [];

  const isBusy = () =>
    !current?.img || current.stage !== "present" || current.closing;

  const clearTimers = () => {
    for (const timer of timers) clearTimeout(timer);
    timers.length = 0;
  };

  const goTo = (stage: Stage) => {
    if (!current) return;
    current.stage = stage;
    scene.setStage(stage);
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
    box.setAttribute("aria-pressed", String(current?.open ?? false));
    if (!current) {
      box.removeAttribute("aria-label");
      liveNote.textContent = "";
      return;
    }
    const { item, note, open } = current;
    box.setAttribute(
      "aria-label",
      `${item.title} case${note ? ", with a note inside" : ""}. drag or use a and d to spin, left and right arrows for the previous or next game, enter to open, escape to put it back`
    );
    liveNote.textContent = note && open ? `note inside: ${note}` : "";
  };

  const announce = (id: string | null) => {
    if (id === announcedId) return;
    announcedId = id;
    options.onActiveChange?.(id);
  };

  const drawNote = (session: Session) => {
    const { item, img, note } = session;
    if (!img) return;
    if (!note) {
      scene.setNote(item.id, undefined);
      return;
    }
    void loadHandFont(fonts).then(() => {
      if (session === current && session.note === note) {
        scene.setNote(item.id, note);
      }
    });
  };

  const applyNote = (session: Session, note: string | undefined) => {
    session.note = note;
    updateAria();
    drawNote(session);
  };

  const drawBack = async (session: Session) => {
    const { item, img, back } = session;
    if (!img || !back) return;
    const shots = await loadImages(back.shots ?? []);
    if (session === current && session.back === back) {
      scene.setBack(img, item, back, shots);
    }
  };

  const setOpen = (open: boolean) => {
    if (!current) return;
    current.open = open;
    scene.setOpen(open);
    updateAria();
  };

  const turn = (radians: number) => {
    if (!isBusy()) scene.setSpin(scene.getSpin() + radians);
  };

  const toggle = () => {
    if (!current || isBusy()) return;
    scene.setSpin(squareUp(scene.getSpin()));
    setOpen(!current.open);
  };

  const reset = () => {
    clearTimers();
    input.stopSpin();
    current = null;
    box.tabIndex = -1;
    scene.hideCase();
  };

  const finish = (session: Session) => {
    if (session !== current) return;
    reset();
    updateAria();
    announce(null);
    session.hooks.onClosed?.();
  };

  const requestClose = () => {
    const session = current;
    if (!session || session.closing) return;
    session.closing = true;
    clearTimers();
    input.stopSpin();
    announce(null);
    session.hooks.onClosing?.();
    if (session !== current) return;

    if (!session.img || !session.docked) {
      finish(session);
      return;
    }
    scene.setSpin(squareUp(scene.getSpin()));
    setOpen(false);
    goTo("pull");
    schedule([[RETURN_MS, "dock"]]);
  };

  const input = createViewerInput(box, {
    isBusy,
    isOpen: () => current?.open ?? false,
    hitTest: scene.hitTest,
    onTurn: turn,
    onToggle: toggle,
    onCloseLid: () => setOpen(false),
    onCloseViewer: requestClose,
    onHoverChange: scene.setLifted,
    onStep: (direction) => current?.hooks.onStep?.(direction),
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

  const loadDetails = async (id: string) => {
    try {
      return (await options.loadDetails?.(id)) ?? {};
    } catch {
      return {};
    }
  };

  const present = async (session: Session, dock: CaseDock | undefined) => {
    const { item, hooks } = session;
    const pendingDetails = loadDetails(item.id);
    let assets;
    try {
      assets = await Promise.all([
        loadImage(item.cover),
        loadSpineImages(item),
        loadPrimaryFonts(fonts),
      ]);
    } catch (error) {
      if (session !== current) return;
      finish(session);
      hooks.onError?.(error);
      options.onError?.(error);
      return;
    }
    if (session !== current) return;

    const [img, spineImages] = assets;
    session.img = img;
    scene.showCase(item, img, spineImages, dock, () => {
      if (session.closing) finish(session);
    });
    if (session.note) drawNote(session);
    void drawBack(session);
    hooks.onShown?.();
    if (session !== current) return;
    if (options.autoFocus !== false) box.focus({ preventScroll: true });
    if (dock) {
      schedule([
        [HOLD_MS, "pull"],
        [PULL_MS, "present"],
      ]);
    }

    const details = await pendingDetails;
    if (session !== current) return;
    if (!session.noteSet && details.note) applyNote(session, details.note);
    if (!session.back) {
      session.back = details;
      void drawBack(session);
    }
  };

  const show = (
    item: CaseItem,
    dock?: CaseDock,
    hooks: CaseViewerHooks = {}
  ) => {
    if (destroyed) return;
    const previous = current;
    reset();
    previous?.hooks.onClosed?.();
    if (destroyed || current) return;

    const session: Session = {
      item,
      hooks,
      docked: Boolean(dock),
      stage: dock ? "dock" : "present",
      img: null,
      open: false,
      closing: false,
      note: undefined,
      noteSet: false,
      back: null,
    };
    current = session;
    box.tabIndex = 0;
    updateAria();
    announce(item.id);
    scene.resize(
      box.clientWidth || window.innerWidth,
      box.clientHeight || window.innerHeight
    );
    void present(session, dock);
  };

  const setNote = (id: string, note: string | undefined) => {
    if (current?.item.id !== id) return;
    current.noteSet = true;
    applyNote(current, note);
  };

  const setBack = (id: string, details: CaseBackDetails) => {
    if (current?.item.id !== id) return;
    if (details.note !== undefined) setNote(id, details.note || undefined);
    current.back = details;
    void drawBack(current);
  };

  const preload = (item: CaseItem) => {
    if (destroyed) return;
    void loadImages([item.cover]);
    void loadSpineImages(item);
    void loadPrimaryFonts(fonts);
  };

  const warmUp = () => scene.warmUp();

  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    current = null;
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
