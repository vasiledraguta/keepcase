import { loadPrimaryFonts, resolveFonts } from "../fonts";
import { loadImage } from "../images";
import type {
  CaseBackDetails,
  CaseDock,
  CaseDockSource,
  CaseItem,
  CaseViewerHooks,
  CaseViewerOptions,
  SuspendableViewer,
} from "../types";
import { createViewerInput } from "./input";
import { createCaseScene, type Hit } from "./scene";
import { snapToFace, squareUp } from "./spring";

const FACE_SNAP = 0.55;
const CONTEXT_LOST =
  "The browser dropped the WebGL context of a case. The page may have too many WebGL canvases.";
const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function createBox() {
  const box = document.createElement("div");
  box.setAttribute("role", "button");
  box.tabIndex = -1;
  box.setAttribute("aria-pressed", "false");
  box.className = "keepcase-stage";
  box.style.position = "absolute";
  box.style.inset = "0";
  return box;
}

interface Session {
  item: CaseItem;
  hooks: CaseViewerHooks;
  dock: (() => CaseDock) | undefined;
  direction: 1 | -1;
  img: HTMLImageElement | null;
  open: boolean;
  reopen: boolean;
  inspecting: boolean;
  swapping: boolean;
  closing: boolean;
  back: CaseBackDetails | null;
}

