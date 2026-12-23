import { ApiFailure } from "./api";

/** 3600 px fills a 30 cm page at 300 dpi. */
const FULL = 3600;
const THUMB = 900;
const KEEP_BELOW = 6 * 1024 * 1024;

async function decode(file: File): Promise<ImageBitmap> {
  if (file.size > 60 * 1024 * 1024) throw new ApiFailure(0, "UNREADABLE_PHOTO", "File too large");
  try {
    return await createImageBitmap(file); // Safari reads HEIC natively
  } catch {
    try {
      const { heicTo, isHeic } = await import("heic-to/csp");
      if (await isHeic(file)) return await heicTo({ blob: file, type: "bitmap" });
    } catch (e) {
      console.error("HEIC conversion failed", e);
    }
    throw new ApiFailure(0, "UNREADABLE_PHOTO", "Unreadable photograph");
  }
}

function resize(bitmap: ImageBitmap, longest: number, quality: number): Promise<Blob> {
  const scale = Math.min(1, longest / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#fff"; // transparent PNGs become JPEG
  g.fillRect(0, 0, canvas.width, canvas.height);
  g.imageSmoothingQuality = "high";
  g.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error("Could not encode photograph"))), "image/jpeg", quality));
}

/** Small JPG/PNG files are kept byte for byte; larger ones and HEIC become print-size JPEGs. */
export async function preparePhoto(file: File): Promise<{ full: Blob; thumb: Blob }> {
  const bitmap = await decode(file);
  try {
    const small = Math.max(bitmap.width, bitmap.height) <= FULL && file.size <= KEEP_BELOW;
    const keep = small && (await imageType(file)) !== null;
    return { full: keep ? file : await resize(bitmap, FULL, 0.92), thumb: await resize(bitmap, THUMB, 0.82) };
  } finally {
    bitmap.close();
  }
}

export async function imageType(blob: Blob): Promise<"image/jpeg" | "image/png" | null> {
  const b = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
  if (b[0] === 0xff && b[1] === 0xd8) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50) return "image/png";
  return null;
}

export function putFile(url: string, bytes: BufferSource, onProgress: (sent: number) => void): Promise<void> {
  return new Promise((ok, no) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.upload.onprogress = (e) => onProgress(e.loaded);
    xhr.onload = () => (xhr.status < 300 ? ok() : no(new ApiFailure(xhr.status, "UPLOAD_FAILED", "Upload failed")));
    xhr.onerror = () => no(new ApiFailure(0, "OFFLINE", "Upload interrupted"));
    xhr.send(bytes as XMLHttpRequestBodyInit);
  });
}
