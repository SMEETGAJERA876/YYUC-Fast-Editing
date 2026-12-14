export type TemplateId = 'poster1' | 'poster2';

export type PhotoSlotId = 'centre' | 'right' | 'left';

export interface FrameConfig {
  /** Top-left X of outer frame in template coordinates (before rotation around frame center) */
  x: number;
  /** Top-left Y of outer frame in template coordinates (before rotation around frame center) */
  y: number;
  /** Outer frame width (including white border) */
  width: number;
  /** Outer frame height (including white border) */
  height: number;
  /** Rotation angle in degrees around the frame center */
  rotationDeg: number;
  /** White border thickness in pixels */
  borderPx: number;
  /** Draw order (higher renders on top) */
  zIndex: number;
}

export interface PosterTemplateConfig {
  id: TemplateId;
  name: string;
  subtitle: string;
  canvasWidth: number;
  canvasHeight: number;
  backgroundUrl: string;
  backgroundWithoutQuoteUrl?: string;
  hasBakedQuote?: boolean;
  /**
   * Separate per-template frame coordinates.
   * Keyed strictly by PhotoSlotId ('centre' = Photo 1, 'right' = Photo 2, 'left' = Photo 3).
   */
  frames: Record<PhotoSlotId, FrameConfig>;
  defaultQuote: string;
  defaultAttribution: string;
  defaultStudentName: string;
  defaultStudentId: string;
  quoteStyle: {
    x: number;
    y: number;
    maxWidth: number;
    fontSize: number;
    lineHeight: number;
    writerX: number;
    writerY: number;
    attributionGap: number;
    attributionFontSize: number;
  };
  pillTextLayout: {
    centerX: number;
    centerY: number;
    maxWidth: number;
    nameY: number;
    idY: number;
    nameFontSize: number;
    idFontSize: number;
  };
}

export interface UploadedPhoto {
  slotId: PhotoSlotId;
  fileName: string;
  dataUrl: string;
  naturalWidth: number;
  naturalHeight: number;
  /** Cover zoom multiplier (>= 1) */
  zoom: number;
  /** Horizontal focal point [0..1] */
  focalX: number;
  /** Vertical focal point [0..1] */
  focalY: number;
}

export type PhotoSlotMap = Record<PhotoSlotId, UploadedPhoto | null>;

export interface PhotoSlotMeta {
  slotId: PhotoSlotId;
  photoNumber: 1 | 2 | 3;
  fieldLabel: string;
  frameName: string;
  description: string;
  accentColor: string;
}

export interface PosterTextFields {
  quote: string;
  attribution: string;
  studentName: string;
  studentId: string;
}