interface Grab {
  session: Session;
  spin: number;
  discTurn: number;
  reopen: boolean;
  arrived: boolean;
  inspecting: boolean;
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

async function loadBackImages({ shots, logo }: CaseBackDetails) {
  const [loadedShots, [loadedLogo = null]] = await Promise.all([
    loadImages(shots ?? []),
    loadImages(logo ? [logo] : []),
  ]);
  return { shots: loadedShots, logo: loadedLogo };
}

export function createCaseViewer(
  container: HTMLElement,
  options: CaseViewerOptions = {}
): SuspendableViewer {
  const fonts = resolveFonts(options.fonts);
  const dismissible = options.dismissible !== false;
  const box = createBox();
  const scene = createCaseScene(box, fonts, options.pace ?? 1, () =>
    options.onError?.(new Error(CONTEXT_LOST))
  );
  if (options.warmUp !== false) {
    void scene.warmUp();
  }
  container.appendChild(box);

  let destroyed = false;
  let current: Session | null = null;
  let displayed: Session | null = null;
  let grabbed: Grab | null = null;
  let announcedId: string | null = null;
  let stepDirection: 1 | -1 = 1;
  const knownDetails = new Map<string, Promise<CaseBackDetails>>();

  const isBusy = () =>
    !current?.img || !scene.isPresent() || current.closing || current.swapping;

  const updateAria = () => {
    box.setAttribute("aria-pressed", String(current?.open ?? false));
    if (!current) {
      box.removeAttribute("aria-label");
      return;
    }
    const discHint =
      current.item.disc === false ? "" : "e to take the disc out, ";
    box.setAttribute(
      "aria-label",
      `${current.item.title} case. drag or use a and d to spin, f to flip, left and right arrows for the previous or next game, enter to open, ${discHint}escape to ${dismissible ? "put it back" : "close it"}`
    );
  };

  const announce = (id: string | null) => {
    if (id === announcedId) return;
    announcedId = id;
    options.onActiveChange?.(id);
  };

  const drawBack = async (session: Session) => {
    const { item, img, back, swapping } = session;
    if (!img || !back || swapping) return;
    const images = await loadBackImages(back);
    if (session === current && session.back === back) {
      scene.setBack(img, item, back, images);
    }
  };

  const setOpen = (open: boolean) => {
    if (!current) return;
    current.open = open;
    current.reopen = false;
    current.inspecting = false;
    scene.setOpen(open);
    updateAria();
    current.hooks.onChange?.({ open, inspecting: false });
  };

  const setInspecting = (inspecting: boolean) => {
    if (!current?.open) return;
    current.inspecting = inspecting;
    scene.setInspecting(inspecting);
    current.hooks.onChange?.({ open: true, inspecting });
  };

  const turn = (radians: number) => {
    if (!current || isBusy()) return;
    grabbed ??= {
      session: current,
      spin: scene.getSpin(),
      discTurn: scene.getDiscTurn(),
      reopen: current.reopen,
      arrived: false,
      inspecting: current.inspecting,
    };
    current.reopen = false;
    if (current.inspecting) {
      scene.setDiscTurn(scene.getDiscTurn() + radians, true);
    } else {
      scene.setSpin(scene.getSpin() + radians, true);
    }
  };

  const release = (glide: number) => {
    if (isBusy()) return;
    if (current?.inspecting) {
      scene.setDiscTurn(snapToFace(scene.getDiscTurn() + glide, Math.PI));
    } else {
      scene.setSpin(snapToFace(scene.getSpin() + glide, FACE_SNAP));
    }
  };

  const cancelTurn = () => {
    if (
      !current ||
      isBusy() ||
      grabbed?.session !== current ||
      grabbed.inspecting !== current.inspecting
    ) {
      release(0);
      return;
    }
    current.reopen = grabbed.reopen;
    if (current.inspecting) scene.setDiscTurn(grabbed.discTurn);
    else scene.setSpin(grabbed.spin);
    if (grabbed.reopen && grabbed.arrived) setOpen(true);
  };

  const flip = () => {
    if (!current || isBusy()) return;
    current.reopen = false;
    if (current.inspecting) {
      scene.setDiscTurn(snapToFace(scene.getDiscTurn(), Math.PI) + Math.PI);
    } else {
      scene.setSpin(snapToFace(scene.getSpin(), Math.PI) - Math.PI);
    }
  };

  const toggle = () => {
    if (!current || isBusy()) return;
    if (current.inspecting) {
      setInspecting(false);
      return;
    }
    scene.setSpin(squareUp(scene.getSpin()));
    setOpen(!current.open);
  };

  const toggleDisc = () => {
    if (!current || isBusy() || current.item.disc === false) return;
    if (!current.open) toggle();
    else if (!current.inspecting) scene.setSpin(squareUp(scene.getSpin()));
    setInspecting(!current.inspecting);
  };

  const press = (hit: Hit) => {
    if (!current) return;
    if (current.inspecting) {
      if (hit === "disc") flip();
      else setInspecting(false);
    } else if (hit === "disc") {
      toggleDisc();
    } else if (hit) {
      toggle();
    } else if (current.dock && dismissible) {
      requestClose();
    } else if (current.open) {
      setOpen(false);
    }
  };

  const dismiss = () => {
    if (current?.inspecting) setInspecting(false);
    else if (current?.open) setOpen(false);
    else if (dismissible) requestClose();
    else return false;
    return true;
  };

  const hover = (hit: Hit) => {
    scene.setLifted(hit !== null);
    box.dataset.hit = hit ?? "";
  };

  const reset = () => {
    input.stopSpin();
    current = null;
    displayed = null;
    box.tabIndex = -1;
    scene.hideCase();
  };

  const retire = (...sessions: (Session | null)[]) => {
    for (const session of new Set(sessions)) session?.hooks.onClosed?.();
  };

  const finish = (session: Session) => {
    if (session !== current) return;
    const shown = displayed;
    reset();
    updateAria();
    announce(null);
    retire(shown, session);
  };

  const requestClose = () => {
    const session = current;
    if (!session || session.closing) return;
    session.closing = true;
    input.stopSpin();
    announce(null);
    session.hooks.onClosing?.();
    if (session !== current) return;

    if (!displayed?.dock) {
      finish(session);
      return;
    }
    scene.setSpin(squareUp(scene.getSpin()));
    setOpen(false);
    scene.putBack(displayed.dock());
  };

  const input = createViewerInput(box, {
    isBusy,
    hitTest: scene.hitTest,
    onGrab() {
      grabbed = null;
    },
    onTurn: turn,
    onPitch: scene.setPitch,
    onRelease: release,
    onCancel: cancelTurn,
    onPress: press,
    onToggle: toggle,
    onFlip: flip,
    onEject: toggleDisc,
    onDismiss: dismiss,
    onPointer: scene.setPointer,
    onHoverChange: hover,
    onStep(direction) {
      if (!current || current.closing || !scene.isPresent()) return;
      stepDirection = direction;
      current.hooks.onStep?.(direction);
      stepDirection = 1;
    },
  });

  const motionQuery = window.matchMedia(REDUCED_MOTION_QUERY);
  const onMotionChange = () => scene.setReducedMotion(motionQuery.matches);
  onMotionChange();
  motionQuery.addEventListener("change", onMotionChange);

  const fitScene = () => {
    const { paddingTop, paddingRight, paddingBottom, paddingLeft } =
      getComputedStyle(container);
    scene.resize(
      box.clientWidth || window.innerWidth,
      box.clientHeight || window.innerHeight,
      {
        top: parseFloat(paddingTop) || 0,
        right: parseFloat(paddingRight) || 0,
        bottom: parseFloat(paddingBottom) || 0,
        left: parseFloat(paddingLeft) || 0,
      }
    );
  };
  const resizeObserver = new ResizeObserver(() => {
    if (box.clientWidth > 0 && box.clientHeight > 0) fitScene();
  });
  resizeObserver.observe(box);

  const loadDetails = (id: string) => {
    let details = knownDetails.get(id);
    if (!details) {
      details = Promise.resolve(id)
        .then((known) => options.loadDetails?.(known))
        .then((loaded) => loaded ?? {})
        .catch(() => {
          knownDetails.delete(id);
          return {};
        });
      knownDetails.set(id, details);
    }
    return details;
  };

  const present = async (session: Session, swap: boolean) => {
    const { item, hooks } = session;
    const dock = session.dock?.();
    const pendingDetails = loadDetails(item.id);
    void pendingDetails.then(loadBackImages);
    let assets;
    try {
      assets = await Promise.all([
        loadImage(item.cover),
        loadSpineImages(item),
        item.foil ? loadImage(item.foil).catch(() => null) : null,
        loadPrimaryFonts(fonts),
      ]);
    } catch (error) {
      if (session !== current) return;
      finish(session);
      hooks.onError?.(error);
      options.onError?.(error);
      return;
    }
    if (session !== current || session.closing) return;

    const [cover, spine, foil] = assets;
    const art = { item, cover, spine, foil };
    const onDocked = () => {
      if (current?.closing) finish(current);
    };
    const onArrived = () => {
      if (session !== current || session.closing) return;
      if (session.reopen) setOpen(true);
      else if (grabbed?.session === session) grabbed.arrived = true;
    };
    session.img = cover;
    if (swap) {
      await new Promise<void>((resolve) => {
        scene.swapCase(
          art,
          dock,
          session.direction,
          onDocked,
          resolve,
          onArrived
        );
      });
      if (session !== current) return;
      session.swapping = false;
    } else {
      scene.showCase(art, dock, onDocked);
    }
    const outgoing = displayed;
    displayed = session;
    retire(outgoing);
    if (session !== current) return;
    void drawBack(session);
    hooks.onShown?.();
    if (session !== current) return;
    if (options.autoFocus !== false) box.focus({ preventScroll: true });

    const details = await pendingDetails;
    if (session !== current) return;
    if (!session.back) {
      session.back = details;
      void drawBack(session);
    }
  };

  const show = (
    item: CaseItem,
    dock?: CaseDockSource,
    hooks: CaseViewerHooks = {}
  ) => {
    if (destroyed) return;
    const previous = current;
    const shown = displayed;
    const swap = shown !== null && scene.isPresent() && !previous?.closing;
    const reopen = swap && Boolean(previous?.open || previous?.reopen);
    if (swap) {
      input.stopSpin();
      current = null;
      if (previous !== shown) retire(previous);
    } else {
      reset();
      retire(previous, shown);
    }
    if (destroyed || current) return;

    const session: Session = {
      item,
      hooks,
      dock: typeof dock === "function" ? dock : dock && (() => dock),
      direction: stepDirection,
      img: null,
      open: false,
      reopen,
      inspecting: false,
      swapping: swap,
      closing: false,
      back: null,
    };
    current = session;
    box.tabIndex = 0;
    updateAria();
    announce(item.id);
    fitScene();
    void present(session, swap);
  };

  const setBack = (id: string, details: CaseBackDetails) => {
    if (current?.item.id !== id) return;
    current.back = details;
    void drawBack(current);
  };

  const preload = (item: CaseItem) => {
    if (destroyed) return;
    const { art, logo } = item.disc || {};
    const urls = [item.cover, item.foil, art, logo];
    void loadImages(urls.filter((url) => url !== undefined));
    void loadDetails(item.id).then(loadBackImages);
    void loadSpineImages(item);
    void loadPrimaryFonts(fonts);
  };

  const warmUp = () => scene.warmUp();

  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    current = null;
    input.destroy();
    resizeObserver.disconnect();
    motionQuery.removeEventListener("change", onMotionChange);
    scene.dispose();
    box.remove();
  };

  return {
    show,
    requestClose,
    setBack,
    preload,
    warmUp,
    toggle,
    toggleDisc,
    flip,
    setPlastic: scene.setPlastic,
    suspend: scene.suspend,
    resume: scene.resume,
    destroy,
  };
}
