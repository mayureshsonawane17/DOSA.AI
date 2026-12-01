import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Mic,
  MicOff,
  Pause,
  Phone,
  PhoneOff,
  Play,
  RotateCcw,
  Send,
  Settings2,
  Square,
  Trash2,
  Volume2,
  Zap,
} from 'lucide-react';
import DosaMascot from './DosaMascot';
import MarkdownRenderer from './MarkdownRenderer';
import {
  getVoiceProsody,
  prepareTextForSpeech,
  splitIntoSpeechChunks,
} from '../utils/speechUtils';

const VOICE_LANGUAGES = [
  { id: 'en-IN', label: 'English', speechCode: 'en-IN', note: 'Indian English' },
  { id: 'hi-IN', label: 'Hindi', speechCode: 'hi-IN', note: 'हिन्दी' },
  { id: 'hinglish', label: 'Hinglish', speechCode: 'en-IN', note: 'Hindi + English blend' },
  { id: 'mr-IN', label: 'Marathi', speechCode: 'mr-IN', note: 'मराठी' },
  { id: 'ta-IN', label: 'Tamil', speechCode: 'ta-IN', note: 'தமிழ்' },
  { id: 'te-IN', label: 'Telugu', speechCode: 'te-IN', note: 'తెలుగు' },
  { id: 'ml-IN', label: 'Malayalam', speechCode: 'ml-IN', note: 'മലയാളം' },
];

const STATE_LABELS = {
  idle: 'Ready',
  listening: 'Listening...',
  processing: 'Processing Speech...',
  thinking: 'Gemini Thinking...',
  speaking: 'DOSA AI Speaking...',
  interrupted: 'Interrupted — Switching to Mic',
  error: 'Attention Needed',
};

