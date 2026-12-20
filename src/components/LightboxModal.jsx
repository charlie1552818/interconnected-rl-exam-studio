import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, ExternalLink, FileText, X, ZoomIn, ZoomOut } from 'lucide-react';
import { MathText, VerbatimQuote } from './MathText';

export function LightboxModal({ payload, onClose }) {
  const [mode, setMode] = useState(payload?.mode || 'crop');
  const [page, setPage] = useState(payload?.page || 1);
  const [zoom, setZoom] = useState(100);

  useEffect(() => {
    if (!payload) return;
    setMode(payload.mode || 'crop');
    setPage(payload.page || 1);
    setZoom(100);
  }, [payload]);

  useEffect(() => {
    if (!payload) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (mode === 'page') {
        if (e.key === 'ArrowLeft') setPage((p) => Math.max(1, p - 1));
        if (e.key === 'ArrowRight') setPage((p) => Math.min(payload.paper.pageCount || 1, p + 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [payload, mode, onClose]);

  if (!payload) return null;
  const { paper, question } = payload;
  const maxPage = paper.pageCount || 1;
  const ev = question?.evidence;
  const imgSrc =
    mode === 'crop' && ev?.image
      ? `./${ev.image}`
      : `./pages/${paper.paperId}/p${String(page).padStart(2, '0')}.webp`;

  return (
    <div
      className="modal-backdrop"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="原文高亮图与整页原稿查看器"
    >
      <div className="viewer-modal" onClick={(e) => e.stopPropagation()}>
        <header className="viewer-modal__head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <span className="viewer-modal__icon">
              <FileText size={16} aria-hidden="true" />
            </span>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 700, fontSize: 14.5 }}>
                {paper.code} · {paper.titleZh}
              </div>
              <div className="viewer-modal__sub num">
                {paper.venueShort} {paper.year} · {ev?.locator || `P${page}`}
              </div>
            </div>
          </div>

          <div className="viewer-modal__controls">
            <div className="segmented" role="group" aria-label="视图切换">
              {ev?.image && (
                <button
                  type="button"
                  className="segmented__btn"
                  aria-pressed={mode === 'crop'}
                  onClick={() => setMode('crop')}
                >
                  局部高亮截图
                </button>
              )}
              <button
                type="button"
                className="segmented__btn"
                aria-pressed={mode === 'page'}
                onClick={() => setMode('page')}
              >
                整页原稿 PDF
              </button>
            </div>

            {mode === 'page' && (
              <div className="btn-group">
                <button
                  type="button"
                  className="icon-btn icon-btn--xs"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft size={14} />
                </button>
                <span className="badge num">
                  P{page} / {maxPage}
                </span>
                <button
                  type="button"
                  className="icon-btn icon-btn--xs"
                  disabled={page >= maxPage}
                  onClick={() => setPage((p) => Math.min(maxPage, p + 1))}
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            )}

            <button
              type="button"
              className="icon-btn icon-btn--xs"
              onClick={() => setZoom((z) => Math.max(60, z - 20))}
              title="缩小"
            >
              <ZoomOut size={14} />
            </button>
            <span className="badge num">{zoom}%</span>
            <button
              type="button"
              className="icon-btn icon-btn--xs"
              onClick={() => setZoom((z) => Math.min(240, z + 20))}
              title="放大"
            >
              <ZoomIn size={14} />
            </button>

            {paper.url && (
              <a
                href={paper.url}
                target="_blank"
                rel="noreferrer"
                className="btn btn--secondary btn--xs"
                style={{ textDecoration: 'none' }}
              >
                <ExternalLink size={13} />
                <span>IEEE 原页</span>
              </a>
            )}
            <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭查看器">
              <X size={16} />
            </button>
          </div>
        </header>

        <div className="viewer-modal__split">
          <div className="viewer-modal__canvas">
            <img
              src={imgSrc}
              alt={`${paper.code} P${page}`}
              className="viewer-modal__img"
              style={{ width: `${zoom}%`, maxWidth: 'none' }}
            />
          </div>

          <aside className="viewer-modal__side">
            <div className="viewer-modal__side-head">
              <span className="badge badge--accent">
                {paper.venueShort} · {paper.year}
              </span>
              {question && <span className="badge num">{question.id}</span>}
            </div>
            <div style={{ fontWeight: 700, fontSize: 13.5, marginBottom: 6 }}>{paper.title}</div>
            <div className="viewer-modal__side-meta">{paper.authors}</div>

            {ev && (
              <div className="viewer-modal__textbook" style={{ marginTop: 12 }}>
                <div className="viewer-modal__side-meta" style={{ fontWeight: 700, color: 'var(--color-textbook-mark-line)', marginBottom: 6 }}>
                  {ev.locator}
                </div>
                <div className="viewer-modal__side-text">
                  “<VerbatimQuote text={ev.verbatimQuote} keywords={ev.highlightKeywords || ev.highlightAnchors} />”
                </div>
                {question?.keyTakeaway && (
                  <div style={{ marginTop: 10, fontSize: 13, lineHeight: 1.7 }}>
                    <strong>考点提炼：</strong>
                    <MathText text={question.keyTakeaway} as="span" />
                  </div>
                )}
              </div>
            )}

            <div style={{ marginTop: 16 }}>
              <div className="viewer-modal__side-meta" style={{ fontWeight: 700, marginBottom: 8 }}>
                快速跳页
              </div>
              <div className="badge-row">
                {Array.from({ length: maxPage }, (_, i) => i + 1).map((pNum) => (
                  <button
                    key={pNum}
                    type="button"
                    className={
                      mode === 'page' && page === pNum
                        ? 'chip chip--active chip--sm num'
                        : 'chip chip--sm num'
                    }
                    onClick={() => {
                      setMode('page');
                      setPage(pNum);
                    }}
                  >
                    P{pNum}
                  </button>
                ))}
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
