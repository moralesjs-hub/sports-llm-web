export const ALLOWED_IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
] as const;

export type AllowedImageType = (typeof ALLOWED_IMAGE_TYPES)[number];

export const MAX_IMAGE_COUNT = 2;
export const MAX_RAW_IMAGE_BYTES = 8 * 1024 * 1024;
export const MAX_COMPRESSED_DATA_URL_CHARS = 1_800_000;
export const MAX_IMAGE_DIMENSION = 1400;

const TINY_PNG_PASSTHROUGH_BYTES = 350 * 1024;
const WEBP_QUALITY_STEPS = [0.85, 0.72, 0.58] as const;
const JPEG_QUALITY_STEPS = [0.82, 0.68, 0.55] as const;
const FALLBACK_MAX_DIMENSION = 1024;

const IMAGE_DATA_URL_PREFIX_REGEX =
  /^data:(image\/(?:png|jpeg|webp));base64,$/;
const BASE64_BODY_REGEX = /^[A-Za-z0-9+/]+={0,2}$/;

export type PendingImage = {
  id: string;
  name: string;
  contentType: string;
  url: string;
  sizeKB: number;
};

function isAllowedImageType(value: string): value is AllowedImageType {
  return (ALLOWED_IMAGE_TYPES as readonly string[]).includes(value);
}

function getDataUrlMimeType(url: string): AllowedImageType | null {
  const commaIndex = url.indexOf(",");
  if (commaIndex === -1) return null;
  const match = IMAGE_DATA_URL_PREFIX_REGEX.exec(url.slice(0, commaIndex + 1));
  return match ? (match[1] as AllowedImageType) : null;
}

