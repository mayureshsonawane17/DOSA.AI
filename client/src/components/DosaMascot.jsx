import React, { useEffect, useRef, useState } from 'react';

const MOUTH_PATHS = {
  idle: 'M 72 136 Q 100 152 128 136',
  listening: 'M 80 140 Q 100 148 120 140',
  processing: 'M 82 142 Q 100 142 118 142',
  thinking: 'M 78 142 Q 100 140 122 142',
  speaking: 'M 76 135 Q 100 158 124 135',
  excited: 'M 66 133 Q 100 166 134 133',
  offended: 'M 72 150 Q 100 132 128 150',
  interrupted: 'M 86 144 Q 100 136 114 144',
  error: 'M 74 150 Q 100 134 126 150',
  celebrating: 'M 66 132 Q 100 168 134 132',
};

const MOOD_LABELS = {
  idle: 'Crisp & Ready',
  listening: 'Listening Closely',
  processing: 'Processing Speech',
  thinking: 'Fermenting Answer',
  speaking: 'Speaking Aloud',
  excited: 'Extra Ghee Energy',
  offended: 'Culinary Alert',
  interrupted: 'Interrupted — Listening',
  error: 'Attention Needed',
  celebrating: 'Golden Approval',
};

export default function DosaMascot({
  mood = 'idle',
  size = 150,
  showBadge = true,
  interactive = true,
}) {
  const [eyeOffset, setEyeOffset] = useState({ x: 0, y: 0 });
  const [isBlinking, setIsBlinking] = useState(false);
  const [hovered, setHovered] = useState(false);
  const mascotRef = useRef(null);

  const activeMood = hovered && mood === 'idle' ? 'excited' : mood;

  useEffect(() => {
    if (!interactive) return undefined;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return undefined;

    let rafId = null;
    const handleMouseMove = (e) => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        if (mascotRef.current) {
          const rect = mascotRef.current.getBoundingClientRect();
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          const dx = Math.max(-5, Math.min(5, (e.clientX - cx) * 0.018));
          const dy = Math.max(-5, Math.min(5, (e.clientY - cy) * 0.018));
          setEyeOffset({ x: dx, y: dy });
        }
        rafId = null;
      });
    };

    window.addEventListener('pointermove', handleMouseMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', handleMouseMove);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [interactive]);

  useEffect(() => {
    let timeoutId = null;
    const blinkInterval = setInterval(() => {
      setIsBlinking(true);
      timeoutId = setTimeout(() => setIsBlinking(false), 150);
    }, 3900);
    return () => {
      clearInterval(blinkInterval);
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, []);

  const isAlertMood = activeMood === 'offended' || activeMood === 'error';
  const auraColor = isAlertMood
    ? 'rgba(255, 107, 53, 0.36)'
    : activeMood === 'celebrating' || activeMood === 'excited' || activeMood === 'speaking'
    ? 'rgba(232, 185, 96, 0.4)'
    : 'rgba(212, 168, 83, 0.22)';

  return (
    <div
      ref={mascotRef}
      className={`dosa-mascot mood-${activeMood}`}
      aria-label={`Dosa AI Mascot (${MOOD_LABELS[activeMood] || MOOD_LABELS.idle})`}
      onMouseEnter={() => interactive && setHovered(true)}
      onMouseLeave={() => interactive && setHovered(false)}
      style={{ '--mascot-aura': auraColor }}
    >
      <div className="mascot-svg-wrap">
        <svg
          viewBox="0 0 200 200"
          width={size}
          height={size}
          role="img"
          aria-label="DOSA AI Golden Mascot"
        >
          <defs>
            <radialGradient id="dosaBodyGrad" cx="42%" cy="36%" r="65%">
              <stop offset="0%" stopColor="#F0C875" />
              <stop offset="60%" stopColor="#D4A853" />
              <stop offset="100%" stopColor="#9C7125" />
            </radialGradient>
            <linearGradient id="dosaFoldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#E6B960" />
              <stop offset="100%" stopColor="#8C5E1A" />
            </linearGradient>
          </defs>

          <circle
            cx="100"
            cy="108"
            r="88"
            fill="none"
            stroke={isAlertMood ? '#FF6B35' : '#D4A853'}
            strokeOpacity={activeMood === 'speaking' || activeMood === 'listening' ? '0.45' : '0.22'}
            strokeWidth={activeMood === 'speaking' ? '3' : '2'}
            strokeDasharray={activeMood === 'listening' || activeMood === 'interrupted' ? '6 5' : 'none'}
          />

          <ellipse
            cx="100"
            cy="110"
            rx="84"
            ry="76"
            fill="url(#dosaBodyGrad)"
            stroke="#7B5215"
            strokeWidth="2.5"
          />

          <path
            d="M 38 74 Q 72 90 104 76 Q 134 64 162 92"
            stroke="#8B5A1B"
            strokeWidth="2"
            fill="none"
            opacity="0.48"
            strokeLinecap="round"
          />
          <path
            d="M 42 148 Q 74 164 106 152 Q 138 142 158 156"
            stroke="#8B5A1B"
            strokeWidth="2"
            fill="none"
            opacity="0.45"
            strokeLinecap="round"
          />
          <path
            d="M 28 118 Q 52 104 68 122"
            stroke="url(#dosaFoldGrad)"
            strokeWidth="2.5"
            fill="none"
            opacity="0.6"
            strokeLinecap="round"
          />

          <circle
            cx="50"
            cy="116"
            r="10"
            fill={isAlertMood ? '#FF4D2D' : '#FF6B35'}
            opacity={activeMood === 'celebrating' || activeMood === 'excited' ? '0.45' : '0.26'}
          />
          <circle
            cx="150"
            cy="116"
            r="10"
            fill={isAlertMood ? '#FF4D2D' : '#FF6B35'}
            opacity={activeMood === 'celebrating' || activeMood === 'excited' ? '0.45' : '0.26'}
          />

          {isAlertMood && (
            <g stroke="#4E2B07" strokeWidth="3.5" strokeLinecap="round">
              <line x1="58" y1="64" x2="86" y2="73" />
              <line x1="142" y1="64" x2="114" y2="73" />
            </g>
          )}
          {(activeMood === 'excited' || activeMood === 'celebrating' || activeMood === 'interrupted') && (
            <g stroke="#6B4211" strokeWidth="3" strokeLinecap="round">
              <path d="M 58 67 Q 72 58 86 67" fill="none" />
              <path d="M 114 67 Q 128 58 142 67" fill="none" />
            </g>
          )}
          {(activeMood === 'thinking' || activeMood === 'processing') && (
            <g stroke="#6B4211" strokeWidth="3" strokeLinecap="round">
              <path d="M 58 68 Q 72 62 86 68" fill="none" />
              <line x1="114" y1="64" x2="142" y2="67" />
            </g>
          )}

          <g>
            <circle cx="72" cy="90" r="15" fill="#FFF8EC" stroke="#7B5215" strokeWidth="2" />
            <circle cx="128" cy="90" r="15" fill="#FFF8EC" stroke="#7B5215" strokeWidth="2" />

            {activeMood === 'celebrating' ? (
              <g stroke="#2C241B" strokeWidth="3.2" fill="none" strokeLinecap="round">
                <path d="M 62 92 Q 72 80 82 92" />
                <path d="M 118 92 Q 128 80 138 92" />
              </g>
            ) : isBlinking ? (
              <g stroke="#2C241B" strokeWidth="3" strokeLinecap="round">
                <line x1="60" y1="90" x2="84" y2="90" />
                <line x1="116" y1="90" x2="140" y2="90" />
              </g>
            ) : (
              <>
                <circle
                  cx={72 + (activeMood === 'thinking' || activeMood === 'processing' ? 2 : eyeOffset.x)}
                  cy={90 + (activeMood === 'thinking' || activeMood === 'processing' ? -4 : eyeOffset.y)}
                  r={activeMood === 'listening' || activeMood === 'interrupted' ? 7.8 : 6.5}
                  fill="#1D1A16"
                />
                <circle
                  cx={128 + (activeMood === 'thinking' || activeMood === 'processing' ? 2 : eyeOffset.x)}
                  cy={90 + (activeMood === 'thinking' || activeMood === 'processing' ? -4 : eyeOffset.y)}
                  r={activeMood === 'listening' || activeMood === 'interrupted' ? 7.8 : 6.5}
                  fill="#1D1A16"
                />
                <circle
                  cx={74 + (activeMood === 'thinking' || activeMood === 'processing' ? 2 : eyeOffset.x)}
                  cy={87 + (activeMood === 'thinking' || activeMood === 'processing' ? -4 : eyeOffset.y)}
                  r="2.2"
                  fill="#FFFFFF"
                />
                <circle
                  cx={130 + (activeMood === 'thinking' || activeMood === 'processing' ? 2 : eyeOffset.x)}
                  cy={87 + (activeMood === 'thinking' || activeMood === 'processing' ? -4 : eyeOffset.y)}
                  r="2.2"
                  fill="#FFFFFF"
                />
              </>
            )}
          </g>

          <path
            d={MOUTH_PATHS[activeMood] || MOUTH_PATHS.idle}
            fill={activeMood === 'speaking' ? 'rgba(139, 64, 15, 0.25)' : 'none'}
            stroke="#5D360C"
            strokeWidth="3.8"
            strokeLinecap="round"
          />

          {(activeMood === 'thinking' || activeMood === 'processing') && (
            <g fill="#F0C875">
              <circle cx="84" cy="20" r="3" className="steam-dot d1" />
              <circle cx="100" cy="14" r="3.8" className="steam-dot d2" />
              <circle cx="116" cy="20" r="3" className="steam-dot d3" />
            </g>
          )}

          {(activeMood === 'celebrating' || activeMood === 'excited') && (
            <g stroke="#FFD88A" strokeWidth="2.2" strokeLinecap="round">
              <line x1="34" y1="42" x2="42" y2="50" />
              <line x1="166" y1="42" x2="158" y2="50" />
              <line x1="100" y1="10" x2="100" y2="22" />
              <circle cx="24" cy="72" r="2.5" fill="#FF7A38" stroke="none" />
              <circle cx="176" cy="72" r="2.5" fill="#FF7A38" stroke="none" />
            </g>
          )}
        </svg>
      </div>

      {showBadge && (
        <span className="mascot-mood-badge">
          {MOOD_LABELS[activeMood] || MOOD_LABELS.idle}
        </span>
      )}
    </div>
  );
}
