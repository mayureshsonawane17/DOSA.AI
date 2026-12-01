/**
 * Utilities for cleaning Markdown/code for natural spoken output,
 * chunking long responses for reliable browser SpeechSynthesis playback,
 * and tuning prosody to match DOSA AI personality modes.
 */

export function prepareTextForSpeech(rawText = '') {
  if (!rawText) return '';

  let text = String(rawText);

  // Replace fenced code blocks with a concise spoken cue
  text = text.replace(/```[\s\S]*?```/g, ' I have included a code snippet on screen. ');

  // Replace markdown links [label](url) -> label
  text = text.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '$1');

  // Remove bare URLs
  text = text.replace(/https?:\/\/\S+/g, '');

  // Strip inline code backticks, headings, bold/italic markers, blockquotes, list bullets
  text = text
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^>\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/[*_~]+/g, '')
    .replace(/\|/g, ' ');

  // Strip common decorative emojis that sound awkward when read literally by TTS engines
  text = text.replace(
    /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu,
    ''
  );

  // Collapse extra whitespace
  return text.replace(/\s+/g, ' ').trim();
}

export function splitIntoSpeechChunks(text, maxLength = 175) {
  const clean = prepareTextForSpeech(text);
  if (!clean) return [];

  const sentences = clean.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [clean];
  const chunks = [];
  let current = '';

  for (const sentence of sentences) {
    const trimmed = sentence.trim();
    if (!trimmed) continue;

    if (trimmed.length > maxLength) {
      if (current) {
        chunks.push(current.trim());
        current = '';
      }
      // Split overly long sentence on commas/semicolons
      const subParts = trimmed.split(/(?<=[,;:])\s+/);
      let subBuf = '';
      for (const part of subParts) {
        if ((subBuf + ' ' + part).trim().length > maxLength && subBuf) {
          chunks.push(subBuf.trim());
          subBuf = part;
        } else {
          subBuf = subBuf ? `${subBuf} ${part}` : part;
        }
      }
      if (subBuf) chunks.push(subBuf.trim());
    } else if ((current + ' ' + trimmed).trim().length > maxLength && current) {
      chunks.push(current.trim());
      current = trimmed;
    } else {
      current = current ? `${current} ${trimmed}` : trimmed;
    }
  }

  if (current) chunks.push(current.trim());
  return chunks;
}

export function getVoiceProsody(mode = 'adaptive', baseRate = 1.0) {
  const safeRate = Math.min(1.4, Math.max(0.75, Number(baseRate) || 1.0));
  switch (mode) {
    case 'pure':
      return {
        rate: Math.min(1.4, safeRate * 1.04),
        pitch: 1.08,
        cloudRate: Math.min(1.4, safeRate * 1.04),
        cloudPitch: 1.5,
      };
    case 'hybrid':
      return {
        rate: safeRate,
        pitch: 1.0,
        cloudRate: safeRate,
        cloudPitch: 0,
      };
    case 'adaptive':
    default:
      return {
        rate: safeRate,
        pitch: 1.02,
        cloudRate: safeRate,
        cloudPitch: 0.5,
      };
  }
}
