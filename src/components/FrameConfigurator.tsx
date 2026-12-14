import { RotateCcw, Settings2 } from 'lucide-react';
import { PHOTO_SLOTS } from '../config/posterTemplates';
import type { FrameConfig, PhotoSlotId, PosterTemplateConfig } from '../types/poster';

interface FrameConfiguratorProps {
  template: PosterTemplateConfig;
  showFrameGuides: boolean;
  onToggleGuides: (show: boolean) => void;
  onUpdateFrame: (slotId: PhotoSlotId, patch: Partial<FrameConfig>) => void;
  onResetTemplate: () => void;
}

const NUMERIC_FIELDS: ReadonlyArray<{ key: keyof FrameConfig; label: string; step: number }> = [
  { key: 'x', label: 'X', step: 1 },
  { key: 'y', label: 'Y', step: 1 },
  { key: 'width', label: 'Width', step: 1 },
  { key: 'height', label: 'Height', step: 1 },
  { key: 'rotationDeg', label: 'Angle (°)', step: 0.2 },
  { key: 'borderPx', label: 'Border', step: 1 },
  { key: 'zIndex', label: 'Z-Order', step: 1 },
];

export function FrameConfigurator({
  template,
  showFrameGuides,
  onToggleGuides,
  onUpdateFrame,
  onResetTemplate,
}: FrameConfiguratorProps) {
  return (
    <div className="config-panel">
      <div className="config-header">
        <div className="config-title">
          <Settings2 size={16} />
          <span>Frame Coordinates — {template.name}</span>
        </div>
        <div className="config-header-actions">
          <label className="guide-toggle">
            <input
              type="checkbox"
              checked={showFrameGuides}
              onChange={(e) => onToggleGuides(e.target.checked)}
            />
            <span>Show Guides</span>
          </label>
          <button type="button" className="reset-small-btn" onClick={onResetTemplate}>
            <RotateCcw size={13} />
            Reset {template.name}
          </button>
        </div>
      </div>

      <p className="config-note">
        Coordinates are stored independently for <strong>{template.name}</strong> ({template.canvasWidth}×
        {template.canvasHeight} base space). Photo 1→Centre, Photo 2→Right, Photo 3→Left never swap.
      </p>

      <div className="config-slots-grid">
        {PHOTO_SLOTS.map((meta) => {
          const frame = template.frames[meta.slotId];
          return (
            <div key={meta.slotId} className="config-slot-card">
              <div className="config-slot-title">
                <span className="dot" style={{ backgroundColor: meta.accentColor }} />
                <span>
                  Photo {meta.photoNumber} – {meta.frameName}
                </span>
              </div>
              <div className="config-inputs-grid">
                {NUMERIC_FIELDS.map(({ key, label, step }) => (
                  <label key={key} className="coord-field">
                    <span>{label}</span>
                    <input
                      type="number"
                      step={step}
                      value={Number(frame[key].toFixed(2))}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (!Number.isNaN(val)) {
                          onUpdateFrame(meta.slotId, { [key]: val });
                        }
                      }}
                    />
                  </label>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
