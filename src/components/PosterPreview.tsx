import { useEffect, useRef, useState } from 'react';
import { Download, Eye, Layers } from 'lucide-react';
import { DEFAULT_TEMPLATES, PHOTO_SLOTS, SLOT_ORDER } from '../config/posterTemplates';
import type {
  PhotoSlotId,
  PhotoSlotMap,
  PosterTemplateConfig,
  PosterTextFields,
  TemplateId,
} from '../types/poster';
import { loadImageElement } from '../utils/imageLoader';
import { getQuoteAndWriterBoxes, renderPosterToCanvas } from '../utils/posterRenderer';

interface PosterPreviewProps {
  template: PosterTemplateConfig;
  activeTemplateId: TemplateId;
  onSelectTemplate: (id: TemplateId) => void;
  photos: PhotoSlotMap;
  textFields: PosterTextFields;
  showFrameGuides: boolean;
  onToggleGuides: (show: boolean) => void;
  onUpdateQuoteStyle: (patch: Partial<PosterTemplateConfig['quoteStyle']>) => void;
}

export function PosterPreview({
  template,
  activeTemplateId,
  onSelectTemplate,
  photos,
  textFields,
  showFrameGuides,
  onToggleGuides,
  onUpdateQuoteStyle,
}: PosterPreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [loadedBg, setLoadedBg] = useState<{ url: string; img: HTMLImageElement } | null>(null);
  const [loadedImages, setLoadedImages] = useState<Partial<Record<PhotoSlotId, HTMLImageElement>>>({});
  const [fontsReady, setFontsReady] = useState(false);
  const [exporting, setExporting] = useState<'png' | 'jpeg' | null>(null);
  const [hoverTarget, setHoverTarget] = useState<'quote' | 'writer' | null>(null);
  const dragStateRef = useRef<{
    target: 'quote' | 'writer';
    startPointerX: number;
    startPointerY: number;
    origX: number;
    origY: number;
  } | null>(null);

  useEffect(() => {
    let active = true;
    const loadFonts = async () => {
      try {
        await Promise.all([
          document.fonts?.load('500 26px "Canva Sans"'),
          document.fonts?.load('500 26px "Figtree"'),
          document.fonts?.load('700 24px "Noto Sans Gujarati"'),
          document.fonts?.ready,
        ]);
      } catch {
        // Fallback safely if font loading API rejects
      }
      if (active) setFontsReady(true);
    };
    loadFonts();
    return () => {
      active = false;
    };
  }, []);

  const defQuoteStyle = DEFAULT_TEMPLATES[template.id].quoteStyle;
  const isDefaultQuoteLayout =
    template.quoteStyle.x === defQuoteStyle.x &&
    template.quoteStyle.y === defQuoteStyle.y &&
    template.quoteStyle.fontSize === defQuoteStyle.fontSize &&
    template.quoteStyle.writerX === defQuoteStyle.writerX &&
    template.quoteStyle.writerY === defQuoteStyle.writerY &&
    template.quoteStyle.attributionFontSize === defQuoteStyle.attributionFontSize;

  const useBakedPlainBg =
    Boolean(template.hasBakedQuote) &&
    textFields.quote === template.defaultQuote &&
    textFields.attribution === template.defaultAttribution &&
    isDefaultQuoteLayout;
  const activeBgUrl = useBakedPlainBg
    ? template.backgroundUrl
    : template.backgroundWithoutQuoteUrl ?? template.backgroundUrl;
  const bgImage = loadedBg && loadedBg.url === activeBgUrl ? loadedBg.img : null;

  useEffect(() => {
    let active = true;
    loadImageElement(activeBgUrl)
      .then((img) => {
        if (active) setLoadedBg({ url: activeBgUrl, img });
      })
      .catch((err) => console.error(err));
    return () => {
      active = false;
    };
  }, [activeBgUrl]);

  useEffect(() => {
    let active = true;
    const loadAll = async () => {
      const next: Partial<Record<PhotoSlotId, HTMLImageElement>> = {};
      await Promise.all(
        SLOT_ORDER.map(async (slotId) => {
          const slot = photos[slotId];
          if (!slot) return;
          try {
            next[slotId] = await loadImageElement(slot.dataUrl);
          } catch (err) {
            console.error(`Failed loading ${slotId} photo:`, err);
          }
        }),
      );
      if (active) setLoadedImages(next);
    };
    loadAll();
    return () => {
      active = false;
    };
  }, [photos.centre?.dataUrl, photos.right?.dataUrl, photos.left?.dataUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    renderPosterToCanvas(canvas, {
      template,
      photos,
      textFields,
      backgroundImage: bgImage,
      loadedImages,
      scale: 2,
      showFrameGuides,
      skipQuoteOverlay: useBakedPlainBg,
      activeDragTarget: dragStateRef.current?.target ?? hoverTarget,
    });
  }, [template, photos, textFields, bgImage, loadedImages, showFrameGuides, fontsReady, useBakedPlainBg, hoverTarget]);

  const toTemplateCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: ((e.clientX - rect.left) / rect.width) * template.canvasWidth,
      y: ((e.clientY - rect.top) / rect.height) * template.canvasHeight,
    };
  };

  const hitTestText = (px: number, py: number): 'quote' | 'writer' | null => {
    const { quoteBox, writerBox } = getQuoteAndWriterBoxes(template, textFields);
    if (
      writerBox &&
      px >= writerBox.x &&
      px <= writerBox.x + writerBox.width &&
      py >= writerBox.y &&
      py <= writerBox.y + writerBox.height
    ) {
      return 'writer';
    }
    if (
      quoteBox &&
      px >= quoteBox.x &&
      px <= quoteBox.x + quoteBox.width &&
      py >= quoteBox.y &&
      py <= quoteBox.y + quoteBox.height
    ) {
      return 'quote';
    }
    return null;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = toTemplateCoords(e);
    if (!pt) return;
    const hit = hitTestText(pt.x, pt.y);
    if (!hit) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      target: hit,
      startPointerX: pt.x,
      startPointerY: pt.y,
      origX: hit === 'quote' ? template.quoteStyle.x : template.quoteStyle.writerX,
      origY: hit === 'quote' ? template.quoteStyle.y : template.quoteStyle.writerY,
    };
    setHoverTarget(hit);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = toTemplateCoords(e);
    if (!pt) return;
    const drag = dragStateRef.current;
    if (drag) {
      const dx = pt.x - drag.startPointerX;
      const dy = pt.y - drag.startPointerY;
      const nx = Math.round(Math.max(20, Math.min(template.canvasWidth - 20, drag.origX + dx)));
      const ny = Math.round(Math.max(20, Math.min(template.canvasHeight - 20, drag.origY + dy)));
      if (drag.target === 'quote') {
        onUpdateQuoteStyle({ x: nx, y: ny });
      } else {
        onUpdateQuoteStyle({ writerX: nx, writerY: ny });
      }
      return;
    }
    const hit = hitTestText(pt.x, pt.y);
    if (hit !== hoverTarget) setHoverTarget(hit);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragStateRef.current) {
      dragStateRef.current = null;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    }
  };

  const handleDownload = async (format: 'png' | 'jpeg') => {
    setExporting(format);
    try {
      const offscreen = document.createElement('canvas');
      renderPosterToCanvas(offscreen, {
        template,
        photos,
        textFields,
        backgroundImage: bgImage,
        loadedImages,
        scale: 3, // 1728 x 3072 crisp export
        showFrameGuides: false,
        skipQuoteOverlay: useBakedPlainBg,
      });

      const mime = format === 'png' ? 'image/png' : 'image/jpeg';
      const blob = await new Promise<Blob | null>((resolve) =>
        offscreen.toBlob(resolve, mime, format === 'jpeg' ? 0.94 : undefined),
      );
      if (!blob) return;

      const url = URL.createObjectURL(blob);
      const safeName = (textFields.studentName.trim() || 'yyuc-poster')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
      const a = document.createElement('a');
      a.href = url;
      a.download = `${safeName}-${template.id}.${format === 'png' ? 'png' : 'jpg'}`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(null);
    }
  };

  return (
    <section className="preview-panel">
      <div className="preview-toolbar">
        <div className="template-switcher" role="tablist" aria-label="Poster template selector">
          <button
            type="button"
            role="tab"
            aria-selected={activeTemplateId === 'poster1'}
            className={`template-tab ${activeTemplateId === 'poster1' ? 'active' : ''}`}
            onClick={() => onSelectTemplate('poster1')}
          >
            <Layers size={15} />
            Poster 1
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTemplateId === 'poster2'}
            className={`template-tab ${activeTemplateId === 'poster2' ? 'active' : ''}`}
            onClick={() => onSelectTemplate('poster2')}
          >
            <Layers size={15} />
            Poster 2
          </button>
        </div>

        <div className="preview-actions">
          <button
            type="button"
            className={`guide-btn ${showFrameGuides ? 'active' : ''}`}
            onClick={() => onToggleGuides(!showFrameGuides)}
            title="Overlay frame bounding boxes and Photo 1/2/3 labels"
          >
            <Eye size={15} />
            Guides
          </button>
          <button
            type="button"
            className="export-btn primary"
            disabled={exporting !== null}
            onClick={() => handleDownload('png')}
          >
            <Download size={15} />
            {exporting === 'png' ? 'Rendering...' : 'Download PNG'}
          </button>
          <button
            type="button"
            className="export-btn secondary"
            disabled={exporting !== null}
            onClick={() => handleDownload('jpeg')}
          >
            <Download size={15} />
            {exporting === 'jpeg' ? 'Rendering...' : 'JPG'}
          </button>
        </div>
      </div>

      <div className="canvas-stage">
        <div className="canvas-frame">
          <canvas
            ref={canvasRef}
            className="poster-canvas"
            style={{ cursor: hoverTarget ? 'grab' : 'default', touchAction: 'none' }}
            aria-label={`${template.name} live preview`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerLeave={() => {
              if (!dragStateRef.current) setHoverTarget(null);
            }}
          />
        </div>
      </div>

      <div className="mapping-legend">
        {PHOTO_SLOTS.map((slot) => {
          const uploaded = Boolean(photos[slot.slotId]);
          const f = template.frames[slot.slotId];
          return (
            <div key={slot.slotId} className={`legend-item ${uploaded ? 'ready' : ''}`}>
              <span className="dot" style={{ backgroundColor: slot.accentColor }} />
              <span>
                <strong>Photo {slot.photoNumber}</strong> → {slot.frameName}
              </span>
              <span className="legend-coords">
                ({Math.round(f.x)}, {Math.round(f.y)}) · {f.rotationDeg}°
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
