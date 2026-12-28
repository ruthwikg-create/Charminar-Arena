"use client";

import {
  CARD_HEIGHT,
  CARD_WIDTH,
  getBackFontMeta,
  getFrontFontMeta,
  type ResolvedPlayerCard,
} from "@/lib/player-card";

function hexToRgba(color: string, alpha: number): string {
  const c = color.trim();
  const short = /^#([0-9a-f]{3})$/i.exec(c);
  if (short) {
    const [r, g, b] = short[1]!.split("").map((ch) => parseInt(ch + ch, 16));
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  const full = /^#([0-9a-f]{6})$/i.exec(c);
  if (full) {
    const r = parseInt(full[1]!.slice(0, 2), 16);
    const g = parseInt(full[1]!.slice(2, 4), 16);
    const b = parseInt(full[1]!.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  return c;
}

function getResolvedFontFamily(cssVarExpr: string, fallback: string): string {
  if (typeof window === "undefined") return fallback;
  const varName = cssVarExpr.replace(/^var\((.+)\)$/, "$1").trim();
  const raw = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  if (raw) return raw;
  // Also try body/html fallback if font variable is scoped via next/font class on <html>
  const htmlVal = getComputedStyle(document.body).getPropertyValue(varName).trim();
  return htmlVal || fallback;
}

async function ensureCanvasFont(cssVarExpr: string, fallback: string, weights: number[]): Promise<string> {
  const family = getResolvedFontFamily(cssVarExpr, fallback);
  if (typeof document !== "undefined" && document.fonts) {
    await Promise.all(
      weights.map(async (w) => {
        try {
          await document.fonts.load(`${w} 48px ${family}`);
        } catch {
          // Ignore individual font load errors and proceed with loaded fallbacks
        }
      }),
    );
    await document.fonts.ready;
  }
  return family;
}

function resolveFetchableImageUrl(src: string): string {
  if (!src) return src;
  if (src.startsWith("/") || src.startsWith("data:") || src.startsWith("blob:")) {
    return src;
  }
  try {
    const parsed = new URL(src);
    if (typeof window !== "undefined" && parsed.origin === window.location.origin) {
      return src;
    }
    if (
      parsed.protocol === "https:" &&
      parsed.pathname.startsWith("/storage/v1/object/public/arena-media/")
    ) {
      return `/api/player-card/image?url=${encodeURIComponent(src)}`;
    }
  } catch {
    return src;
  }
  return src;
}

function loadCanvasImage(src: string | null | undefined): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  const url = resolveFetchableImageUrl(src);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => {
      // Fallback to direct URL if proxy failed
      if (url !== src) {
        const direct = new Image();
        direct.crossOrigin = "anonymous";
        direct.onload = () => resolve(direct);
        direct.onerror = () => resolve(null);
        direct.src = src;
      } else {
        resolve(null);
      }
    };
    img.src = url;
  });
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rad = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawImageFitted(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  mode: "contain" | "cover",
  alignY: "center" | "bottom" | "top" = "center",
) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  if (!iw || !ih) return;

  if (mode === "cover") {
    const scale = Math.max(dw / iw, dh / ih);
    const rw = dw / scale;
    const rh = dh / scale;
    const sx = (iw - rw) / 2;
    const sy = alignY === "top" ? (ih - rh) * 0.15 : alignY === "bottom" ? ih - rh : (ih - rh) / 2;
    ctx.drawImage(img, sx, Math.max(0, sy), rw, rh, dx, dy, dw, dh);
    return;
  }

  const scale = Math.min(dw / iw, dh / ih);
  const rw = iw * scale;
  const rh = ih * scale;
  const x = dx + (dw - rw) / 2;
  const y = alignY === "bottom" ? dy + dh - rh : alignY === "top" ? dy : dy + (dh - rh) / 2;
  ctx.drawImage(img, x, y, rw, rh);
}

