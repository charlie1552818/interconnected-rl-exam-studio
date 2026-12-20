import React, { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, FileText, Play } from 'lucide-react';
import { MathText } from './MathText';
import { ScrollStrip } from './UiPrimitives';

export function OverviewView({ papers, state, onJumpToPaper, onOpenLightbox }) {
  const [venueFilter, setVenueFilter] = useState('all');
  const [query, setQuery] = useState('');

  const venues = useMemo(() => {
    const counts = new Map();
    papers.forEach((p) => {
      counts.set(p.venueShort, (counts.get(p.venueShort) || 0) + 1);
    });
    return Array.from(counts.entries());
  }, [papers]);

  const filtered = useMemo(() => {
    const kw = query.trim().toLowerCase();
    return papers.filter((p) => {
      if (venueFilter !== 'all' && p.venueShort !== venueFilter) return false;
      if (!kw) return true;
      return `${p.code} ${p.title} ${p.titleZh} ${p.authors} ${p.venue} ${(p.tags || []).join(' ')}`
        .toLowerCase()
        .includes(kw);
    });
  }, [papers, venueFilter, query]);

  return (
    <div className="mock-page">
      <header className="page-header">
        <div className="page-header__main">
          <h1>导图总览</h1>
          <p className="page-header__sub">
            收录全部 {papers.length} 篇 IEEE 旗舰汇刊与 CDC 控制顶会论文，每篇按六大板块拆解为独立刷题套卷，附原稿高亮截图与完整 PDF 浏览。
          </p>
        </div>
        <div className="page-header__meta">
          <span className="badge badge--accent num">{papers.length} 篇顶刊 · 6 大板块全覆盖</span>
        </div>
      </header>

      <section className="surface-card">
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center', marginBottom: 12 }}>
          <input
            type="search"
            className="text-input"
            style={{ flex: 1, minWidth: 260 }}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="按作者、题目、期刊或技术标签筛选论文..."
          />
        </div>
        <ScrollStrip role="group" ariaLabel="按期刊筛选论文">
          <button
            type="button"
            className={venueFilter === 'all' ? 'chip chip--active chip--sm' : 'chip chip--sm'}
            onClick={() => setVenueFilter('all')}
          >
            <span>全部期刊</span>
            <span className="chip__count num">{papers.length}</span>
          </button>
          {venues.map(([v, c]) => (
            <button
              key={v}
              type="button"
              className={venueFilter === v ? 'chip chip--active chip--sm' : 'chip chip--sm'}
              onClick={() => setVenueFilter(v)}
            >
              <span>{v}</span>
              <span className="chip__count num">{c}</span>
            </button>
          ))}
        </ScrollStrip>
      </section>

      <div className="paper-overview-grid">
        {filtered.map((p) => {
          const total = p.questions.length;
          const done = p.questions.filter(
            (q) => state.attempts?.[q.id]?.status && state.attempts[q.id].status !== 'pending'
          ).length;
          const mcqCount = p.questions.filter((q) => q.type === 'mcq').length;
          const solCount = total - mcqCount;
          const proofCount = p.questions.filter((q) => q.sectionId === 'proofs').length;

          return (
            <article key={p.paperId} className="surface-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
                <div className="badge-row">
                  <span className="badge badge--ink num">{p.code}</span>
                  <span className="badge badge--accent num">
                    {p.venueShort} {p.year}
                  </span>
                  <span className="badge num">{p.pageCount} 页</span>
                </div>
                <span className={`badge num ${done === total && total > 0 ? 'badge--success' : 'badge--warning'}`}>
                  已刷 {done}/{total}
                </span>
              </div>

              <div>
                <h3 style={{ margin: '0 0 4px', fontSize: 16, lineHeight: 1.45 }}>{p.titleZh}</h3>
                <div style={{ fontSize: 12.5, color: 'var(--color-text-3)', lineHeight: 1.5 }}>{p.title}</div>
                <div style={{ fontSize: 12, color: 'var(--color-text-2)', marginTop: 4 }}>{p.authors}</div>
              </div>

              <div style={{ fontSize: 13.5, lineHeight: 1.7, color: 'var(--color-text-2)' }}>
                <MathText text={p.summaryZh} as="span" />
              </div>

              <div className="badge-row">
                {(p.tags || []).map((t) => (
                  <span key={t} className="badge">
                    {t}
                  </span>
                ))}
              </div>

              <div className="paper-coverage-grid">
                {(p.sectionCoverage || []).map((sc) => (
                  <div key={sc.id} className="paper-coverage-item">
                    <CheckCircle2 size={13} color="var(--color-success)" />
                    <span>{sc.name}</span>
                    <span className="num" style={{ marginLeft: 'auto', color: 'var(--color-text-3)' }}>
                      {sc.pages}
                    </span>
                  </div>
                ))}
              </div>

              <div className="section-hint num">
                选择 {mcqCount} 道 · 解答证明 {solCount} 道 · 证明专项 {proofCount} 道
              </div>

              <div className="btn-group" style={{ marginTop: 'auto', paddingTop: 4 }}>
                <button
                  type="button"
                  className="btn btn--primary btn--sm"
                  style={{ flex: 1 }}
                  onClick={() => onJumpToPaper(p.paperId)}
                >
                  <Play size={14} aria-hidden="true" />
                  <span>进入套卷刷题</span>
                </button>
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() =>
                    onOpenLightbox({
                      mode: 'page',
                      paper: p,
                      question: p.questions[0],
                      page: 1,
                    })
                  }
                >
                  <FileText size={14} aria-hidden="true" />
                  <span>原稿</span>
                </button>
                {p.url && (
                  <a
                    href={p.url}
                    target="_blank"
                    rel="noreferrer"
                    className="icon-btn"
                    title="打开 IEEE 原文页"
                  >
                    <BookOpen size={15} aria-hidden="true" />
                  </a>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
