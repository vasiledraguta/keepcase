import type { ResolvedFonts } from "../../fonts";
import type { CaseItem } from "../../types";
import {
  DISC_HUB_RADIUS,
  DISC_LABEL_RADIUS,
  DISC_RADIUS,
  TAU,
} from "../constants";
import {
  canvasToDataTexture,
  canvasToTexture,
  createRandom,
  createSurface,
  drawCropped,
  withShadow,
  wrapText,
} from "./canvas";

const SIZE = 2048;
const CENTER = SIZE / 2;

const SILVER = "#d4d7dc";
const BLACK = "#1b1b1b";
const SILVER_ROUGHNESS = 0.2;
const INK_ROUGHNESS = 0.62;
const LIGHT_INK = 0.25;
const ETCH_ROUGHNESS = 0.55;

const BAND_INNER = 0.468;
const BAND_OUTER = 0.584;
const BAND_TEXT = 0.527;
const LOGO_BOX = { y: -0.315, width: 0.5 };
const LOGO_AREA = {
  top: 0.36,
  bottom: 0.25,
  floor: 0.235,
  radius: 0.44,
  halfWidth: 0.31,
  maxHeight: 0.22,
};
const ART = { inner: 0.206, outer: 0.584, opacity: 0.96 };
const ART_INK = "#ffffff";
const LIGHT_ART = 0.55;
const CREDITS_AREA = { y: 0.52, width: 0.6, height: 0.08 };
const TITLE_AREA = { y: LOGO_BOX.y, width: LOGO_BOX.width, height: 0.16 };
const PRESSING = {
  mirror: [0.17, 0.19],
  bca: [0.193, 0.205],
  etch: 0.221,
  data: [0.235, 0.44],
  leadOut: 0.444,
};

type Look = {
  mirror: (ctx: CanvasRenderingContext2D) => string | CanvasGradient;
  bca: string;
  etch: string;
  data: (strength: number) => string;
  leadOut: string;
};

const COLOR_LOOK: Look = {
  mirror: (ctx) => {
    const gradient = ctx.createRadialGradient(
      CENTER,
      CENTER,
      px(PRESSING.mirror[0]),
      CENTER,
      CENTER,
      px(PRESSING.mirror[1])
    );
    gradient.addColorStop(0, "#9ea3aa");
    gradient.addColorStop(0.5, "#f1f2f4");
    gradient.addColorStop(1, "#b3b7bd");
    return gradient;
  },
  bca: "rgba(70, 74, 80, 0.55)",
  etch: "rgba(128, 134, 142, 0.8)",
  data: (strength) => `rgba(90, 96, 104, ${0.015 + 0.03 * strength})`,
  leadOut: "rgba(70, 76, 84, 0.3)",
};

const SURFACE_LOOK: Look = {
  mirror: () => surfaceChannels(0, 0.04, 1),
  bca: surfaceChannels(0, 0.45, 0.6),
  etch: surfaceChannels(1, ETCH_ROUGHNESS, 1),
  data: (strength) => surfaceChannels(1, 0.3, 1, 0.08 + 0.2 * strength),
  leadOut: surfaceChannels(1, 0.38, 1),
};

export function hubRadius(disc: CaseItem["disc"]) {
  return disc && disc.hub ? disc.hub * DISC_RADIUS : DISC_HUB_RADIUS;
}

const px = (r: number) => (r * CENTER) / DISC_LABEL_RADIUS;

function surfaceChannels(
  iridescence: number,
  roughness: number,
  metal: number,
  alpha = 1
) {
  const c = (v: number) => Math.round(v * 255);
  return `rgb(${c(iridescence)} ${c(roughness)} ${c(metal)} / ${alpha})`;
}

