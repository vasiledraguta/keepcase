import { finishes } from "../finishes";
import { games } from "../games";

export const items = games.map(({ item, finish }) => {
  const { color, translucent } = finishes[finish];
  return { ...item, plastic: color, translucent };
});

export const details = Object.fromEntries(
  games.map((game) => [game.item.id, game.details])
);

export const loadDetails = async (id: string) => details[id];

export const fonts = { sans: "Archivo, system-ui, sans-serif" };
