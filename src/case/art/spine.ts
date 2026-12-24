import type { ResolvedFonts } from "../../fonts";
import type { CaseItem } from "../../types";
import { canvasToTexture, createSurface } from "./canvas";

const SPINE_SCALE = 6;
const DEFAULT_WIDTH = 22;
const DEFAULT_HEIGHT = 294;
const DEFAULT_PAD = 14;
const DEFAULT_TRACKING = 12;
const DEFAULT_INK = "#f2ecdf";
const DEFAULT_TONE = "#1a1a1a";
const TITLE_SPACE = 206;
const GLYPH_RATIO = 0.8;

const DEFAULT_SPINE_LIGHT: [number, string][] = [
  [0, "rgb(0 0 0 / 0.55)"],
  [14, "rgb(0 0 0 / 0)"],
  [20, "rgb(255 255 255 / 0)"],
  [27, "rgb(255 255 255 / 0.3)"],
  [36, "rgb(255 255 255 / 0.06)"],
  [60, "rgb(255 255 255 / 0)"],
  [82, "rgb(0 0 0 / 0.12)"],
  [100, "rgb(0 0 0 / 0.5)"],
];

function fitSpineFont(title: string) {
  const fit = Math.floor(TITLE_SPACE / Math.max(1, title.length * GLYPH_RATIO));
  return Math.max(8, Math.min(13, fit));
}

export function spineTexture(
  images: HTMLImageElement[],
  item: CaseItem,
  fonts: ResolvedFonts
) {
  const spine = item.spine;
  const sprite = spine?.sprite;
  const logicalWidth = sprite?.width ?? DEFAULT_WIDTH;
  const logicalHeight = sprite?.height ?? DEFAULT_HEIGHT;
  const pad = sprite?.pad ?? DEFAULT_PAD;
  const tracking = sprite?.tracking ?? DEFAULT_TRACKING;

  const width = logicalWidth * SPINE_SCALE;
  const height = logicalHeight * SPINE_SCALE;
  const [canvas, ctx] = createSurface(width, height);

  ctx.fillStyle = spine?.tone ?? item.color ?? DEFAULT_TONE;
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingQuality = "high";

  if (sprite) {
    for (const sheet of images) {
      const cell = sheet.naturalHeight * (logicalWidth / logicalHeight);
      ctx.drawImage(
        sheet,
        sprite.index * cell,
        0,
        cell,
        sheet.naturalHeight,
        0,
        0,
        width,
        height
      );
    }
  } else if (images[0]) {
    ctx.drawImage(images[0], 0, 0, width, height);
  }

  const lighting = spine?.lighting ?? DEFAULT_SPINE_LIGHT;
  const light = ctx.createLinearGradient(0, 0, width, 0);
  for (const [at, color] of lighting) light.addColorStop(at / 100, color);
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, width, height);

  if (spine?.hasLogo) return canvasToTexture(canvas);

  const fontSize = spine?.fontSize ?? fitSpineFont(item.title);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.translate(width / 2, height / 2);
  ctx.rotate(Math.PI / 2);
  ctx.font = `600 ${fontSize * SPINE_SCALE}px ${fonts.sans}`;
  ctx.letterSpacing = `${(fontSize * SPINE_SCALE) / tracking}px`;
  ctx.shadowColor = "rgba(0, 0, 0, 0.7)";
  ctx.shadowBlur = 2 * SPINE_SCALE;
  ctx.fillStyle = spine?.ink ?? DEFAULT_INK;
  ctx.fillText(
    item.title.toUpperCase(),
    0,
    0,
    (logicalHeight - 2 * pad) * SPINE_SCALE
  );

  return canvasToTexture(canvas);
}
