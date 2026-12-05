import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { QUICK_FALLBACK_CHIPS } from '../lib/demoScript';
import { fileToOptimizedDataUrl } from '../lib/imageUpload';

interface FallbacksPanelProps {
  onAddPhrase: (phrase: string) => void;
  onAnalyzeScreenshot: (imageDataUrl: string) => Promise<void>;
  isAnalyzingImage: boolean;
  micUnavailable: boolean;
  mode?: 'listen' | 'message';
  focusOnMount?: boolean;
}

export function FallbacksPanel({
  onAddPhrase,
  onAnalyzeScreenshot,
  isAnalyzingImage,
  micUnavailable,
  mode = 'listen',
  focusOnMount = false,
}: FallbacksPanelProps) {
  const textareaId = useId();
  const fileId = useId();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [typedText, setTypedText] = useState('');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    if (focusOnMount) {
      textareaRef.current?.focus();
    }
  }, [focusOnMount]);

  const handleSubmitText = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const clean = typedText.trim();
    if (!clean) return;
    onAddPhrase(clean);
    setTypedText('');
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setUploadError(null);
    try {
      const dataUrl = await fileToOptimizedDataUrl(file);
      setImagePreview(dataUrl);
      await onAnalyzeScreenshot(dataUrl);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Could not analyze screenshot.',
      );
    }
  };

  const isMessageMode = mode === 'message';

  return (
    <section className="card" aria-labelledby="fallbacks-heading">
      <h2 id="fallbacks-heading" className="card-title">
        {isMessageMode
          ? 'Check a Message, Link, or Screenshot'
          : micUnavailable
            ? 'Type or Tap What the Caller Is Saying'
            : 'No Mic? Type, Tap Quick Chips, or Upload a Warrant'}
      </h2>

      {isMessageMode ? (
        <>
          <form onSubmit={handleSubmitText} className="manual-form">
            <label htmlFor={textareaId} className="field-label">
              Paste the SMS, WhatsApp message or link you received
            </label>
            <textarea
              ref={textareaRef}
              id={textareaId}
              className="field-textarea"
              rows={4}
              value={typedText}
              onChange={(e) => setTypedText(e.target.value)}
              placeholder="Paste message text or a suspicious link here..."
            />
            <button type="submit" className="btn btn-primary btn-check-it">
              Check it
            </button>
          </form>

          <div className="screenshot-box">
            <label htmlFor={fileId} className="btn btn-secondary upload-label">
              {isAnalyzingImage
                ? 'Checking screenshot with AI…'
                : 'Or upload a screenshot'}
            </label>
            <input
              id={fileId}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="visually-hidden"
              onChange={handleFileChange}
              disabled={isAnalyzingImage}
            />

            {uploadError ? (
              <p className="field-error" role="alert">
                {uploadError}
              </p>
            ) : null}

            {imagePreview ? (
              <div className="screenshot-preview-wrap">
                <img
                  src={imagePreview}
                  alt="Uploaded suspicious message or notice screenshot preview"
                  className="screenshot-preview"
                />
              </div>
            ) : null}
          </div>

          <div
            className="chips-grid message-chips-grid"
            role="group"
            aria-label="Common scam claims"
          >
            {QUICK_FALLBACK_CHIPS.map((chip) => (
              <button
                key={chip.label}
                type="button"
                className="btn btn-secondary chip-btn"
                onClick={() => onAddPhrase(chip.phrase)}
              >
                + {chip.label}
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <div
            className="chips-grid"
            role="group"
            aria-label="Common scam claims"
          >
            {QUICK_FALLBACK_CHIPS.map((chip) => (
              <button
                key={chip.label}
                type="button"
                className="btn btn-secondary chip-btn"
                onClick={() => onAddPhrase(chip.phrase)}
              >
                + {chip.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmitText} className="manual-form">
            <label htmlFor={textareaId} className="field-label">
              Paste a suspicious message, or type what the caller is saying
            </label>
            <textarea
              ref={textareaRef}
              id={textareaId}
              className="field-textarea"
              rows={3}
              value={typedText}
              onChange={(e) => setTypedText(e.target.value)}
              placeholder='e.g. "He says I am under digital arrest and must pay 50,000 for verification."'
            />
            <button type="submit" className="btn btn-primary">
              Check what they said
            </button>
          </form>

          <div className="screenshot-box">
            <p className="screenshot-title">
              Did they send a &ldquo;warrant&rdquo; or notice on WhatsApp?
            </p>
            <label htmlFor={fileId} className="btn btn-secondary upload-label">
              {isAnalyzingImage
                ? 'Checking screenshot with AI…'
                : 'Upload a screenshot (message, warrant or notice)'}
            </label>
            <input
              id={fileId}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="visually-hidden"
              onChange={handleFileChange}
              disabled={isAnalyzingImage}
            />

            {uploadError ? (
              <p className="field-error" role="alert">
                {uploadError}
              </p>
            ) : null}

            {imagePreview ? (
              <div className="screenshot-preview-wrap">
                <img
                  src={imagePreview}
                  alt="Uploaded caller notice screenshot preview"
                  className="screenshot-preview"
                />
              </div>
            ) : null}
          </div>
        </>
      )}
    </section>
  );
}
