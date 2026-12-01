import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Mic, MicOff, Square, Volume2 } from 'lucide-react';
import DosaMascot from './DosaMascot';
import MarkdownRenderer from './MarkdownRenderer';

const VOICE_LANGUAGES = [
  { id: 'en-IN', label: 'English', speechCode: 'en-IN', note: 'Indian English' },
  { id: 'hi-IN', label: 'Hindi', speechCode: 'hi-IN', note: 'हिन्दी' },
  { id: 'hinglish', label: 'Hinglish', speechCode: 'en-IN', note: 'Hindi + English blend' },
  { id: 'mr-IN', label: 'Marathi', speechCode: 'mr-IN', note: 'मराठी' },
  { id: 'ta-IN', label: 'Tamil', speechCode: 'ta-IN', note: 'தமிழ்' },
  { id: 'te-IN', label: 'Telugu', speechCode: 'te-IN', note: 'తెలుగు' },
  { id: 'ml-IN', label: 'Malayalam', speechCode: 'ml-IN', note: 'മലയാളം' },
];

export default function VoiceStudio({ apiStatus, onEasterEgg }) {
  const [selectedLangId, setSelectedLangId] = useState('en-IN');
  const [voiceState, setVoiceState] = useState('idle'); // idle | listening | processing | speaking
  const [transcript, setTranscript] = useState('');
  const [reply, setReply] = useState('');
  const [error, setError] = useState(null);
  const [voices, setVoices] = useState([]);
  const [mode, setMode] = useState('adaptive');

  const recognitionRef = useRef(null);

  const selectedLang = useMemo(
    () => VOICE_LANGUAGES.find((l) => l.id === selectedLangId) || VOICE_LANGUAGES[0],
    [selectedLangId]
  );

  const hasRecognitionSupport =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  const hasSynthesisSupport =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  useEffect(() => {
    if (!hasSynthesisSupport) return undefined;

    const loadVoices = () => {
      setVoices(window.speechSynthesis.getVoices() || []);
    };
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
      window.speechSynthesis.cancel();
      if (recognitionRef.current) recognitionRef.current.stop();
    };
  }, [hasSynthesisSupport]);

  const matchingVoice = useMemo(() => {
    const prefix = selectedLang.speechCode.split('-')[0].toLowerCase();
    return (
      voices.find((v) => v.lang.toLowerCase() === selectedLang.speechCode.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(prefix)) ||
      null
    );
  }, [voices, selectedLang]);

  const speakText = (text) => {
    if (!hasSynthesisSupport || !text) {
      setVoiceState('idle');
      return;
    }

    window.speechSynthesis.cancel();
    const clean = text.replace(/```[\s\S]*?```/g, 'code snippet').replace(/[*#_`]/g, '');
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = selectedLang.speechCode;
    if (matchingVoice) utterance.voice = matchingVoice;

    utterance.onstart = () => setVoiceState('speaking');
    utterance.onend = () => setVoiceState('idle');
    utterance.onerror = () => setVoiceState('idle');

    setVoiceState('speaking');
    window.speechSynthesis.speak(utterance);
  };

  const sendVoiceQuery = async (spokenText) => {
    if (!spokenText.trim()) return;
    setVoiceState('processing');
    setError(null);

    try {
      const promptNote =
        selectedLang.id === 'en-IN'
          ? spokenText
          : `[Respond naturally in ${selectedLang.label} (${selectedLang.note}) if appropriate] ${spokenText}`;

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', content: promptNote }],
          mode,
          stream: false,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setVoiceState('idle');
        setError({
          message: data.error || `Request failed with status ${res.status}`,
          requiredEnvVar: data.requiredEnvVar,
          instructions: data.instructions,
        });
        return;
      }

      if (data.easterEgg && onEasterEgg) {
        onEasterEgg(data.easterEgg.title);
      }

      const text = data.response || '';
      setReply(text);
      speakText(text);
    } catch (err) {
      setVoiceState('idle');
      setError({ message: err.message || 'Voice request failed.' });
    }
  };

  const startListening = () => {
    if (!hasRecognitionSupport) {
      setError({
        message:
          'Browser SpeechRecognition API is unavailable here. Use a Chromium-based browser with microphone permission, or type in the AI Chat tab.',
      });
      return;
    }

    if (voiceState === 'listening' && recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }

    if (hasSynthesisSupport) window.speechSynthesis.cancel();
    setError(null);
    setTranscript('');

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SpeechRec();
    rec.lang = selectedLang.speechCode;
    rec.interimResults = true;
    rec.continuous = false;

    let finalTranscript = '';

    rec.onstart = () => setVoiceState('listening');
    rec.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const piece = event.results[i][0]?.transcript || '';
        if (event.results[i].isFinal) {
          finalTranscript += piece;
        } else {
          interim += piece;
        }
      }
      setTranscript((finalTranscript || interim).trim());
    };
    rec.onerror = (event) => {
      setVoiceState('idle');
      setError({
        message:
          event.error === 'not-allowed'
            ? 'Microphone permission was denied. Enable microphone access in browser settings.'
            : `Speech recognition error: ${event.error}`,
      });
    };
    rec.onend = () => {
      const captured = finalTranscript.trim();
      if (captured) {
        sendVoiceQuery(captured);
      } else {
        setVoiceState('idle');
      }
    };

    recognitionRef.current = rec;
    rec.start();
  };

  const stopPlayback = () => {
    if (hasSynthesisSupport) window.speechSynthesis.cancel();
    setVoiceState('idle');
  };

  const mascotMood =
    voiceState === 'listening'
      ? 'listening'
      : voiceState === 'processing'
      ? 'thinking'
      : voiceState === 'speaking'
      ? 'speaking'
      : error
      ? 'offended'
      : 'idle';

  const apiKeyMissing = apiStatus && apiStatus.hasApiKey === false;

  return (
    <div className="voice-page">
      <div className="section-intro-bar">
        <div className="section-intro-copy">
          <span className="eyebrow-tag">
            <Mic size={14} /> Multilingual Voice Studio
          </span>
          <h2>Voice Experience</h2>
          <p>
            Speak directly with DOSA AI using your browser’s Web Speech API across 7 supported
            language configurations.
          </p>
        </div>
        <DosaMascot mood={mascotMood} size={120} />
      </div>

      {apiKeyMissing && (
        <div className="config-banner" role="alert">
          <AlertTriangle size={18} />
          <div>
            <strong>Configuration Required:</strong> Speech-to-text runs locally in your browser,
            but AI responses require <code>ANTHROPIC_API_KEY</code> in <code>.env</code> or{' '}
            <code>server/.env</code>.
          </div>
        </div>
      )}

      <div className="voice-status-strip">
        <div className="capability-pill">
          <span className={`dot ${hasRecognitionSupport ? 'ok' : 'warn'}`} />
          <span>
            Speech Recognition:{' '}
            {hasRecognitionSupport ? 'Supported by Browser' : 'Unavailable in This Browser'}
          </span>
        </div>
        <div className="capability-pill">
          <span className={`dot ${hasSynthesisSupport ? 'ok' : 'warn'}`} />
          <span>
            Voice Playback ({selectedLang.label}):{' '}
            {!hasSynthesisSupport
              ? 'Unavailable'
              : matchingVoice
              ? `Ready (${matchingVoice.name})`
              : `No native ${selectedLang.speechCode} voice installed (browser default will be attempted)`}
          </span>
        </div>
      </div>

      <div className="voice-language-grid" role="radiogroup" aria-label="Voice Language">
        {VOICE_LANGUAGES.map((lang) => (
          <button
            key={lang.id}
            type="button"
            className={`voice-lang-card ${selectedLangId === lang.id ? 'active' : ''}`}
            onClick={() => setSelectedLangId(lang.id)}
          >
            <strong>{lang.label}</strong>
            <span>{lang.note}</span>
            <small>{lang.speechCode}</small>
          </button>
        ))}
      </div>

      <div className="voice-console-card">
        <div className="voice-state-indicator">
          <span className={`state-badge state-${voiceState}`}>
            {voiceState === 'idle' && 'Ready'}
            {voiceState === 'listening' && 'Listening...'}
            {voiceState === 'processing' && 'Processing Response...'}
            {voiceState === 'speaking' && 'Speaking...'}
          </span>

          <div className="mode-pill-group">
            {['pure', 'hybrid', 'adaptive'].map((m) => (
              <button
                key={m}
                type="button"
                className={`mode-btn ${mode === m ? 'active' : ''}`}
                onClick={() => setMode(m)}
              >
                {m.charAt(0).toUpperCase() + m.slice(1)}
              </button>
            ))}
          </div>
        </div>

        <div className="voice-controls-center">
          <button
            type="button"
            className={`voice-orb-btn ${voiceState === 'listening' ? 'listening' : ''}`}
            onClick={startListening}
            disabled={voiceState === 'processing' || !hasRecognitionSupport}
            aria-label={voiceState === 'listening' ? 'Stop listening' : 'Start microphone'}
          >
            {voiceState === 'listening' ? <MicOff size={30} /> : <Mic size={30} />}
          </button>
          <p className="voice-orb-caption">
            {!hasRecognitionSupport
              ? 'SpeechRecognition unavailable in this browser'
              : voiceState === 'listening'
              ? `Listening in ${selectedLang.label}... click to stop`
              : `Tap microphone to speak (${selectedLang.label})`}
          </p>

          {voiceState === 'speaking' && (
            <button type="button" className="btn-secondary" onClick={stopPlayback}>
              <Square size={14} />
              Stop Playback
            </button>
          )}
        </div>

        {transcript && (
          <div className="voice-transcript-box">
            <label>Heard Transcript</label>
            <p>{transcript}</p>
          </div>
        )}

        {reply && (
          <div className="voice-reply-box">
            <div className="voice-reply-header">
              <label>DOSA AI Response</label>
              {hasSynthesisSupport && (
                <button
                  type="button"
                  className="msg-action-btn"
                  onClick={() => speakText(reply)}
                >
                  <Volume2 size={14} /> Replay
                </button>
              )}
            </div>
            <MarkdownRenderer content={reply} />
          </div>
        )}

        {error && (
          <div className="chat-error-card" role="alert" style={{ marginTop: '1rem' }}>
            <AlertTriangle size={18} />
            <div>
              <div className="error-title">{error.message}</div>
              {error.requiredEnvVar && (
                <div className="error-detail">
                  Required variable: <code>{error.requiredEnvVar}</code>
                </div>
              )}
              {error.instructions && <div className="error-detail">{error.instructions}</div>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
