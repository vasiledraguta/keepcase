import { Raycaster, Scene, Vector2 } from "three";
import type { ResolvedFonts } from "../fonts";
import { loadImage } from "../images";
import type { CaseBackDetails, CaseDock, CaseItem } from "../types";
import { backTexture } from "./art/back";
import { coverTexture } from "./art/cover";
import { labelTextures } from "./art/label";
import { noteTexture, tapeTexture } from "./art/note";
import { spineTexture } from "./art/spine";
import { createSurfaceTextures } from "./art/surfaces";
import {
  CAMERA_DISTANCE,
  CASE_HEIGHT,
  CASE_WIDTH,
  TAN_HALF_FOV,
} from "./constants";
import {
  buildDiscEnvironment,
  buildStudioEnvironment,
  createCamera,
  createKeyLight,
  createRenderer,
} from "./environment";
import { createCaseGeometries } from "./geometry";
import { createCaseMaterials, createSharedMaterials } from "./materials";
import { snapRigToPose, stepCaseRig, updateContactShadow } from "./motion";
import {
  computeDockPoses,
  computeTargetPose,
  type HomePoses,
  type Stage,
} from "./poses";
import { buildCaseRig } from "./rig";
import { createCaseSprings, resetCaseSprings } from "./spring";

const VIEW_HEIGHT = 2 * TAN_HALF_FOV * CAMERA_DISTANCE;
const DEFAULT_BACK_COLOR = "#1a1a1a";

