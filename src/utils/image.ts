export const MAX_PRODUCT_IMAGES = 3;
export const MAX_IMAGE_DATA_URL_CHARS = 200_000;
export const MAX_SOURCE_IMAGE_BYTES = 8 * 1024 * 1024;

const ALLOWED_RASTER_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_RASTER_MIME_TYPES.has(file.type.toLowerCase())) {
    return 'Only PNG, JPG, WEBP, or GIF images are allowed.';
  }
  if (file.size > MAX_SOURCE_IMAGE_BYTES) {
    return 'Image is too large. Please choose an image under 8 MB.';
  }
  return null;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Unable to read the selected image.'));
    image.src = src;
  });
}

function canvasToDataUrl(canvas: HTMLCanvasElement, type: string, quality: number): string {
  return canvas.toDataURL(type, quality);
}

export async function compressImageFile(file: File, maxChars = MAX_IMAGE_DATA_URL_CHARS): Promise<string> {
  const validationError = validateImageFile(file);
  if (validationError) throw new Error(validationError);

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await loadImage(objectUrl);
    const maxDimension = 1280;
    let width = image.naturalWidth || image.width;
    let height = image.naturalHeight || image.height;

    if (Math.max(width, height) > maxDimension) {
      const scale = maxDimension / Math.max(width, height);
      width = Math.round(width * scale);
      height = Math.round(height * scale);
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, width);
    canvas.height = Math.max(1, height);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas is not available in this browser.');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    const outputType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    let quality = outputType === 'image/png' ? 1 : 0.86;
    let dataUrl = canvasToDataUrl(canvas, outputType, quality);

    // Iteratively reduce quality/dimensions until the encoded image is below the target size.
    while (dataUrl.length > maxChars && quality > 0.35) {
      quality = Math.max(0.35, quality - 0.08);
      dataUrl = canvasToDataUrl(canvas, outputType, quality);
    }

    while (dataUrl.length > maxChars && canvas.width > 320 && canvas.height > 320) {
      canvas.width = Math.round(canvas.width * 0.8);
      canvas.height = Math.round(canvas.height * 0.8);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      dataUrl = canvasToDataUrl(canvas, outputType, quality);
    }

    if (dataUrl.length > maxChars) {
      throw new Error('Image could not be compressed below the allowed size. Please choose a smaller image.');
    }

    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}