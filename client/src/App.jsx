import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  ChevronDown,
  Globe,
  Menu,
  MessageSquare,
  Mic,
  Sparkles,
  X,
} from 'lucide-react';
import AmbientBackdrop from './components/AmbientBackdrop';
import DosaMascot from './components/DosaMascot';
import ChatInterface from './components/ChatInterface';
import DosaVision from './components/DosaVision';
import DosaGallery from './components/DosaGallery';
import VoiceStudio from './components/VoiceStudio';

const MODE_PREVIEWS = {
  pure: {
    label: 'Pure Dosa Mode',
    sampleQ: 'How does caching improve latency?',
    sampleA:
      'Think of a cast-iron tawa already seasoned at 210°C. Instead of re-grinding urad dal from scratch for every guest, your crispy golden batter is pre-fermented and waiting—turning a 12-hour wait into an instant 45-second ghee roast.',
  },
  hybrid: {
    label: 'Hybrid Mode',
    sampleQ: 'How does caching improve latency?',
    sampleA:
      'Caching stores frequently requested results in fast memory (RAM or edge nodes) so subsequent reads avoid expensive database round-trips. In culinary terms, it is the culinary wisdom of keeping hot coconut chutney in a bowl right beside the tawa.',
  },
  adaptive: {
    label: 'Adaptive Mode',
    sampleQ: 'How does caching improve latency?',
    sampleA:
      'Caching reduces latency by serving repeated lookups from low-latency memory (L1/Redis/CDN) rather than recomputing or querying disk storage—cutting p95 response times dramatically. (Bonus: works almost as well as pre-heating your tawa.)',
  },
};

