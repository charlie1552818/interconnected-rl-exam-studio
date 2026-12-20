import React, { useMemo, useState } from 'react';
import { Expand, Play } from 'lucide-react';
import { MathText, VerbatimQuote } from './MathText';

export function ProofTopicsView({ papers, allQuestions, paperMap, onJumpQuestion, onOpenLightbox }) {
  const [paperFilter, setPaperFilter] = useState('all');
  const [kw, setKw] = useState('');
  const [expanded, setExpanded] = useState({});

  const proofItems = useMemo(() => {
    const q = kw.trim().toLowerCase();
    return allQuestions.filter((item) => {
      if (item.sectionId !== 'proofs') return false;
      if (paperFilter !== 'all' && item.paperId !== paperFilter) return false;
      if (!q) return true;
      return `${item.id} ${item.stem} ${item.answer} ${item.explanation} ${item.evidence?.verbatimQuote || ''}`
        .toLowerCase()
        .includes(q);
    });
  }, [allQuestions, paperFilter, kw]);

  return (
    <div className="mock-page">
      <header className="page-header">
        <div className="page-header__main">
          <h1>核心引理、定理与完整数学证明专题</h1>
          <p className="page-header__sub">
            汇总全部论文的 Lyapunov 稳定性证明、HJB 与 HJI 方程推导、持续激励条件放松、事件触发无芝诺行为证明与收敛时间界推导。
          </p>
        </div>
        <div className="page-header__meta">
          <span className="badge badge--accent num">共 {proofItems.length} 道证明题</span>
        </div>
      </header>

      <section className="surface-card" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <input
          type="search"
          className="text-input"
          style={{ flex: 1, minWidth: 240 }}
          value={kw}
          onChange={(e) => setKw(e.target.value)}
          placeholder="搜索 Theorem、Lemma、Lyapunov、Zeno、UUB、dwell time、Young 不等式..."
        />
        <select
          className="select-input"
          value={paperFilter}
          onChange={(e) => setPaperFilter(e.target.value)}
        >
          <option value="all">全部论文</option>
          {papers.map((p) => (
            <option key={p.paperId} value={p.paperId}>
              {p.code} · {p.venueShort} {p.year} · {p.titleZh.slice(0, 26)}
            </option>
          ))}
        </select>
      </section>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {proofItems.map((q) => {
          const p = paperMap.get(q.paperId);
          const isOpen = Boolean(expanded[q.id]);
          return (
            <article key={q.id} className="surface-card">
              <div className="quiz-card-head" style={{ marginBottom: 8 }}>
                <div className="badge-row">
                  <span className="badge badge--ink num">{q.id}</span>
                  <span className="badge badge--accent num">
                    {p?.venueShort} {p?.year}
                  </span>
                  <span className="badge badge--warning">
                    {q.type === 'mcq' ? '证明辨析选择' : '完整推导解答'}
                  </span>
                  <span className="badge num">{q.evidence?.locator}</span>
                </div>
                <div className="btn-group">
                  {p && (
                    <button
                      type="button"
                      className="btn btn--secondary btn--xs"
                      onClick={() =>
                        onOpenLightbox({
                          mode: 'crop',
                          paper: p,
                          question: q,
                          page: q.evidence?.page || 1,
                        })
                      }
                    >
                      <Expand size={13} aria-hidden="true" />
                      <span>原文高亮图</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn--primary btn--xs"
                    onClick={() => onJumpQuestion(q.id)}
                  >
                    <Play size={13} aria-hidden="true" />
                    <span>进入刷题</span>
                  </button>
                </div>
              </div>

              <div className="section-hint" style={{ marginBottom: 8 }}>
                出自：{p?.titleZh}
              </div>

              <MathText text={q.stem} />

              <div style={{ marginTop: 12 }}>
                <button
                  type="button"
                  className="btn btn--secondary btn--xs"
                  onClick={() => setExpanded((prev) => ({ ...prev, [q.id]: !prev[q.id] }))}
                >
                  {isOpen ? '收起完整证明与高亮截图' : '展开完整证明步骤与原文高亮截图'}
                </button>
              </div>

              {isOpen && (
                <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div className="role-card role-card--answer">
                    <div className="role-card__meta">
                      <span className="badge badge--success">核心结论与完整数学证明</span>
                    </div>
                    <MathText text={q.answer} />
                    <div style={{ height: 10 }} />
                    <MathText text={q.explanation} />
                  </div>

                  {q.evidence && (
                    <div className="folio-pair folio-pair--compact">
                      <div className="folio-pair__quote">
                        {q.evidence.image && (
                          <div className="paper-evidence-shot">
                            <img
                              src={`./${q.evidence.image}`}
                              alt={`${q.id} 原文高亮截图`}
                              className="paper-evidence-shot__img"
                              loading="lazy"
                              onClick={() =>
                                onOpenLightbox({
                                  mode: 'crop',
                                  paper: p,
                                  question: q,
                                  page: q.evidence?.page || 1,
                                })
                              }
                            />
                          </div>
                        )}
                      </div>
                      <div className="folio-pair__note">
                        <div className="folio-pair__note-head">
                          <span className="folio-pair__note-title">原文逐字引用 · {q.evidence.locator}</span>
                        </div>
                        <p className="verbatim-text" style={{ margin: 0 }}>
                          “<VerbatimQuote text={q.evidence.verbatimQuote} keywords={q.evidence.highlightKeywords || q.evidence.highlightAnchors} />”
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
