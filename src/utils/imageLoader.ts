import type { PhotoSlotId, UploadedPhoto } from '../types/poster';

const HEIC_MIME_TYPES = new Set([
  'image/heic',
  'image/heif',
  'image/heic-sequence',
  'image/heif-sequence',
]);

export function isHeicFile(file: File): boolean {
  const mime = file.type.toLowerCase();
  return HEIC_MIME_TYPES.has(mime) || /\.(heic|heif)$/i.test(file.name);
}

export function isSupportedImageFile(file: File): boolean {
  return file.type.startsWith('image/') || file.type === '' || isHeicFile(file);
}

/**
 * Loads an image from a URL or data URL into an HTMLImageElement.
 */
export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src.slice(0, 64)}`));
    img.src = src;
  });
}

/**
 * Reads a user-uploaded File as a data URL and measures its natural dimensions
 * while computing a face-friendly initial focal point.
 */
const MAX_DECODED_DIMENSION = 2200;

async function bitmapToJpegDataUrl(bitmap: ImageBitmap): Promise<{ dataUrl: string; width: number; height: number }> {
  const scale = Math.min(1, MAX_DECODED_DIMENSION / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas for HEIC conversion.');
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return {
    dataUrl: canvas.toDataURL('image/jpeg', 0.92),
    width,
    height,
  };
}

export async function readPhotoFile(file: File, slotId: PhotoSlotId): Promise<UploadedPhoto> {
  let blobToRead: Blob = file;

  const { heicTo, isHeic } = await import('heic-to');
  let detectedHeic = false;
  try {
    detectedHeic = await isHeic(file);
  } catch {
    detectedHeic = isHeicFile(file);
  }

  if (detectedHeic) {
    try {
      // Fast path: decode straight to ImageBitmap (skips slow WASM JPEG re-encoding)
      const bitmap = await heicTo({ blob: file, type: 'bitmap' });
      const { dataUrl, width, height } = await bitmapToJpegDataUrl(bitmap);
      const isPortrait = height > width * 1.05;
      return {
        slotId,
        fileName: file.name,
        dataUrl,
        naturalWidth: width,
        naturalHeight: height,
        zoom: 1,
        focalX: 0.5,
        focalY: isPortrait ? 0.32 : 0.44,
      };
    } catch {
      try {
        blobToRead = await heicTo({
          blob: file,
          type: 'image/jpeg',
          quality: 0.92,
        });
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : typeof err === 'object' && err !== null && 'message' in err
              ? String((err as { message: unknown }).message)
              : String(err);
        throw new Error(`Could not decode HEIC image (${msg}).`);
      }
    }
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = async () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('Empty image data.'));
        return;
      }
      try {
        const img = await loadImageElement(dataUrl);
        const isPortrait = img.naturalHeight > img.naturalWidth * 1.05;
        resolve({
          slotId,
          fileName: file.name,
          dataUrl,
          naturalWidth: img.naturalWidth,
          naturalHeight: img.naturalHeight,
          zoom: 1,
          focalX: 0.5,
          // Bias slightly upward on portrait photos to avoid cropping heads/faces
          focalY: isPortrait ? 0.32 : 0.44,
        });
      } catch (err) {
        reject(err);
      }
    };
    reader.readAsDataURL(blobToRead);
  });
}

/**
 * Loads a static asset image path as an UploadedPhoto for demo testing.
 */
export async function loadSamplePhoto(
  url: string,
  fileName: string,
  slotId: PhotoSlotId,
): Promise<UploadedPhoto> {
  const img = await loadImageElement(url);
  const isPortrait = img.naturalHeight > img.naturalWidth * 1.05;
  return {
    slotId,
    fileName,
    dataUrl: url,
    naturalWidth: img.naturalWidth,
    naturalHeight: img.naturalHeight,
    zoom: 1,
    focalX: 0.5,
    focalY: isPortrait ? 0.32 : 0.44,
  };
}
