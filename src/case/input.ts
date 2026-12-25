import type { Hit } from "./scene";
import { rubberBand } from "./spring";

const RAD_PER_PX = 0.011;
const PITCH_PER_PX = 0.006;
const PITCH_LIMIT = 0.7;
const SPIN_PER_SECOND = 3.2;
const SPIN_KEYS = { a: -1, d: 1 } as const;
const GLIDE_MS = 170;
const STALE_MS = 80;
const DRAG_SLOP = 4;

type SpinKey = keyof typeof SPIN_KEYS;

function isSpinKey(key: string): key is SpinKey {
  return key === "a" || key === "d";
}

interface ViewerInputCallbacks {
  isBusy: () => boolean;
  hitTest: (clientX: number, clientY: number) => Hit;
  onTurn: (radians: number) => void;
  onPitch: (radians: number) => void;
  onRelease: (glide: number) => void;
  onPress: (hit: Hit) => void;
  onToggle: () => void;
  onFlip: () => void;
  onEject: () => void;
  onDismiss: () => boolean;
  onPointer: (x: number, y: number) => void;
  onHoverChange: (hit: Hit) => void;
  onStep: (direction: 1 | -1) => void;
}

export function createViewerInput(
  target: HTMLElement,
  callbacks: ViewerInputCallbacks
) {
  let drag: {
    startX: number;
    startY: number;
    x: number;
    t: number;
    v: number;
  } | null = null;
  let moved = false;
  const held = new Set<SpinKey>();
  let spinRaf = 0;

  const cancelSpinFrame = () => {
    if (!spinRaf) return;
    cancelAnimationFrame(spinRaf);
    spinRaf = 0;
  };

  const stopSpin = () => {
    held.clear();
    cancelSpinFrame();
  };

  const startSpin = (key: SpinKey) => {
    if (held.has(key)) return;
    held.add(key);
    if (held.size > 1) return;
    let last = performance.now();
    const tick = (now: number) => {
      if (!held.size) {
        spinRaf = 0;
        return;
      }
      let direction = 0;
      for (const heldKey of held) direction += SPIN_KEYS[heldKey];
      callbacks.onTurn(
        (direction * SPIN_PER_SECOND * Math.min(now - last, 50)) / 1000
      );
      last = now;
      spinRaf = requestAnimationFrame(tick);
    };
    spinRaf = requestAnimationFrame(tick);
  };

  const endSpin = (key: SpinKey) => {
    held.delete(key);
    if (held.size) return;
    cancelSpinFrame();
    callbacks.onRelease(0);
  };

  const onPointerDown = (e: PointerEvent) => {
    if (drag || e.button > 0) return;
    moved = false;
    drag = {
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      t: e.timeStamp,
      v: 0,
    };
    if (e.isTrusted) target.setPointerCapture(e.pointerId);
  };

  const track = (e: PointerEvent) => {
    const rect = target.getBoundingClientRect();
    if (e.pointerType === "touch" || !rect.width || !rect.height) return;
    callbacks.onPointer(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      ((e.clientY - rect.top) / rect.height) * 2 - 1
    );
  };

  const onPointerMove = (e: PointerEvent) => {
    track(e);
    if (drag) {
      const dx = e.clientX - drag.x;
      const speed = dx / Math.max(e.timeStamp - drag.t, 1);
      drag.v = drag.v * 0.3 + speed * 0.7;
      drag.x = e.clientX;
      drag.t = e.timeStamp;
      const travelY = e.clientY - drag.startY;
      moved ||= Math.hypot(e.clientX - drag.startX, travelY) > DRAG_SLOP;
      if (!moved) return;
      callbacks.onTurn(dx * RAD_PER_PX);
      callbacks.onPitch(rubberBand(travelY * PITCH_PER_PX, PITCH_LIMIT));
      return;
    }
    if (e.pointerType !== "mouse" || callbacks.isBusy()) return;
    callbacks.onHoverChange(callbacks.hitTest(e.clientX, e.clientY));
  };

  const onPointerUp = (e: PointerEvent) => {
    const released = drag;
    const wasMoved = moved;
    drag = null;
    moved = false;
    if (released && wasMoved) {
      const fresh = e.timeStamp - released.t < STALE_MS;
      callbacks.onRelease(fresh ? released.v * GLIDE_MS * RAD_PER_PX : 0);
      callbacks.onPitch(0);
      return;
    }
    if (!released || callbacks.isBusy()) return;
    callbacks.onPress(callbacks.hitTest(e.clientX, e.clientY));
  };

  const onPointerLeave = () => {
    if (drag && moved) {
      callbacks.onRelease(0);
      callbacks.onPitch(0);
    }
    drag = null;
    moved = false;
    callbacks.onPointer(0, 0);
    callbacks.onHoverChange(null);
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (key === "Enter" || key === " ") {
      if (!moved && !e.repeat) callbacks.onToggle();
    } else if (key === "f") {
      if (!e.repeat) callbacks.onFlip();
    } else if (key === "e") {
      if (!e.repeat) callbacks.onEject();
    } else if (key === "Escape") {
      if (!callbacks.onDismiss()) return;
      e.stopPropagation();
    } else if (isSpinKey(key)) {
      startSpin(key);
    } else if (key === "ArrowLeft" || key === "ArrowRight") {
      if (!e.repeat) {
        callbacks.onStep(key === "ArrowLeft" ? -1 : 1);
      }
    } else {
      return;
    }
    e.preventDefault();
  };

  const onKeyUp = (e: KeyboardEvent) => {
    const key = e.key.toLowerCase();
    if (isSpinKey(key)) endSpin(key);
  };

  target.addEventListener("pointerdown", onPointerDown);
  target.addEventListener("pointermove", onPointerMove);
  target.addEventListener("pointerup", onPointerUp);
  target.addEventListener("pointerleave", onPointerLeave);
  target.addEventListener("pointercancel", onPointerLeave);
  target.addEventListener("keydown", onKeyDown);
  target.addEventListener("keyup", onKeyUp);
  target.addEventListener("blur", stopSpin);

  const destroy = () => {
    stopSpin();
    target.removeEventListener("pointerdown", onPointerDown);
    target.removeEventListener("pointermove", onPointerMove);
    target.removeEventListener("pointerup", onPointerUp);
    target.removeEventListener("pointerleave", onPointerLeave);
    target.removeEventListener("pointercancel", onPointerLeave);
    target.removeEventListener("keydown", onKeyDown);
    target.removeEventListener("keyup", onKeyUp);
    target.removeEventListener("blur", stopSpin);
  };

  return { stopSpin, destroy };
}