function measureTrackedText(ctx: CanvasRenderingContext2D, text: string, spacing: number): number {
  if (!text) return 0;
  let total = 0;
  for (let i = 0; i < text.length; i += 1) {
    total += ctx.measureText(text[i]!).width;
    if (i < text.length - 1) total += spacing;
  }
  return total;
}

function drawTrackedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  spacing: number,
  align: "center" | "left" | "right" = "center",
) {
  if (!text) return;
  const totalWidth = measureTrackedText(ctx, text, spacing);
  let cursor =
    align === "center" ? x - totalWidth / 2 : align === "right" ? x - totalWidth : x;
  const prevAlign = ctx.textAlign;
  ctx.textAlign = "left";
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;
    ctx.fillText(ch, cursor, y);
    cursor += ctx.measureText(ch).width + spacing;
  }
  ctx.textAlign = prevAlign;
}

function drawFittedTrackedText(
  ctx: CanvasRenderingContext2D,
  params: {
    text: string;
    x: number;
    y: number;
    maxWidth: number;
    baseSize: number;
    weight: number;
    family: string;
    spacing: number;
    align: "center" | "left" | "right";
    color: string;
    alpha?: number;
  },
) {
  const { text, x, y, maxWidth, baseSize, weight, family, spacing, align, color, alpha = 1 } = params;
  if (!text) return;
  let size = baseSize;
  let scaledSpacing = spacing;
  ctx.font = `${weight} ${size}px ${family}`;
  const measured = measureTrackedText(ctx, text, scaledSpacing);
  if (measured > maxWidth && measured > 0) {
    const ratio = maxWidth / measured;
    size = Math.max(16, Math.floor(size * ratio));
    scaledSpacing = spacing * ratio;
    ctx.font = `${weight} ${size}px ${family}`;
  }
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  drawTrackedText(ctx, text, x, y, scaledSpacing, align);
  ctx.restore();
}

