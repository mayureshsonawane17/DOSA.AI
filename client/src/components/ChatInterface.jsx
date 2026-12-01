import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  History,
  Mic,
  MicOff,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { PERSONALITY_CONFIG } from '../data/personality';
import DosaMascot from './DosaMascot';
import MarkdownRenderer from './MarkdownRenderer';
import { getVoiceProsody, splitIntoSpeechChunks } from '../utils/speechUtils';

const STORAGE_KEY = 'dosa_ai_conversations_v1';
const MODE_STORAGE_KEY = 'dosa_ai_active_mode_v1';

const STARTER_PROMPTS = [
  'Why is crispy dosa superior to ordinary pancakes?',
  'Explain recursion using masala dosa prep',
  'Help me compare Python and JavaScript cleanly',
  'Write a weekend breakfast plan',
];

function createConversation(mode = 'adaptive') {
  return {
    id: `conv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    title: 'New Tawa Session',
    mode,
    updatedAt: new Date().toISOString(),
    messages: [],
  };
}

function loadConversations() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [createConversation(localStorage.getItem(MODE_STORAGE_KEY) || 'adaptive')];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // Ignore storage errors
  }
  return [createConversation('adaptive')];
}

export default function ChatInterface({ apiStatus, onEasterEgg }) {
  const [conversations, setConversations] = useState(loadConversations);
  const [activeId, setActiveId] = useState(() => loadConversations()[0]?.id);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const [errorState, setErrorState] = useState(null);
  const [mascotMood, setMascotMood] = useState('idle');
  const [copiedId, setCopiedId] = useState(null);
  const [speakingMsgId, setSpeakingMsgId] = useState(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [isDictating, setIsDictating] = useState(false);

  const scrollContainerRef = useRef(null);
  const textareaRef = useRef(null);
  const recognitionRef = useRef(null);
  const abortRef = useRef(null);

  const activeConversation = useMemo(() => {
    return conversations.find((c) => c.id === activeId) || conversations[0];
  }, [conversations, activeId]);

  const activeMode = activeConversation?.mode || 'adaptive';
  const messages = activeConversation?.messages || [];

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations));
    } catch {
      // Ignore quota issues
    }
  }, [conversations]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }
  }, [messages.length, streamingContent, loading]);

  // Auto-resize textarea height cleanly
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(ta.scrollHeight, 160)}px`;
  }, [input]);

  // Cleanup active speech or stream on unmount
  useEffect(() => {
    return () => {
      if (abortRef.current) abortRef.current.abort();
      if (recognitionRef.current) recognitionRef.current.stop();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    };
  }, []);

  const updateConversation = useCallback((convId, updater) => {
    setConversations((prev) =>
      prev.map((c) => (c.id === convId ? updater(c) : c))
    );
  }, []);

  const handleModeChange = (nextMode) => {
    try {
      localStorage.setItem(MODE_STORAGE_KEY, nextMode);
    } catch {
      // Ignore
    }
    if (activeConversation) {
      updateConversation(activeConversation.id, (c) => ({
        ...c,
        mode: nextMode,
        updatedAt: new Date().toISOString(),
      }));
    }
  };

  const handleNewConversation = () => {
    if (loading && abortRef.current) abortRef.current.abort();
    const fresh = createConversation(activeMode);
    setConversations((prev) => [fresh, ...prev]);
    setActiveId(fresh.id);
    setErrorState(null);
    setStreamingContent('');
    setMascotMood('idle');
    setHistoryOpen(false);
    textareaRef.current?.focus();
  };

  const handleDeleteConversation = (convId, e) => {
    e.stopPropagation();
    setConversations((prev) => {
      const remaining = prev.filter((c) => c.id !== convId);
      if (remaining.length === 0) {
        const fresh = createConversation(activeMode);
        setActiveId(fresh.id);
        return [fresh];
      }
      if (convId === activeId) {
        setActiveId(remaining[0].id);
      }
      return remaining;
    });
  };

  const executeChatRequest = async (convId, historyMessages, modeUsed) => {
    setLoading(true);
    setErrorState(null);
    setStreamingContent('');
    setMascotMood('thinking');

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: historyMessages.map((m) => ({ role: m.role, content: m.content })),
          mode: modeUsed,
          stream: true,
        }),
        signal: controller.signal,
      });

      const contentType = res.headers.get('content-type') || '';

      if (!res.ok) {
        const errPayload = await res.json().catch(() => ({}));
        setMascotMood('offended');
        setErrorState({
          message: errPayload.error || `Request failed with status ${res.status}`,
          code: errPayload.code || null,
          requiredEnvVar: errPayload.requiredEnvVar || null,
          instructions: errPayload.instructions || errPayload.details || null,
        });
        return;
      }

      if (contentType.includes('text/event-stream') && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let accumulated = '';
        let detectedEgg = null;

        setMascotMood('speaking');

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n\n');
          buffer = lines.pop() || '';

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed.startsWith('data:')) continue;
            const jsonStr = trimmed.slice(5).trim();
            if (!jsonStr) continue;
            try {
              const evt = JSON.parse(jsonStr);
              if (evt.error) {
                throw new Error(evt.error);
              }
              if (evt.text) {
                accumulated += evt.text;
                setStreamingContent(accumulated);
              }
              if (evt.easterEgg) {
                detectedEgg = evt.easterEgg;
              }
            } catch (parseErr) {
              if (parseErr.message && !parseErr.message.includes('JSON')) {
                throw parseErr;
              }
            }
          }
        }

        const finalText = accumulated.trim();
        if (finalText) {
          const assistantMsg = {
            id: `msg_${Date.now()}`,
            role: 'assistant',
            content: finalText,
            mode: modeUsed,
            easterEgg: detectedEgg || undefined,
          };
          updateConversation(convId, (c) => ({
            ...c,
            updatedAt: new Date().toISOString(),
            messages: [...historyMessages, assistantMsg],
          }));
        }

        if (detectedEgg) {
          if (onEasterEgg) onEasterEgg(detectedEgg.title);
          setMascotMood(detectedEgg.mascotMood || 'celebrating');
        } else {
          setMascotMood('speaking');
        }
        setTimeout(() => setMascotMood('idle'), 2800);
      } else {
        const data = await res.json();
        const assistantMsg = {
          id: `msg_${Date.now()}`,
          role: 'assistant',
          content: data.response || '',
          mode: modeUsed,
          easterEgg: data.easterEgg || undefined,
        };
        updateConversation(convId, (c) => ({
          ...c,
          updatedAt: new Date().toISOString(),
          messages: [...historyMessages, assistantMsg],
        }));

        if (data.easterEgg) {
          if (onEasterEgg) onEasterEgg(data.easterEgg.title);
          setMascotMood(data.easterEgg.mascotMood || 'celebrating');
        } else {
          setMascotMood('speaking');
        }
        setTimeout(() => setMascotMood('idle'), 2800);
      }
    } catch (err) {
      if (err.name === 'AbortError') return;
      setMascotMood('offended');
      setErrorState({
        message: err.message || 'Unable to reach DOSA AI server.',
      });
    } finally {
      setLoading(false);
      setStreamingContent('');
      abortRef.current = null;
    }
  };

  const handleSend = async (overrideText) => {
    const text = (typeof overrideText === 'string' ? overrideText : input).trim();
    if (!text || loading || !activeConversation) return;

    const userMsg = {
      id: `msg_${Date.now()}_u`,
      role: 'user',
      content: text,
    };

    const nextHistory = [...messages, userMsg];
    const nextTitle =
      messages.length === 0
        ? text.slice(0, 42) + (text.length > 42 ? '...' : '')
        : activeConversation.title;

    updateConversation(activeConversation.id, (c) => ({
      ...c,
      title: nextTitle,
      updatedAt: new Date().toISOString(),
      messages: nextHistory,
    }));

    if (typeof overrideText !== 'string') {
      setInput('');
    }
    await executeChatRequest(activeConversation.id, nextHistory, activeMode);
    textareaRef.current?.focus();
  };

  const handleRegenerate = async () => {
    if (loading || !activeConversation || messages.length === 0) return;
    const lastIdx = messages.length - 1;
    const baseHistory =
      messages[lastIdx]?.role === 'assistant'
        ? messages.slice(0, lastIdx)
        : messages;
    if (baseHistory.length === 0) return;

    updateConversation(activeConversation.id, (c) => ({
      ...c,
      messages: baseHistory,
      updatedAt: new Date().toISOString(),
    }));

    await executeChatRequest(activeConversation.id, baseHistory, activeMode);
  };

  const handleCopyMessage = async (msg) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId((prev) => (prev === msg.id ? null : prev)), 1800);
    } catch {
      // Ignore
    }
  };

  const handleSpeakMessage = (msg) => {
    if (!('speechSynthesis' in window)) return;
    if (speakingMsgId === msg.id) {
      window.speechSynthesis.cancel();
      setSpeakingMsgId(null);
      setMascotMood('idle');
      return;
    }
    window.speechSynthesis.cancel();
    const chunks = splitIntoSpeechChunks(msg.content, 175);
    if (chunks.length === 0) return;

    const prosody = getVoiceProsody(activeMode, 1.0);
    let idx = 0;
    setSpeakingMsgId(msg.id);
    setMascotMood('speaking');

    const speakNext = () => {
      if (idx >= chunks.length) {
        setSpeakingMsgId(null);
        setMascotMood('idle');
        return;
      }
      const utterance = new SpeechSynthesisUtterance(chunks[idx]);
      utterance.lang = 'en-IN';
      utterance.rate = prosody.rate;
      utterance.pitch = prosody.pitch;
      utterance.onend = () => {
        idx += 1;
        speakNext();
      };
      utterance.onerror = () => {
        setSpeakingMsgId(null);
        setMascotMood('idle');
      };
      window.speechSynthesis.speak(utterance);
    };

    speakNext();
  };

  const toggleVoiceInput = () => {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      setErrorState({
        message: 'Speech recognition is not supported in this browser. Try Chrome or Edge, or type your message.',
      });
      return;
    }

    if (isDictating && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsDictating(false);
      setMascotMood('idle');
      return;
    }

    const rec = new SpeechRec();
    rec.lang = 'en-IN';
    rec.interimResults = true;
    rec.continuous = false;

    rec.onstart = () => {
      setIsDictating(true);
      setMascotMood('listening');
      setErrorState(null);
    };
    rec.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((r) => r[0]?.transcript || '')
        .join('');
      setInput(transcript);
    };
    rec.onerror = (event) => {
      setIsDictating(false);
      setMascotMood('idle');
      setErrorState({ message: `Microphone error: ${event.error}` });
    };
    rec.onend = () => {
      setIsDictating(false);
      setMascotMood('idle');
    };

    recognitionRef.current = rec;
    rec.start();
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const apiKeyMissing = apiStatus && apiStatus.hasApiKey === false;

  return (
    <div className="chat-workspace">
      {/* Collapsible History Sidebar */}
      <aside className={`chat-sidebar ${historyOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <span>Conversations</span>
          <div className="sidebar-actions">
            <button
              type="button"
              className="icon-btn"
              onClick={handleNewConversation}
              title="New conversation"
              aria-label="New conversation"
            >
              <Plus size={16} />
            </button>
            <button
              type="button"
              className="icon-btn mobile-only"
              onClick={() => setHistoryOpen(false)}
              aria-label="Close history"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className="sidebar-list">
          {conversations.map((conv) => (
            <div
              key={conv.id}
              className={`sidebar-item ${conv.id === activeConversation?.id ? 'active' : ''}`}
              onClick={() => {
                setActiveId(conv.id);
                setErrorState(null);
                setHistoryOpen(false);
              }}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === 'Enter' && setActiveId(conv.id)}
            >
              <div className="sidebar-item-text">
                <div className="sidebar-item-title">{conv.title}</div>
                <div className="sidebar-item-meta">
                  {conv.mode} • {conv.messages.length} msgs
                </div>
              </div>
              <button
                type="button"
                className="sidebar-delete"
                onClick={(e) => handleDeleteConversation(conv.id, e)}
                aria-label="Delete conversation"
                title="Delete conversation"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </aside>

      {/* Main Chat Area */}
      <div className="chat-main">
        <div className="chat-toolbar">
          <div className="chat-toolbar-left">
            <button
              type="button"
              className="toolbar-btn"
              onClick={() => setHistoryOpen((prev) => !prev)}
              aria-label="Toggle chat history"
            >
              <History size={15} />
              <span>History</span>
            </button>
            <button
              type="button"
              className="toolbar-btn"
              onClick={handleNewConversation}
            >
              <Plus size={15} />
              <span>New Chat</span>
            </button>
          </div>

          <div className="mode-pill-group" role="group" aria-label="Personality Mode">
            {Object.values(PERSONALITY_CONFIG.modes).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => handleModeChange(m.id)}
                className={`mode-btn ${activeMode === m.id ? 'active' : ''}`}
                title={m.description}
              >
                {m.name.replace(' Mode', '')}
              </button>
            ))}
          </div>
        </div>

        {apiKeyMissing && (
          <div className="config-banner" role="alert">
            <AlertTriangle size={18} />
            <div>
              <strong>Configuration Required:</strong> <code>GEMINI_API_KEY</code> is not set in{' '}
              <code>.env</code> or <code>server/.env</code>. Live Google Gemini AI responses are
              disabled until configured.
            </div>
          </div>
        )}

        <div ref={scrollContainerRef} className="chat-container">
          <div className="chat-hero-inline">
            <DosaMascot mood={mascotMood} size={118} />
            <div className="chat-hero-copy">
              <h3>{PERSONALITY_CONFIG.modes[activeMode]?.name}</h3>
              <p>{PERSONALITY_CONFIG.modes[activeMode]?.description}</p>
            </div>
          </div>

          {messages.length === 0 && !streamingContent && (
            <div className="chat-empty-state">
              <p className="empty-hint">
                Ask anything — science, code, life advice, or South Indian breakfast philosophy.
              </p>
              <div className="quick-prompts">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    className="quick-prompt-chip"
                    onClick={() => handleSend(prompt)}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="message-history">
            {messages.map((msg, idx) => {
              const isLastAssistant =
                msg.role === 'assistant' && idx === messages.length - 1;
              return (
                <div key={msg.id || idx} className={`message message-${msg.role}`}>
                  <div className="message-avatar">
                    {msg.role === 'user' ? 'You' : 'D'}
                  </div>
                  <div className="message-content-wrap">
                    <div className="message-bubble">
                      {msg.role === 'assistant' ? (
                        <MarkdownRenderer content={msg.content} />
                      ) : (
                        <div className="user-message-text">{msg.content}</div>
                      )}
                    </div>

                    {msg.role === 'assistant' && (
                      <div className="message-actions">
                        <button
                          type="button"
                          className="msg-action-btn"
                          onClick={() => handleCopyMessage(msg)}
                          aria-label="Copy response"
                        >
                          {copiedId === msg.id ? <Check size={13} /> : <Copy size={13} />}
                          <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                        </button>

                        {'speechSynthesis' in window && (
                          <button
                            type="button"
                            className="msg-action-btn"
                            onClick={() => handleSpeakMessage(msg)}
                            aria-label="Read aloud"
                          >
                            {speakingMsgId === msg.id ? (
                              <VolumeX size={13} />
                            ) : (
                              <Volume2 size={13} />
                            )}
                            <span>{speakingMsgId === msg.id ? 'Stop' : 'Listen'}</span>
                          </button>
                        )}

                        {isLastAssistant && !loading && (
                          <button
                            type="button"
                            className="msg-action-btn"
                            onClick={handleRegenerate}
                            aria-label="Regenerate response"
                          >
                            <RefreshCw size={13} />
                            <span>Regenerate</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {streamingContent && (
              <div className="message message-assistant">
                <div className="message-avatar">D</div>
                <div className="message-content-wrap">
                  <div className="message-bubble">
                    <MarkdownRenderer content={streamingContent} />
                  </div>
                </div>
              </div>
            )}

            {loading && !streamingContent && (
              <div className="message message-assistant">
                <div className="message-avatar">D</div>
                <div className="message-content-wrap">
                  <div className="message-bubble typing-bubble">
                    <span className="typing-indicator" />
                    <span className="typing-indicator" />
                    <span className="typing-indicator" />
                  </div>
                </div>
              </div>
            )}
          </div>

          {errorState && (
            <div className="chat-error-card" role="alert">
              <AlertTriangle size={18} />
              <div>
                <div className="error-title">{errorState.message}</div>
                {errorState.requiredEnvVar && (
                  <div className="error-detail">
                    Required variable: <code>{errorState.requiredEnvVar}</code>
                  </div>
                )}
                {errorState.instructions && (
                  <div className="error-detail">{errorState.instructions}</div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="input-area">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="input-form"
          >
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                if (!loading) {
                  setMascotMood(e.target.value.trim() ? 'listening' : 'idle');
                }
              }}
              onKeyDown={handleKeyDown}
              placeholder="Ask DOSA AI anything... (Enter to send, Shift+Enter for new line)"
              disabled={loading}
              aria-label="Message input"
            />
            <div className="input-controls">
              <button
                type="button"
                className={`mic-inline-btn ${isDictating ? 'recording' : ''}`}
                onClick={toggleVoiceInput}
                disabled={loading}
                title="Voice input"
                aria-label="Toggle microphone input"
              >
                {isDictating ? <MicOff size={18} /> : <Mic size={18} />}
              </button>
              <button
                type="submit"
                className="send-btn"
                disabled={loading || !input.trim()}
                aria-label="Send message"
              >
                <Send size={16} />
                <span>{loading ? 'Thinking' : 'Send'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
