import React, { useEffect, useState } from 'react';
import { AlertTriangle, ExternalLink, Image as ImageIcon, RefreshCw, Search, X } from 'lucide-react';

const SUGGESTED_SEARCHES = [
  'Masala dosa',
  'Rava dosa',
  'Mysore masala dosa',
  'Neer dosa',
  'Set dosa',
  'Dosa chutney sambar',
];

export default function DosaGallery() {
  const [query, setQuery] = useState('masala dosa');
  const [activeQuery, setActiveQuery] = useState('masala dosa');
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [selectedImage, setSelectedImage] = useState(null);

  const fetchImages = async (searchTerm) => {
    const cleanTerm = searchTerm.trim();
    if (!cleanTerm) return;

    setLoading(true);
    setError(null);
    setActiveQuery(cleanTerm);

    try {
      const res = await fetch(
        `/api/search-images?q=${encodeURIComponent(cleanTerm)}&limit=9`
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Search failed with status ${res.status}`);
      }
      setImages(Array.isArray(data.images) ? data.images : []);
    } catch (err) {
      setError(err.message || 'Unable to fetch images from Wikimedia Commons.');
      setImages([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchImages('masala dosa');
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    fetchImages(query);
  };

  return (
    <div className="universe-page">
      <div className="section-intro-bar">
        <div className="section-intro-copy">
          <span className="eyebrow-tag">
            <ImageIcon size={14} /> Wikimedia Commons Archive
          </span>
          <h2>Dosa Universe — Real Photography</h2>
          <p>
            Search authentic, openly licensed dosa photographs directly from Wikimedia Commons
            with full photographer credits and licensing attribution.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="universe-search-form">
        <div className="search-input-wrap">
          <Search size={18} className="search-icon" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search real dosa photos (e.g., masala dosa, rava dosa, uttapam)..."
            aria-label="Search real dosa photographs"
          />
        </div>
        <button type="submit" className="btn-primary" disabled={loading || !query.trim()}>
          {loading ? 'Searching...' : 'Search'}
        </button>
      </form>

      <div className="quick-prompts" style={{ marginBottom: '2rem' }}>
        {SUGGESTED_SEARCHES.map((term) => (
          <button
            key={term}
            type="button"
            className={`quick-prompt-chip ${
              activeQuery.toLowerCase() === term.toLowerCase() ? 'active' : ''
            }`}
            onClick={() => {
              setQuery(term);
              fetchImages(term);
            }}
          >
            {term}
          </button>
        ))}
      </div>

      {loading && (
        <div className="image-grid" aria-busy="true">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="image-card skeleton-card">
              <div className="skeleton-thumb" />
              <div className="skeleton-line" />
              <div className="skeleton-line short" />
            </div>
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="universe-state-card" role="alert">
          <AlertTriangle size={28} color="#FF7A38" />
          <h3>Image Search Unavailable</h3>
          <p>{error}</p>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => fetchImages(activeQuery)}
          >
            <RefreshCw size={15} />
            Retry Search
          </button>
        </div>
      )}

      {!loading && !error && images.length === 0 && (
        <div className="universe-state-card">
          <ImageIcon size={28} color="#D4A853" />
          <h3>No Photographs Found</h3>
          <p>
            Wikimedia Commons returned no matching JPEG/PNG/WebP images for "{activeQuery}". Try
            a broader query like "masala dosa" or "dosa".
          </p>
        </div>
      )}

      {!loading && !error && images.length > 0 && (
        <div className="image-grid">
          {images.map((img) => (
            <article
              key={img.id}
              className="image-card"
              onClick={() => setSelectedImage(img)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && setSelectedImage(img)}
            >
              <div className="image-thumb-wrap">
                <img
                  src={img.thumbUrl || img.url}
                  alt={img.title}
                  loading="lazy"
                />
              </div>
              <div className="image-card-body">
                <h4>{img.title}</h4>
                <div className="image-attribution">
                  <span>Photographer: {img.photographer}</span>
                  <span>License: {img.license}</span>
                  <a
                    href={img.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="source-link"
                  >
                    Wikimedia Source <ExternalLink size={12} />
                  </a>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {selectedImage && (
        <div
          className="modal-backdrop"
          onClick={() => setSelectedImage(null)}
          role="dialog"
          aria-modal="true"
          aria-label={selectedImage.title}
        >
          <div className="lightbox-modal" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="modal-close-btn"
              onClick={() => setSelectedImage(null)}
              aria-label="Close image preview"
            >
              <X size={18} />
            </button>
            <img
              src={selectedImage.url}
              alt={selectedImage.title}
              className="lightbox-img"
            />
            <div className="lightbox-meta">
              <h3>{selectedImage.title}</h3>
              <p>
                <strong>Attribution:</strong> {selectedImage.photographer}
                {selectedImage.credit ? ` (${selectedImage.credit})` : ''}
              </p>
              <p>
                <strong>License:</strong> {selectedImage.license} • <strong>Source:</strong>{' '}
                {selectedImage.source || 'Wikimedia Commons'}
              </p>
              <a
                href={selectedImage.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary"
              >
                View Original on Wikimedia Commons <ExternalLink size={14} />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
