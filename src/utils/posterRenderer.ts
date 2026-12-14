import { PHOTO_SLOTS, SLOT_ORDER } from '../config/posterTemplates';
import type {
  FrameConfig,
  PhotoSlotId,
  PhotoSlotMap,
  PosterTemplateConfig,
  PosterTextFields,
  UploadedPhoto,
} from '../types/poster';

export interface CropRect {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

/**
 * Computes an aspect-preserving cover crop rectangle inside (srcW x srcH)
 * that fits (dstW x dstH) without any stretching or distortion.
 */
export function computeCoverCrop(
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  zoom = 1,
  focalX = 0.5,
  focalY = 0.44,
): CropRect {
  const safeZoom = Math.max(1, zoom);
  const srcAspect = srcW / srcH;
  const dstAspect = dstW / dstH;

  let baseW: number;
  let baseH: number;
  if (srcAspect > dstAspect) {
    // Source is wider than target frame -> match height, crop sides
    baseH = srcH;
    baseW = srcH * dstAspect;
  } else {
    // Source is taller than target frame -> match width, crop top/bottom
    baseW = srcW;
    baseH = srcW / dstAspect;
  }

  const sw = baseW / safeZoom;
  const sh = baseH / safeZoom;

  const targetCenterX = focalX * srcW;
  const targetCenterY = focalY * srcH;

  const sx = Math.max(0, Math.min(srcW - sw, targetCenterX - sw / 2));
  const sy = Math.max(0, Math.min(srcH - sh, targetCenterY - sh / 2));

  return { sx, sy, sw, sh };
}

export interface RenderPosterOptions {
  template: PosterTemplateConfig;
  photos: PhotoSlotMap;
  textFields: PosterTextFields;
  backgroundImage: HTMLImageElement | null;
  loadedImages: Partial<Record<PhotoSlotId, HTMLImageElement>>;
  scale?: number;
  showFrameGuides?: boolean;
  skipQuoteOverlay?: boolean;
  activeDragTarget?: 'quote' | 'writer' | null;
}

export interface TextHitBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function getQuoteAndWriterBoxes(
  template: PosterTemplateConfig,
  textFields: PosterTextFields,
): { quoteBox: TextHitBox | null; writerBox: TextHitBox | null } {
  const { quoteStyle } = template;
  const lines = textFields.quote
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l, _i, arr) => l.length > 0 || arr.length === 1);

  let quoteBox: TextHitBox | null = null;
  if (lines.length > 0 && lines[0].length > 0) {
    const lineH = Math.round(quoteStyle.fontSize * 1.45);
    const estWidth = Math.min(quoteStyle.maxWidth, Math.max(180, lines.reduce((m, l) => Math.max(m, l.length), 0) * quoteStyle.fontSize * 0.58));
    const estHeight = Math.max(lineH, lines.length * lineH);
    quoteBox = {
      x: quoteStyle.x - estWidth / 2 - 10,
      y: quoteStyle.y - 6,
      width: estWidth + 20,
      height: estHeight + 12,
    };
  }

  let writerBox: TextHitBox | null = null;
  const writer = textFields.attribution.trim();
  if (writer.length > 0) {
    const estW = Math.max(90, writer.length * quoteStyle.attributionFontSize * 0.62);
    const estH = Math.max(22, quoteStyle.attributionFontSize * 1.5);
    writerBox = {
      x: quoteStyle.writerX - estW / 2 - 8,
      y: quoteStyle.writerY - 5,
      width: estW + 16,
      height: estH + 10,
    };
  }

  return { quoteBox, writerBox };
}

function drawFramePlaceholder(
  ctx: CanvasRenderingContext2D,
  slotId: PhotoSlotId,
  innerX: number,
  innerY: number,
  innerW: number,
  innerH: number,
): void {
  const meta = PHOTO_SLOTS.find((s) => s.slotId === slotId)!;

  const grad = ctx.createLinearGradient(innerX, innerY, innerX + innerW, innerY + innerH);
  grad.addColorStop(0, '#eef2f7');
  grad.addColorStop(1, '#dce4ef');
  ctx.fillStyle = grad;
  ctx.fillRect(innerX, innerY, innerW, innerH);

  // Subtle inner dashed outline
  ctx.save();
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 5]);
  ctx.strokeRect(innerX + 8, innerY + 8, innerW - 16, innerH - 16);
  ctx.restore();

  // Badge pill
  const cx = innerX + innerW / 2;
  const cy = innerY + innerH / 2;

  ctx.save();
  ctx.fillStyle = meta.accentColor;
  const badgeW = 92;
  const badgeH = 24;
  ctx.beginPath();
  ctx.roundRect(cx - badgeW / 2, cy - 26, badgeW, badgeH, 12);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 11px "Canva Sans", "Figtree", Poppins, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`PHOTO ${meta.photoNumber}`, cx, cy - 14);

  ctx.fillStyle = '#1e293b';
  ctx.font = '700 14px "Canva Sans", "Figtree", Poppins, sans-serif';
  ctx.fillText(meta.frameName, cx, cy + 12);

  ctx.fillStyle = '#64748b';
  ctx.font = '500 11px "Canva Sans", "Figtree", Poppins, sans-serif';
  ctx.fillText('Upload on left panel', cx, cy + 31);
  ctx.restore();
}