function drawArcText(
  ctx: CanvasRenderingContext2D,
  text: string,
  radius: number,
  placement: "top" | "bottom" | "ring"
) {
  const chars = [...text];
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const total = widths.reduce((sum, width) => sum + width, 0);
  if (total <= 0) return;
  const side = placement === "bottom" ? -1 : 1;
  const sweep = placement === "ring" ? TAU : (side * total) / radius;
  let angle = (-side * Math.PI) / 2 - (placement === "ring" ? 0 : sweep / 2);
  for (let i = 0; i < chars.length; i++) {
    const half = ((widths[i] / total) * sweep) / 2;
    angle += half;
    ctx.save();
    ctx.translate(
      CENTER + radius * Math.cos(angle),
      CENTER + radius * Math.sin(angle)
    );
    ctx.rotate(angle + (side * Math.PI) / 2);
    ctx.fillText(chars[i], 0, 0);
    ctx.restore();
    angle += half;
  }
}

function fitArcText(
  ctx: CanvasRenderingContext2D,
  text: string,
  r: number,
  placement: "top" | "bottom",
  font: (size: number) => string,
  size: number,
  maxAngle: number
) {
  const radius = px(r);
  let current = size;
  ctx.font = font(px(current));
  while (current > 0.016 && ctx.measureText(text).width / radius > maxAngle) {
    current -= 0.001;
    ctx.font = font(px(current));
  }
  drawArcText(ctx, text, radius, placement);
}

function drawRingText(ctx: CanvasRenderingContext2D, text: string, r: number) {
  const radius = px(r);
  const unit = ctx.measureText(text).width;
  if (unit <= 0) return;
  const repeats = Math.max(1, Math.floor((TAU * radius * 0.96) / unit));
  drawArcText(ctx, text.repeat(repeats), radius, "ring");
}

function ring(ctx: CanvasRenderingContext2D, inner: number, outer: number) {
  ctx.beginPath();
  ctx.arc(CENTER, CENTER, px(outer), 0, TAU);
  ctx.arc(CENTER, CENTER, px(inner), 0, TAU, true);
}

function drawPressing(
  ctx: CanvasRenderingContext2D,
  look: Look,
  item: CaseItem,
  mono: string
) {
  const random = createRandom(item.title);
  for (let r = PRESSING.data[0]; r < PRESSING.data[1]; r += 0.012) {
    ring(ctx, r, r + 0.006);
    ctx.fillStyle = look.data(random());
    ctx.fill();
  }

  ring(ctx, PRESSING.mirror[0], PRESSING.mirror[1]);
  ctx.fillStyle = look.mirror(ctx);
  ctx.fill();

  ctx.save();
  ctx.translate(CENTER, CENTER);
  ctx.fillStyle = look.bca;
  const [bcaInner, bcaOuter] = PRESSING.bca;
  const bars = 220;
  for (let i = 0; i < bars; i++) {
    const width = random();
    if (width < 0.35) continue;
    ctx.save();
    ctx.rotate((i / bars) * TAU);
    const half = px(0.0008 + 0.0014 * width);
    ctx.fillRect(px(bcaInner), -half, px(bcaOuter - bcaInner), half * 2);
    ctx.restore();
  }
  ctx.restore();

  ctx.save();
  setText(ctx, look.etch);
  ctx.font = `400 ${px(0.0125)}px ${mono}`;
  ctx.letterSpacing = `${px(0.003)}px`;
  const etch = [item.title, item.developer, item.meta]
    .filter(Boolean)
    .map((part) => part!.toUpperCase())
    .join("  ·  ");
  drawRingText(ctx, `${etch}  ·  `, PRESSING.etch);
  ctx.restore();

  ring(ctx, PRESSING.leadOut - 0.003, PRESSING.leadOut + 0.003);
  ctx.fillStyle = look.leadOut;
  ctx.fill();
}

function creditLine(item: CaseItem) {
  const developer = (item.developer ?? "").toUpperCase();
  const publisher = (item.publisher ?? "").toUpperCase();
  const meta = item.meta ?? "";
  const owner = publisher || developer;
  const copyright = owner
    ? `© ${[meta, owner].filter(Boolean).join(" ")}`
    : meta;
  if (!developer || developer === owner) return copyright;
  return `${developer}  ·  ${copyright}`;
}

