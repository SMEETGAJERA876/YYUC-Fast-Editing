import { useEffect, useState } from 'react';
import { CheckCircle2, FileImage, Lock, RotateCcw, Settings2, Sparkles, Type } from 'lucide-react';
import { FrameConfigurator } from './components/FrameConfigurator';
import { PhotoUploadCard } from './components/PhotoUploadCard';
import { PosterPreview } from './components/PosterPreview';
import { cloneTemplates, DEFAULT_TEMPLATES, PHOTO_SLOTS } from './config/posterTemplates';
import type {
  FrameConfig,
  PhotoSlotId,
  PhotoSlotMap,
  PosterTemplateConfig,
  PosterTextFields,
  TemplateId,
  UploadedPhoto,
} from './types/poster';
import { loadSamplePhoto, readPhotoFile } from './utils/imageLoader';

const STORAGE_KEY = 'yyuc_poster_templates_v3';

function loadSavedTemplates(): Record<TemplateId, PosterTemplateConfig> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return cloneTemplates();
    const parsed = JSON.parse(raw) as Partial<Record<TemplateId, Partial<PosterTemplateConfig>>>;
    const base = cloneTemplates();
    if (parsed.poster1?.frames) {
      base.poster1 = { ...base.poster1, frames: parsed.poster1.frames };
    }
    if (parsed.poster1?.quoteStyle) {
      base.poster1 = {
        ...base.poster1,
        quoteStyle: { ...base.poster1.quoteStyle, ...parsed.poster1.quoteStyle },
      };
    }
    if (parsed.poster2?.frames) {
      base.poster2 = { ...base.poster2, frames: parsed.poster2.frames };
    }
    if (parsed.poster2?.quoteStyle) {
      base.poster2 = {
        ...base.poster2,
        quoteStyle: { ...base.poster2.quoteStyle, ...parsed.poster2.quoteStyle },
      };
    }
    return base;
  } catch {
    return cloneTemplates();
  }
}