function drawAmbientEnergy(
  ctx: CanvasRenderingContext2D,
  accent: string,
  variant: "front" | "back",
) {
  const w = CARD_WIDTH;
  const h = CARD_HEIGHT;

  // Soft amber/accent radial plumes mirroring the reference esports cards
  const plumes =
    variant === "front"
      ? [
          { x: 0.08, y: 0.14, r: 0.52, a: 0.48 },
          { x: 0.92, y: 0.8, r: 0.5, a: 0.34 },
          { x: 0.5, y: 0.04, r: 0.38, a: 0.2 },
        ]
      : [
          { x: 0.12, y: 0.12, r: 0.48, a: 0.26 },
          { x: 0.88, y: 0.82, r: 0.44, a: 0.2 },
          { x: 0.55, y: 0.55, r: 0.56, a: 0.1 },
        ];

  for (const p of plumes) {
    const grad = ctx.createRadialGradient(w * p.x, h * p.y, 0, w * p.x, h * p.y, w * p.r);
    grad.addColorStop(0, hexToRgba(accent, p.a));
    grad.addColorStop(0.55, hexToRgba(accent, p.a * 0.3));
    grad.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  // Flowing glowing energy ribbons (front has crisp bright ribbons left/right, back is subtle)
  ctx.save();
  ctx.lineCap = "round";
  const intensity = variant === "front" ? 1 : 0.42;

  const ribbons =
    variant === "front"
      ? [
          { width: 22, alpha: 0.22 * intensity, pts: [[-40, 260], [180, 140], [340, 20], [420, -40]] },
          { width: 5, alpha: 0.85 * intensity, pts: [[-20, 420], [100, 320], [220, 260], [300, -20]] },
          { width: 10, alpha: 0.42 * intensity, pts: [[-30, 560], [110, 460], [160, 390], [260, 590]] },
          { width: 26, alpha: 0.24 * intensity, pts: [[940, 620], [820, 880], [800, 1180], [860, 1380]] },
          { width: 6, alpha: 0.88 * intensity, pts: [[960, 690], [835, 960], [830, 1170], [895, 1380]] },
          { width: 4, alpha: 0.72 * intensity, pts: [[1090, 820], [970, 1020], [955, 1210], [1020, 1390]] },
        ]
      : [
          { width: 24, alpha: 0.25 * intensity, pts: [[-40, 200], [180, 280], [280, 520], [40, 840]] },
          { width: 4, alpha: 0.55 * intensity, pts: [[-30, 130], [160, 240], [250, 470], [70, 740]] },
          { width: 20, alpha: 0.22 * intensity, pts: [[1120, 640], [920, 880], [960, 1120], [1110, 1340]] },
          { width: 4, alpha: 0.48 * intensity, pts: [[1090, 700], [940, 910], [970, 1130], [1080, 1340]] },
        ];

  for (const r of ribbons) {
    ctx.beginPath();
    ctx.moveTo(r.pts[0]![0]!, r.pts[0]![1]!);
    ctx.bezierCurveTo(
      r.pts[1]![0]!,
      r.pts[1]![1]!,
      r.pts[2]![0]!,
      r.pts[2]![1]!,
      r.pts[3]![0]!,
      r.pts[3]![1]!,
    );
    ctx.strokeStyle = hexToRgba(accent, r.alpha);
    ctx.lineWidth = r.width;
    ctx.shadowColor = accent;
    ctx.shadowBlur = r.width * 1.4;
    ctx.stroke();
  }

  // Hot white-gold core highlights on front side
  if (variant === "front") {
    for (const core of [ribbons[1]!, ribbons[4]!]) {
      ctx.beginPath();
      ctx.moveTo(core.pts[0]![0]!, core.pts[0]![1]!);
      ctx.bezierCurveTo(
        core.pts[1]![0]!,
        core.pts[1]![1]!,
        core.pts[2]![0]!,
        core.pts[2]![1]!,
        core.pts[3]![0]!,
        core.pts[3]![1]!,
      );
      ctx.strokeStyle = "rgba(255,244,214,0.68)";
      ctx.lineWidth = 2;
      ctx.shadowColor = accent;
      ctx.shadowBlur = 12;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawLogoBadge(
  ctx: CanvasRenderingContext2D,
  logoImg: HTMLImageElement | null,
  fallbackText: string,
  family: string,
  opts: {
    x: number;
    y: number;
    size: number;
    bgColor: string;
    borderColor: string;
    radius: number;
    padding: number;
    accentColor: string;
  },
) {
  const { x, y, size, bgColor, borderColor, radius, padding, accentColor } = opts;
  ctx.save();
  roundRectPath(ctx, x, y, size, size, radius);
  ctx.fillStyle = bgColor;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = borderColor;
  ctx.stroke();
  ctx.clip();

  if (logoImg) {
    drawImageFitted(
      ctx,
      logoImg,
      x + padding,
      y + padding,
      size - padding * 2,
      size - padding * 2,
      "contain",
      "center",
    );
  } else {
    ctx.fillStyle = accentColor;
    ctx.font = `900 ${Math.round(size * 0.42)}px ${family}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(fallbackText.slice(0, 3).toUpperCase(), x + size / 2, y + size / 2 + 2);
  }
  ctx.restore();
}

export async function renderFrontCardToCanvas(
  canvas: HTMLCanvasElement,
  card: ResolvedPlayerCard,
): Promise<void> {
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");

  const frontFontMeta = getFrontFontMeta(card.frontFont);
  const [frontFamily, bgImg, watermarkImg, logoImg, portraitImg] = await Promise.all([
    ensureCanvasFont(frontFontMeta.cssVar, frontFontMeta.canvasFamily, [
      frontFontMeta.teamWeight,
      frontFontMeta.footerWeight,
    ]),
    loadCanvasImage(card.front.bgImageUrl),
    card.front.showWatermark ? loadCanvasImage(card.front.watermarkUrl) : Promise.resolve(null),
    card.front.showLogo ? loadCanvasImage(card.front.teamLogoUrl) : Promise.resolve(null),
    loadCanvasImage(card.front.portraitUrl),
  ]);

  const f = card.front;
  const footerH = f.showFooter ? f.footerHeight : 0;

  // 1. Base background + optional uploaded artwork + ambient golden energy streaks
  ctx.fillStyle = f.bgColor;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  if (bgImg) {
    drawImageFitted(ctx, bgImg, 0, 0, CARD_WIDTH, CARD_HEIGHT, "cover", "center");
  }
  if (f.showEnergyStreaks) {
    drawAmbientEnergy(ctx, card.accentColor, "front");
  }

  // 2. Subtle centered watermark behind team name & portrait
  if (f.showWatermark && watermarkImg && f.watermarkOpacity > 0) {
    ctx.save();
    ctx.globalAlpha = f.watermarkOpacity;
    ctx.translate(CARD_WIDTH / 2, CARD_HEIGHT * 0.48);
    ctx.rotate(-0.18);
    drawImageFitted(ctx, watermarkImg, -360, -360, 720, 720, "contain", "center");
    ctx.restore();
  }

  // 3. Giant ultra-condensed team name behind the foreground player cutout
  if (f.showTeamName && f.teamNameText.trim()) {
    ctx.save();
    ctx.textBaseline = "top";
    drawFittedTrackedText(ctx, {
      text: f.teamNameText.toUpperCase(),
      x: CARD_WIDTH / 2,
      y: f.teamNameY,
      maxWidth: CARD_WIDTH - 68,
      baseSize: f.teamNameSize,
      weight: frontFontMeta.teamWeight,
      family: frontFamily,
      spacing: f.teamNameLetterSpacing,
      align: "center",
      color: f.teamNameColor,
      alpha: f.teamNameOpacity,
    });
    ctx.restore();
  }

  // 4. Foreground player portrait cutout (overlapping the giant team name!)
  const bodyHeight = CARD_HEIGHT - footerH;
  if (portraitImg) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, CARD_WIDTH, bodyHeight);
    ctx.clip();

    const baseW = CARD_WIDTH * f.portraitScale;
    const baseH = (bodyHeight * 0.88) * f.portraitScale;
    const dx = (CARD_WIDTH - baseW) / 2 + f.portraitX;
    const dy = bodyHeight - baseH + f.portraitY;
    drawImageFitted(ctx, portraitImg, dx, dy, baseW, baseH, f.portraitFit, "bottom");
    ctx.restore();
  }

  // 5. Top rounded team logo badge
  if (f.showLogo) {
    drawLogoBadge(ctx, logoImg, card.meta.teamTag || card.front.teamNameText, frontFamily, {
      x: (CARD_WIDTH - f.logoSize) / 2 + f.logoX,
      y: f.logoY,
      size: f.logoSize,
      bgColor: f.logoBgColor,
      borderColor: f.logoBorderColor,
      radius: f.logoRadius,
      padding: f.logoPadding,
      accentColor: card.accentColor,
    });
  }

  // 6. Solid bottom footer bar with player name in matching condensed font
  if (f.showFooter) {
    const fy = CARD_HEIGHT - footerH;
    ctx.fillStyle = f.footerBgColor;
    ctx.fillRect(0, fy, CARD_WIDTH, footerH);

    ctx.save();
    ctx.textBaseline = "middle";
    drawFittedTrackedText(ctx, {
      text: f.footerNameText.toUpperCase(),
      x: CARD_WIDTH / 2,
      y: fy + footerH / 2 + 2,
      maxWidth: CARD_WIDTH - 96,
      baseSize: f.footerTextSize,
      weight: frontFontMeta.footerWeight,
      family: frontFamily,
      spacing: f.footerLetterSpacing,
      align: "center",
      color: f.footerTextColor,
    });
    ctx.restore();
  }
}

export async function renderBackCardToCanvas(
  canvas: HTMLCanvasElement,
  card: ResolvedPlayerCard,
): Promise<void> {
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable.");

  const backFontMeta = getBackFontMeta(card.backFont);
  const [backFamily, bgImg, logoImg] = await Promise.all([
    ensureCanvasFont(backFontMeta.cssVar, backFontMeta.canvasFamily, [500, 600, 700, 800, 900]),
    loadCanvasImage(card.back.bgImageUrl),
    card.back.showLogo ? loadCanvasImage(card.back.teamLogoUrl) : Promise.resolve(null),
  ]);

  const b = card.back;
  const padX = 88;
  const contentW = CARD_WIDTH - padX * 2;
  const footerH = b.showFooter ? b.footerHeight : 0;

  // 1. Base background + ambient energy streaks
  ctx.fillStyle = b.bgColor;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  if (bgImg) {
    drawImageFitted(ctx, bgImg, 0, 0, CARD_WIDTH, CARD_HEIGHT, "cover", "center");
    // Dark readability scrim so white typography always stays crisp
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  }
  if (b.showEnergyStreaks) {
    drawAmbientEnergy(ctx, card.accentColor, "back");
  }

  // 2. Header row: Team Logo (left) + "PLAYER CARD" label (right)
  if (b.showLogo) {
    drawLogoBadge(ctx, logoImg, card.meta.teamTag || card.front.teamNameText, backFamily, {
      x: padX,
      y: 72,
      size: b.logoSize,
      bgColor: b.logoBgColor,
      borderColor: b.logoBorderColor,
      radius: b.logoRadius,
      padding: b.logoPadding,
      accentColor: b.headerLabelColor,
    });
  }
  if (b.headerLabel.trim()) {
    ctx.save();
    ctx.textBaseline = "middle";
    drawFittedTrackedText(ctx, {
      text: b.headerLabel.toUpperCase(),
      x: CARD_WIDTH - padX,
      y: 72 + b.logoSize / 2,
      maxWidth: contentW * 0.65,
      baseSize: b.headerLabelSize,
      weight: 800,
      family: backFamily,
      spacing: 3,
      align: "right",
      color: b.headerLabelColor,
    });
    ctx.restore();
  }

  // 3. Large geometric uppercase Player Name
  const nameY = 72 + b.logoSize + 44;
  ctx.save();
  ctx.textBaseline = "top";
  drawFittedTrackedText(ctx, {
    text: b.playerNameText.toUpperCase(),
    x: padX,
    y: nameY,
    maxWidth: contentW,
    baseSize: b.playerNameSize,
    weight: 800,
    family: backFamily,
    spacing: 2,
    align: "left",
    color: b.playerNameColor,
  });
  ctx.restore();

  // 4. Crisp horizontal accent divider
  const dividerY = nameY + Math.min(b.playerNameSize * 1.15, 134);
  ctx.fillStyle = b.dividerColor;
  ctx.fillRect(padX, dividerY, contentW, 4);

  // 5. Info rows table (ROLE, IGN ID, SOCIAL, TEAM, ...)
  const rows = b.infoRows;
  const rowsStartY = dividerY + 26;
  const availableMidH = CARD_HEIGHT - footerH - rowsStartY - 48;
  const maxStatsBlockH = Math.min(430, availableMidH * 0.56);
  const rowsBlockH = Math.max(180, availableMidH - maxStatsBlockH - 34);
  const rowH = Math.min(78, rowsBlockH / Math.max(1, rows.length));

  rows.forEach((row, idx) => {
    const ry = rowsStartY + idx * rowH;
    const midY = ry + rowH / 2;

    ctx.save();
    ctx.textBaseline = "middle";
    drawFittedTrackedText(ctx, {
      text: row.label.toUpperCase(),
      x: padX,
      y: midY,
      maxWidth: contentW * 0.3,
      baseSize: 23,
      weight: 800,
      family: backFamily,
      spacing: 2.5,
      align: "left",
      color: b.statAccentColor,
    });
    drawFittedTrackedText(ctx, {
      text: row.value,
      x: padX + 260,
      y: midY,
      maxWidth: contentW - 260,
      baseSize: 27,
      weight: 500,
      family: backFamily,
      spacing: 0.5,
      align: "left",
      color: b.playerNameColor,
    });
    ctx.restore();

    if (idx < rows.length - 1) {
      ctx.fillStyle = "rgba(255,255,255,0.16)";
      ctx.fillRect(padX, ry + rowH, contentW, 1.5);
    }
  });

  // 6. Stats Grid (2×3 tiles by default, adapts gracefully if admin adds/removes stats)
  const stats = b.stats;
  if (stats.length > 0) {
    const cols = stats.length <= 2 ? stats.length : 3;
    const numRows = Math.ceil(stats.length / cols);
    const gap = 22;
    const statsTop = rowsStartY + rows.length * rowH + 34;
    const tileW = (contentW - gap * (cols - 1)) / cols;
    const maxTileH = (CARD_HEIGHT - footerH - 42 - statsTop - gap * (numRows - 1)) / numRows;
    const tileH = Math.max(120, Math.min(200, maxTileH));

    stats.forEach((st, idx) => {
      const col = idx % cols;
      const r = Math.floor(idx / cols);
      const tx = padX + col * (tileW + gap);
      const ty = statsTop + r * (tileH + gap);

      ctx.fillStyle = b.statCardBg;
      ctx.fillRect(tx, ty, tileW, tileH);

      // Thick top accent bar
      ctx.fillStyle = b.statAccentColor;
      ctx.fillRect(tx, ty, tileW, 7);

      ctx.save();
      ctx.textBaseline = "top";
      drawFittedTrackedText(ctx, {
        text: st.label.toUpperCase(),
        x: tx + 24,
        y: ty + 30,
        maxWidth: tileW - 44,
        baseSize: 21,
        weight: 800,
        family: backFamily,
        spacing: 2,
        align: "left",
        color: b.statAccentColor,
      });

      ctx.textBaseline = "bottom";
      drawFittedTrackedText(ctx, {
        text: st.value,
        x: tx + 24,
        y: ty + tileH - 26,
        maxWidth: tileW - 44,
        baseSize: 70,
        weight: 800,
        family: backFamily,
        spacing: 1,
        align: "left",
        color: b.statValueColor,
      });
      ctx.restore();
    });
  }

  // 7. Solid bottom footer bar with player name
  if (b.showFooter) {
    const fy = CARD_HEIGHT - footerH;
    ctx.fillStyle = b.footerBgColor;
    ctx.fillRect(0, fy, CARD_WIDTH, footerH);

    ctx.save();
    ctx.textBaseline = "middle";
    drawFittedTrackedText(ctx, {
      text: b.footerNameText.toUpperCase(),
      x: CARD_WIDTH / 2,
      y: fy + footerH / 2 + 1,
      maxWidth: CARD_WIDTH - 96,
      baseSize: b.footerTextSize,
      weight: 800,
      family: backFamily,
      spacing: b.footerLetterSpacing,
      align: "center",
      color: b.footerTextColor,
    });
    ctx.restore();
  }
}

export async function downloadPlayerCardPng(
  card: ResolvedPlayerCard,
  side: "front" | "back",
): Promise<void> {
  const canvas = document.createElement("canvas");
  if (side === "front") {
    await renderFrontCardToCanvas(canvas, card);
  } else {
    await renderBackCardToCanvas(canvas, card);
  }

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/png", 1),
  );
  if (!blob) {
    throw new Error("Could not generate PNG image.");
  }

  const safeSlug = card.meta.handle.replace(/[^a-z0-9_-]/gi, "-") || "player";
  const filename = `${safeSlug}-player-card-${side}.png`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
