import React, { useMemo, useState } from 'react';
import MarkdownIt from 'markdown-it';
import { Check, Copy } from 'lucide-react';

const md = new MarkdownIt({
  html: false,
  linkify: true,
  breaks: true,
});

function CodeBlock({ language, code }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="md-code-block">
      <div className="md-code-header">
        <span>{language || 'code'}</span>
        <button
          type="button"
          className="md-code-copy"
          onClick={handleCopy}
          aria-label="Copy code block"
        >
          {copied ? <Check size={13} /> : <Copy size={13} />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}

/**
 * Safely renders Markdown (html: false) while extracting fenced code blocks
 * into interactive syntax-styled blocks with per-block copy buttons.
 */
export default function MarkdownRenderer({ content }) {
  const segments = useMemo(() => {
    if (!content) return [];
    const parts = [];
    const fenceRegex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
    let lastIndex = 0;
    let match = fenceRegex.exec(content);

    while (match !== null) {
      if (match.index > lastIndex) {
        parts.push({
          type: 'markdown',
          value: content.slice(lastIndex, match.index),
        });
      }
      parts.push({
        type: 'code',
        language: match[1],
        value: match[2].replace(/\n$/, ''),
      });
      lastIndex = fenceRegex.lastIndex;
      match = fenceRegex.exec(content);
    }

    if (lastIndex < content.length) {
      parts.push({
        type: 'markdown',
        value: content.slice(lastIndex),
      });
    }

    return parts;
  }, [content]);

  return (
    <div className="md-content">
      {segments.map((seg, idx) =>
        seg.type === 'code' ? (
          <CodeBlock key={idx} language={seg.language} code={seg.value} />
        ) : (
          <div
            key={idx}
            dangerouslySetInnerHTML={{ __html: md.render(seg.value) }}
          />
        )
      )}
    </div>
  );
}