export function createCaseScene(container: HTMLElement, fonts: ResolvedFonts) {
  const renderer = createRenderer(container);
  const canvas = renderer.domElement;
  const scene = new Scene();
  const camera = createCamera();
  const studioEnv = buildStudioEnvironment(renderer);
  const discEnv = buildDiscEnvironment(renderer);
  const keyLight = createKeyLight();
  scene.environment = studioEnv.texture;
  scene.add(keyLight);

  const surfaces = createSurfaceTextures();
  const shared = createSharedMaterials(surfaces);
  const materials = createCaseMaterials(shared.white1x1, surfaces);
  materials.label.envMap = discEnv.texture;
  materials.rim.envMap = discEnv.texture;
  const geometries = createCaseGeometries();
  const rig = buildCaseRig(geometries, shared, materials);
  scene.add(rig.contactShadow);
  scene.add(rig.holder);

  const springs = createCaseSprings();
  const raycaster = new Raycaster();
  const ndc = new Vector2();

  let pendingLabel: (() => void) | null = null;
  let labelSession = 0;
  let width = 1;
  let height = 1;
  let fit = 1;
  let openFit = 0.85;
  let home: HomePoses | null = null;

  let active = false;
  let open = false;
  let lifted = false;
  let hasNote = false;
  let stage: Stage = "dock";
  let spin = 0;
  let reducedMotion = false;
  let settled = false;
  let onDocked: (() => void) | null = null;

  let raf = 0;
  let lastTs = 0;
  let warming: Promise<void> | null = null;
  let disposed = false;

  const render = () => {
    if (!disposed) renderer.render(scene, camera);
  };

  const tick = (now: number) => {
    raf = 0;
    if (!active || disposed) return;

    const dt = Math.min(Math.max((now - lastTs) / 1000, 0.001), 1 / 30);
    lastTs = now;
    const smoothTime = reducedMotion ? 0 : 0.18;

    const target = computeTargetPose({
      home,
      stage,
      open,
      lifted,
      hasNote,
      spin,
      fit,
      openFit,
      currentRotationY: rig.holder.rotation.y,
    });
    const moving = stepCaseRig(rig, springs, target, smoothTime, dt, hasNote);
    updateContactShadow(rig, materials.shadow, stage !== "present");
    render();

    if (moving) {
      raf = requestAnimationFrame(tick);
    } else if (stage === "dock" && !settled) {
      settled = true;
      onDocked?.();
    }
  };

  const invalidate = () => {
    if (!active || raf || disposed) return;
    lastTs = performance.now();
    raf = requestAnimationFrame(tick);
  };

  const cancelLoop = () => {
    if (!raf) return;
    cancelAnimationFrame(raf);
    raf = 0;
  };

  const revealAll = () => {
    const groups = [rig.root, rig.discGroup, rig.bookletGroup, rig.noteGroup];
    const visible = groups.map((group) => group.visible);
    for (const group of groups) group.visible = true;
    return () => groups.forEach((group, i) => (group.visible = visible[i]));
  };

  const resize = (nextWidth: number, nextHeight: number) => {
    if (disposed || nextWidth <= 0 || nextHeight <= 0) return;
    if (nextWidth === width && nextHeight === height) return;
    width = nextWidth;
    height = nextHeight;
    const aspect = width / height;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);

    const viewWidth = VIEW_HEIGHT * aspect;
    fit = Math.min(
      (0.62 * VIEW_HEIGHT) / CASE_HEIGHT,
      (0.72 * viewWidth) / CASE_WIDTH
    );
    openFit = Math.min(fit * 0.85, (0.9 * viewWidth) / 2.6);
    rig.contactShadow.position.y = (-CASE_HEIGHT / 2) * fit - 0.02;

    if (active) invalidate();
  };

  resize(
    container.clientWidth || window.innerWidth,
    container.clientHeight || window.innerHeight
  );

  return {
    resize,

    warmUp(): Promise<void> {
      if (disposed) return Promise.resolve();
      if (warming) return warming;
      const restore = revealAll();
      const compiled = renderer.compileAsync(scene, camera);
      restore();
      warming = compiled
        .then(() => {
          if (active || disposed) return;
          const restoreWarm = revealAll();
          render();
          restoreWarm();
          renderer.clear();
        })
        .catch(() => undefined);
      return warming;
    },

    setReducedMotion(reduced: boolean) {
      reducedMotion = reduced;
    },

    showCase(
      item: CaseItem,
      img: HTMLImageElement,
      spineImages: HTMLImageElement[],
      dock: CaseDock | undefined,
      docked: () => void
    ) {
      if (disposed) return;
      materials.applyInitial(
        coverTexture(img),
        spineTexture(spineImages, item, fonts),
        item.color ?? DEFAULT_BACK_COLOR
      );
      const session = ++labelSession;
      const discLogoUrl = item.disc?.logo;
      const discLogo = discLogoUrl
        ? loadImage(discLogoUrl).catch(() => null)
        : Promise.resolve(null);
      pendingLabel = () => {
        void discLogo.then((logo) => {
          if (!active || disposed || session !== labelSession) return;
          const { map, surface } = labelTextures(item, logo, fonts);
          materials.setLabel(map, surface);
          invalidate();
        });
      };

      rig.discGroup.visible = false;
      rig.bookletGroup.visible = false;
      rig.noteGroup.visible = false;
      hasNote = false;

      if (dock) {
        const rect = canvas.getBoundingClientRect();
        const localDock: CaseDock = {
          x: dock.x - rect.left,
          y: dock.y - rect.top,
          width: dock.width,
          height: dock.height,
        };
        home = computeDockPoses(
          localDock,
          camera,
          width,
          height,
          VIEW_HEIGHT / height
        );
      } else {
        home = null;
      }

      active = true;
      open = false;
      lifted = false;
      stage = dock ? "dock" : "present";
      spin = 0;
      settled = false;
      onDocked = docked;
      resetCaseSprings(springs);

      if (home) {
        snapRigToPose(rig, home.dock);
      } else {
        snapRigToPose(rig, {
          px: 0,
          py: 0,
          pz: 0,
          ry: 0.25,
          rz: 0,
          scale: fit,
        });
      }
      rig.root.visible = true;

      updateContactShadow(rig, materials.shadow, stage !== "present");
      render();
      invalidate();
    },

    setBack(
      img: HTMLImageElement,
      item: CaseItem,
      details: CaseBackDetails,
      shots: HTMLImageElement[]
    ) {
      if (!active || disposed) return;
      materials.setBack(backTexture(img, item, details, shots, fonts));
      invalidate();
    },

    setNote(seed: string, text: string | undefined) {
      if (!active || disposed) return;
      hasNote = Boolean(text);
      if (text) {
        materials.setNote(noteTexture(text, seed, fonts), tapeTexture(seed));
        rig.noteGroup.visible = Math.abs(rig.lid.rotation.y) > 0.01;
      } else {
        materials.setNote(null, null);
        rig.noteGroup.visible = false;
      }
      invalidate();
    },

    setStage(next: Stage) {
      stage = next;
      settled = false;
      invalidate();
    },

    setOpen(next: boolean) {
      if (next && pendingLabel) {
        const build = pendingLabel;
        pendingLabel = null;
        build();
      }
      open = next;
      settled = false;
      invalidate();
    },

    setLifted(next: boolean) {
      if (lifted === next) return;
      lifted = next;
      invalidate();
    },

    setSpin(radians: number) {
      spin = radians;
      invalidate();
    },

    getSpin() {
      return spin;
    },

    hideCase() {
      pendingLabel = null;
      labelSession++;
      active = false;
      home = null;
      rig.root.visible = false;
      rig.discGroup.visible = false;
      rig.bookletGroup.visible = false;
      rig.noteGroup.visible = false;
      materials.shadow.opacity = 0;
      cancelLoop();
      materials.clearTextures();
      if (!disposed) renderer.clear();
    },

    hitTest(clientX: number, clientY: number) {
      if (!active || disposed || !rig.root.visible) return false;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return false;
      ndc.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        -((clientY - rect.top) / rect.height) * 2 + 1
      );
      raycaster.setFromCamera(ndc, camera);
      return raycaster.intersectObject(rig.root, true).length > 0;
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      pendingLabel = null;
      labelSession++;
      active = false;
      cancelLoop();
      materials.dispose();
      shared.dispose();
      surfaces.dispose();
      geometries.dispose();
      keyLight.shadow.map?.dispose();
      keyLight.dispose();
      studioEnv.dispose();
      discEnv.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
}