export default function VoiceStudio({ apiStatus, onEasterEgg }) {
  const [selectedLangId, setSelectedLangId] = useState('en-IN');
  const [mode, setMode] = useState('adaptive');
  const [voiceState, setVoiceState] = useState('idle'); // idle|listening|processing|thinking|speaking|interrupted|error
  const [conversationActive, setConversationActive] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [continuousMode, setContinuousMode] = useState(true);
  const [bargeInEnabled, setBargeInEnabled] = useState(true);
  const [speechRate, setSpeechRate] = useState(1.0);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState('auto');
  const [showSettings, setShowSettings] = useState(false);

  const [messages, setMessages] = useState([]);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [typedFallback, setTypedFallback] = useState('');
  const [error, setError] = useState(null);
  const [micActive, setMicActive] = useState(false);
  const [voices, setVoices] = useState([]);
  const [ttsEngineLabel, setTtsEngineLabel] = useState('Browser SpeechSynthesis');

  const canvasRef = useRef(null);
  const transcriptEndRef = useRef(null);

  // Refs for synchronous async callback consistency
  const voiceStateRef = useRef('idle');
  const conversationActiveRef = useRef(false);
  const isMutedRef = useRef(false);
  const continuousRef = useRef(true);
  const bargeInRef = useRef(true);
  const modeRef = useRef('adaptive');
  const speechSessionIdRef = useRef(0);
  const lastSubmittedRef = useRef({ text: '', ts: 0 });
  const recognitionRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const audioCtxRef = useRef(null);
  const analyserRef = useRef(null);
  const cloudAudioRef = useRef(null);
  const cloudAudioUrlRef = useRef(null);
  const messagesRef = useRef([]);
  const speakingPulseRef = useRef(0);

  useEffect(() => {
    voiceStateRef.current = voiceState;
  }, [voiceState]);
  useEffect(() => {
    conversationActiveRef.current = conversationActive;
  }, [conversationActive]);
  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);
  useEffect(() => {
    continuousRef.current = continuousMode;
  }, [continuousMode]);
  useEffect(() => {
    bargeInRef.current = bargeInEnabled;
  }, [bargeInEnabled]);
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);
  useEffect(() => {
    messagesRef.current = messages;
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, interimTranscript]);

  const selectedLang = useMemo(
    () => VOICE_LANGUAGES.find((l) => l.id === selectedLangId) || VOICE_LANGUAGES[0],
    [selectedLangId]
  );

  const hasRecognitionSupport =
    typeof window !== 'undefined' &&
    Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  const hasSynthesisSupport =
    typeof window !== 'undefined' && 'speechSynthesis' in window;
  const hasMediaDevices =
    typeof navigator !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia);

  // Load installed browser TTS voices
  useEffect(() => {
    if (!hasSynthesisSupport) return undefined;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices() || [];
      setVoices(list);
    };
    loadVoices();
    window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
    };
  }, [hasSynthesisSupport]);

  const matchingVoicesForLang = useMemo(() => {
    const prefix = selectedLang.speechCode.split('-')[0].toLowerCase();
    return voices.filter(
      (v) =>
        v.lang.toLowerCase() === selectedLang.speechCode.toLowerCase() ||
        v.lang.toLowerCase().startsWith(prefix)
    );
  }, [voices, selectedLang]);

  const activeBrowserVoice = useMemo(() => {
    if (selectedVoiceURI !== 'auto') {
      const exact = voices.find((v) => v.voiceURI === selectedVoiceURI);
      if (exact) return exact;
    }
    return (
      voices.find((v) => v.lang.toLowerCase() === selectedLang.speechCode.toLowerCase()) ||
      matchingVoicesForLang[0] ||
      null
    );
  }, [voices, selectedVoiceURI, selectedLang, matchingVoicesForLang]);

  const stopSpeechPlaybackOnly = useCallback(() => {
    speechSessionIdRef.current += 1;
    setIsPaused(false);
    if (hasSynthesisSupport) {
      window.speechSynthesis.cancel();
    }
    if (cloudAudioRef.current) {
      cloudAudioRef.current.pause();
      cloudAudioRef.current.src = '';
      cloudAudioRef.current = null;
    }
    if (cloudAudioUrlRef.current) {
      URL.revokeObjectURL(cloudAudioUrlRef.current);
      cloudAudioUrlRef.current = null;
    }
  }, [hasSynthesisSupport]);

  const releaseMicrophoneStream = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.onerror = null;
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      recognitionRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
      analyserRef.current = null;
    }
    setMicActive(false);
  }, []);

  // Full cleanup on unmount
  useEffect(() => {
    return () => {
      conversationActiveRef.current = false;
      stopSpeechPlaybackOnly();
      releaseMicrophoneStream();
    };
  }, [stopSpeechPlaybackOnly, releaseMicrophoneStream]);

  // Acquire mic stream for audio-reactive visualizer and barge-in monitoring
  const ensureMicAnalyser = useCallback(async () => {
    if (!hasMediaDevices) return null;
    if (mediaStreamRef.current && analyserRef.current) return analyserRef.current;

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });

    mediaStreamRef.current = stream;
    setMicActive(true);

    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      const ctx = new AudioContextClass();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.78;
      source.connect(analyser);
      audioCtxRef.current = ctx;
      analyserRef.current = analyser;
      return analyser;
    }
    return null;
  }, [hasMediaDevices]);

  // Forward declarations via refs so speaking -> listening -> processing cycle cleanly
  const startListeningTurnRef = useRef(null);

  const speakResponse = useCallback(
    async (rawText) => {
      const cleanText = prepareTextForSpeech(rawText);
      if (!cleanText) {
        setVoiceState('idle');
        return;
      }

      stopSpeechPlaybackOnly();
      const sessionId = speechSessionIdRef.current;
      const prosody = getVoiceProsody(modeRef.current, speechRate);
      setVoiceState('speaking');
      setIsPaused(false);

      const finishPlayback = () => {
        if (speechSessionIdRef.current !== sessionId) return;
        setIsPaused(false);
        if (
          conversationActiveRef.current &&
          continuousRef.current &&
          !isMutedRef.current &&
          hasRecognitionSupport
        ) {
          setTimeout(() => {
            if (
              speechSessionIdRef.current === sessionId &&
              conversationActiveRef.current &&
              !isMutedRef.current
            ) {
              startListeningTurnRef.current?.();
            }
          }, 280);
        } else {
          setVoiceState('idle');
        }
      };

      // Use Google Cloud TTS if configured on backend
      if (apiStatus?.hasCloudTts) {
        try {
          setTtsEngineLabel('Google Cloud Text-to-Speech');
          const res = await fetch('/api/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              text: cleanText,
              languageCode: selectedLang.speechCode,
              speakingRate: prosody.cloudRate,
              pitch: prosody.cloudPitch,
            }),
          });
          if (speechSessionIdRef.current !== sessionId) return;

          if (res.ok) {
            const data = await res.json();
            if (data.audioContent) {
              const binary = atob(data.audioContent);
              const bytes = new Uint8Array(binary.length);
              for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
              const blob = new Blob([bytes], { type: 'audio/mp3' });
              const url = URL.createObjectURL(blob);
              cloudAudioUrlRef.current = url;

              const audio = new Audio(url);
              cloudAudioRef.current = audio;
              audio.onended = finishPlayback;
              audio.onerror = () => {
                setError({ message: 'Cloud TTS audio playback failed.' });
                setVoiceState('error');
              };
              await audio.play();
              return;
            }
          }
        } catch {
          // Fall back cleanly to browser SpeechSynthesis below
        }
      }

      if (!hasSynthesisSupport) {
        setError({
          message:
            'This browser does not support SpeechSynthesis audio playback. Read the text response below.',
        });
        setVoiceState('error');
        return;
      }

      setTtsEngineLabel(
        activeBrowserVoice
          ? `Browser SpeechSynthesis (${activeBrowserVoice.name})`
          : 'Browser SpeechSynthesis (Default Voice)'
      );

      const chunks = splitIntoSpeechChunks(cleanText, 175);
      if (chunks.length === 0) {
        finishPlayback();
        return;
      }

      let chunkIdx = 0;
      const speakNextChunk = () => {
        if (speechSessionIdRef.current !== sessionId) return;
        if (chunkIdx >= chunks.length) {
          finishPlayback();
          return;
        }

        const utterance = new SpeechSynthesisUtterance(chunks[chunkIdx]);
        utterance.lang = selectedLang.speechCode;
        if (activeBrowserVoice) utterance.voice = activeBrowserVoice;
        utterance.rate = prosody.rate;
        utterance.pitch = prosody.pitch;

        utterance.onboundary = () => {
          speakingPulseRef.current = 1.0;
        };
        utterance.onend = () => {
          if (speechSessionIdRef.current !== sessionId) return;
          chunkIdx += 1;
          speakNextChunk();
        };
        utterance.onerror = (ev) => {
          if (speechSessionIdRef.current !== sessionId) return;
          if (ev.error === 'interrupted' || ev.error === 'canceled') return;
          setError({ message: `Audio playback error: ${ev.error}` });
          setVoiceState('error');
        };

        window.speechSynthesis.speak(utterance);
      };

      speakNextChunk();
    },
    [
      apiStatus,
      activeBrowserVoice,
      hasRecognitionSupport,
      hasSynthesisSupport,
      selectedLang.speechCode,
      speechRate,
      stopSpeechPlaybackOnly,
    ]
  );

  const sendTurnToGemini = useCallback(
    async (spokenText) => {
      const trimmed = spokenText.trim();
      if (!trimmed) {
        setVoiceState('idle');
        return;
      }

      const now = Date.now();
      if (
        lastSubmittedRef.current.text === trimmed &&
        now - lastSubmittedRef.current.ts < 1500
      ) {
        return;
      }
      lastSubmittedRef.current = { text: trimmed, ts: now };

      setVoiceState('thinking');
      setError(null);
      setInterimTranscript('');

      const userMsg = {
        id: `v_u_${now}`,
        role: 'user',
        content: trimmed,
      };
      const nextHistory = [...messagesRef.current, userMsg];
      setMessages(nextHistory);

      try {
        const apiMessages = nextHistory.map((m, idx) => {
          if (idx === nextHistory.length - 1 && selectedLang.id !== 'en-IN') {
            return {
              role: m.role,
              content: `[User spoke in ${selectedLang.label} (${selectedLang.note}). Reply naturally in ${selectedLang.label} when appropriate.] ${m.content}`,
            };
          }
          return { role: m.role, content: m.content };
        });

        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: apiMessages,
            mode: modeRef.current,
            stream: false,
            voiceMode: true,
          }),
        });

        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setVoiceState('error');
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

        const assistantText = data.response || '';
        const assistantMsg = {
          id: `v_a_${Date.now()}`,
          role: 'assistant',
          content: assistantText,
          easterEgg: data.easterEgg,
        };
        setMessages((prev) => [...prev, assistantMsg]);

        await speakResponse(assistantText);
      } catch (err) {
        setVoiceState('error');
        setError({ message: err.message || 'Could not reach DOSA AI chat server.' });
      }
    },
    [onEasterEgg, selectedLang, speakResponse]
  );

  const startListeningTurn = useCallback(async () => {
    if (!hasRecognitionSupport) {
      setError({
        message:
          'Speech recognition is unavailable in this browser. Use Chrome or Edge for microphone speech, or use the text input below to hear DOSA AI talk back.',
      });
      setVoiceState('error');
      return;
    }

    if (isMutedRef.current) {
      setVoiceState('idle');
      return;
    }

    stopSpeechPlaybackOnly();
    setError(null);
    setInterimTranscript('');

    try {
      await ensureMicAnalyser();
    } catch (permErr) {
      const denied =
        permErr?.name === 'NotAllowedError' || permErr?.name === 'PermissionDeniedError';
      setConversationActive(false);
      setVoiceState('error');
      setError({
        message: denied
          ? 'Microphone permission was denied. Allow microphone access in your browser site settings and try again.'
          : permErr?.name === 'NotFoundError'
          ? 'No microphone was detected on this device.'
          : `Could not access microphone: ${permErr?.message || 'Unknown error'}`,
      });
      return;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // Ignore
      }
    }

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SpeechRec();
    rec.lang = selectedLang.speechCode;
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;

    let finalText = '';
    let hasHandledEnd = false;

    rec.onstart = () => {
      setVoiceState('listening');
    };

    rec.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const piece = event.results[i][0]?.transcript || '';
        if (event.results[i].isFinal) {
          finalText += ` ${piece}`;
        } else {
          interim += piece;
        }
      }
      setInterimTranscript((finalText || interim).trim());
    };

    rec.onerror = (event) => {
      if (event.error === 'aborted') return;
      if (event.error === 'no-speech') {
        setInterimTranscript('');
        if (conversationActiveRef.current && continuousRef.current && !isMutedRef.current) {
          // Gently restart listening on silence when in an active conversation
          setVoiceState('idle');
        } else {
          setVoiceState('idle');
        }
        return;
      }

      hasHandledEnd = true;
      setVoiceState('error');
      setError({
        message:
          event.error === 'not-allowed'
            ? 'Microphone access blocked by browser. Enable microphone permissions to speak.'
            : `Speech recognition error: ${event.error}`,
      });
    };

    rec.onend = () => {
      if (hasHandledEnd) return;
      hasHandledEnd = true;

      const captured = finalText.trim();
      if (captured) {
        setVoiceState('processing');
        sendTurnToGemini(captured);
      } else if (conversationActiveRef.current && continuousRef.current && !isMutedRef.current) {
        // Re-listen cleanly if user didn't speak yet while conversation is active
        setTimeout(() => {
          if (
            conversationActiveRef.current &&
            !isMutedRef.current &&
            voiceStateRef.current !== 'thinking' &&
            voiceStateRef.current !== 'speaking'
          ) {
            startListeningTurnRef.current?.();
          }
        }, 300);
      } else {
        setVoiceState('idle');
      }
    };

    recognitionRef.current = rec;
    try {
      rec.start();
    } catch (startErr) {
      setVoiceState('error');
      setError({ message: `Could not start speech recognition: ${startErr.message}` });
    }
  }, [
    ensureMicAnalyser,
    hasRecognitionSupport,
    selectedLang.speechCode,
    sendTurnToGemini,
    stopSpeechPlaybackOnly,
  ]);

  useEffect(() => {
    startListeningTurnRef.current = startListeningTurn;
  }, [startListeningTurn]);

  const interruptAndListen = useCallback(() => {
    stopSpeechPlaybackOnly();
    setVoiceState('interrupted');
    setTimeout(() => {
      if (!isMutedRef.current) {
        startListeningTurnRef.current?.();
      } else {
        setVoiceState('idle');
      }
    }, 260);
  }, [stopSpeechPlaybackOnly]);

  // Audio-reactive visualizer + RMS Barge-In detection loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let animId = null;
    let loudFrames = 0;
    const freqData = new Uint8Array(32);

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const barCount = 24;
      const barWidth = Math.max(4, Math.floor((w - (barCount - 1) * 4) / barCount));
      const state = voiceStateRef.current;

      if (analyserRef.current && micActive && !isMutedRef.current) {
        analyserRef.current.getByteFrequencyData(freqData);
      } else {
        freqData.fill(0);
      }

      // Detect sustained user speech during DOSA AI playback for auto barge-in
      if (
        state === 'speaking' &&
        bargeInRef.current &&
        analyserRef.current &&
        micActive &&
        !isMutedRef.current
      ) {
        let energySum = 0;
        for (let i = 2; i < 18; i += 1) {
          energySum += freqData[i];
        }
        const avgEnergy = energySum / 16 / 255;
        if (avgEnergy > 0.34) {
          loudFrames += 1;
          if (loudFrames >= 7) {
            loudFrames = 0;
            interruptAndListen();
          }
        } else {
          loudFrames = Math.max(0, loudFrames - 1);
        }
      } else {
        loudFrames = 0;
      }

      speakingPulseRef.current *= 0.88;

      for (let i = 0; i < barCount; i += 1) {
        let level = 0.08;
        if (state === 'listening' && analyserRef.current) {
          const bin = freqData[i % 16] / 255;
          level = Math.max(0.1, bin);
        } else if (state === 'speaking') {
          const wave = Math.abs(Math.sin(Date.now() * 0.009 + i * 0.55));
          level = 0.22 + wave * (0.45 + speakingPulseRef.current * 0.3);
        } else if (state === 'thinking' || state === 'processing') {
          level = 0.15 + 0.14 * Math.sin(Date.now() * 0.006 + i * 0.4);
        }

        const barH = Math.max(4, Math.min(h - 6, level * (h - 6)));
        const x = i * (barWidth + 4);
        const y = (h - barH) / 2;

        ctx.fillStyle =
          state === 'listening' || state === 'interrupted'
            ? '#FF7A38'
            : state === 'speaking'
            ? '#ECC572'
            : 'rgba(212, 168, 83, 0.45)';
        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barH, 3);
        ctx.fill();
      }

      animId = requestAnimationFrame(draw);
    };

    animId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animId);
  }, [interruptAndListen, micActive]);

  const handleStartConversation = async () => {
    setConversationActive(true);
    conversationActiveRef.current = true;
    setIsMuted(false);
    isMutedRef.current = false;
    await startListeningTurn();
  };

  const handleEndConversation = () => {
    setConversationActive(false);
    conversationActiveRef.current = false;
    stopSpeechPlaybackOnly();
    releaseMicrophoneStream();
    setInterimTranscript('');
    setVoiceState('idle');
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    isMutedRef.current = nextMuted;
    if (nextMuted) {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onend = null;
          recognitionRef.current.stop();
        } catch {
          // Ignore
        }
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getAudioTracks().forEach((t) => {
          t.enabled = false;
        });
      }
      if (voiceState === 'listening') setVoiceState('idle');
    } else {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getAudioTracks().forEach((t) => {
          t.enabled = true;
        });
      }
      if (conversationActive && voiceState === 'idle') {
        startListeningTurn();
      }
    }
  };

  const handlePauseResume = () => {
    if (voiceState !== 'speaking') return;
    if (cloudAudioRef.current) {
      if (isPaused) {
        cloudAudioRef.current.play().catch(() => {});
        setIsPaused(false);
      } else {
        cloudAudioRef.current.pause();
        setIsPaused(true);
      }
      return;
    }
    if (hasSynthesisSupport) {
      if (isPaused) {
        window.speechSynthesis.resume();
        setIsPaused(false);
      } else {
        window.speechSynthesis.pause();
        setIsPaused(true);
      }
    }
  };

  const handleStopSpeaking = () => {
    stopSpeechPlaybackOnly();
    setVoiceState('idle');
  };

  const lastAssistantMessage = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === 'assistant') return messages[i];
    }
    return null;
  }, [messages]);

  const handleReplay = () => {
    if (lastAssistantMessage) {
      speakResponse(lastAssistantMessage.content);
    }
  };

  const handleClearConversation = () => {
    stopSpeechPlaybackOnly();
    setMessages([]);
    setInterimTranscript('');
    setError(null);
    if (!conversationActive) setVoiceState('idle');
  };

  const handleFallbackSend = (e) => {
    e.preventDefault();
    if (!typedFallback.trim() || voiceState === 'thinking') return;
    const text = typedFallback.trim();
    setTypedFallback('');
    sendTurnToGemini(text);
  };

  const mascotMood =
    voiceState === 'listening'
      ? 'listening'
      : voiceState === 'processing'
      ? 'processing'
      : voiceState === 'thinking'
      ? 'thinking'
      : voiceState === 'speaking'
      ? 'speaking'
      : voiceState === 'interrupted'
      ? 'interrupted'
      : voiceState === 'error'
      ? 'offended'
      : 'idle';

  const apiKeyMissing = apiStatus && apiStatus.hasApiKey === false;

  return (
    <div className="voice-page">
      <div className="section-intro-bar">
        <div className="section-intro-copy">
          <span className="eyebrow-tag">
            <Mic size={14} /> Two-Way Voice Conversation Studio
          </span>
          <h2>Speak With DOSA AI</h2>
          <p>
            Natural, stateful voice conversations powered by Google Gemini and live synthesized
            speech output—interrupt anytime, switch languages, and stay in control of your mic.
          </p>
        </div>
        <div className="voice-header-badges">
          {micActive && !isMuted && (
            <span className="mic-live-badge" role="status">
              <span className="live-dot" /> MIC ACTIVE
            </span>
          )}
          <button
            type="button"
            className="toolbar-btn"
            onClick={() => setShowSettings((prev) => !prev)}
            aria-expanded={showSettings}
          >
            <Settings2 size={15} />
            <span>Voice Settings</span>
          </button>
        </div>
      </div>

      {apiKeyMissing && (
        <div className="config-banner" role="alert">
          <AlertTriangle size={18} />
          <div>
            <strong>Configuration Required:</strong> Live Gemini responses require{' '}
            <code>GEMINI_API_KEY</code> in <code>.env</code> or <code>server/.env</code>.
            Audio playback and microphone checks remain testable locally.
          </div>
        </div>
      )}

      {/* Honest Engine Capabilities Strip */}
      <div className="voice-status-strip">
        <div className="capability-pill">
          <span className={`dot ${hasRecognitionSupport ? 'ok' : 'warn'}`} />
          <span>
            Speech Recognition:{' '}
            {hasRecognitionSupport ? 'Supported (Web Speech API)' : 'Unsupported in This Browser'}
          </span>
        </div>
        <div className="capability-pill">
          <span className={`dot ${apiStatus?.hasCloudTts || hasSynthesisSupport ? 'ok' : 'warn'}`} />
          <span>
            TTS Engine: {apiStatus?.hasCloudTts ? 'Google Cloud TTS (Neural)' : ttsEngineLabel}
          </span>
        </div>
        <div className="capability-pill">
          <span
            className={`dot ${
              apiStatus?.hasCloudTts || matchingVoicesForLang.length > 0 ? 'ok' : 'warn'
            }`}
          />
          <span>
            {selectedLang.label} Voice:{' '}
            {apiStatus?.hasCloudTts
              ? 'Supported via Cloud TTS'
              : matchingVoicesForLang.length > 0
              ? `${matchingVoicesForLang.length} browser voice(s) detected`
              : `No native ${selectedLang.speechCode} voice installed on this OS`}
          </span>
        </div>
      </div>

      {/* Language Selector */}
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

      {/* Expandable Voice Settings */}
      {showSettings && (
        <div className="voice-settings-panel">
          <div className="settings-row">
            <label htmlFor="voice-select">Browser Voice ({selectedLang.label})</label>
            <select
              id="voice-select"
              value={selectedVoiceURI}
              onChange={(e) => setSelectedVoiceURI(e.target.value)}
            >
              <option value="auto">
                Auto ({activeBrowserVoice ? activeBrowserVoice.name : 'System Default'})
              </option>
              {voices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>
                  {v.name} ({v.lang})
                </option>
              ))}
            </select>
          </div>

          <div className="settings-row">
            <label htmlFor="voice-rate">Speech Rate ({speechRate.toFixed(2)}x)</label>
            <input
              id="voice-rate"
              type="range"
              min="0.8"
              max="1.3"
              step="0.05"
              value={speechRate}
              onChange={(e) => setSpeechRate(parseFloat(e.target.value))}
            />
          </div>

          <div className="settings-toggles">
            <label className="toggle-item">
              <input
                type="checkbox"
                checked={continuousMode}
                onChange={(e) => setContinuousMode(e.target.checked)}
              />
              <span>Continuous Two-Way Turn Taking</span>
            </label>

            <label className="toggle-item">
              <input
                type="checkbox"
                checked={bargeInEnabled}
                onChange={(e) => setBargeInEnabled(e.target.checked)}
              />
              <span>
                Voice Barge-In (Auto-interrupt on sustained speech; manual Interrupt button is
                always active on all browsers)
              </span>
            </label>
          </div>
        </div>
      )}

      {/* Main Voice Studio Console */}
      <div className="voice-studio-grid">
        <div className="voice-console-card">
          <div className="voice-state-indicator">
            <span className={`state-badge state-${voiceState}`}>
              {STATE_LABELS[voiceState] || 'Ready'}
            </span>

            <div className="mode-pill-group" role="group" aria-label="Voice Personality Mode">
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

          <div className="voice-stage">
            <DosaMascot mood={mascotMood} size={155} />
            <canvas
              ref={canvasRef}
              width={280}
              height={48}
              className="voice-visualizer-canvas"
              aria-hidden="true"
            />
            {interimTranscript && (
              <div className="interim-live-caption">"{interimTranscript}"</div>
            )}
          </div>

          {/* Primary Conversation Controls */}
          <div className="voice-primary-actions">
            {!conversationActive ? (
              <button
                type="button"
                className="btn-primary"
                onClick={handleStartConversation}
                disabled={!hasRecognitionSupport || voiceState === 'thinking'}
              >
                <Phone size={16} />
                <span>Start Conversation</span>
              </button>
            ) : (
              <button
                type="button"
                className="btn-secondary danger-outline"
                onClick={handleEndConversation}
              >
                <PhoneOff size={16} />
                <span>End Conversation</span>
              </button>
            )}

            <button
              type="button"
              className={`btn-secondary ${isMuted ? 'muted-active' : ''}`}
              onClick={handleToggleMute}
              disabled={!conversationActive && !micActive}
            >
              {isMuted ? <MicOff size={16} /> : <Mic size={16} />}
              <span>{isMuted ? 'Unmute Mic' : 'Mute Mic'}</span>
            </button>

            {voiceState === 'speaking' && (
              <>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={interruptAndListen}
                  disabled={!hasRecognitionSupport}
                >
                  <Zap size={16} />
                  <span>Interrupt & Speak</span>
                </button>
                <button type="button" className="btn-secondary" onClick={handlePauseResume}>
                  {isPaused ? <Play size={16} /> : <Pause size={16} />}
                  <span>{isPaused ? 'Resume' : 'Pause'}</span>
                </button>
                <button type="button" className="btn-secondary" onClick={handleStopSpeaking}>
                  <Square size={15} />
                  <span>Stop Speaking</span>
                </button>
              </>
            )}

            {lastAssistantMessage && voiceState !== 'speaking' && (
              <button type="button" className="btn-secondary" onClick={handleReplay}>
                <Volume2 size={16} />
                <span>Replay Response</span>
              </button>
            )}
          </div>

          {!hasRecognitionSupport && (
            <p className="unsupported-note">
              Your browser does not expose the Web SpeechRecognition API. Use the text box beside
              the transcript to talk with DOSA AI and still hear synthesized spoken replies.
            </p>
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
                {error.instructions && (
                  <div className="error-detail">{error.instructions}</div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Live Transcript & Fallback Input Panel */}
        <div className="voice-transcript-panel">
          <div className="transcript-panel-header">
            <h3>Conversation Transcript</h3>
            {messages.length > 0 && (
              <button
                type="button"
                className="msg-action-btn"
                onClick={handleClearConversation}
              >
                <Trash2 size={13} />
                <span>Clear</span>
              </button>
            )}
          </div>

          <div className="voice-transcript-log">
            {messages.length === 0 ? (
              <div className="transcript-empty">
                <p>
                  Press <strong>Start Conversation</strong> and speak naturally—or type a message
                  below to test two-way spoken responses.
                </p>
              </div>
            ) : (
              messages.map((msg) => (
                <div key={msg.id} className={`voice-turn voice-turn-${msg.role}`}>
                  <div className="voice-turn-header">
                    <span>{msg.role === 'user' ? 'You' : 'DOSA AI'}</span>
                    {msg.role === 'assistant' && (
                      <button
                        type="button"
                        className="msg-action-btn"
                        onClick={() => speakResponse(msg.content)}
                      >
                        <Volume2 size={13} /> Speak
                      </button>
                    )}
                  </div>
                  {msg.role === 'assistant' ? (
                    <MarkdownRenderer content={msg.content} />
                  ) : (
                    <p style={{ margin: 0 }}>{msg.content}</p>
                  )}
                </div>
              ))
            )}
            <div ref={transcriptEndRef} />
          </div>

          <form onSubmit={handleFallbackSend} className="voice-fallback-form">
            <input
              type="text"
              value={typedFallback}
              onChange={(e) => setTypedFallback(e.target.value)}
              placeholder={
                hasRecognitionSupport
                  ? 'Or type a turn to hear DOSA AI reply aloud...'
                  : 'Browser STT unavailable — type here for spoken Gemini reply...'
              }
              disabled={voiceState === 'thinking'}
              aria-label="Type message for voice reply"
            />
            <button
              type="submit"
              className="btn-primary btn-sm"
              disabled={voiceState === 'thinking' || !typedFallback.trim()}
            >
              <Send size={14} />
              <span>Send</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