export function App() {
  const [activeTemplateId, setActiveTemplateId] = useState<TemplateId>('poster1');
  const [templates, setTemplates] = useState<Record<TemplateId, PosterTemplateConfig>>(loadSavedTemplates);
  const [sidebarTab, setSidebarTab] = useState<'editor' | 'coordinates'>('editor');
  const [showFrameGuides, setShowFrameGuides] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Strictly keyed by slotId so switching templates NEVER interchanges Photo 1, Photo 2, Photo 3
  const [photos, setPhotos] = useState<PhotoSlotMap>({
    centre: null,
    right: null,
    left: null,
  });

  const [studentName, setStudentName] = useState(DEFAULT_TEMPLATES.poster1.defaultStudentName);
  const [studentId, setStudentId] = useState(DEFAULT_TEMPLATES.poster1.defaultStudentId);
  const [quotesByTemplate, setQuotesByTemplate] = useState<
    Record<TemplateId, { quote: string; attribution: string }>
  >({
    poster1: {
      quote: DEFAULT_TEMPLATES.poster1.defaultQuote,
      attribution: DEFAULT_TEMPLATES.poster1.defaultAttribution,
    },
    poster2: {
      quote: DEFAULT_TEMPLATES.poster2.defaultQuote,
      attribution: DEFAULT_TEMPLATES.poster2.defaultAttribution,
    },
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(templates));
    } catch {
      // Ignore storage quota errors
    }
  }, [templates]);

  const activeTemplate = templates[activeTemplateId];
  const activeQuote = quotesByTemplate[activeTemplateId];
  const textFields: PosterTextFields = {
    quote: activeQuote.quote,
    attribution: activeQuote.attribution,
    studentName,
    studentId,
  };

  const handleSelectFile = async (slotId: PhotoSlotId, file: File) => {
    setErrorMsg(null);
    try {
      const uploaded = await readPhotoFile(file, slotId);
      setPhotos((prev) => ({ ...prev, [slotId]: uploaded }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load image.');
    }
  };

  const handleUpdateCrop = (
    slotId: PhotoSlotId,
    patch: Partial<Pick<UploadedPhoto, 'zoom' | 'focalX' | 'focalY'>>,
  ) => {
    setPhotos((prev) => {
      const current = prev[slotId];
      if (!current) return prev;
      return { ...prev, [slotId]: { ...current, ...patch } };
    });
  };

  const handleRemovePhoto = (slotId: PhotoSlotId) => {
    setPhotos((prev) => ({ ...prev, [slotId]: null }));
  };

  const handleLoadDemoPhotos = async () => {
    setErrorMsg(null);
    try {
      const [centre, right, left] = await Promise.all([
        loadSamplePhoto('/samples/photo1-centre.jpg', 'sample-photo1-centre.jpg', 'centre'),
        loadSamplePhoto('/samples/photo2-right.jpg', 'sample-photo2-right.jpg', 'right'),
        loadSamplePhoto('/samples/photo3-left.jpg', 'sample-photo3-left.jpg', 'left'),
      ]);
      setPhotos({ centre, right, left });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not load demo photos.');
    }
  };

  const handleUpdateFrame = (slotId: PhotoSlotId, patch: Partial<FrameConfig>) => {
    setTemplates((prev) => ({
      ...prev,
      [activeTemplateId]: {
        ...prev[activeTemplateId],
        frames: {
          ...prev[activeTemplateId].frames,
          [slotId]: {
            ...prev[activeTemplateId].frames[slotId],
            ...patch,
          },
        },
      },
    }));
  };

  const handleResetActiveTemplate = () => {
    setTemplates((prev) => ({
      ...prev,
      [activeTemplateId]: cloneTemplates()[activeTemplateId],
    }));
  };

  const handleUpdateQuoteStyle = (patch: Partial<PosterTemplateConfig['quoteStyle']>) => {
    setTemplates((prev) => ({
      ...prev,
      [activeTemplateId]: {
        ...prev[activeTemplateId],
        quoteStyle: {
          ...prev[activeTemplateId].quoteStyle,
          ...patch,
        },
      },
    }));
  };

  const defQuoteStyle = DEFAULT_TEMPLATES[activeTemplateId].quoteStyle;
  const isQuoteModified =
    activeQuote.quote !== activeTemplate.defaultQuote ||
    activeQuote.attribution !== activeTemplate.defaultAttribution ||
    activeTemplate.quoteStyle.x !== defQuoteStyle.x ||
    activeTemplate.quoteStyle.y !== defQuoteStyle.y ||
    activeTemplate.quoteStyle.fontSize !== defQuoteStyle.fontSize ||
    activeTemplate.quoteStyle.writerX !== defQuoteStyle.writerX ||
    activeTemplate.quoteStyle.writerY !== defQuoteStyle.writerY ||
    activeTemplate.quoteStyle.attributionFontSize !== defQuoteStyle.attributionFontSize;

  const uploadedCount = Object.values(photos).filter(Boolean).length;

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="brand-block">
          <div className="brand-badge">YYUC</div>
          <div>
            <h1>Yogi Yuvak Upwas College · Poster Automation</h1>
            <p>BAPS Swaminarayan Chhatralay, Vidyanagar · Strict 3-Frame Mapping</p>
          </div>
        </div>

        <div className="top-status">
          <span className="lock-pill">
            <Lock size={13} />
            Photo 1→Centre · Photo 2→Right · Photo 3→Left
          </span>
          <span className={`count-pill ${uploadedCount === 3 ? 'complete' : ''}`}>
            <CheckCircle2 size={14} />
            {uploadedCount}/3 Photos Uploaded
          </span>
        </div>
      </header>

      <main className="workspace-grid">
        <aside className="controls-panel">
          <div className="sidebar-tabs">
            <button
              type="button"
              className={`sidebar-tab ${sidebarTab === 'editor' ? 'active' : ''}`}
              onClick={() => setSidebarTab('editor')}
            >
              <FileImage size={15} />
              Photos & Details
            </button>
            <button
              type="button"
              className={`sidebar-tab ${sidebarTab === 'coordinates' ? 'active' : ''}`}
              onClick={() => setSidebarTab('coordinates')}
            >
              <Settings2 size={15} />
              Frame Coordinates
            </button>
          </div>

          {errorMsg && <div className="error-banner">{errorMsg}</div>}

          {sidebarTab === 'editor' ? (
            <div className="editor-stack">
              <div className="section-head">
                <div>
                  <h2>1. Upload Three Photographs</h2>
                  <p>Each field maps permanently to its designated frame in both Poster 1 &amp; Poster 2.</p>
                </div>
                <button type="button" className="demo-btn" onClick={handleLoadDemoPhotos}>
                  <Sparkles size={13} />
                  Load Demo
                </button>
              </div>

              <div className="upload-list">
                {PHOTO_SLOTS.map((meta) => (
                  <PhotoUploadCard
                    key={meta.slotId}
                    meta={meta}
                    photo={photos[meta.slotId]}
                    onSelectFile={handleSelectFile}
                    onUpdateCrop={handleUpdateCrop}
                    onRemove={handleRemovePhoto}
                  />
                ))}
              </div>

              <div className="section-head details-head">
                <div>
                  <h2>
                    <Type size={15} /> 2. Student &amp; Quote Details
                  </h2>
                  <p>Updates live in the preview for {activeTemplate.name}.</p>
                </div>
              </div>

              <div className="text-fields-card">
                <div className="two-col">
                  <label className="text-field">
                    <span>Student Name</span>
                    <input
                      type="text"
                      value={studentName}
                      placeholder="e.g. Rudra Prajapati"
                      onChange={(e) => setStudentName(e.target.value)}
                    />
                  </label>
                  <label className="text-field">
                    <span>Room / ID Number</span>
                    <input
                      type="text"
                      value={studentId}
                      placeholder="e.g. 561"
                      onChange={(e) => setStudentId(e.target.value)}
                    />
                  </label>
                </div>

                <div className="quote-editor-header">
                  <span className="quote-editor-title">Quote &amp; Writer ({activeTemplate.name})</span>
                  {isQuoteModified && (
                    <button
                      type="button"
                      className="reset-crop-btn"
                      onClick={() => {
                        setQuotesByTemplate((prev) => ({
                          ...prev,
                          [activeTemplateId]: {
                            quote: activeTemplate.defaultQuote,
                            attribution: activeTemplate.defaultAttribution,
                          },
                        }));
                        handleUpdateQuoteStyle({ ...DEFAULT_TEMPLATES[activeTemplateId].quoteStyle });
                      }}
                    >
                      <RotateCcw size={12} />
                      Reset Quote
                    </button>
                  )}
                </div>

                <label className="text-field">
                  <span>Quote Text</span>
                  <textarea
                    rows={2}
                    value={activeQuote.quote}
                    placeholder="Enter quote (supports Gujarati, Hindi, English)..."
                    onChange={(e) =>
                      setQuotesByTemplate((prev) => ({
                        ...prev,
                        [activeTemplateId]: {
                          ...prev[activeTemplateId],
                          quote: e.target.value,
                        },
                      }))
                    }
                  />
                </label>

                <div className="text-style-grid">
                  <label className="coord-field">
                    <span>Quote Size ({activeTemplate.quoteStyle.fontSize}px)</span>
                    <input
                      type="range"
                      min={12}
                      max={42}
                      step={1}
                      value={activeTemplate.quoteStyle.fontSize}
                      onChange={(e) => handleUpdateQuoteStyle({ fontSize: Number(e.target.value) })}
                    />
                  </label>
                  <label className="coord-field">
                    <span>Quote X</span>
                    <input
                      type="number"
                      min={0}
                      max={activeTemplate.canvasWidth}
                      value={Math.round(activeTemplate.quoteStyle.x)}
                      onChange={(e) => handleUpdateQuoteStyle({ x: Number(e.target.value) || 0 })}
                    />
                  </label>
                  <label className="coord-field">
                    <span>Quote Y</span>
                    <input
                      type="number"
                      min={0}
                      max={activeTemplate.canvasHeight}
                      value={Math.round(activeTemplate.quoteStyle.y)}
                      onChange={(e) => handleUpdateQuoteStyle({ y: Number(e.target.value) || 0 })}
                    />
                  </label>
                </div>

                <label className="text-field">
                  <span>Quote Writer / Reference</span>
                  <input
                    type="text"
                    value={activeQuote.attribution}
                    placeholder="e.g. ~ વચ. કારિ ૧૦"
                    onChange={(e) =>
                      setQuotesByTemplate((prev) => ({
                        ...prev,
                        [activeTemplateId]: {
                          ...prev[activeTemplateId],
                          attribution: e.target.value,
                        },
                      }))
                    }
                  />
                </label>

                <div className="text-style-grid">
                  <label className="coord-field">
                    <span>Writer Size ({activeTemplate.quoteStyle.attributionFontSize}px)</span>
                    <input
                      type="range"
                      min={9}
                      max={28}
                      step={1}
                      value={activeTemplate.quoteStyle.attributionFontSize}
                      onChange={(e) =>
                        handleUpdateQuoteStyle({ attributionFontSize: Number(e.target.value) })
                      }
                    />
                  </label>
                  <label className="coord-field">
                    <span>Writer X</span>
                    <input
                      type="number"
                      min={0}
                      max={activeTemplate.canvasWidth}
                      value={Math.round(activeTemplate.quoteStyle.writerX)}
                      onChange={(e) =>
                        handleUpdateQuoteStyle({ writerX: Number(e.target.value) || 0 })
                      }
                    />
                  </label>
                  <label className="coord-field">
                    <span>Writer Y</span>
                    <input
                      type="number"
                      min={0}
                      max={activeTemplate.canvasHeight}
                      value={Math.round(activeTemplate.quoteStyle.writerY)}
                      onChange={(e) =>
                        handleUpdateQuoteStyle({ writerY: Number(e.target.value) || 0 })
                      }
                    />
                  </label>
                </div>

                <p className="drag-tip">
                  Tip: Drag the Quote or Writer directly on the poster preview to move them anywhere.
                </p>
              </div>
            </div>
          ) : (
            <FrameConfigurator
              template={activeTemplate}
              showFrameGuides={showFrameGuides}
              onToggleGuides={setShowFrameGuides}
              onUpdateFrame={handleUpdateFrame}
              onResetTemplate={handleResetActiveTemplate}
            />
          )}
        </aside>

        <PosterPreview
          template={activeTemplate}
          activeTemplateId={activeTemplateId}
          onSelectTemplate={setActiveTemplateId}
          photos={photos}
          textFields={textFields}
          showFrameGuides={showFrameGuides}
          onToggleGuides={setShowFrameGuides}
          onUpdateQuoteStyle={handleUpdateQuoteStyle}
        />
      </main>
    </div>
  );
}

export default App;
