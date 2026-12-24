const pending = new Map<string, Promise<HTMLImageElement>>();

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
  const keepCached = options?.cache ?? false;
  let image = pending.get(src);
  if (!image) {
    const img = new Image();
    img.decoding = "async";
    if (isCrossOrigin(src)) img.crossOrigin = "anonymous";
    img.src = src;
    image = img.decode().then(
      () => {
        if (!keepCached) pending.delete(src);
        return img;
      },
      (error) => {
        pending.delete(src);
        throw error;
      }
    );
    pending.set(src, image);
  }
  return image;
}
