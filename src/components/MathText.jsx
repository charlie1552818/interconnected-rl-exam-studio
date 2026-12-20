import React, { useMemo } from 'react';
import katex from 'katex';

function renderKatex(tex, displayMode) {
  try {
    return katex.renderToString(tex.trim(), {
      displayMode,
      throwOnError: false,
      strict: false,
      trust: false,
    });
  } catch {
    return tex;
  }
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function formatTextSegment(seg) {
  let html = escapeHtml(seg);
  html = html.replace(/`([^`]+)`/g, '<code class="mono" style="background:var(--color-surface-2);padding:1px 5px;border-radius:5px;font-size:0.9em">$1</code>');
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\n/g, '<br/>');
  return html;
}

export function renderRichMathHtml(input) {
  if (!input) return '';
  const text = String(input);
  // Match $$...$$, \[...\], $...$, \(...\)
  const pattern = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?!\s)(?:\\.|[^$\\])+\$)/g;
  let lastIndex = 0;
  let out = '';
  let match;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      out += formatTextSegment(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('$$') && token.endsWith('$$')) {
      out += `<div class="katex-block">${renderKatex(token.slice(2, -2), true)}</div>`;
    } else if (token.startsWith('\\[') && token.endsWith('\\]')) {
      out += `<div class="katex-block">${renderKatex(token.slice(2, -2), true)}</div>`;
    } else if (token.startsWith('\\(') && token.endsWith('\\)')) {
      out += `<span class="katex-inline-wrap">${renderKatex(token.slice(2, -2), false)}</span>`;
    } else {
      out += `<span class="katex-inline-wrap">${renderKatex(token.slice(1, -1), false)}</span>`;
    }
    lastIndex = pattern.lastIndex;
  }
  if (lastIndex < text.length) {
    out += formatTextSegment(text.slice(lastIndex));
  }
  return out;
}

export function MathText({ text, className = '', as = 'div' }) {
  const html = useMemo(() => renderRichMathHtml(text), [text]);
  const Tag = as;
  return <Tag className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}

export function VerbatimQuote({ text, keywords = [] }) {
  const parts = useMemo(() => {
    if (!text) return [];
    const cleanKeys = (keywords || []).filter((k) => k && k.trim().length >= 3);
    if (cleanKeys.length === 0) return [{ text, mark: false }];
    const escaped = cleanKeys
      .sort((a, b) => b.length - a.length)
      .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
    const chunks = [];
    let last = 0;
    let m;
    while ((m = regex.exec(text)) !== null) {
      if (m.index > last) chunks.push({ text: text.slice(last, m.index), mark: false });
      chunks.push({ text: m[0], mark: true });
      last = regex.lastIndex;
    }
    if (last < text.length) chunks.push({ text: text.slice(last), mark: false });
    return chunks;
  }, [text, keywords]);

  return (
    <span>
      {parts.map((p, idx) =>
        p.mark ? (
          <mark key={idx} className="verbatim-mark">
            {p.text}
          </mark>
        ) : (
          <React.Fragment key={idx}>{p.text}</React.Fragment>
        )
      )}
    </span>
  );
}
