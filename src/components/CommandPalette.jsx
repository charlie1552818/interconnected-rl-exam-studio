import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Keyboard, Layers, Search, Sigma, X } from 'lucide-react';

export function CommandPalette({ open, onClose, papers, allQuestions, onSelectPaper, onSelectQuestion }) {
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setCursor(0);
      window.setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open]);

  const items = useMemo(() => {
    const kw = query.trim().toLowerCase();
    const paperHits = papers
      .filter((p) => {
        if (!kw) return true;
        return `${p.code} ${p.title} ${p.titleZh} ${p.authors} ${p.venueShort} ${(p.tags || []).join(' ')}`
          .toLowerCase()
          .includes(kw);
      })
      .slice(0, 8)
      .map((p) => ({
        kind: 'paper',
        id: p.paperId,
        title: `${p.code} · ${p.titleZh}`,
        meta: `${p.venueShort} ${p.year} · ${p.authors} · 共 ${p.questions.length} 题`,
      }));

    const qHits = kw
      ? allQuestions
          .filter((q) =>
            `${q.id} ${q.stem} ${q.answer} ${q.evidence?.verbatimQuote || ''} ${q.sectionLabel}`
              .toLowerCase()
              .includes(kw)
          )
          .slice(0, 14)
          .map((q) => ({
            kind: 'question',
            id: q.id,
            title: `${q.id} · ${q.stem.replace(/\$/g, '').slice(0, 72)}`,
            meta: `${q.sectionLabel} · ${q.evidence?.locator || ''}`,
          }))
      : [];

    return [...paperHits, ...qHits];
  }, [query, papers, allQuestions]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setCursor((c) => Math.min(Math.max(0, items.length - 1), c + 1));
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setCursor((c) => Math.max(0, c - 1));
      }
      if (e.key === 'Enter' && items[cursor]) {
        const it = items[cursor];
        if (it.kind === 'paper') onSelectPaper(it.id);
        else onSelectQuestion(it.id);
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, items, cursor, onClose, onSelectPaper, onSelectQuestion]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="全局快搜与直达">
      <div className="palette-modal" onClick={(e) => e.stopPropagation()}>
        <div className="palette-modal__head">
          <Search size={17} aria-hidden="true" />
          <input
            ref={inputRef}
            className="palette-modal__input"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setCursor(0);
            }}
            placeholder="搜索论文编号、作者、期刊、定理、Lyapunov、HJB、Zeno..."
          />
          <button type="button" className="icon-btn icon-btn--xs" onClick={onClose} aria-label="关闭搜索">
            <X size={15} />
          </button>
        </div>

        <div className="palette-modal__list">
          {items.length === 0 ? (
            <div style={{ padding: 28, textAlign: 'center', color: 'var(--color-text-3)', fontSize: 13.5 }}>
              未找到匹配的论文或题目
            </div>
          ) : (
            items.map((it, idx) => (
              <button
                key={`${it.kind}-${it.id}`}
                type="button"
                className={idx === cursor ? 'palette-item palette-item--active' : 'palette-item'}
                onClick={() => {
                  if (it.kind === 'paper') onSelectPaper(it.id);
                  else onSelectQuestion(it.id);
                  onClose();
                }}
              >
                <span className="palette-item__icon" aria-hidden="true">
                  {it.kind === 'paper' ? <Layers size={15} /> : <Sigma size={15} />}
                </span>
                <span className="palette-item__body">
                  <span className="palette-item__title">{it.title}</span>
                  <span className="palette-item__meta">{it.meta}</span>
                </span>
                <ArrowRight size={14} className="palette-item__go" aria-hidden="true" />
              </button>
            ))
          )}
        </div>

        <div className="palette-modal__foot">
          <span>↑ / ↓ 选择 · Enter 直达 · Esc 关闭</span>
          <span className="num">{items.length} 条结果</span>
        </div>
      </div>
    </div>
  );
}

export function ShortcutsModal({ open, onClose }) {
  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="快捷键与使用说明">
      <div className="palette-modal" onClick={(e) => e.stopPropagation()}>
        <div className="palette-modal__head">
          <Keyboard size={17} aria-hidden="true" />
          <strong style={{ flex: 1 }}>键盘快捷键与图例说明</strong>
          <button type="button" className="icon-btn icon-btn--xs" onClick={onClose} aria-label="关闭">
            <X size={15} />
          </button>
        </div>
        <div style={{ padding: '16px 20px 20px', overflowY: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>快捷键</th>
                <th>功能</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="num">A – D / 1 – 4</td>
                <td>选择题快速选答</td>
              </tr>
              <tr>
                <td className="num">← / →</td>
                <td>切换上一题或下一题；原稿弹层中翻页</td>
              </tr>
              <tr>
                <td className="num">Ctrl K / ⌘ K</td>
                <td>打开全局快搜与直达面板</td>
              </tr>
              <tr>
                <td className="num">?</td>
                <td>打开或关闭快捷键说明</td>
              </tr>
              <tr>
                <td className="num">Esc</td>
                <td>关闭当前弹层或看图窗口</td>
              </tr>
            </tbody>
          </table>
          <div style={{ marginTop: 14, fontSize: 13, color: 'var(--color-text-2)', lineHeight: 1.75 }}>
            每篇论文均按引言与研究动机、系统建模与核心假设、控制器与强化学习算法设计、引理定理与完整数学证明、仿真实验与结论六大板块拆解，每题下方均附原稿 PDF 金橙高亮截图与英文逐字引用。
          </div>
        </div>
      </div>
    </div>
  );
}
