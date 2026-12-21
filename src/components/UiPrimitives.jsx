import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronLeft, ChevronRight, HelpCircle, Search, X } from 'lucide-react';

export function ProgressRing({ value, max, size = 22, strokeWidth = 2.6, ariaLabel }) {
  const pct = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - pct);
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="progress-ring"
      aria-label={ariaLabel}
      role={ariaLabel ? 'img' : undefined}
      aria-hidden={ariaLabel ? undefined : true}
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="var(--color-border-strong)"
        strokeWidth={strokeWidth}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="var(--color-accent)"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={offset}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </svg>
  );
}

export function UsageTipPopover({ label = '使用说明', summary, showRoleLegend = true }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDocClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className="tip-popover-wrap" ref={wrapRef}>
      <button
        type="button"
        className="btn btn--ghost btn--sm"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((v) => !v)}
      >
        <HelpCircle size={15} aria-hidden="true" />
        <span>{label}</span>
      </button>

      {open && (
        <div className="tip-popover" role="dialog" aria-label={label}>
          <div className="tip-popover__head">
            <strong>快速上手</strong>
            <button
              type="button"
              className="icon-btn icon-btn--xs"
              aria-label="关闭使用说明"
              onClick={() => setOpen(false)}
            >
              <X size={14} aria-hidden="true" />
            </button>
          </div>
          <p className="tip-popover__body">{summary}</p>
          {showRoleLegend && (
            <div className="role-legend" aria-label="内容区块样式图例">
              <div className="role-legend__title">全站统一色块图例</div>
              <div className="role-legend__grid">
                <span className="role-swatch role-swatch--question">原题：暖白强边框卡片</span>
                <span className="role-swatch role-swatch--guide">推导解析：暖灰柔底加墨色竖条</span>
                <span className="role-swatch role-swatch--textbook">论文原文：暖米底加金橙高亮与原稿截图</span>
                <span className="role-swatch role-swatch--answer">标准答案：松绿标答卡</span>
              </div>
            </div>
          )}
          <div className="tip-popover__meta num">
            <span>34 篇 IEEE 顶刊 · 701 题 · 408 页完整原稿</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function ScrollStrip({ children, className = '', role, ariaLabel }) {
  const scrollerRef = useRef(null);
  const [fadeLeft, setFadeLeft] = useState(false);
  const [fadeRight, setFadeRight] = useState(false);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return undefined;
    const update = () => {
      setFadeLeft(el.scrollLeft > 4);
      setFadeRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    };
    update();
    const raf = window.requestAnimationFrame(update);
    el.addEventListener('scroll', update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    const onWheel = (e) => {
      if (e.ctrlKey || e.metaKey) return;
      if (el.scrollWidth <= el.clientWidth + 4) return;
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const atStart = el.scrollLeft <= 1 && e.deltaY < 0;
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1 && e.deltaY > 0;
      if (atStart || atEnd) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      window.cancelAnimationFrame(raf);
      el.removeEventListener('scroll', update);
      el.removeEventListener('wheel', onWheel);
      ro.disconnect();
    };
  }, [children]);

  const scrollByStep = (dir) => {
    const el = scrollerRef.current;
    if (!el) return;
    const step = Math.max(220, Math.round(el.clientWidth * 0.65));
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  };

  return (
    <div
      className={`scroll-strip ${fadeLeft ? 'scroll-strip--fade-l' : ''} ${fadeRight ? 'scroll-strip--fade-r' : ''} ${className}`}
    >
      {fadeLeft && (
        <button
          type="button"
          className="scroll-strip__arrow scroll-strip__arrow--left"
          aria-label="向左滚动更多选项"
          onClick={() => scrollByStep(-1)}
        >
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
      )}
      <div ref={scrollerRef} className="scroll-strip__inner" role={role} aria-label={ariaLabel}>
        {children}
      </div>
      {fadeRight && (
        <button
          type="button"
          className="scroll-strip__arrow scroll-strip__arrow--right"
          aria-label="向右滚动更多选项"
          onClick={() => scrollByStep(1)}
        >
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon, title, description, action }) {
  return (
    <div className="empty-state">
      <div className="empty-state__icon" aria-hidden="true">
        {icon}
      </div>
      <h3 className="empty-state__title">{title}</h3>
      {description && <p className="empty-state__desc">{description}</p>}
      {action && <div className="empty-state__action">{action}</div>}
    </div>
  );
}

export function PaperCombobox({ papers, selectedPaperId, paperRounds, onSelectPaper }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef(null);
  const inputRef = useRef(null);

  const selectedPaper = papers.find((p) => p.paperId === selectedPaperId) || papers[0];
  const selectedRound = selectedPaper ? paperRounds?.[selectedPaper.paperId] || 1 : 1;

  useEffect(() => {
    if (!open) return undefined;
    const onDocClick = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const groups = [
      { label: '课题组核心与 IEEE TCYB', items: [] },
      { label: 'IEEE TNNLS', items: [] },
      { label: 'IEEE TSMC: Systems', items: [] },
      { label: 'IEEE TFS', items: [] },
      { label: 'IEEE T-ASE', items: [] },
      { label: 'IEEE TCAS-II · T-Rel · TETCI · CDC · OJCS', items: [] },
    ];
    for (const p of papers) {
      if (
        q &&
        !`${p.code} ${p.titleZh} ${p.title} ${p.authors} ${p.venueShort} ${p.year}`
          .toLowerCase()
          .includes(q)
      ) {
        continue;
      }
      if (p.paperId === 'P01' || p.paperId === 'P02' || p.venueShort === 'TCYB') groups[0].items.push(p);
      else if (p.venueShort === 'TNNLS') groups[1].items.push(p);
      else if (p.venueShort === 'TSMC-S') groups[2].items.push(p);
      else if (p.venueShort === 'TFS') groups[3].items.push(p);
      else if (p.venueShort === 'T-ASE') groups[4].items.push(p);
      else groups[5].items.push(p);
    }
    return groups.filter((g) => g.items.length > 0);
  }, [papers, query]);

  const mcqOf = (p) => (p.questions || []).filter((x) => x.type === 'mcq').length;
  const solOf = (p) => (p.questions || []).length - mcqOf(p);

  return (
    <div className="combobox" ref={wrapRef}>
      <button
        type="button"
        className="combobox__trigger"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label="选择论文套卷"
        onClick={() => setOpen((v) => !v)}
      >
        <div className="combobox__value">
          <span className="combobox__title">
            {selectedPaper
              ? `${selectedPaper.code} · [${selectedPaper.venueShort} ${selectedPaper.year}] ${selectedPaper.titleZh}`
              : '选择论文套卷'}
          </span>
          {selectedPaper && (
            <span className="combobox__meta num">
              {selectedPaper.questions.length} 题 · 选择 {mcqOf(selectedPaper)} + 解答 {solOf(selectedPaper)} · 第 {selectedRound} 轮
            </span>
          )}
        </div>
        <ChevronDown
          size={16}
          aria-hidden="true"
          className={open ? 'combobox__chev combobox__chev--open' : 'combobox__chev'}
        />
      </button>

      {open && (
        <div className="combobox__panel" role="listbox" aria-label={`全部 ${papers.length} 篇顶刊论文套卷`}>
          <div className="combobox__search">
            <Search size={14} aria-hidden="true" />
            <input
              ref={inputRef}
              type="search"
              className="combobox__input"
              placeholder="搜索论文编号、标题、作者或期刊..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button
                type="button"
                className="icon-btn icon-btn--xs"
                aria-label="清空搜索"
                onClick={() => setQuery('')}
              >
                <X size={13} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="combobox__list">
            {grouped.length === 0 ? (
              <div className="combobox__empty">未找到匹配的论文套卷</div>
            ) : (
              grouped.map((g) => (
                <div key={g.label} className="combobox__group">
                  <div className="combobox__group-label">
                    <span>{g.label}</span>
                    <span className="num">{g.items.length} 篇</span>
                  </div>
                  {g.items.map((p) => {
                    const active = p.paperId === selectedPaperId;
                    const round = paperRounds?.[p.paperId] || 1;
                    return (
                      <button
                        key={p.paperId}
                        type="button"
                        role="option"
                        aria-selected={active}
                        className={active ? 'combobox__opt combobox__opt--active' : 'combobox__opt'}
                        onClick={() => {
                          onSelectPaper(p.paperId);
                          setOpen(false);
                          setQuery('');
                        }}
                      >
                        <div className="combobox__opt-main">
                          <span className="combobox__opt-title">
                            <span className="combobox__opt-id num">{p.code}</span>
                            {p.titleZh}
                          </span>
                          <span className="combobox__opt-sub num">
                            {p.venueShort} {p.year} · {p.questions.length} 题 · 选择 {mcqOf(p)} + 解答 {solOf(p)} · 第 {round} 轮
                          </span>
                        </div>
                        {active && <Check size={15} className="combobox__opt-check" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function ToggleSwitch({ checked, onChange, label, id }) {
  return (
    <label className="switch-field" htmlFor={id}>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        className={checked ? 'switch switch--on' : 'switch'}
        onClick={() => onChange(!checked)}
      >
        <span className="switch__thumb" />
      </button>
      <span className="switch-field__label">{label}</span>
    </label>
  );
}

export function MobileSheet({ open, title, onClose, variant = 'drawer', children }) {
  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={variant === 'sheet' ? 'sheet-panel sheet-panel--bottom' : 'sheet-panel sheet-panel--left'}>
        <header className="sheet-panel__head">
          <strong>{title}</strong>
          <button type="button" className="icon-btn" aria-label={`关闭${title}`} onClick={onClose}>
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        <div className="sheet-panel__body">{children}</div>
      </div>
    </div>
  );
}

export function ToastNotice({ message }) {
  if (!message) return null;
  return (
    <div className="toast-notice" role="status" aria-live="polite">
      <Check size={15} aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
