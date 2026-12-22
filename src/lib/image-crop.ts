export type ImageCropPreset =
  | "hero_banner"
  | "game_character"
  | "tournament_banner"
  | "news_cover"
  | "gallery_photo"
  | "square_logo"
  | "avatar"
  | "ad_marquee_logo"
  | "ad_banner";

export interface ImageCropSpec {
  width: number;
  height: number;
  ratioLabel: string;
  focalY: number;
  mode: "cover" | "contain";
  note: string;
}

export const IMAGE_CROP_SPECS: Record<ImageCropPreset, ImageCropSpec> = {
  hero_banner: {
    width: 1600,
    height: 900,
    ratioLabel: "16:9",
    focalY: 0.2,
    mode: "cover",
    note: "Shown 16:9 on desktop and 4:5 centered on phones. Keep faces near center-top.",
  },
  game_character: {
    width: 1600,
    height: 900,
    ratioLabel: "16:9",
    focalY: 0.2,
    mode: "cover",
    note: "Character key art for game cards and fallback hero banners.",
  },
  tournament_banner: {
    width: 1600,
    height: 900,
    ratioLabel: "16:9",
    focalY: 0.22,
    mode: "cover",
    note: "Landscape tournament card and header artwork.",
  },
  news_cover: {
    width: 1600,
    height: 900,
    ratioLabel: "16:9",
    focalY: 0.3,
    mode: "cover",
    note: "Landscape article cover photo.",
  },
  gallery_photo: {
    width: 1600,
    height: 900,
    ratioLabel: "16:9",
    focalY: 0.3,
    mode: "cover",
    note: "Gallery grid and lightbox display.",
  },
  square_logo: {
    width: 512,
    height: 512,
    ratioLabel: "1:1",
    focalY: 0.5,
    mode: "contain",
    note: "Transparent or solid emblem fitted cleanly inside a square frame.",
  },
  avatar: {
    width: 512,
    height: 512,
    ratioLabel: "1:1",
    focalY: 0.2,
    mode: "cover",
    note: "Square player portrait cropped near top-center.",
  },
  ad_marquee_logo: {
    width: 256,
    height: 96,
    ratioLabel: "8:3",
    focalY: 0.5,
    mode: "contain",
    note: "Compact sponsor logo for the scrolling top marquee bar.",
  },
  ad_banner: {
    width: 1600,
    height: 200,
    ratioLabel: "8:1",
    focalY: 0.5,
    mode: "cover",
    note: "Slim rotating top sponsor banner (1600×200). Keep text/logo centered.",
  },
};

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not decode the selected image file."));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mime, quality);
  });
}

/**
 * Client-side auto-crop & resize helper executed before uploading to `/api/admin/upload`.
 * Produces a WebP (or JPEG fallback) matching the exact target aspect ratio and dimensions
 * without modifying any server-side upload rules or security checks.
 */
export async function cropImageFileToPreset(
  file: File,
  preset: ImageCropPreset,
): Promise<{ file: File; summary: string }> {
  const spec = IMAGE_CROP_SPECS[preset];
  const img = await loadImageElement(file);
  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  if (!srcW || !srcH) {
    throw new Error("Selected image has invalid dimensions.");
  }

  const canvas = document.createElement("canvas");
  canvas.width = spec.width;
  canvas.height = spec.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Browser canvas is unavailable for image resizing.");
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  if (spec.mode === "contain") {
    ctx.clearRect(0, 0, spec.width, spec.height);
    const scale = Math.min(spec.width / srcW, spec.height / srcH);
    const drawW = Math.round(srcW * scale);
    const drawH = Math.round(srcH * scale);
    const dx = Math.round((spec.width - drawW) / 2);
    const dy = Math.round((spec.height - drawH) / 2);
    ctx.drawImage(img, dx, dy, drawW, drawH);
  } else {
    const targetRatio = spec.width / spec.height;
    const srcRatio = srcW / srcH;
    let cropX = 0;
    let cropY = 0;
    let cropW = srcW;
    let cropH = srcH;

    if (srcRatio > targetRatio) {
      // Wider than target: trim left & right equally
      cropW = srcH * targetRatio;
      cropX = (srcW - cropW) / 2;
    } else if (srcRatio < targetRatio) {
      // Taller than target: bias crop using focalY so heads stay framed
      cropH = srcW / targetRatio;
      cropY = Math.max(0, Math.min(srcH - cropH, (srcH - cropH) * spec.focalY));
    }

    ctx.drawImage(
      img,
      cropX,
      cropY,
      cropW,
      cropH,
      0,
      0,
      spec.width,
      spec.height,
    );
  }

  // Prefer WebP for smaller downloads; fall back to JPEG if browser cannot encode WebP
  let mime: "image/webp" | "image/jpeg" = "image/webp";
  let ext: "webp" | "jpg" = "webp";
  let blob = await canvasToBlob(canvas, mime, 0.88);
  if (!blob || blob.type !== "image/webp") {
    mime = "image/jpeg";
    ext = "jpg";
    blob = await canvasToBlob(canvas, mime, 0.88);
  }
  if (!blob) {
    throw new Error("Could not export resized image.");
  }

  const baseName = file.name.replace(/\.[^.]+$/, "") || "upload";
  const outFile = new File([blob], `${baseName}-${spec.width}x${spec.height}.${ext}`, {
    type: mime,
  });

  const action = spec.mode === "contain" ? "Fitted" : "Cropped & resized";
  const kb = Math.round(outFile.size / 1024);
  return {
    file: outFile,
    summary: `${action} from ${srcW}×${srcH} to ${spec.width}×${spec.height} (${spec.ratioLabel}, ${ext.toUpperCase()}, ${kb} KB).`,
  };
}
