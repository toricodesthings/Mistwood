export const AVATAR_SIZE = 192;
export const MAX_ZOOM = 4;
export const MAX_FILE = 25 * 1024 * 1024;

export type Crop = { sx: number; sy: number; size: number };

const clamp = (n: number, min: number, max: number) => Math.min(Math.max(n, min), max);

// The square window onto the picture: zoom 1 shows the whole short side, and the window never leaves the image.
export function cropSquare(w: number, h: number, zoom: number, cx: number, cy: number): Crop {
    const size = Math.min(w, h) / clamp(zoom, 1, MAX_ZOOM);
    return { size, sx: clamp(cx - size / 2, 0, w - size), sy: clamp(cy - size / 2, 0, h - size) };
}

export async function toWebp(img: HTMLImageElement, { sx, sy, size }: Crop): Promise<Blob> {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = AVATAR_SIZE;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, sx, sy, size, size, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/webp", 0.8));
    // Browsers that can't encode WebP hand back PNG; refuse it rather than store something bigger.
    if (blob?.type !== "image/webp") throw new Error("webp unsupported");
    return blob;
}
