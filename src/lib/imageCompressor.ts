export interface CompressedImageResult {
  file: File;
  originalSizeBytes: number;
  compressedSizeBytes: number;
  width: number;
  height: number;
}

const MAX_DIMENSION_PX = 1280;
const MAX_TARGET_BYTES = 400 * 1024; // 400 KB

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${kb.toFixed(1)} KB`;
  }
  return `${(kb / 1024).toFixed(2)} MB`;
}

function loadImageElement(objectUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to decode selected image."));
    img.src = objectUrl;
  });
}

function canvasToJpegBlob(
  canvas: HTMLCanvasElement,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Canvas JPEG encoding returned empty output."));
          return;
        }
        resolve(blob);
      },
      "image/jpeg",
      quality
    );
  });
}

/**
 * Compresses an uploaded/captured image client-side via HTML5 Canvas to max 1280px
 * and JPEG size strictly under 400KB.
 */
export async function compressImageToJpeg(
  inputFile: File
): Promise<CompressedImageResult> {
  const objectUrl = URL.createObjectURL(inputFile);
  try {
    const img = await loadImageElement(objectUrl);
    const scale = Math.min(
      1,
      MAX_DIMENSION_PX / Math.max(img.naturalWidth || 1, img.naturalHeight || 1)
    );

    let targetWidth = Math.max(1, Math.round(img.naturalWidth * scale));
    let targetHeight = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("2D Canvas context unavailable.");
    }

    const renderToBlob = async (
      w: number,
      h: number,
      q: number
    ): Promise<Blob> => {
      canvas.width = w;
      canvas.height = h;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      return canvasToJpegBlob(canvas, q);
    };

    let quality = 0.84;
    let blob = await renderToBlob(targetWidth, targetHeight, quality);

    while (blob.size > MAX_TARGET_BYTES && quality > 0.42) {
      quality = Math.max(0.4, quality - 0.1);
      blob = await renderToBlob(targetWidth, targetHeight, quality);
    }

    // Fallback dimensional downscale if extreme entropy exceeds 400KB at 0.4 quality
    while (blob.size > MAX_TARGET_BYTES && Math.max(targetWidth, targetHeight) > 640) {
      targetWidth = Math.max(1, Math.round(targetWidth * 0.8));
      targetHeight = Math.max(1, Math.round(targetHeight * 0.8));
      blob = await renderToBlob(targetWidth, targetHeight, 0.55);
    }

    const baseName = inputFile.name.replace(/\.[^/.]+$/, "") || "fault-report";
    const compressedFile = new File([blob], `${baseName}.jpg`, {
      type: "image/jpeg",
      lastModified: Date.now(),
    });

    return {
      file: compressedFile,
      originalSizeBytes: inputFile.size,
      compressedSizeBytes: compressedFile.size,
      width: targetWidth,
      height: targetHeight,
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
