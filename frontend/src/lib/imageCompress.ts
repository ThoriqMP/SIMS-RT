export interface CompressOptions {
  maxBytes?: number;
  maxDimension?: number;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/**
 * Compresses an image File in-browser to stay at or below `maxBytes` (default 100 KB)
 * while keeping crisp high-DPI visual quality using WebP (with JPEG fallback).
 * Non-image files (e.g. PDF) are returned unchanged.
 */
export async function compressImageToTarget(file: File, options: CompressOptions = {}): Promise<File> {
  if (!file.type.startsWith('image/')) {
    return file;
  }

  const maxBytes = options.maxBytes ?? 100 * 1024;
  let maxDimension = options.maxDimension ?? 1080;

  // If already small and reasonable, still normalize huge dimensions if needed
  const img = await loadImageElement(file);
  const srcWidth = img.naturalWidth || img.width;
  const srcHeight = img.naturalHeight || img.height;

  if (!srcWidth || !srcHeight) {
    return file;
  }

  if (file.size <= maxBytes && Math.max(srcWidth, srcHeight) <= maxDimension) {
    return file;
  }

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return file;

  const qualitySteps = [0.9, 0.84, 0.78, 0.7, 0.62, 0.54, 0.45];
  let bestBlob: Blob | null = null;
  let chosenMime = 'image/webp';

  for (let pass = 0; pass < 3; pass++) {
    const scale = Math.min(1, maxDimension / Math.max(srcWidth, srcHeight));
    const targetW = Math.max(1, Math.round(srcWidth * scale));
    const targetH = Math.max(1, Math.round(srcHeight * scale));

    canvas.width = targetW;
    canvas.height = targetH;
    ctx.clearRect(0, 0, targetW, targetH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, targetW, targetH);

    // Check WebP support on first pass
    if (pass === 0) {
      const probe = await canvasToBlob(canvas, 'image/webp', 0.85);
      if (!probe || probe.type !== 'image/webp') {
        chosenMime = 'image/jpeg';
      }
    }

    for (const q of qualitySteps) {
      const blob = await canvasToBlob(canvas, chosenMime, q);
      if (!blob) continue;
      if (!bestBlob || blob.size < bestBlob.size) {
        bestBlob = blob;
      }
      if (blob.size <= maxBytes) {
        const ext = chosenMime === 'image/webp' ? '.webp' : '.jpg';
        const baseName = file.name.replace(/\.[^.]+$/, '') || 'photo';
        return new File([blob], `${baseName}${ext}`, { type: chosenMime, lastModified: Date.now() });
      }
    }

    // Reduce dimension slightly for next pass if still above maxBytes
    maxDimension = Math.max(360, Math.round(maxDimension * 0.75));
  }

  if (bestBlob && bestBlob.size < file.size) {
    const ext = chosenMime === 'image/webp' ? '.webp' : '.jpg';
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'photo';
    return new File([bestBlob], `${baseName}${ext}`, { type: chosenMime, lastModified: Date.now() });
  }

  return file;
}