function drawSingleFrame(
  ctx: CanvasRenderingContext2D,
  slotId: PhotoSlotId,
  frame: FrameConfig,
  photo: UploadedPhoto | null,
  imageEl: HTMLImageElement | undefined,
  showFrameGuides: boolean,
): void {
  const cx = frame.x + frame.width / 2;
  const cy = frame.y + frame.height / 2;
  const halfW = frame.width / 2;
  const halfH = frame.height / 2;
  const b = frame.borderPx;
  const innerX = -halfW + b;
  const innerY = -halfH + b;
  const innerW = Math.max(10, frame.width - b * 2);
  const innerH = Math.max(10, frame.height - b * 2);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((frame.rotationDeg * Math.PI) / 180);

  // Outer white polaroid frame with soft drop shadow
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 5;
  ctx.fillStyle = '#f8f9fa';
  ctx.fillRect(-halfW, -halfH, frame.width, frame.height);
  ctx.restore();

  // Crisp subtle edge highlight on white frame
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.9)';
  ctx.lineWidth = 1;
  ctx.strokeRect(-halfW, -halfH, frame.width, frame.height);

  // Inner photo clipped cleanly inside border
  ctx.save();
  ctx.beginPath();
  ctx.rect(innerX, innerY, innerW, innerH);
  ctx.clip();

  if (photo && imageEl && imageEl.complete && imageEl.naturalWidth > 0) {
    const crop = computeCoverCrop(
      imageEl.naturalWidth,
      imageEl.naturalHeight,
      innerW,
      innerH,
      photo.zoom,
      photo.focalX,
      photo.focalY,
    );
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      imageEl,
      crop.sx,
      crop.sy,
      crop.sw,
      crop.sh,
      innerX,
      innerY,
      innerW,
      innerH,
    );
  } else {
    drawFramePlaceholder(ctx, slotId, innerX, innerY, innerW, innerH);
  }
  ctx.restore();

  // Subtle inner shadow bevel at the photo/border seam
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.12)';
  ctx.lineWidth = 1;
  ctx.strokeRect(innerX, innerY, innerW, innerH);

  // Optional debug/calibration guide overlay (never rendered in final export)
  if (showFrameGuides) {
    const meta = PHOTO_SLOTS.find((s) => s.slotId === slotId)!;
    ctx.save();
    ctx.strokeStyle = meta.accentColor;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(-halfW - 1, -halfH - 1, frame.width + 2, frame.height + 2);

    ctx.setLineDash([]);
    ctx.fillStyle = meta.accentColor;
    ctx.beginPath();
    ctx.roundRect(-halfW + 4, -halfH + 4, 128, 20, 4);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 10px "Canva Sans", "Figtree", Poppins, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`P${meta.photoNumber}: ${meta.frameName} (z${frame.zIndex})`, -halfW + 9, -halfH + 14);
    ctx.restore();
  }

  ctx.restore();
}

