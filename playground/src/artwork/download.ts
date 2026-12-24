import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const folder = join(process.cwd(), "node_modules/.cache/playground-artwork");

export async function download(url: string) {
  const file = join(folder, createHash("sha1").update(url).digest("hex"));
  const saved = await readFile(file).catch(() => null);
  if (saved) return saved;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Artwork download failed (${response.status}): ${url}`);
  }
  const image = Buffer.from(await response.arrayBuffer());
  await mkdir(folder, { recursive: true });
  await writeFile(file, image);
  return image;
}
