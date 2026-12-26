import { type Mesh, Raycaster, Scene, Vector2 } from "three";
import type { ResolvedFonts } from "../fonts";
import { loadImage } from "../images";
import type { CaseBackDetails, CaseDock, CaseItem } from "../types";
import { type BackImages, backTexture } from "./art/back";
import { coverTexture } from "./art/cover";
import { labelTextures } from "./art/label";
import { spineTexture } from "./art/spine";
import { createSurfaceTextures } from "./art/surfaces";
import {
  CAMERA_DISTANCE,
  CASE_HEIGHT,
  CASE_WIDTH,
  DISC_Z,
  PULL_DISTANCE,
  TAN_HALF_FOV,
  TAU,
} from "./constants";
import {
  buildStudio,
  createCamera,
  createKeyLight,
  createRenderer,
} from "./environment";
import { createCaseGeometries } from "./geometry";
import {
  createCaseMaterials,
  createSharedMaterials,
  type PlasticFinish,
} from "./materials";
import {
  applySprings,
  createCaseSprings,
  dropDiscTurns,
  type Mood,
  resetSprings,
  snapSprings,
  stepSprings,
  updateContactShadow,
} from "./motion";
import { bakeOcclusion } from "./occlusion";
import {
  type Center,
  computeDockPoses,
  computeTargetPose,
  type HomePoses,
  type Pose,
  REST_TURN,
  type Stage,
} from "./poses";
import { buildCaseRig } from "./rig";
import { type Spring, squareUp } from "./spring";

const VIEW_HEIGHT = 2 * TAN_HALF_FOV * CAMERA_DISTANCE;
const DEFAULT_BACK_COLOR = "#1a1a1a";
const POINTER_TILT = { x: 0.07, y: 0.1 };
const POINTER_LIGHT = { x: 0.22, y: 0.55 };
const RESTORE_MS = 3000;
const MAX_STEP = 1 / 30;
const DISC_SLACK = 0.12;
const ARRIVAL_KEYS = ["px", "py", "pz", "ry", "scale"] as const;
const STILL = { offset: 0.045, speed: 0.32 };
const LID_CLEAR = -1.75;
const SEAT_REACH = { across: 0.14, above: 0.55, turn: 0.4 };
const PULLED_SHARE = 0.4;
const ALIGNED_TURN = 0.4;
const ALIGNED_REACH = 0.45;
const REDUCED_STEPS = 6;
const LID_SHUT = -0.2;
const FACING_INSIDE = 0.6;
const QUARTER = Math.PI / 2;
const INSET_SIDES = ["top", "right", "bottom", "left"] as const;
const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

function nextFront({ value, velocity }: Spring, direction: 1 | -1) {
  const coasting = Math.abs(velocity) > 1;
  const forward = coasting
    ? velocity > 0
    : direction < 0 || Math.cos(value) < 0;
  const turns = (value + QUARTER) / TAU;
  return forward ? Math.ceil(turns) * TAU : (Math.floor(turns) - 1) * TAU;
}

export interface Insets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export type Hit = "disc" | "case" | null;

export interface CaseArt {
  item: CaseItem;
  cover: HTMLImageElement;
  spine: HTMLImageElement[];
  foil: HTMLImageElement | null;
}