function estimateDataUrlBytes(dataUrl: string): number {
  const commaIndex = dataUrl.indexOf(",");
  if (commaIndex === -1) return 0;
  const base64 = dataUrl.slice(commaIndex + 1);
  let padding = 0;
  if (base64.endsWith("==")) padding = 2;
  else if (base64.endsWith("=")) padding = 1;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

function createImageId(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `img-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function isValidImageDataUrl(url: string): boolean {
  if (
    typeof url !== "string" ||
    url.length === 0 ||
    url.length > MAX_COMPRESSED_DATA_URL_CHARS
  ) {
    return false;
  }

  const commaIndex = url.indexOf(",");
  if (commaIndex === -1) return false;

  const prefix = url.slice(0, commaIndex + 1);
  if (!IMAGE_DATA_URL_PREFIX_REGEX.test(prefix)) return false;

  const base64 = url.slice(commaIndex + 1);
  if (base64.length < 4 || base64.length % 4 !== 0) return false;

  return BASE64_BODY_REGEX.test(base64);
}

function hasValidMagicBytes(url: string, contentType: AllowedImageType): boolean {
  const commaIdx = url.indexOf(",");
  if (commaIdx === -1) return false;
  // Decode just the first 16 base64 chars -> 12 bytes (enough for PNG, JPEG, WebP)
  const sample = url.slice(commaIdx + 1, commaIdx + 17);
  if (sample.length < 16) return false;

  let bytes: Uint8Array;
  try {
    if (typeof atob === "function") {
      const bin = atob(sample);
      bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    } else {
      bytes = new Uint8Array(Buffer.from(sample, "base64"));
    }
  } catch {
    return false;
  }

  if (contentType === "image/png") {
    return (
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    );
  }
  if (contentType === "image/jpeg") {
    return (
      bytes.length >= 3 &&
      bytes[0] === 0xff &&
      bytes[1] === 0xd8 &&
      bytes[2] === 0xff
    );
  }
  if (contentType === "image/webp") {
    return (
      bytes.length >= 12 &&
      bytes[0] === 0x52 &&
      bytes[1] === 0x49 &&
      bytes[2] === 0x46 &&
      bytes[3] === 0x46 &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }
  return false;
}

export function validateIncomingAttachments(
  attachments: unknown
): { ok: true; count: number } | { ok: false; error: string } {
  if (!Array.isArray(attachments)) {
    return { ok: false, error: "Attachments must be an array." };
  }

  if (attachments.length > MAX_IMAGE_COUNT) {
    return {
      ok: false,
      error: `You can attach up to ${MAX_IMAGE_COUNT} images per message.`,
    };
  }

  for (let i = 0; i < attachments.length; i++) {
    const item = attachments[i];
    const label = `Image ${i + 1}`;

    if (typeof item !== "object" || item === null) {
      return { ok: false, error: `${label} is invalid.` };
    }

    const { name, contentType, url } = item as {
      name?: unknown;
      contentType?: unknown;
      url?: unknown;
    };

    if (name !== undefined && typeof name !== "string") {
      return { ok: false, error: `${label} has an invalid filename.` };
    }

    if (typeof contentType !== "string" || !isAllowedImageType(contentType)) {
      return {
        ok: false,
        error: `${label} has an unsupported format. Use PNG, JPEG, or WebP.`,
      };
    }

    if (typeof url !== "string") {
      return { ok: false, error: `${label} is missing image data.` };
    }

    if (url.length > MAX_COMPRESSED_DATA_URL_CHARS) {
      return {
        ok: false,
        error: `${label} is too large. Please upload a smaller image.`,
      };
    }

    if (!isValidImageDataUrl(url)) {
      return {
        ok: false,
        error: `${label} is not a valid base64 PNG, JPEG, or WebP image.`,
      };
    }

    const declaredMime = getDataUrlMimeType(url);
    if (declaredMime !== contentType) {
      return {
        ok: false,
        error: `${label} content type does not match its image data.`,
      };
    }

    if (!hasValidMagicBytes(url, contentType)) {
      return {
        ok: false,
        error: `${label} file header does not match ${contentType}.`,
      };
    }
  }

  return { ok: true, count: attachments.length };
}

/**
 * Extracts image files from a FileList or File array (e.g. file input, paste,
 * or drag-and-drop). Keeps any `image/*` MIME type so unsupported formats like
 * GIF or HEIC can be passed to `compressImageToDataUrl` for a clear error.
 */
export function extractImageFiles(
  fileList: FileList | File[] | null | undefined
): File[] {
  if (!fileList) return [];
  return Array.from(fileList).filter(
    (file) => typeof file.type === "string" && file.type.startsWith("image/")
  );
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        resolve(reader.result);
      } else {
        reject(new Error("Could not read this image file."));
      }
    };
    reader.onerror = () => reject(new Error("Could not read this image file."));
    reader.readAsDataURL(file);
  });
}

type LoadedImage = {
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
};

async function loadImageSource(file: File): Promise<LoadedImage> {
  if (typeof createImageBitmap === "function") {
    try {
      let bitmap: ImageBitmap;
      try {
        bitmap = await createImageBitmap(file, {
          imageOrientation: "from-image",
        });
      } catch {
        bitmap = await createImageBitmap(file);
      }
      if (bitmap.width <= 0 || bitmap.height <= 0) {
        bitmap.close();
        throw new Error("Could not determine image dimensions.");
      }
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fall through to HTMLImageElement loader.
    }
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.decoding = "async";

    img.onload = () => {
      const width = img.naturalWidth || img.width;
      const height = img.naturalHeight || img.height;
      if (width <= 0 || height <= 0) {
        URL.revokeObjectURL(objectUrl);
        reject(new Error("Could not determine image dimensions."));
        return;
      }
      resolve({
        source: img,
        width,
        height,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(
        new Error("Could not decode this image. Please try another file.")
      );
    };

    img.src = objectUrl;
  });
}

function renderToCanvas(
  source: CanvasImageSource,
  width: number,
  height: number,
  maxDimension: number,
  opaqueBackground: boolean
): HTMLCanvasElement {
  const maxSide = Math.max(width, height);
  const scale = maxSide > maxDimension ? maxDimension / maxSide : 1;
  const targetWidth = Math.max(1, Math.round(width * scale));
  const targetHeight = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Image processing is unavailable in this browser.");
  }

  if (opaqueBackground) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, targetWidth, targetHeight);
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, targetWidth, targetHeight);
  return canvas;
}

