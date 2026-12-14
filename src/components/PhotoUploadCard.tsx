import { useRef, useState } from 'react';
import { ImagePlus, RotateCcw, SlidersHorizontal, Trash2, Upload } from 'lucide-react';
import type { PhotoSlotId, PhotoSlotMeta, UploadedPhoto } from '../types/poster';
import { isSupportedImageFile } from '../utils/imageLoader';

interface PhotoUploadCardProps {
  meta: PhotoSlotMeta;
  photo: UploadedPhoto | null;
  onSelectFile: (slotId: PhotoSlotId, file: File) => Promise<void> | void;
  onUpdateCrop: (slotId: PhotoSlotId, patch: Partial<Pick<UploadedPhoto, 'zoom' | 'focalX' | 'focalY'>>) => void;
  onRemove: (slotId: PhotoSlotId) => void;
}

export function PhotoUploadCard({
  meta,
  photo,
  onSelectFile,
  onUpdateCrop,
  onRemove,
}: PhotoUploadCardProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isConverting, setIsConverting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [showCropControls, setShowCropControls] = useState(false);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setLocalError(null);
    if (!isSupportedImageFile(file)) {
      setLocalError(`Unsupported file "${file.name}". Please choose a JPG, PNG, WebP, or HEIC photo.`);
      return;
    }
    setIsConverting(true);
    try {
      await onSelectFile(meta.slotId, file);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Could not load this photo.');
    } finally {
      setIsConverting(false);
    }
  };

  return (
    <div
      className={`upload-card ${isDragging ? 'is-dragging' : ''} ${photo ? 'has-photo' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        void handleFile(e.dataTransfer.files?.[0]);
      }}
    >
      <div className="upload-card-header">
        <div className="upload-title-group">
          <span
            className="slot-pill"
            style={{ backgroundColor: `${meta.accentColor}1a`, color: meta.accentColor, borderColor: `${meta.accentColor}44` }}
          >
            Photo {meta.photoNumber} → {meta.frameName}
          </span>
          <label htmlFor={`file-${meta.slotId}`} className="upload-label">
            {meta.fieldLabel}
          </label>
          <p className="upload-hint">{meta.description}</p>
        </div>

        {photo && (
          <div className="upload-actions">
            <button
              type="button"
              className={`icon-btn ${showCropControls ? 'active' : ''}`}
              title="Adjust face framing & zoom"
              onClick={() => setShowCropControls((v) => !v)}
            >
              <SlidersHorizontal size={15} />
            </button>
            <button
              type="button"
              className="icon-btn danger"
              title="Remove photo"
              onClick={() => {
                setShowCropControls(false);
                onRemove(meta.slotId);
              }}
            >
              <Trash2 size={15} />
            </button>
          </div>
        )}
      </div>

      <input
        ref={inputRef}
        id={`file-${meta.slotId}`}
        type="file"
        accept="image/*,image/heic,image/heif,.heic,.heif"
        className="sr-only"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          e.target.value = '';
          void handleFile(picked);
        }}
      />

      {localError && <p className="upload-error">{localError}</p>}

      {!photo ? (
        <button
          type="button"
          className="dropzone-btn"
          disabled={isConverting}
          onClick={() => inputRef.current?.click()}
        >
          <ImagePlus size={20} style={{ color: meta.accentColor }} />
          <span>
            {isConverting
              ? 'Converting HEIC photo...'
              : `Click or drop image (JPG, PNG, HEIC) for ${meta.frameName}`}
          </span>
        </button>
      ) : (
        <div className="uploaded-preview-row">
          <img src={photo.dataUrl} alt={meta.fieldLabel} className="uploaded-thumb" />
          <div className="uploaded-meta">
            <span className="uploaded-filename" title={photo.fileName}>
              {photo.fileName}
            </span>
            <span className="uploaded-dims">
              {photo.naturalWidth} × {photo.naturalHeight} px · Auto cover-cropped
            </span>
          </div>
          <button
            type="button"
            className="replace-btn"
            disabled={isConverting}
            onClick={() => inputRef.current?.click()}
          >
            <Upload size={13} />
            {isConverting ? 'Converting...' : 'Replace'}
          </button>
        </div>
      )}

      {photo && showCropControls && (
        <div className="crop-controls">
          <div className="crop-slider-row">
            <span>Zoom ({photo.zoom.toFixed(2)}×)</span>
            <input
              type="range"
              min={1}
              max={2.5}
              step={0.05}
              value={photo.zoom}
              onChange={(e) => onUpdateCrop(meta.slotId, { zoom: Number(e.target.value) })}
            />
          </div>
          <div className="crop-slider-row">
            <span>Horizontal Pan</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={photo.focalX}
              onChange={(e) => onUpdateCrop(meta.slotId, { focalX: Number(e.target.value) })}
            />
          </div>
          <div className="crop-slider-row">
            <span>Vertical Pan (Face)</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={photo.focalY}
              onChange={(e) => onUpdateCrop(meta.slotId, { focalY: Number(e.target.value) })}
            />
          </div>
          <button
            type="button"
            className="reset-crop-btn"
            onClick={() => {
              const isPortrait = photo.naturalHeight > photo.naturalWidth * 1.05;
              onUpdateCrop(meta.slotId, {
                zoom: 1,
                focalX: 0.5,
                focalY: isPortrait ? 0.32 : 0.44,
              });
            }}
          >
            <RotateCcw size={12} />
            Reset Framing
          </button>
        </div>
      )}
    </div>
  );
}
