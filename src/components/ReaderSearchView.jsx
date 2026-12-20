import React, { useMemo, useState } from 'react';
import { Expand, FileText, Play } from 'lucide-react';
import { VerbatimQuote } from './MathText';

export function ReaderSearchView({ papers, paperMap, onJumpQuestion, onOpenLightbox }) {
  const [selectedPaperId, setSelectedPaperId] = useState(papers[0]?.paperId || '');
  const [pageNum, setPageNum] = useState(1);
  const [quoteSearch, setQuoteSearch] = useState('');

  const paper = paperMap.get(selectedPaperId) || papers[0];
  const maxPage = paper?.pageCount || 1;

  const pageQuestions = useMemo(() => {
    if (!paper) return [];
    const kw = quoteSearch.trim().toLowerCase();
    return paper.questions.filter((q) => {
      if (kw) {
        return `${q.stem} ${q.evidence?.verbatimQuote || ''} ${q.evidence?.locator || ''}`
          .toLowerCase()
          .includes(kw);
      }
      return (q.evidence?.page || 1) === pageNum;
    });
  }, [paper, pageNum, quoteSearch]);

  if (!paper) return null;

  return (
    <div className="mock-page">
      <header className="page-header">
        <div className="page-header__main">
          <h1>原稿逐页精读与检索</h1>
          <p className="page-header__sub">
            逐页翻阅全部 34 篇 IEEE 原稿共 408 页高清渲染图，右侧联动显示当前页对应考题、金橙高亮截图与逐字英文引文。
          </p>
        </div>
        <div className="page-header__meta">
          <span className="badge badge--accent num">{paper.code} · 共 {maxPage} 页</span>
        </div>
      </header>

      <section className="surface-card" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <select
          className="select-input"
          style={{ flex: 1, minWidth: 260 }}
          value={paper.paperId}
          onChange={(e) => {
            setSelectedPaperId(e.target.value);
            setPageNum(1);
            setQuoteSearch('');
          }}
        >
          {papers.map((p) => (
            <option key={p.paperId} value={p.paperId}>
              {p.code} · [{p.venueShort} {p.year}] {p.titleZh} — {p.pageCount} 页
            </option>
          ))}
        </select>
        <input
          type="search"
          className="text-input"
          style={{ minWidth: 240 }}
          value={quoteSearch}
          onChange={(e) => setQuoteSearch(e.target.value)}
          placeholder="在当前论文所有逐字引文中搜索..."
        />
      </section>

      <div className="paper-reader-grid">
        <section className="surface-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <FileText size={16} aria-hidden="true" />
              <strong>
                {paper.code} 原稿第 {pageNum} / {maxPage} 页
              </strong>
            </div>
            <div className="badge-row">
              {Array.from({ length: maxPage }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  className={pageNum === n ? 'chip chip--active chip--sm num' : 'chip chip--sm num'}
                  onClick={() => {
                    setQuoteSearch('');
                    setPageNum(n);
                  }}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div className="paper-evidence-shot">
            <img
              src={`./pages/${paper.paperId}/p${String(pageNum).padStart(2, '0')}.webp`}
              alt={`${paper.code} P${pageNum}`}
              className="paper-evidence-shot__img"
              onClick={() =>
                onOpenLightbox({
                  mode: 'page',
                  paper,
                  question: pageQuestions[0] || paper.questions[0],
                  page: pageNum,
                })
              }
            />
          </div>
        </section>

        <section className="surface-card">
          <div className="content-section__head" style={{ marginBottom: 12 }}>
            <h3>
              {quoteSearch
                ? `全文引文匹配 · ${pageQuestions.length} 条`
                : `第 ${pageNum} 页对应考点与高亮截图 · ${pageQuestions.length} 条`}
            </h3>
          </div>

          {pageQuestions.length === 0 ? (
            <div className="section-hint" style={{ padding: '16px 0' }}>
              该页暂无直接绑定的题号，可点击左侧页码切至相邻正文页或在上方输入框搜索关键词。
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {pageQuestions.map((q) => (
                <div key={q.id} className="role-card role-card--textbook" style={{ padding: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
                    <span className="badge badge--accent num">
                      {q.id} · {q.evidence?.locator}
                    </span>
                    <div className="btn-group">
                      <button
                        type="button"
                        className="btn btn--secondary btn--xs"
                        onClick={() =>
                          onOpenLightbox({
                            mode: 'crop',
                            paper,
                            question: q,
                            page: q.evidence?.page || 1,
                          })
                        }
                      >
                        <Expand size={12} aria-hidden="true" />
                        <span>放大</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn--primary btn--xs"
                        onClick={() => onJumpQuestion(q.id)}
                      >
                        <Play size={12} aria-hidden="true" />
                        <span>刷题</span>
                      </button>
                    </div>
                  </div>

                  {q.evidence?.image && (
                    <div className="paper-evidence-shot" style={{ marginBottom: 10 }}>
                      <img
                        src={`./${q.evidence.image}`}
                        alt={`${q.id} 高亮截图`}
                        className="paper-evidence-shot__img"
                        loading="lazy"
                        onClick={() =>
                          onOpenLightbox({
                            mode: 'crop',
                            paper,
                            question: q,
                            page: q.evidence?.page || 1,
                          })
                        }
                      />
                    </div>
                  )}
                  <p className="verbatim-text" style={{ margin: 0, fontSize: 13.5 }}>
                    “<VerbatimQuote text={q.evidence?.verbatimQuote} keywords={q.evidence?.highlightKeywords || q.evidence?.highlightAnchors} />”
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
