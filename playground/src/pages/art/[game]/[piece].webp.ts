import type { APIRoute } from "astro";
import { pieces, render, type Piece } from "../../../artwork/pieces";
import { sources, type GameId } from "../../../artwork/sources";

const rendered = new Map<string, Promise<Uint8Array<ArrayBuffer>>>();

export const getStaticPaths = () =>
  Object.entries(sources).flatMap(([game, art]) =>
    Object.keys(pieces)
      .filter((piece) => piece !== "disc" || "disc" in art)
      .map((piece) => ({ params: { game, piece } }))
  );

export const GET: APIRoute = async ({ params, url }) => {
  let image = rendered.get(url.pathname);
  if (!image) {
    image = render(params.game as GameId, params.piece as Piece);
    rendered.set(url.pathname, image);
    image.catch(() => rendered.delete(url.pathname));
  }
  return new Response(await image, {
    headers: { "Content-Type": "image/webp" },
  });
};
