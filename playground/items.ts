import type { CaseBackDetails, CaseItem } from "../src";

export interface Finish {
  name: string;
  color?: string;
  translucent?: boolean;
}

export interface DemoGame {
  item: CaseItem;
  details: CaseBackDetails;
}

export const FINISHES: Finish[] = [
  { name: "Black" },
  { name: "Cobalt", color: "#1555d6", translucent: true },
  { name: "Emerald", color: "#128a52", translucent: true },
  { name: "Smoke", color: "#4a4d55", translucent: true },
  { name: "Signal red", color: "#a81512" },
  { name: "Bone", color: "#d9d5ca" },
];

const art = (name: string) => `/games/${name}.webp`;

function game(
  key: string,
  { foil, ...item }: Omit<CaseItem, "id" | "cover" | "foil"> & { foil?: true },
  details: CaseBackDetails
): DemoGame {
  return {
    item: {
      id: key,
      cover: art(key),
      foil: foil && art(`${key}-foil`),
      spine: { image: art(`${key}-spine`), hasLogo: true, lighting: [] },
      disc: { art: art(`${key}-disc`), logo: art(`${key}-logo`) },
      ...item,
    },
    details: {
      shots: [1, 2, 3].map((n) => art(`${key}-${n}`)),
      logo: art(`${key}-logo`),
      ...details,
    },
  };
}

export const DEMO_GAMES: DemoGame[] = [
  game(
    "chrono",
    {
      title: "Chrono Signal",
      meta: "1998",
      color: "#0a1024",
      developer: "Northstar Works",
      publisher: "Northstar",
      foil: true,
    },
    {
      blurb:
        "Four dishes. One desert. A signal that arrives eleven minutes before it is sent. Tune the array, map the sky, and answer the only voice out there: your own.",
      note: "Rainy Saturday, corner shop, last copy.\nStill the best intro ever made.",
    }
  ),
  game(
    "hollow",
    {
      title: "Hollow Sun",
      meta: "2011",
      color: "#120a06",
      plastic: "#4a4d55",
      translucent: true,
      developer: "Vesper House",
      publisher: "Vesper",
      foil: true,
    },
    {
      blurb:
        "The sun went out on a Tuesday. Carry the last lit spear across nine drowned kingdoms, and decide who deserves the morning.",
    }
  ),
  game(
    "tide",
    {
      title: "Low Tide",
      meta: "2017",
      color: "#0f3034",
      plastic: "#128a52",
      translucent: true,
      developer: "Saltglass",
      publisher: "Saltglass",
    },
    {
      blurb:
        "Twice a day the sea gives the seabed back. Row out, walk the bones of old giants, and be home before the water is.",
      note: "Play it with headphones.\nCall me when you reach the lamp.",
    }
  ),
  game(
    "courier",
    {
      title: "Night Courier",
      meta: "2021",
      color: "#200505",
      plastic: "#a81512",
      developer: "Parcel 9",
      publisher: "Parcel 9",
    },
    {
      blurb:
        "One bike, one box, one rule: never open it. Outrun the rain, the traffic, and whoever keeps changing the address.",
    }
  ),
  game(
    "drift",
    {
      title: "Solar Drift",
      meta: "2004",
      color: "#5a1a4e",
      plastic: "#1555d6",
      translucent: true,
      developer: "Redline Studio",
      publisher: "Redline",
    },
    {
      blurb:
        "Forty miles of sun-bleached coast, no finish line. Chain corners, chase the light, and keep the needle warm until it sets.",
      note: "Summer 2004. Shared this one with my brother.",
    }
  ),
];

export const demoDetails = async (id: string) =>
  DEMO_GAMES.find((entry) => entry.item.id === id)?.details;
