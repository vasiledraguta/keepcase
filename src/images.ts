const pending = new Map<string, Promise<HTMLImageElement>>();
const persistent = new Set<string>();

function isCrossOrigin(src: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    return new URL(src, window.location.href).origin !== window.location.origin;
  } catch {
    return false;
  }
}

export function loadImage(
  src: string,
  options?: { cache?: boolean }
): Promise<HTMLImageElement> {
  if (options?.cache) persistent.add(src);
  let image = pending.get(src);
  if (!image) {
    const img = new Image();
    img.decoding = "async";
    if (isCrossOrigin(src)) img.crossOrigin = "anonymous";
    img.src = src;
    image = img.decode().then(
      () => {
        if (!persistent.has(src)) pending.delete(src);
        return img;
      },
      (error) => {
        pending.delete(src);
        persistent.delete(src);
        throw error;
      }
    );
    pending.set(src, image);
  }
  return image;
}

export function clearImageCache() {
  pending.clear();
  persistent.clear();
}
