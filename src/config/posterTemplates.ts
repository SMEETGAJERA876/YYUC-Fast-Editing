import type { PhotoSlotId, PhotoSlotMeta, PosterTemplateConfig, TemplateId } from '../types/poster';

/**
 * Strict mapping between the 3 upload fields and the 3 poster frame slots.
 * Order is explicitly fixed: Photo 1 -> centre, Photo 2 -> right, Photo 3 -> left.
 */
export const PHOTO_SLOTS: readonly PhotoSlotMeta[] = [
  {
    slotId: 'centre',
    photoNumber: 1,
    fieldLabel: 'Upload Centre Photo (Photo 1)',
    frameName: 'Centre Frame',
    description: 'Always fits into the top centre-side frame.',
    accentColor: '#3b82f6',
  },
  {
    slotId: 'right',
    photoNumber: 2,
    fieldLabel: 'Upload Right-Side Photo (Photo 2)',
    frameName: 'Right Frame',
    description: 'Always fits into the bottom right-hand-side frame.',
    accentColor: '#10b981',
  },
  {
    slotId: 'left',
    photoNumber: 3,
    fieldLabel: 'Upload Left-Side Photo (Photo 3)',
    frameName: 'Left Frame',
    description: 'Always fits into the bottom left-hand-side frame.',
    accentColor: '#f59e0b',
  },
] as const;

export const SLOT_ORDER: readonly PhotoSlotId[] = ['centre', 'right', 'left'] as const;

export const DEFAULT_TEMPLATES: Record<TemplateId, PosterTemplateConfig> = {
  poster1: {
    id: 'poster1',
    name: 'Poster 1',
    subtitle: 'Right frame forward · Classic 2-line quote',
    canvasWidth: 576,
    canvasHeight: 1024,
    backgroundUrl: '/templates/poster1-bg.png',
    backgroundWithoutQuoteUrl: '/templates/poster-noquote-bg.png',
    hasBakedQuote: true,
    frames: {
      // Photo 1 – Centre Frame (upright, behind left & right frames)
      centre: {
        x: 146,
        y: 303,
        width: 283,
        height: 212,
        rotationDeg: 0,
        borderPx: 11,
        zIndex: 1,
      },
      // Photo 2 – Right Frame (tilted +6.52 deg, sits in front of both left & centre frames)
      right: {
        x: 270.4,
        y: 491.8,
        width: 283,
        height: 204,
        rotationDeg: 6.52,
        borderPx: 11,
        zIndex: 3,
      },
      // Photo 3 – Left Frame (tilted -9.35 deg, sits in front of centre, behind right)
      left: {
        x: 26.5,
        y: 494.0,
        width: 284,
        height: 202,
        rotationDeg: -9.35,
        borderPx: 11,
        zIndex: 2,
      },
    },
    defaultQuote: '“તપે કરી ને ભગવાન ને રાજી કરવા\nએજ સિદ્ધાંત છે. ”',
    defaultAttribution: '~ વચ. કારિ ૧૦',
    defaultStudentName: 'Rudra Prajapati',
    defaultStudentId: '561',
    quoteStyle: {
      x: 288,
      y: 727,
      maxWidth: 460,
      fontSize: 22,
      lineHeight: 37,
      writerX: 460,
      writerY: 799,
      attributionGap: 18,
      attributionFontSize: 13,
    },
    pillTextLayout: {
      centerX: 287.5,
      centerY: 886.5,
      maxWidth: 276,
      nameY: 868,
      idY: 906,
      nameFontSize: 26,
      idFontSize: 26,
    },
  },
  poster2: {
    id: 'poster2',
    name: 'Poster 2',
    subtitle: 'Left frame forward · Mantra quote layout',
    canvasWidth: 576,
    canvasHeight: 1024,
    backgroundUrl: '/templates/poster-noquote-bg.png',
    frames: {
      // Photo 1 – Centre Frame (slightly wider, sits in front of right frame, behind left frame)
      centre: {
        x: 135,
        y: 303,
        width: 294,
        height: 216,
        rotationDeg: 0,
        borderPx: 12,
        zIndex: 2,
      },
      // Photo 2 – Right Frame (tilted +7.16 deg, slightly lower, behind centre & left frames)
      right: {
        x: 268.3,
        y: 503.1,
        width: 286,
        height: 208,
        rotationDeg: 7.16,
        borderPx: 12,
        zIndex: 1,
      },
      // Photo 3 – Left Frame (tilted -7.18 deg, sits in front of both centre & right frames)
      left: {
        x: 28.4,
        y: 499.5,
        width: 291,
        height: 212,
        rotationDeg: -7.18,
        borderPx: 12,
        zIndex: 3,
      },
    },
    defaultQuote: '“ૐ તપઃ પ્રિયાય નમઃ ”',
    defaultAttribution: '',
    defaultStudentName: 'Keyur Patel',
    defaultStudentId: '52',
    quoteStyle: {
      x: 288,
      y: 774,
      maxWidth: 460,
      fontSize: 27,
      lineHeight: 35,
      writerX: 430,
      writerY: 814,
      attributionGap: 18,
      attributionFontSize: 13,
    },
    pillTextLayout: {
      centerX: 287.5,
      centerY: 886.5,
      maxWidth: 276,
      nameY: 868,
      idY: 906,
      nameFontSize: 26,
      idFontSize: 26,
    },
  },
};

export function cloneTemplates(
  source: Record<TemplateId, PosterTemplateConfig> = DEFAULT_TEMPLATES,
): Record<TemplateId, PosterTemplateConfig> {
  return JSON.parse(JSON.stringify(source)) as Record<TemplateId, PosterTemplateConfig>;
}
