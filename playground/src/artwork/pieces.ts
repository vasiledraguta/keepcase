import sharp from "sharp";
import { download } from "./download";
import { sources, type Artwork, type GameId } from "./sources";

const COVER = { width: 1440, height: 2016 };
const SPINE = { width: 150, height: 2016 };
const DISC = { scan: 1500, label: 1460 };
const LOGO = 900;

async function trimmedLogo(url: string, brighten = 1) {
  return sharp(await download(url))
    .ensureAlpha()
    .trim({ threshold: 40 })
    .linear([brighten, brighten, brighten, 1], [0, 0, 0, 0])
    .png()
    .toBuffer();
}

async function silhouette(logo: Buffer, color: string) {
  const { width, height } = await sharp(logo).metadata();
  const shape = await sharp(logo)
    .linear([1, 1, 1, 3], [0, 0, 0, -510])
    .png()
    .toBuffer();
  return sharp({ create: { width, height, channels: 4, background: color } })
    .composite([{ input: shape, blend: "dest-in" }])
    .png()
    .toBuffer();
}

async function cover({ poster, frame = 0 }: Artwork) {
  const image = sharp(await download(poster));
  const { width, height } = await image.metadata();
  return image
    .extract({
      left: frame,
      top: frame,
      width: width - frame * 2,
      height: height - frame * 2,
    })
    .resize({ ...COVER, position: "top" });
}

async function foil(art: Artwork) {
  const page = sharp({ create: { ...COVER, channels: 3, background: "#000" } });
  if (!art.foil) return page;
  const { left, top, width } = art.foil;
  const shape = await silhouette(await trimmedLogo(art.logo), "#fff");
  const input = await sharp(shape).resize({ width }).toBuffer();
  return page.composite([{ input, left, top }]);
}

async function spine({ spine: { url, left = 0, width } }: Artwork) {
  const scan = sharp(await download(url));
  const { width: full, height } = await scan.metadata();
  return scan
    .extract({ left, top: 0, width: width ?? full, height })
    .resize({ ...SPINE, fit: "fill" });
}

async function disc({ disc: url }: Artwork) {
  const scan = await sharp(await download(url!))
    .trim()
    .resize(DISC.scan, DISC.scan, { fit: "fill" })
    .toBuffer();
  const edge = (DISC.scan - DISC.label) / 2;
  return sharp(scan).extract({
    left: edge,
    top: edge,
    width: DISC.label,
    height: DISC.label,
  });
}

async function logo({ logo: url, brighten }: Artwork) {
  return sharp(await trimmedLogo(url, brighten)).resize(LOGO);
}

const shot = (index: 0 | 1 | 2 | 3) => async (art: Artwork) =>
  sharp(await download(art.shots[index])).resize(1280, 720);

export const pieces = {
  cover,
  foil,
  spine,
  disc,
  logo,
  "shot-1": shot(0),
  "shot-2": shot(1),
  "shot-3": shot(2),
  "shot-4": shot(3),
};

export type Piece = keyof typeof pieces;

export async function render(id: GameId, piece: Piece) {
  const image = await pieces[piece](sources[id]);
  return new Uint8Array(await image.webp({ quality: 88 }).toBuffer());
}
