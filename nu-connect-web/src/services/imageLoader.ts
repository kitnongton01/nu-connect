/** Share only pending downloads. Bundle owners control decoded-image lifetimes. */
const pending = new Map<string, Promise<HTMLImageElement>>();

export function loadImage(url: string): Promise<HTMLImageElement> {
  const existing = pending.get(url);
  if (existing) return existing;

  const request = new Promise<HTMLImageElement>((resolve, reject) => {
    function attempt(useCors: boolean) {
      const image = new Image();
      image.decoding = 'async';
      if (useCors) image.crossOrigin = 'anonymous';
      image.onload = () => resolve(image);
      image.onerror = () => {
        if (useCors) attempt(false);
        else reject(new Error(`Failed to load image: ${url}`));
      };
      image.src = url;
    }
    attempt(true);
  }).finally(() => pending.delete(url));
  pending.set(url, request);
  return request;
}

/** Missing files stay absent so each renderer can provide its own fallback. */
export async function loadOptionalImages(base: string, files: string[]) {
  const images = new Map<string, HTMLImageElement>();
  await Promise.all(Array.from(new Set(files), async file => {
    const image = await loadImage(base + file).catch(() => null);
    if (image) images.set(file, image);
  }));
  return images;
}
