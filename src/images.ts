const MAX_RECENT = 96;

const recent = new Map<string, Promise<HTMLImageElement>>();
const persistent = new Map<string, Promise<HTMLImageElement>>();

function isCrossOrigin(src: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    return new URL(src, window.location.href).origin !== window.location.origin;
  } catch {
    return false;
  }
}

function fetchImage(src: string) {
  const img = new Image();
  img.decoding = "async";
  if (isCrossOrigin(src)) img.crossOrigin = "anonymous";
  img.src = src;
  return img.decode().then(() => img);
}

export function loadImage(
  src: string,
  options?: { cache?: boolean }
): Promise<HTMLImageElement> {
  const image = persistent.get(src) ?? recent.get(src) ?? fetchImage(src);
  recent.delete(src);
  if (options?.cache) persistent.set(src, image);
  if (!persistent.has(src)) recent.set(src, image);
  if (recent.size > MAX_RECENT) recent.delete(recent.keys().next().value!);

  image.catch(() => {
    if (recent.get(src) === image) recent.delete(src);
    if (persistent.get(src) === image) persistent.delete(src);
  });
  return image;
}

export function clearImageCache() {
  recent.clear();
  persistent.clear();
}