function luminance(hex: string) {
  let normalized = hex.startsWith("#") ? hex.slice(1) : hex;
  if (normalized.length === 3) {
    normalized = normalized
      .split("")
      .map((ch) => ch + ch)
      .join("");
  }
  const value = Number.parseInt(normalized, 16);
  if (Number.isNaN(value)) return 0;
  const channel = (shift: number) => {
    const c = ((value >> shift) & 255) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(16) + 0.7152 * channel(8) + 0.0722 * channel(0);
}

function setText(ctx: CanvasRenderingContext2D, fill: string) {
  ctx.fillStyle = fill;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
}

function logoPlacement(aspect: number) {
  let best = { y: LOGO_AREA.top, width: 0, height: 0 };
  for (let y = LOGO_AREA.top; y >= LOGO_AREA.bottom; y -= 0.005) {
    const fits = (h: number) =>
      (aspect * h) / 2 <= LOGO_AREA.halfWidth &&
      ((aspect * h) / 2) ** 2 + (y + h / 2) ** 2 <= LOGO_AREA.radius ** 2;
    let low = 0;
    let high = Math.min(LOGO_AREA.maxHeight, 2 * (y - LOGO_AREA.floor));
    if (high <= 0) continue;
    for (let i = 0; i < 20; i++) {
      const mid = (low + high) / 2;
      if (fits(mid)) low = mid;
      else high = mid;
    }
    if (low * low * aspect > best.width * best.height) {
      best = { y, width: low * aspect, height: low };
    }
  }
  return best;
}

function drawLogo(ctx: CanvasRenderingContext2D, logo: HTMLImageElement) {
  const { y, width, height } = logoPlacement(
    logo.naturalWidth / logo.naturalHeight
  );
  ctx.drawImage(
    logo,
    CENTER + px(-width / 2),
    CENTER + px(-y - height / 2),
    px(width),
    px(height)
  );
}

function drawTitle(
  ctx: CanvasRenderingContext2D,
  title: string,
  sans: string,
  ink: string
) {
  ctx.save();
  setText(ctx, ink);
  let size = 0.07;
  let lines: string[] = [];
  while (size > 0.035) {
    ctx.font = `700 ${px(size)}px ${sans}`;
    lines = wrapText(ctx, title, px(LOGO_BOX.width), 2);
    if (!lines.some((line) => line.endsWith("…"))) break;
    size -= 0.005;
  }
  const lead = size * 1.1;
  const top = LOGO_BOX.y - ((lines.length - 1) * lead) / 2;
  lines.forEach((line, i) => {
    ctx.fillText(line, CENTER, CENTER + px(top + i * lead));
  });
  ctx.restore();
}

function drawCredits(
  ctx: CanvasRenderingContext2D,
  item: CaseItem,
  fonts: ResolvedFonts
) {
  const credits = creditLine(item);
  if (!credits) return;
  ctx.letterSpacing = `${px(0.005)}px`;
  fitArcText(
    ctx,
    credits,
    BAND_TEXT,
    "bottom",
    (size) => `500 ${size}px ${fonts.mono}`,
    0.026,
    Math.PI * 0.92
  );
}

function drawBand(
  ctx: CanvasRenderingContext2D,
  item: CaseItem,
  logo: HTMLImageElement | null,
  fonts: ResolvedFonts
) {
  const ink = (item.disc && item.disc.ink) || BLACK;
  ring(ctx, BAND_INNER, BAND_OUTER);
  ctx.fillStyle = ink;
  ctx.fill();

  ctx.save();
  if (luminance(ink) > LIGHT_INK) setText(ctx, BLACK);
  else {
    ctx.globalCompositeOperation = "destination-out";
    setText(ctx, "#000");
  }
  ctx.letterSpacing = `${px(0.012)}px`;
  fitArcText(
    ctx,
    item.title.toUpperCase(),
    BAND_TEXT,
    "top",
    (size) => `700 ${size}px ${fonts.sans}`,
    0.03,
    Math.PI * 0.8
  );
  drawCredits(ctx, item, fonts);
  ctx.restore();

  ctx.beginPath();
  ctx.arc(CENTER, CENTER, px(0.452), 0, TAU);
  ctx.strokeStyle = BLACK;
  ctx.lineWidth = px(0.004);
  ctx.stroke();

  if (logo) drawLogo(ctx, logo);
  else drawTitle(ctx, item.title, fonts.sans, BLACK);
}

function isLight(
  ctx: CanvasRenderingContext2D,
  { y, width, height }: typeof CREDITS_AREA
) {
  const [sample, sampleCtx] = createSurface(16, 4);
  sampleCtx.drawImage(
    ctx.canvas,
    CENTER - px(width / 2),
    CENTER + px(y - height / 2),
    px(width),
    px(height),
    0,
    0,
    sample.width,
    sample.height
  );
  const { data } = sampleCtx.getImageData(0, 0, sample.width, sample.height);
  let total = 0;
  for (let i = 0; i < data.length; i += 4) {
    total += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
  }
  return total / (data.length / 4) / 255 > LIGHT_ART;
}

function drawOnArt(
  ctx: CanvasRenderingContext2D,
  area: typeof CREDITS_AREA,
  draw: (ink: string) => void
) {
  if (isLight(ctx, area)) draw(BLACK);
  else withShadow(ctx, px(0.02), () => draw(ART_INK));
}

function drawOverprint(
  ctx: CanvasRenderingContext2D,
  item: CaseItem,
  logo: HTMLImageElement | null,
  fonts: ResolvedFonts
) {
  drawOnArt(ctx, CREDITS_AREA, (ink) => {
    setText(ctx, ink);
    drawCredits(ctx, item, fonts);
  });
  if (logo) withShadow(ctx, px(0.02), () => drawLogo(ctx, logo));
  else {
    drawOnArt(ctx, TITLE_AREA, (ink) =>
      drawTitle(ctx, item.title, fonts.sans, ink)
    );
  }
}

function drawPicture(
  ctx: CanvasRenderingContext2D,
  item: CaseItem,
  logo: HTMLImageElement | null,
  art: HTMLImageElement,
  fonts: ResolvedFonts
) {
  const printed = item.disc && item.disc.hasLogo;
  const reach = px(ART.outer);
  ctx.save();
  ring(ctx, printed ? hubRadius(item.disc) : ART.inner, ART.outer);
  ctx.clip();
  ctx.globalAlpha = ART.opacity;
  ctx.imageSmoothingQuality = "high";
  drawCropped(
    ctx,
    art,
    [0.5, 0.5],
    1,
    CENTER - reach,
    CENTER - reach,
    reach * 2,
    reach * 2
  );
  ctx.globalAlpha = 1;
  if (!printed) drawOverprint(ctx, item, logo, fonts);
  ctx.restore();
}

export interface DiscImages {
  logo: HTMLImageElement | null;
  art: HTMLImageElement | null;
}

export function labelTextures(
  item: CaseItem,
  { logo, art }: DiscImages,
  fonts: ResolvedFonts
) {
  const [ink, inkCtx] = createSurface(SIZE, SIZE);
  if (art) drawPicture(inkCtx, item, logo, art, fonts);
  else drawBand(inkCtx, item, logo, fonts);

  const [color, colorCtx] = createSurface(SIZE, SIZE);
  colorCtx.fillStyle = SILVER;
  colorCtx.fillRect(0, 0, SIZE, SIZE);
  drawPressing(colorCtx, COLOR_LOOK, item, fonts.mono);
  colorCtx.drawImage(ink, 0, 0);

  const [surface, surfaceCtx] = createSurface(SIZE, SIZE);
  surfaceCtx.fillStyle = surfaceChannels(1, SILVER_ROUGHNESS, 1);
  surfaceCtx.fillRect(0, 0, SIZE, SIZE);
  drawPressing(surfaceCtx, SURFACE_LOOK, item, fonts.mono);
  inkCtx.globalCompositeOperation = "source-in";
  inkCtx.fillStyle = surfaceChannels(0, INK_ROUGHNESS, 0);
  inkCtx.fillRect(0, 0, SIZE, SIZE);
  surfaceCtx.drawImage(ink, 0, 0);
  ink.width = 0;
  ink.height = 0;

  return { map: canvasToTexture(color), surface: canvasToDataTexture(surface) };
}
