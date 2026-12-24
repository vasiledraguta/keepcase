import type { CaseBackDetails, CaseItem } from "@draguta/keepcase";
import type { FinishId } from "./finishes";

export interface Game {
  item: CaseItem;
  details: CaseBackDetails;
  finish: FinishId;
}

interface Facts {
  title: string;
  year: string;
  developer: string;
  publisher: string;
  blurb: string;
  color: string;
  finish: FinishId;
  foil?: boolean;
}

const image = (name: string) => `/games/${name}.webp`;

function game(
  id: string,
  { year, blurb, finish, foil, ...facts }: Facts
): Game {
  return {
    finish,
    item: {
      id,
      ...facts,
      meta: year,
      cover: image(id),
      foil: foil ? image(`${id}-foil`) : undefined,
      spine: { image: image(`${id}-spine`), hasLogo: true, lighting: [] },
      disc: { art: image(`${id}-disc`), logo: image(`${id}-logo`) },
    },
    details: {
      blurb,
      logo: image(`${id}-logo`),
      shots: [image(`${id}-1`), image(`${id}-2`), image(`${id}-3`)],
    },
  };
}

export const games = [
  game("chrono", {
    title: "Chrono Signal",
    year: "1998",
    developer: "Northstar Works",
    publisher: "Northstar",
    color: "#0a1024",
    finish: "black",
    foil: true,
    blurb:
      "Four dishes. One desert. A signal that arrives eleven minutes before it is sent. Tune the array, map the sky, and answer the only voice out there: your own.",
  }),
  game("hollow", {
    title: "Hollow Sun",
    year: "2011",
    developer: "Vesper House",
    publisher: "Vesper",
    color: "#120a06",
    finish: "smoke",
    foil: true,
    blurb:
      "The sun went out on a Tuesday. Carry the last lit spear across nine drowned kingdoms, and decide who deserves the morning.",
  }),
  game("tide", {
    title: "Low Tide",
    year: "2017",
    developer: "Saltglass",
    publisher: "Saltglass",
    color: "#0f3034",
    finish: "emerald",
    blurb:
      "Twice a day the sea gives the seabed back. Row out, walk the bones of old giants, and be home before the water is.",
  }),
  game("courier", {
    title: "Night Courier",
    year: "2021",
    developer: "Parcel 9",
    publisher: "Parcel 9",
    color: "#200505",
    finish: "red",
    blurb:
      "One bike, one box, one rule: never open it. Outrun the rain, the traffic, and whoever keeps changing the address.",
  }),
  game("drift", {
    title: "Solar Drift",
    year: "2004",
    developer: "Redline Studio",
    publisher: "Redline",
    color: "#5a1a4e",
    finish: "cobalt",
    blurb:
      "Forty miles of sun-bleached coast, no finish line. Chain corners, chase the light, and keep the needle warm until it sets.",
  }),
];