export default function App() {
  const [view, setView] = useState('landing');
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [previewMode, setPreviewMode] = useState('adaptive');
  const [apiStatus, setApiStatus] = useState(null);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    fetch('/api/status')
      .then((res) => res.json())
      .then((data) => setApiStatus(data))
      .catch(() => setApiStatus({ status: 'offline', hasApiKey: false }));
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Scroll-triggered reveal animations via IntersectionObserver
  useEffect(() => {
    if (view !== 'landing') return undefined;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const nodes = document.querySelectorAll('.reveal-on-scroll');

    if (prefersReduced || !('IntersectionObserver' in window)) {
      nodes.forEach((n) => n.classList.add('is-visible'));
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14 }
    );

    nodes.forEach((n) => observer.observe(n));
    return () => observer.disconnect();
  }, [view]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3600);
  };

  const navigateTo = (nextView) => {
    setView(nextView);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  if (view !== 'landing') {
    return (
      <div className="app-root">
        <AmbientBackdrop />
        <div className="workspace-shell">
          <header className="top-nav">
            <div className="top-nav-left">
              <button
                type="button"
                onClick={() => navigateTo('landing')}
                className="nav-back"
              >
                <ArrowLeft size={16} />
                <span>Home</span>
              </button>
              <div className="brand-inline" onClick={() => navigateTo('landing')}>
                <span className="brand-dot" />
                <span>DOSA AI</span>
              </div>
            </div>

            <nav className="top-nav-tabs" aria-label="Workspace Sections">
              <button
                type="button"
                className={`tab-btn ${view === 'chat' ? 'active' : ''}`}
                onClick={() => navigateTo('chat')}
              >
                <MessageSquare size={15} />
                <span>AI Chat</span>
              </button>
              <button
                type="button"
                className={`tab-btn ${view === 'vision' ? 'active' : ''}`}
                onClick={() => navigateTo('vision')}
              >
                <Camera size={15} />
                <span>Dosa Vision</span>
              </button>
              <button
                type="button"
                className={`tab-btn ${view === 'universe' ? 'active' : ''}`}
                onClick={() => navigateTo('universe')}
              >
                <Globe size={15} />
                <span>Dosa Universe</span>
              </button>
              <button
                type="button"
                className={`tab-btn ${view === 'voice' ? 'active' : ''}`}
                onClick={() => navigateTo('voice')}
              >
                <Mic size={15} />
                <span>Voice</span>
              </button>
            </nav>
          </header>

          <main className="workspace-main">
            {view === 'chat' && (
              <ChatInterface apiStatus={apiStatus} onEasterEgg={showToast} />
            )}
            {view === 'vision' && <DosaVision apiStatus={apiStatus} />}
            {view === 'universe' && <DosaGallery />}
            {view === 'voice' && (
              <VoiceStudio apiStatus={apiStatus} onEasterEgg={showToast} />
            )}
          </main>

          {toast && (
            <div className="easter-egg-toast" role="status">
              <Sparkles size={15} />
              <span>{toast}</span>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="app-root landing-page">
      <AmbientBackdrop />

      {/* Atmospheric Sticky Navigation */}
      <header className={`app-header ${scrolled ? 'scrolled' : ''}`}>
        <div className="header-inner">
          <a
            href="#top"
            className="logo"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            <svg
              width="30"
              height="30"
              viewBox="0 0 64 64"
              fill="none"
              stroke="#D4A853"
              strokeWidth="2.4"
              aria-hidden="true"
            >
              <circle cx="32" cy="32" r="27" />
              <circle cx="32" cy="32" r="18" strokeDasharray="4 4" strokeOpacity="0.65" />
              <circle cx="32" cy="32" r="6" fill="#FF7A38" stroke="none" />
            </svg>
            <span>DOSA AI</span>
          </a>

          <nav className="desktop-nav" aria-label="Primary Navigation">
            <a href="#section-chat" className="nav-link">
              AI Chat
            </a>
            <a href="#section-vision" className="nav-link">
              Dosa Vision
            </a>
            <a href="#section-universe" className="nav-link">
              Dosa Universe
            </a>
            <a href="#section-voice" className="nav-link">
              Voice
            </a>
            <button
              type="button"
              className="btn-primary btn-sm"
              onClick={() => navigateTo('chat')}
            >
              Enter Chat
            </button>
          </nav>

          <button
            type="button"
            className="mobile-menu-toggle"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          >
            {mobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="mobile-nav-drawer">
            <a href="#section-chat" onClick={() => setMobileMenuOpen(false)}>
              AI Chat
            </a>
            <a href="#section-vision" onClick={() => setMobileMenuOpen(false)}>
              Dosa Vision
            </a>
            <a href="#section-universe" onClick={() => setMobileMenuOpen(false)}>
              Dosa Universe
            </a>
            <a href="#section-voice" onClick={() => setMobileMenuOpen(false)}>
              Voice Experience
            </a>
            <button
              type="button"
              className="btn-primary"
              onClick={() => navigateTo('chat')}
            >
              Enter Chat
            </button>
          </div>
        )}
      </header>

      {/* Cinematic Hero Section */}
      <section id="top" className="hero-section">
        <div className="hero-grid">
          <div className="hero-content">
            <div className="hero-eyebrow">
              <span className="brand-dot" />
              <span>Dosa Intelligence Authority</span>
            </div>
            <h1>
              Intelligence is temporary.
              <span className="hero-gold">Dosa is permanent.</span>
            </h1>
            <p className="hero-subtitle">
              An AI with answers to everything and an extremely questionable obsession with dosa.
            </p>
            <div className="hero-buttons">
              <button
                type="button"
                className="btn-primary btn-lg"
                onClick={() => navigateTo('chat')}
              >
                <span>Enter the Chat</span>
                <ArrowRight size={18} />
              </button>
              <a href="#section-chat" className="btn-secondary btn-lg">
                Explore the Universe
              </a>
            </div>
          </div>

          <div className="hero-mascot-stage">
            <div className="hero-mascot-pedestal" />
            <DosaMascot mood="idle" size={220} showBadge={false} />
          </div>
        </div>

        <a href="#section-chat" className="scroll-indicator" aria-label="Scroll to features">
          <span>Scroll to explore</span>
          <ChevronDown size={18} />
        </a>
      </section>

      {/* Section 1: AI Chat */}
      <section id="section-chat" className="feature-showcase reveal-on-scroll">
        <div className="showcase-grid">
          <div className="showcase-copy">
            <span className="eyebrow-tag">
              <MessageSquare size={14} /> Conversational Engine
            </span>
            <h2>Three Distinct Minds. One Unstoppable Obsession.</h2>
            <p>
              Switch seamlessly between Pure Dosa chaos, balanced Hybrid clarity, and context-aware
              Adaptive intelligence—complete with Markdown, syntax-styled code blocks, and live
              streaming.
            </p>
            <button
              type="button"
              className="btn-primary"
              onClick={() => navigateTo('chat')}
            >
              Launch AI Chat <ArrowRight size={16} />
            </button>
          </div>

          <div className="showcase-visual mode-preview-card">
            <div className="mode-preview-tabs">
              {Object.entries(MODE_PREVIEWS).map(([key, item]) => (
                <button
                  key={key}
                  type="button"
                  className={`mode-btn ${previewMode === key ? 'active' : ''}`}
                  onClick={() => setPreviewMode(key)}
                >
                  {item.label.replace(' Mode', '')}
                </button>
              ))}
            </div>
            <div className="preview-bubble user">{MODE_PREVIEWS[previewMode].sampleQ}</div>
            <div className="preview-bubble assistant">
              {MODE_PREVIEWS[previewMode].sampleA}
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Dosa Vision */}
      <section id="section-vision" className="feature-showcase alt reveal-on-scroll">
        <div className="showcase-grid">
          <div className="showcase-visual vision-preview-card">
            <div className="vision-scan-frame">
              <Camera size={34} color="#D4A853" />
              <span>Honest Culinary Inspection</span>
              <div className="vision-meter-demo">
                <div>
                  <small>Dosa Approval (Entertainment)</small>
                  <div className="score-bar-track">
                    <div className="score-bar-fill gold" style={{ width: '92%' }} />
                  </div>
                </div>
                <div>
                  <small>Food Betrayal Detector</small>
                  <div className="score-bar-track">
                    <div className="score-bar-fill orange" style={{ width: '8%' }} />
                  </div>
                </div>
              </div>
              <small className="vision-caption">
                Identifies visible components & accompaniments with explicit uncertainty notes.
              </small>
            </div>
          </div>

          <div className="showcase-copy">
            <span className="eyebrow-tag">
              <Camera size={14} /> Dosa Vision
            </span>
            <h2>Every Plate Audited Under Golden Scrutiny.</h2>
            <p>
              Drop any food photo to inspect visible ingredients, chutney & sambar presence, and
              playful Dosa Approval ratings—without pretending an AI can taste through pixels.
            </p>
            <button
              type="button"
              className="btn-primary"
              onClick={() => navigateTo('vision')}
            >
              Open Dosa Vision <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </section>

      {/* Section 3: Dosa Universe */}
      <section id="section-universe" className="feature-showcase reveal-on-scroll">
        <div className="showcase-grid">
          <div className="showcase-copy">
            <span className="eyebrow-tag">
              <Globe size={14} /> Dosa Universe
            </span>
            <h2>Real Photographs. Authentic Attribution.</h2>
            <p>
              Explore real dosa photography queried live from Wikimedia Commons with verified
              photographer credits, source links, and licensing metadata.
            </p>
            <button
              type="button"
              className="btn-primary"
              onClick={() => navigateTo('universe')}
            >
              Explore Dosa Universe <ArrowRight size={16} />
            </button>
          </div>

          <div className="showcase-visual universe-preview-card">
            <div className="universe-card-stack">
              <div className="stack-tile t1">
                <span>Wikimedia Commons</span>
                <strong>Live Query Engine</strong>
              </div>
              <div className="stack-tile t2">
                <span>Attribution First</span>
                <strong>Photographer & License Preserved</strong>
              </div>
              <div className="stack-tile t3">
                <span>Zero Fake Stock</span>
                <strong>Authentic Culinary Archive</strong>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Voice Experience */}
      <section id="section-voice" className="feature-showcase alt reveal-on-scroll">
        <div className="showcase-grid">
          <div className="showcase-visual voice-preview-card">
            <div className="voice-lang-pills">
              {['English', 'Hindi', 'Hinglish', 'Marathi', 'Tamil', 'Telugu', 'Malayalam'].map(
                (lang) => (
                  <span key={lang} className="voice-chip">
                    {lang}
                  </span>
                )
              )}
            </div>
            <div className="voice-wave-bar" aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
            </div>
            <small className="vision-caption">
              Built on browser Web Speech APIs with live capability checks.
            </small>
          </div>

          <div className="showcase-copy">
            <span className="eyebrow-tag">
              <Mic size={14} /> Voice Experience
            </span>
            <h2>Speak Across Seven Languages.</h2>
            <p>
              Talk directly to the mascot with clear listening, thinking, and playback states—with
              transparent reporting of your browser’s speech support.
            </p>
            <button
              type="button"
              className="btn-primary"
              onClick={() => navigateTo('voice')}
            >
              Launch Voice Studio <ArrowRight size={16} />
            </button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="app-footer">
        <div className="footer-inner">
          <div className="footer-brand">DOSA AI</div>
          <p>Designed & engineered by Mayuresh • Dosa Intelligence Authority</p>
          <p className="footer-whisper">Some secrets are only spoken directly to the tawa.</p>
        </div>
      </footer>
    </div>
  );
}