function drawQuoteAndPillText(
  ctx: CanvasRenderingContext2D,
  template: PosterTemplateConfig,
  textFields: PosterTextFields,
  skipQuoteOverlay = false,
  activeDragTarget: 'quote' | 'writer' | null = null,
  showFrameGuides = false,
): void {
  const { quoteStyle, pillTextLayout } = template;

  // 1. Quote + optional writer/attribution (skipped when using plain background with baked-in quote)
  const quoteLines = skipQuoteOverlay
    ? []
    : textFields.quote
        .split('\n')
        .map((line) => line.trimEnd())
        .filter((line, _idx, arr) => line.length > 0 || arr.length === 1);
  const attribution = skipQuoteOverlay ? '' : textFields.attribution.trim();

  if ((quoteLines.length > 0 && quoteLines[0].length > 0) || attribution.length > 0) {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 2;

    const fontSize = quoteStyle.fontSize;
    const lineHeight = Math.round(fontSize * 1.48);

    ctx.font = `700 ${fontSize}px "Noto Sans Gujarati", "Noto Serif Gujarati", "Canva Sans", "Figtree", sans-serif`;
    const wrappedLines: string[] = [];
    for (const rawLine of quoteLines) {
      if (!rawLine) continue;
      const words = rawLine.split(' ');
      let current = '';
      for (const word of words) {
        const candidate = current ? `${current} ${word}` : word;
        if (ctx.measureText(candidate).width > quoteStyle.maxWidth && current) {
          wrappedLines.push(current);
          current = word;
        } else {
          current = candidate;
        }
      }
      if (current) wrappedLines.push(current);
    }

    wrappedLines.forEach((line, i) => {
      ctx.fillText(line, quoteStyle.x, quoteStyle.y + i * lineHeight);
    });

    if (attribution) {
      ctx.font = `600 ${quoteStyle.attributionFontSize}px "Noto Sans Gujarati", "Canva Sans", "Figtree", sans-serif`;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
      ctx.textAlign = 'center';
      ctx.fillText(attribution, quoteStyle.writerX, quoteStyle.writerY);
    }
    ctx.restore();
  }

  if (showFrameGuides || activeDragTarget) {
    const { quoteBox, writerBox } = getQuoteAndWriterBoxes(template, textFields);
    if (quoteBox && (showFrameGuides || activeDragTarget === 'quote')) {
      ctx.save();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(quoteBox.x, quoteBox.y, quoteBox.width, quoteBox.height);
      ctx.restore();
    }
    if (writerBox && (showFrameGuides || activeDragTarget === 'writer')) {
      ctx.save();
      ctx.strokeStyle = '#a78bfa';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(writerBox.x, writerBox.y, writerBox.width, writerBox.height);
      ctx.restore();
    }
  }

  // 2. Student Name & Room/ID centered strictly inside the bottom black transparent box
  ctx.save();
  ctx.beginPath();
  ctx.rect(
    pillTextLayout.centerX - pillTextLayout.maxWidth / 2 - 4,
    846,
    pillTextLayout.maxWidth + 8,
    82,
  );
  ctx.clip();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 4;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 1;

  const studentName = textFields.studentName.trim();
  const studentId = textFields.studentId.trim();

  if (studentName) {
    let nameSize = pillTextLayout.nameFontSize;
    ctx.font = `500 ${nameSize}px "Canva Sans", "Figtree", "Noto Sans Gujarati", sans-serif`;
    while (ctx.measureText(studentName).width > pillTextLayout.maxWidth && nameSize > 12) {
      nameSize -= 0.5;
      ctx.font = `500 ${nameSize}px "Canva Sans", "Figtree", "Noto Sans Gujarati", sans-serif`;
    }
    ctx.fillText(
      studentName,
      pillTextLayout.centerX,
      studentId ? pillTextLayout.nameY : pillTextLayout.centerY,
    );
  }

  if (studentId) {
    let idSize = pillTextLayout.idFontSize;
    ctx.font = `500 ${idSize}px "Canva Sans", "Figtree", sans-serif`;
    while (ctx.measureText(studentId).width > pillTextLayout.maxWidth && idSize > 12) {
      idSize -= 0.5;
      ctx.font = `500 ${idSize}px "Canva Sans", "Figtree", sans-serif`;
    }
    ctx.fillText(
      studentId,
      pillTextLayout.centerX,
      studentName ? pillTextLayout.idY : pillTextLayout.centerY,
    );
  }
  ctx.restore();
}

/**
 * Renders the complete poster into the provided HTMLCanvasElement.
 * Strict slot mapping is always preserved:
 *   Photo 1 -> 'centre' frame
 *   Photo 2 -> 'right' frame
 *   Photo 3 -> 'left' frame
 */
export function renderPosterToCanvas(
  canvas: HTMLCanvasElement,
  options: RenderPosterOptions,
): void {
  const {
    template,
    photos,
    textFields,
    backgroundImage,
    loadedImages,
    scale = 1,
    showFrameGuides = false,
    skipQuoteOverlay = false,
    activeDragTarget = null,
  } = options;

  const targetW = Math.round(template.canvasWidth * scale);
  const targetH = Math.round(template.canvasHeight * scale);
  if (canvas.width !== targetW) canvas.width = targetW;
  if (canvas.height !== targetH) canvas.height = targetH;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.save();
  ctx.scale(scale, scale);

  // 1. Background template
  if (backgroundImage && backgroundImage.complete && backgroundImage.naturalWidth > 0) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(backgroundImage, 0, 0, template.canvasWidth, template.canvasHeight);
  } else {
    ctx.fillStyle = '#2d3748';
    ctx.fillRect(0, 0, template.canvasWidth, template.canvasHeight);
  }

  // 2. Sort ONLY draw order by zIndex while keeping strict slotId -> photo mapping
  const orderedSlots: PhotoSlotId[] = [...SLOT_ORDER].sort(
    (a, b) => template.frames[a].zIndex - template.frames[b].zIndex,
  );

  for (const slotId of orderedSlots) {
    drawSingleFrame(
      ctx,
      slotId,
      template.frames[slotId],
      photos[slotId],
      loadedImages[slotId],
      showFrameGuides,
    );
  }

  // 3. Quote, attribution, and Name/ID pill text
  drawQuoteAndPillText(
    ctx,
    template,
    textFields,
    skipQuoteOverlay,
    activeDragTarget,
    showFrameGuides,
  );

  ctx.restore();
}
