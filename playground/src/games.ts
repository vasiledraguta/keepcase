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
  disc: false | { hub: number };
}

function game(
  id: string,
  { year, blurb, finish, foil, disc, ...facts }: Facts
): Game {
  const image = (piece: string) => `/art/${id}/${piece}.webp`;
  return {
    finish,
    item: {
      id,
      ...facts,
      meta: year,
      cover: image("cover"),
      foil: foil ? image("foil") : undefined,
      spine: { image: image("spine"), hasLogo: true, lighting: [] },
      disc: disc && { art: image("disc"), hasLogo: true, ...disc },
    },
    details: {
      blurb,
      logo: image("logo"),
      shots: [1, 2, 3, 4].map((index) => image(`shot-${index}`)),
    },
  };
}

export const games = [
  game("gta-vi", {
    title: "Grand Theft Auto VI",
    year: "2026",
    developer: "Rockstar Games",
    publisher: "Rockstar Games",
    color: "#2a1240",
    finish: "cobalt",
    disc: false,
    blurb:
      "Vice City, USA. Jason and Lucia have always known the deck is stacked against them. But when an easy score goes wrong, they find themselves on the darkest side of the sunniest place in America, in the middle of a criminal conspiracy stretching across the state of Leonida.",
  }),
  game("the-witcher-3", {
    title: "The Witcher 3: Wild Hunt",
    year: "2015",
    developer: "CD PROJEKT RED",
    publisher: "CD PROJEKT RED",
    color: "#14191b",
    finish: "smoke",
    foil: true,
    disc: { hub: 0.2 },
    blurb:
      "Become monster slayer for hire Geralt of Rivia and journey across a dark fantasy open world in an epic quest to find your adopted daughter Ciri.",
  }),
  game("cyberpunk-2077", {
    title: "Cyberpunk 2077",
    year: "2020",
    developer: "CD PROJEKT RED",
    publisher: "CD PROJEKT RED",
    color: "#0d0d12",
    finish: "black",
    foil: true,
    disc: { hub: 0.295 },
    blurb:
      "An open-world, action-adventure RPG set in the dark future of Night City — a dangerous megalopolis obsessed with power, glamor, and ceaseless body modification.",
  }),
  game("god-of-war", {
    title: "God of War",
    year: "2018",
    developer: "Santa Monica Studio",
    publisher: "Sony Interactive Entertainment",
    color: "#0f2129",
    finish: "red",
    foil: true,
    disc: { hub: 0.2 },
    blurb:
      "His vengeance against the Gods of Olympus years behind him, Kratos now lives as a man in the realm of Norse Gods and monsters. It is in this harsh, unforgiving world that he must fight to survive… and teach his son to do the same.",
  }),
  game("minecraft", {
    title: "Minecraft",
    year: "2011",
    developer: "Mojang Studios",
    publisher: "Xbox Game Studios",
    color: "#1d3a17",
    finish: "emerald",
    disc: { hub: 0.283 },
    blurb:
      "Prepare for an adventure of limitless possibilities as you build, mine, battle mobs, and explore the ever-changing Minecraft landscape.",
  }),
];
