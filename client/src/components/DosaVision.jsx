import React, { useState } from 'react';
import { AlertTriangle, Camera, Info, RotateCcw, Sparkles, Upload } from 'lucide-react';
import DosaMascot from './DosaMascot';

const MAX_FILE_SIZE = 5 * 1024 * 1024;

export default function DosaVision({ apiStatus }) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [mascotMood, setMascotMood] = useState('idle');

  const handleFile = (file) => {
    if (!file) return;

    if (!file.type || !file.type.startsWith('image/')) {
      setError({ message: 'Invalid file type. Please upload an image (JPEG, PNG, WebP, or GIF).' });
      setMascotMood('offended');
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError({ message: 'File size exceeds 5MB. Please choose a smaller food photograph.' });
      setMascotMood('offended');
      return;
    }

    setError(null);
    setAnalysis(null);
    setSelectedFile(file);
    setMascotMood('listening');

    const reader = new FileReader();
    reader.onload = (ev) => {
      setPreviewUrl(ev.target?.result || null);
    };
    reader.onerror = () => {
      setError({ message: 'Could not read the selected image file.' });
      setMascotMood('offended');
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyze = async () => {
    if (!selectedFile || loading) return;
    setLoading(true);
    setError(null);
    setMascotMood('thinking');

    try {
      const formData = new FormData();
      formData.append('image', selectedFile);

      const res = await fetch('/api/vision', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMascotMood('offended');
        setError({
          message: data.error || `Dosa Vision returned status ${res.status}`,
          requiredEnvVar: data.requiredEnvVar,
          instructions: data.instructions || data.details,
        });
        return;
      }

      setAnalysis(data);
      if (data.isDosa && (data.dosaApprovalScore || 0) >= 80) {
        setMascotMood('celebrating');
      } else if (data.isDosa) {
        setMascotMood('speaking');
      } else {
        setMascotMood('offended');
      }
    } catch (err) {
      setMascotMood('offended');
      setError({ message: err.message || 'Could not reach Dosa Vision service.' });
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setAnalysis(null);
    setError(null);
    setMascotMood('idle');
  };

  const apiKeyMissing = apiStatus && apiStatus.hasApiKey === false;

  return (
    <div className="vision-page">
      <div className="section-intro-bar">
        <div className="section-intro-copy">
          <span className="eyebrow-tag">
            <Camera size={14} /> Visual Inspection Engine
          </span>
          <h2>Dosa Vision</h2>
          <p>
            Upload a food photograph for visual identification, accompaniment detection, and
            playful Dosa Intelligence Authority entertainment scoring.
          </p>
        </div>
        <DosaMascot mood={mascotMood} size={115} />
      </div>

      {apiKeyMissing && (
        <div className="config-banner" role="alert">
          <AlertTriangle size={18} />
          <div>
            <strong>Configuration Required:</strong> Live Dosa Vision analysis requires{' '}
            <code>ANTHROPIC_API_KEY</code> in <code>.env</code> or <code>server/.env</code>.
          </div>
        </div>
      )}

      <div className="vision-grid">
        <div className="vision-upload-panel">
          <label
            htmlFor="dosa-vision-file-input"
            className={`file-picker ${isDragOver ? 'drag-over' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragOver(false);
              handleFile(e.dataTransfer.files?.[0]);
            }}
          >
            <input
              id="dosa-vision-file-input"
              type="file"
              accept="image/*"
              onChange={(e) => handleFile(e.target.files?.[0])}
              disabled={loading}
              className="file-input"
              aria-label="Upload food photograph"
            />
            <div className="file-label">
              <div className="upload-icon-circle">
                <Upload size={26} />
              </div>
              <strong>
                {selectedFile ? selectedFile.name : 'Drop a food photo here or click to browse'}
              </strong>
              <span>Supports JPEG, PNG, WebP, GIF • Max 5MB</span>
            </div>
          </label>

          {previewUrl && (
            <div className="image-preview">
              <img src={previewUrl} alt="Selected dish preview" />
            </div>
          )}

          {selectedFile && (
            <div className="upload-actions">
              <button
                type="button"
                onClick={handleAnalyze}
                disabled={loading}
                className="btn-primary"
                style={{ flex: 1 }}
              >
                <Sparkles size={16} />
                {loading ? 'Inspecting Plate...' : 'Inspect With Dosa Vision'}
              </button>
              <button
                type="button"
                onClick={handleReset}
                disabled={loading}
                className="btn-secondary"
              >
                <RotateCcw size={16} />
                Reset
              </button>
            </div>
          )}

          {error && (
            <div className="chat-error-card" role="alert" style={{ marginTop: '1.25rem' }}>
              <AlertTriangle size={18} />
              <div>
                <div className="error-title">{error.message}</div>
                {error.requiredEnvVar && (
                  <div className="error-detail">
                    Required variable: <code>{error.requiredEnvVar}</code>
                  </div>
                )}
                {error.instructions && (
                  <div className="error-detail">{error.instructions}</div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="vision-results-panel">
          {!analysis ? (
            <div className="vision-placeholder-card">
              <h3>Awaiting Culinary Evidence</h3>
              <p>
                Once analyzed, you will see visual dish identification, visible components,
                accompaniment checks, and lighthearted entertainment ratings.
              </p>
              <div className="honesty-note">
                <Info size={16} />
                <span>
                  Visual AI cannot taste food, verify hidden ingredients, or measure exact oil,
                  spice quantities, or calories from a photograph alone.
                </span>
              </div>
            </div>
          ) : (
            <div className="analysis-results">
              <div className="result-header">
                <span className={`verdict-pill ${analysis.isDosa ? 'dosa' : 'betrayal'}`}>
                  {analysis.isDosa ? 'Dosa Confirmed' : 'Non-Dosa Alert'}
                </span>
                <h3>{analysis.verdictTitle}</h3>
                <p className="detected-dish-line">
                  <strong>Likely Dish:</strong> {analysis.detectedDish}
                  {analysis.dosaVariety ? ` (${analysis.dosaVariety})` : ''}
                </p>
                {analysis.confidenceNote && (
                  <p className="confidence-note">{analysis.confidenceNote}</p>
                )}
              </div>

              <p className="vision-commentary">{analysis.dosaAiCommentary}</p>

              <div className="entertainment-scores">
                <div className="scores-heading">
                  <span>Entertainment Opinion Scores</span>
                  <small>{analysis.scoreDisclaimer}</small>
                </div>
                <div className="score-bars">
                  <div className="score-row">
                    <span>Dosa Approval Score</span>
                    <strong>{analysis.dosaApprovalScore}/100</strong>
                  </div>
                  <div className="score-bar-track">
                    <div
                      className="score-bar-fill gold"
                      style={{ width: `${Math.min(100, Math.max(0, analysis.dosaApprovalScore || 0))}%` }}
                    />
                  </div>

                  <div className="score-row">
                    <span>Taste Potential Score</span>
                    <strong>{analysis.tastePotentialScore}/100</strong>
                  </div>
                  <div className="score-bar-track">
                    <div
                      className="score-bar-fill green"
                      style={{ width: `${Math.min(100, Math.max(0, analysis.tastePotentialScore || 0))}%` }}
                    />
                  </div>

                  <div className="score-row">
                    <span>Food Betrayal Detector</span>
                    <strong>{analysis.foodBetrayalScore}/100</strong>
                  </div>
                  <div className="score-bar-track">
                    <div
                      className="score-bar-fill orange"
                      style={{ width: `${Math.min(100, Math.max(0, analysis.foodBetrayalScore || 0))}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="vision-details-grid">
                <div>
                  <h4>Visible Components</h4>
                  {analysis.visibleIngredients?.length > 0 ? (
                    <ul>
                      {analysis.visibleIngredients.map((item, i) => (
                        <li key={i}>{item}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="muted-sm">No distinct ingredients clearly visible.</p>
                  )}
                </div>

                <div>
                  <h4>Accompaniments</h4>
                  <ul>
                    <li>Coconut / Side Chutney: {analysis.hasChutney ? 'Visible' : 'Not clearly visible'}</li>
                    <li>Sambar: {analysis.hasSambar ? 'Visible' : 'Not clearly visible'}</li>
                    {analysis.accompaniments?.map((acc, i) => (
                      <li key={i}>{acc}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {analysis.upgradeSuggestions?.length > 0 && (
                <div className="vision-upgrades">
                  <h4>Serving Suggestions</h4>
                  <ul>
                    {analysis.upgradeSuggestions.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
              )}

              {analysis.uncertaintyNote && (
                <div className="honesty-note">
                  <Info size={16} />
                  <span>{analysis.uncertaintyNote}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