function tryEncodeWithinCap(
  source: CanvasImageSource,
  width: number,
  height: number,
  maxDimension: number,
  mimeType: "image/webp" | "image/jpeg",
  qualities: readonly number[]
): string | null {
  const canvas = renderToCanvas(
    source,
    width,
    height,
    maxDimension,
    mimeType === "image/jpeg"
  );

  for (const quality of qualities) {
    const dataUrl = canvas.toDataURL(mimeType, quality);
    // Browsers that do not support WebP encoding silently return PNG.
    if (mimeType === "image/webp" && !dataUrl.startsWith("data:image/webp;")) {
      return null;
    }
    if (isValidImageDataUrl(dataUrl)) {
      return dataUrl;
    }
  }

  return null;
}

function buildPendingImage(
  name: string,
  dataUrl: string
): PendingImage {
  const contentType = getDataUrlMimeType(dataUrl);
  if (!contentType || !isValidImageDataUrl(dataUrl)) {
    throw new Error("Encoded image format is invalid.");
  }

  const sizeKB = Math.max(1, Math.round(estimateDataUrlBytes(dataUrl) / 1024));
  return {
    id: createImageId(),
    name,
    contentType,
    url: dataUrl,
    sizeKB,
  };
}

export async function compressImageToDataUrl(
  file: File
): Promise<PendingImage> {
  if (typeof document === "undefined") {
    throw new Error("Image compression must run in the browser.");
  }

  if (!isAllowedImageType(file.type)) {
    throw new Error(
      "Unsupported image format. Please attach a PNG, JPEG, or WebP image."
    );
  }

  if (file.size === 0) {
    throw new Error("This image file is empty.");
  }

  if (file.size > MAX_RAW_IMAGE_BYTES) {
    const maxMB = Math.round(MAX_RAW_IMAGE_BYTES / (1024 * 1024));
    throw new Error(
      `Image is too large (max ${maxMB} MB). Please choose a smaller file.`
    );
  }

  const safeName = file.name.trim() || "Pasted image";
  const loaded = await loadImageSource(file);

  try {
    const { source, width, height } = loaded;
    const withinDimensionCap =
      width <= MAX_IMAGE_DIMENSION && height <= MAX_IMAGE_DIMENSION;

    // Preserve small, properly sized PNGs verbatim for crisp text/table screenshots.
    if (
      file.type === "image/png" &&
      withinDimensionCap &&
      file.size <= TINY_PNG_PASSTHROUGH_BYTES
    ) {
      const originalDataUrl = await readFileAsDataUrl(file);
      if (isValidImageDataUrl(originalDataUrl)) {
        return buildPendingImage(safeName, originalDataUrl);
      }
    }

    const encoded =
      tryEncodeWithinCap(
        source,
        width,
        height,
        MAX_IMAGE_DIMENSION,
        "image/webp",
        WEBP_QUALITY_STEPS
      ) ??
      tryEncodeWithinCap(
        source,
        width,
        height,
        MAX_IMAGE_DIMENSION,
        "image/jpeg",
        JPEG_QUALITY_STEPS
      ) ??
      tryEncodeWithinCap(
        source,
        width,
        height,
        FALLBACK_MAX_DIMENSION,
        "image/webp",
        [0.72]
      ) ??
      tryEncodeWithinCap(
        source,
        width,
        height,
        FALLBACK_MAX_DIMENSION,
        "image/jpeg",
        [0.68]
      );

    if (!encoded) {
      throw new Error(
        "Could not compress this image enough to send. Try cropping or using a smaller screenshot."
      );
    }

    return buildPendingImage(safeName, encoded);
  } finally {
    loaded.cleanup();
  }
}
