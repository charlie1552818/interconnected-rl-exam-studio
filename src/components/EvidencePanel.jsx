import React, { useState } from 'react';
import { Check, Copy, Expand, FileText, Highlighter } from 'lucide-react';
import { MathText, VerbatimQuote } from './MathText';

export function EvidencePanel({
  question,
  paper,
  note,
  marked,
  onChangeNote,
  onToggleMarked,
  onOpenLightbox,
}) {
  const [copied, setCopied] = useState(false);
  const ev = question.evidence;
  if (!ev) return null;

  const shotSrc = ev.image ? `./${ev.image}` : '';
  const fullPageSrc = ev.fullPageImage ? `./${ev.fullPageImage}` : '';

  const handleCopy = async () => {
    try {
      const text = `[${paper.authors}, ${paper.venueShort} ${paper.year}, ${ev.locator}]\n"${ev.verbatimQuote}"`;
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <section className="paper-evidence-section" aria-label="论文原文金橙高亮截图与书旁批注">
      <div className="paper-evidence-head">
        <div className="paper-evidence-head__left">
          <Highlighter size={16} color="var(--color-textbook-mark-line)" aria-hidden="true" />
          <span>论文金橙高亮截图 · 引用原文与书旁批注</span>
          <span className="folio-page-pill num">{ev.locator || `P${ev.page}`}</span>
          {paper.doi && <span className="badge num">DOI {paper.doi}</span>}
        </div>
        <div className="btn-group">
          <button type="button" className="btn btn--secondary btn--xs" onClick={handleCopy}>
            <Copy size={12} aria-hidden="true" />
            <span>{copied ? '已复制原文' : '复制原文'}</span>
          </button>
          {fullPageSrc && (
            <button
              type="button"
              className="btn btn--secondary btn--xs"
              onClick={() =>
                onOpenLightbox({
                  mode: 'page',
                  paper,
                  question,
                  page: ev.page || 1,
                })
              }
            >
              <FileText size={12} aria-hidden="true" />
              <span>整页原稿 P{ev.page}</span>
            </button>
          )}
        </div>
      </div>

      {/* Exact ds-exam-studio two-column folio-pair card */}
      <div className={`folio-pair folio-pair--compact ${marked ? 'folio-pair--done' : ''}`}>
        {/* Left: Highlighted Original PDF Screenshot + Verbatim English Passage */}
        <div className="folio-pair__quote">
          <div className="folio-pair__top-meta">
            <span className="folio-index-pill num">{question.id}</span>
            <span className="folio-page-pill num">P{ev.page}</span>
            <span className="folio-priority-pill">★ 原稿定位</span>
            <button type="button" className="folio-copy-btn" onClick={handleCopy}>
              {copied ? '已复制' : '复制引文'}
            </button>
          </div>

          {shotSrc && (
            <div className="paper-evidence-shot" style={{ marginBottom: 12 }}>
              <img
                src={shotSrc}
                alt={`${question.id} 原文高亮截图 ${ev.locator}`}
                className="paper-evidence-shot__img"
                loading="lazy"
                onClick={() =>
                  onOpenLightbox({
                    mode: 'crop',
                    paper,
                    question,
                    page: ev.page || 1,
                  })
                }
              />
              <div className="paper-evidence-shot__foot">
                <span className="num">原稿第 {ev.page} 页 · 金橙高亮区</span>
                <button
                  type="button"
                  className="btn btn--primary btn--xs"
                  onClick={() =>
                    onOpenLightbox({
                      mode: 'crop',
                      paper,
                      question,
                      page: ev.page || 1,
                    })
                  }
                >
                  <Expand size={12} aria-hidden="true" />
                  <span>点击放大</span>
                </button>
              </div>
            </div>
          )}

          <p className="verbatim-text" style={{ margin: 0 }}>
            “<VerbatimQuote text={ev.verbatimQuote} keywords={ev.highlightKeywords || ev.highlightAnchors} />”
          </p>
        </div>

        {/* Right: Margin Note & Personal Annotation matching ds-exam-studio */}
        <div className="folio-pair__note">
          <div className="folio-pair__note-head">
            <span className="folio-pair__note-title">批 · 建议记在原文旁</span>
            <button
              type="button"
              className={marked ? 'btn btn--primary btn--xs' : 'btn btn--secondary btn--xs'}
              onClick={() => onToggleMarked(question.id)}
            >
              <Check size={12} aria-hidden="true" />
              <span>{marked ? '已勾核对' : '标记已勾'}</span>
            </button>
          </div>

          <div style={{ fontSize: 'var(--text-14)', lineHeight: 1.75, color: 'var(--color-text)' }}>
            <MathText text={question.keyTakeaway} as="span" />
          </div>

          <textarea
            className="textarea"
            rows={3}
            style={{ marginTop: 10 }}
            value={note || ''}
            onChange={(e) => onChangeNote(question.id, e.target.value)}
            placeholder="记下你的推导备注或论文细节，自动保存..."
          />
        </div>
      </div>
    </section>
  );
}