export function createCaseScene(
  container: HTMLElement,
  fonts: ResolvedFonts,
  pace: number,
  onLost: () => void
) {
  const renderer = createRenderer(container);
  const canvas = renderer.domElement;
  const context = renderer.getContext();
  const contextLoss = context.getExtension("WEBGL_lose_context");
  const scene = new Scene();
  const camera = createCamera();
  let studio = buildStudio(renderer);
  let sparks = buildStudio(renderer, { sparks: true });
  const sparkLight = { value: sparks.texture };
  const keyLight = createKeyLight();
  scene.environment = studio.texture;
  scene.add(keyLight);

  const surfaces = createSurfaceTextures();
  const geometries = createCaseGeometries();
  const occlusion = {
    base: bakeOcclusion(renderer, geometries.base, 1, surfaces.baseRelief),
    lid: bakeOcclusion(renderer, geometries.lid, -1, surfaces.lidRelief),
  };
  const shared = createSharedMaterials(
    surfaces,
    { base: occlusion.base.texture, lid: occlusion.lid.texture },
    sparkLight
  );
  const materials = createCaseMaterials(shared, surfaces, sparkLight);
  const rig = buildCaseRig(geometries, shared, materials);
  scene.add(rig.contactShadow, rig.stage);

  const springs = createCaseSprings();
  const raycaster = new Raycaster();
  const ndc = new Vector2();
  const pointer = new Vector2();

  let pendingLabel: (() => void) | null = null;
  let labelSession = 0;
  let drawings: Partial<Record<"spine" | "back" | "label", () => void>> = {};
  let restores = 0;
  let width = 1;
  let height = 1;
  let fit = 1;
  let openFit = 0.85;
  let home: HomePoses | null = null;
  let insets = NO_INSETS;
  let center: Center = { x: 0, y: 0 };

  let active = false;
  let open = false;
  let lifted = false;
  let inspecting = false;
  let stage: Stage = "dock";
  let away = false;
  let mood: Mood = "rest";
  let spin = 0;
  let pitch = 0;
  let discTurn = 0;
  let reducedMotion = false;
  let settled = false;
  let onDocked: (() => void) | null = null;
  let swap: { held: number; facing: number; apply: () => void } | null = null;
  let onArrived: (() => void) | null = null;

  let raf = 0;
  let lastTs = 0;
  let warming: Promise<void> | null = null;
  let disposed = false;
  let suspended = false;
  let released = false;
  let lost = false;
  let lossTimer = 0;

  const render = () => {
    if (!disposed && !released && !lost) renderer.render(scene, camera);
  };

  const isSeated = () => {
    const { discX, discY, discZ, discTurn: twist } = springs;
    return (
      Math.hypot(discX.value, discY.value) < SEAT_REACH.across &&
      discZ.value - DISC_Z < SEAT_REACH.above &&
      Math.abs(twist.value) < SEAT_REACH.turn
    );
  };

  const lidShut = () => springs.lid.value > LID_SHUT;

  const isShut = () => !open && isSeated() && lidShut();

  const advanceStage = () => {
    if (!home) return;
    const { px, py, pz, ry } = springs;
    const distanceTo = (pose: Pose) =>
      Math.hypot(px.value - pose.px, py.value - pose.py, pz.value - pose.pz);

    if (!away) {
      const pulled = distanceTo(home.dock) > PULL_DISTANCE * PULLED_SHARE;
      if (stage === "pull" && pulled) {
        stage = "present";
        mood = "arrive";
      }
    } else if (stage === "present") {
      if (!isShut()) return;
      stage = "pull";
      mood = "return";
    } else if (stage === "pull") {
      const turned = ry.value - home.pull.ry;
      const aligned = Math.abs(turned - squareUp(turned)) < ALIGNED_TURN;
      if (aligned && distanceTo(home.pull) < ALIGNED_REACH) stage = "dock";
    }
  };

  const facing = () => {
    const { px, pz, ry } = springs;
    const x = camera.position.x - px.value;
    const z = camera.position.z - pz.value;
    const sin = Math.sin(ry.value);
    const cos = Math.cos(ry.value);
    return { front: x * sin + z * cos, opening: x * cos - z * sin };
  };

  const showsInside = () => {
    const { front, opening } = facing();
    return front > FACING_INSIDE * Math.hypot(front, opening);
  };

  const isSwapHeld = () => swap !== null && !isShut();

  const currentTarget = () => {
    const target = computeTargetPose({
      center,
      home,
      stage,
      open: open || !isSeated(),
      lifted,
      inspecting:
        inspecting &&
        (!isSeated() || (springs.lid.value < LID_CLEAR && showsInside())),
      spin,
      discTurn,
      fit,
      openFit,
      currentRotationY: springs.ry.value,
    });
    return swap && isSwapHeld() ? { ...target, ry: swap.held } : target;
  };

  const currentAmbience = () => {
    const present = stage === "present" ? 1 : 0;
    const follow = reducedMotion ? 0 : present;
    return {
      tiltX: pitch * present + pointer.y * POINTER_TILT.x * follow,
      tiltY: pointer.x * POINTER_TILT.y * follow,
      lightX: pointer.y * POINTER_LIGHT.x * follow,
      lightY: pointer.x * POINTER_LIGHT.y * follow,
      shade: present,
    };
  };

  const pose = () => {
    applySprings(rig, springs);
    updateContactShadow(rig, springs, materials.shadow, center.y);
    scene.environmentRotation.set(
      springs.lightX.value,
      springs.lightY.value,
      0
    );
  };

  const runSwap = (settledDown: boolean) => {
    if (!swap || isSwapHeld()) return;
    const { front, opening } = facing();
    const turnedPast = front * swap.facing < 0 && opening > 0;
    swap.facing = front;
    if (!turnedPast && !settledDown) return;
    const { apply } = swap;
    swap = null;
    apply();
  };

  const runArrival = () => {
    if (!onArrived || swap) return;
    const target = currentTarget();
    const still = ARRIVAL_KEYS.every(
      (key) =>
        Math.abs(springs[key].value - target[key]) < STILL.offset &&
        Math.abs(springs[key].velocity) < STILL.speed
    );
    if (!still) return;
    const arrived = onArrived;
    onArrived = null;
    arrived();
  };

  const tick = (now: number) => {
    raf = 0;
    if (!active || disposed) return;
    const dt = Math.min(Math.max((now - lastTs) / 1000, 0.001), MAX_STEP);
    lastTs = now;

    let state = { moving: false, ambient: false };
    if (reducedMotion) {
      for (let step = 0; step < REDUCED_STEPS; step++) {
        advanceStage();
        snapSprings(springs, { ...currentTarget(), ...currentAmbience() });
      }
    } else {
      advanceStage();
      state = stepSprings(
        springs,
        currentTarget(),
        currentAmbience(),
        mood,
        dt / pace
      );
    }
    runArrival();
    runSwap(!state.moving);
    pose();
    render();

    if (!state.moving) {
      mood = "rest";
      if (stage === "dock" && !settled) {
        settled = true;
        onDocked?.();
      }
    }
    if ((state.moving || state.ambient || onArrived) && active && !raf) {
      raf = requestAnimationFrame(tick);
    }
  };

  const invalidate = () => {
    if (!active || raf || disposed) return;
    lastTs = performance.now();
    raf = requestAnimationFrame(tick);
  };

  const freeResources = () => {
    shared.dispose();
    surfaces.dispose();
    geometries.dispose();
    occlusion.base.dispose();
    occlusion.lid.dispose();
    keyLight.shadow.map?.dispose();
    studio.dispose();
    sparks.dispose();
  };

  const releaseContext = () => {
    if (!contextLoss || context.isContextLost()) return;
    materials.release();
    freeResources();
    released = true;
    renderer.setSize(1, 1, false);
    contextLoss.loseContext();
  };

  const requestRestore = () => {
    clearTimeout(lossTimer);
    lossTimer = window.setTimeout(onLost, RESTORE_MS);
    contextLoss?.restoreContext();
  };

  const loseContext = () => {
    const expected = released;
    released = false;
    lost = true;
    if (suspended) return;
    if (expected) lossTimer = window.setTimeout(requestRestore);
    else lossTimer = window.setTimeout(onLost, RESTORE_MS);
  };

  const restoreContext = () => {
    lost = false;
    clearTimeout(lossTimer);
    if (suspended) {
      releaseContext();
      return;
    }
    const { base, lid } = occlusion;
    restores++;
    renderer.setSize(width, height, false);
    surfaces.redraw();
    for (const draw of Object.values(drawings)) draw();
    studio.dispose();
    sparks.dispose();
    studio = buildStudio(renderer);
    sparks = buildStudio(renderer, { sparks: true });
    scene.environment = studio.texture;
    sparkLight.value = sparks.texture;
    bakeOcclusion(renderer, geometries.base, 1, surfaces.baseRelief, base);
    bakeOcclusion(renderer, geometries.lid, -1, surfaces.lidRelief, lid);
    invalidate();
  };
  canvas.addEventListener("webglcontextlost", loseContext);
  canvas.addEventListener("webglcontextrestored", restoreContext);

  const cancelLoop = () => {
    if (!raf) return;
    cancelAnimationFrame(raf);
    raf = 0;
  };

  const revealAll = () => {
    const groups = [rig.root, rig.disc, rig.booklet];
    const visible = groups.map((group) => group.visible);
    for (const group of groups) group.visible = true;
    return () => groups.forEach((group, i) => (group.visible = visible[i]));
  };

  const resize = (
    nextWidth: number,
    nextHeight: number,
    nextInsets: Insets = insets
  ) => {
    if (disposed || nextWidth <= 0 || nextHeight <= 0) return;
    const sameInsets = INSET_SIDES.every(
      (side) => nextInsets[side] === insets[side]
    );
    if (nextWidth === width && nextHeight === height && sameInsets) return;
    insets = nextInsets;
    width = nextWidth;
    height = nextHeight;
    const aspect = width / height;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);

    const viewWidth = VIEW_HEIGHT * aspect;
    const unit = VIEW_HEIGHT / height;
    const roomX = viewWidth - (insets.left + insets.right) * unit;
    const roomY = VIEW_HEIGHT - (insets.top + insets.bottom) * unit;
    center = {
      x: ((insets.left - insets.right) / 2) * unit,
      y: ((insets.bottom - insets.top) / 2) * unit,
    };
    fit = Math.min(
      Math.min(0.66 * VIEW_HEIGHT, 0.9 * roomY) / CASE_HEIGHT,
      Math.min(0.74 * viewWidth, 0.9 * roomX) / CASE_WIDTH
    );
    openFit = Math.min(fit * 0.92, (0.94 * roomX) / 2.75);
    rig.contactShadow.position.y = center.y - (CASE_HEIGHT / 2) * fit - 0.03;

    if (active) {
      if (!raf) snapSprings(springs, currentTarget());
      pose();
      render();
    }
  };

  resize(
    container.clientWidth || window.innerWidth,
    container.clientHeight || window.innerHeight
  );

  const prepareArt = ({ item, cover, spine, foil }: CaseArt) => {
    const coverTex = coverTexture(cover);
    const drawSpine = () => spineTexture(spine, item, fonts);
    const spineTex = drawSpine();
    const preparedAt = restores;
    const foilTex = foil ? coverTexture(foil) : null;
    for (const texture of [coverTex, spineTex, foilTex]) {
      if (texture) renderer.initTexture(texture);
    }
    const optional = async (url: string | undefined) =>
      url ? loadImage(url).catch(() => null) : null;
    const disc = item.disc || undefined;
    const discImages = Promise.all([optional(disc?.logo), optional(disc?.art)]);

    return () => {
      rig.setDisc(item.disc);
      shared.setPlastic({ color: item.plastic, translucent: item.translucent });
      materials.applyInitial(
        coverTex,
        spineTex,
        foilTex,
        item.color ?? DEFAULT_BACK_COLOR
      );
      const redrawSpine = () => materials.setSpine(drawSpine());
      if (preparedAt !== restores) redrawSpine();
      drawings = { spine: redrawSpine };
      const session = ++labelSession;
      pendingLabel = () => {
        void discImages.then(([logo, art]) => {
          if (!active || disposed || session !== labelSession) return;
          drawings.label = () => {
            const { map, surface } = labelTextures(item, { logo, art }, fonts);
            materials.setLabel(map, surface);
          };
          drawings.label();
          invalidate();
        });
      };
    };
  };

  const placeDock = (dock: CaseDock | undefined) => {
    if (!dock) {
      home = null;
      return;
    }
    const rect = canvas.getBoundingClientRect();
    home = computeDockPoses(
      {
        x: dock.x - rect.left,
        y: dock.y - rect.top,
        width: dock.width,
        height: dock.height,
      },
      camera,
      width,
      height,
      VIEW_HEIGHT / height
    );
  };

  return {
    resize,

    warmUp(): Promise<void> {
      if (disposed) return Promise.resolve();
      if (warming) return warming;
      const isSkipped = () => active || disposed || context.isContextLost();
      const compile = async (finish: PlasticFinish) => {
        if (isSkipped()) return;
        shared.setPlastic(finish);
        const restore = revealAll();
        const compiled = renderer.compileAsync(scene, camera);
        restore();
        await compiled;
        if (isSkipped()) return;
        shared.setPlastic(finish);
        const restoreWarm = revealAll();
        render();
        restoreWarm();
        renderer.clear();
      };
      warming = compile({ translucent: true })
        .then(() => compile({}))
        .catch(() => undefined);
      return warming;
    },

    suspend(release: boolean) {
      suspended = true;
      clearTimeout(lossTimer);
      if (release) releaseContext();
    },

    resume() {
      if (suspended && lost) requestRestore();
      else if (active) render();
      suspended = false;
    },

    setReducedMotion(reduced: boolean) {
      reducedMotion = reduced;
    },

    showCase(art: CaseArt, dock: CaseDock | undefined, docked: () => void) {
      if (disposed) return;
      prepareArt(art)();
      placeDock(dock);

      active = true;
      open = false;
      lifted = false;
      inspecting = false;
      swap = null;
      onArrived = null;
      away = false;
      stage = dock ? "pull" : "present";
      mood = dock ? "pull" : "arrive";
      spin = 0;
      pitch = 0;
      discTurn = 0;
      settled = false;
      onDocked = docked;

      resetSprings(
        springs,
        home?.dock ?? {
          px: center.x,
          py: center.y - 0.12,
          pz: -0.9,
          ry: REST_TURN - 1.5,
          rz: 0,
          scale: fit * 0.94,
        }
      );
      snapSprings(springs, { lightY: -1.5, discZ: DISC_Z });
      rig.root.visible = true;
      pose();
      render();
      invalidate();
    },

    swapCase(
      art: CaseArt,
      dock: CaseDock | undefined,
      direction: 1 | -1,
      docked: () => void,
      swapped: () => void,
      arrived: () => void
    ) {
      if (disposed) return;
      const applyArt = prepareArt(art);
      placeDock(dock);
      onDocked = docked;
      onArrived = arrived;
      settled = false;
      away = false;
      stage = "present";
      inspecting = false;
      lifted = false;
      open = false;
      mood = "swap";
      discTurn = 0;
      dropDiscTurns(springs);
      if (!swap) spin = nextFront(springs.ry, direction);
      swap = {
        held: swap?.held ?? springs.ry.value,
        facing: swap?.facing ?? facing().front,
        apply() {
          applyArt();
          swapped();
        },
      };
      invalidate();
    },

    putBack(dock: CaseDock) {
      if (!active || disposed) return;
      placeDock(dock);
      swap = null;
      onArrived = null;
      if (!isShut()) mood = "shut";
      away = true;
      settled = false;
      invalidate();
    },

    isPresent() {
      return active && stage === "present" && !away;
    },

    setBack(
      img: HTMLImageElement,
      item: CaseItem,
      details: CaseBackDetails,
      images: BackImages
    ) {
      if (!active || disposed) return;
      drawings.back = () =>
        materials.setBack(backTexture(img, item, details, images, fonts));
      drawings.back();
      invalidate();
    },

    setPlastic(finish: PlasticFinish) {
      if (disposed) return;
      shared.setPlastic(finish);
      invalidate();
    },

    setOpen(next: boolean) {
      if (next && pendingLabel) {
        const build = pendingLabel;
        pendingLabel = null;
        build();
      }
      if (open !== next) mood = next ? "open" : "close";
      open = next;
      inspecting = false;
      dropDiscTurns(springs);
      invalidate();
    },

    setInspecting(next: boolean) {
      if (inspecting === next) return;
      inspecting = next;
      discTurn = 0;
      dropDiscTurns(springs);
      invalidate();
    },

    setDiscTurn(radians: number, dragging = false) {
      discTurn = radians;
      mood = dragging ? "drag" : "rest";
      invalidate();
    },

    getDiscTurn() {
      return discTurn;
    },

    setLifted(next: boolean) {
      if (lifted === next) return;
      lifted = next;
      invalidate();
    },

    setSpin(radians: number, dragging = false) {
      spin = radians;
      mood = dragging ? "drag" : "rest";
      invalidate();
    },

    getSpin() {
      return spin;
    },

    setPitch(radians: number) {
      pitch = radians;
      invalidate();
    },

    setPointer(x: number, y: number) {
      pointer.set(x, y);
      invalidate();
    },

    hideCase() {
      pendingLabel = null;
      drawings = {};
      swap = null;
      onArrived = null;
      labelSession++;
      active = false;
      home = null;
      rig.root.visible = false;
      materials.shadow.opacity = 0;
      pointer.set(0, 0);
      cancelLoop();
      materials.clearTextures();
      if (!disposed) renderer.clear();
    },

    hitTest(clientX: number, clientY: number): Hit {
      if (!active || disposed || !rig.root.visible) return null;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      ndc.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);
      const reach = (meshes: Mesh[]) =>
        raycaster.intersectObjects(meshes, false)[0]?.distance ?? Infinity;
      const shell = reach(rig.targets.shell);
      const reachable = open && rig.holdsDisc && (!isSeated() || showsInside());
      const disc = reachable ? reach([rig.targets.disc]) : Infinity;
      if (disc < shell + DISC_SLACK) return "disc";
      return shell < Infinity ? "case" : null;
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      pendingLabel = null;
      drawings = {};
      labelSession++;
      active = false;
      cancelLoop();
      clearTimeout(lossTimer);
      canvas.removeEventListener("webglcontextlost", loseContext);
      canvas.removeEventListener("webglcontextrestored", restoreContext);
      materials.dispose();
      freeResources();
      keyLight.dispose();
      renderer.dispose();
      if (!context.isContextLost()) renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
