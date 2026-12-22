import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CloudMoon,
  Keyboard,
  Layers,
  Moon,
  Network,
  RefreshCw,
  Search,
  Sigma,
  Sun,
  Waves,
  X,
} from 'lucide-react';
import { MockBankView } from './components/MockBankView';
import { OverviewView } from './components/OverviewView';
import { ProofTopicsView } from './components/ProofTopicsView';
import { ReaderSearchView } from './components/ReaderSearchView';
import { LightboxModal } from './components/LightboxModal';
import { CommandPalette, ShortcutsModal } from './components/CommandPalette';
import { ProgressRing, ToastNotice } from './components/UiPrimitives';
import { loadState, saveState } from './utils/storage';
import {
  THEME_CYCLE,
  THEME_META,
  applyThemeToDom,
  cycleThemeManually,
  loadEffectiveTheme,
} from './utils/themeSchedule';

const NAV_ITEMS = [
  {
    id: 'framework',
    label: '导图总览',
    shortLabel: '导图',
    title: '34 篇 IEEE 权威期刊论文六大板块覆盖图谱与总览',
    icon: Network,
  },
  {
    id: 'proofs',
    label: '证明专题',
    shortLabel: '证明',
    title: '全库引理、定理与完整 Lyapunov / HJB / Zeno 证明专题',
    icon: Sigma,
  },
  {
    id: 'mockbank',
    label: '在线刷题',
    shortLabel: '刷题',
    title: '34 套顶刊论文共 701 题自动判分、错题强化与正确率走势',
    icon: Layers,
  },
  {
    id: 'reader',
    label: '原稿检索',
    shortLabel: '检索',
    title: '408 页完整原稿 PDF 逐页浏览与金橙高亮引文检索',
    icon: Search,
  },
];

function readInitialView() {
  const params = new URLSearchParams(window.location.search);
  const v = params.get('view');
  if (NAV_ITEMS.some((m) => m.id === v)) return v;
  return 'mockbank';
}

export default function App() {
  const [activeView, setActiveView] = useState(readInitialView);
  const [themeState, setThemeState] = useState(() => loadEffectiveTheme());
  const theme = themeState.theme;
  const [globalToast, setGlobalToast] = useState(null);
  const [swWaitingWorker, setSwWaitingWorker] = useState(null);
  const [mobileQuizFocus, setMobileQuizFocus] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [state, setState] = useState(loadState);
  const [papers, setPapers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [mockSubTab, setMockSubTab] = useState('paper');
  const [mockPaperId, setMockPaperId] = useState('');
  const [jumpQuestionId, setJumpQuestionId] = useState('');
  const [lightbox, setLightbox] = useState(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const isMac = useMemo(
    () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/i.test(navigator.platform || ''),
    []
  );

  // Sync theme using exact ds-exam-studio 4-theme token engine
  useEffect(() => {
    applyThemeToDom(theme);
  }, [theme]);

  // Automatic Beijing-time (UTC+8) UI schedule watcher (every 20s + visibility return)
  useEffect(() => {
    const syncByBeijingClock = () => {
      const next = loadEffectiveTheme();
      setThemeState((prev) => {
        if (prev.theme !== next.theme) {
          const root = document.documentElement;
          root.classList.add('theme-switching');
          applyThemeToDom(next.theme);
          window.requestAnimationFrame(() => {
            window.requestAnimationFrame(() => {
              root.classList.remove('theme-switching');
            });
          });
          setGlobalToast(
            `北京时间 ${next.scheduled.timeLabel}（${next.scheduled.slotLabel}），已自动切换至：${THEME_META[next.theme].label}`
          );
          window.setTimeout(() => setGlobalToast(null), 3000);
          return next;
        }
        if (
          prev.isManual !== next.isManual ||
          prev.scheduled.slotKey !== next.scheduled.slotKey ||
          prev.scheduled.timeLabel !== next.scheduled.timeLabel
        ) {
          return next;
        }
        return prev;
      });
    };

    const timerId = window.setInterval(syncByBeijingClock, 20000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncByBeijingClock();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timerId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Listen for Service Worker update readiness
  useEffect(() => {
    const onSwUpdate = (ev) => {
      const worker = ev?.detail?.waiting || null;
      if (worker) setSwWaitingWorker(worker);
    };
    window.addEventListener('irl-sw-update', onSwUpdate);
    return () => window.removeEventListener('irl-sw-update', onSwUpdate);
  }, []);

  // Reset mobile focus mode when leaving mockbank
  useEffect(() => {
    if (activeView !== 'mockbank') {
      setMobileQuizFocus(false);
    }
  }, [activeView]);

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    let active = true;
    fetch('./data/banks.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (active) {
          const normalized = Array.isArray(data)
            ? data.map((p) => ({
                ...p,
                questions: (p.questions || []).map((q) => ({
                  ...q,
                  paperId: q.paperId || p.paperId,
                })),
              }))
            : [];
          setPapers(normalized);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setLoadError(String(err));
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const switchView = (nextView) => {
    setActiveView(nextView);
    const url = new URL(window.location.href);
    url.searchParams.set('view', nextView);
    window.history.replaceState({}, '', url.toString());
  };

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (
        e.key === '?' &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)
      ) {
        e.preventDefault();
        setShortcutsOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const paperMap = useMemo(() => {
    const m = new Map();
    papers.forEach((p) => m.set(p.paperId, p));
    return m;
  }, [papers]);

  const allQuestions = useMemo(() => {
    const list = [];
    papers.forEach((p) => {
      (p.questions || []).forEach((q) => {
        list.push({ ...q, paperId: p.paperId });
      });
    });
    return list;
  }, [papers]);

  const dueCount = useMemo(() => {
    const now = Date.now();
    return allQuestions.filter((q) => state.spacedRep?.[q.id] && state.spacedRep[q.id].dueAt <= now)
      .length;
  }, [allQuestions, state.spacedRep]);

  const masteredCount = useMemo(
    () => allQuestions.filter((q) => state.attempts?.[q.id]?.status === 'correct').length,
    [allQuestions, state.attempts]
  );

  const masteryPct = allQuestions.length ? Math.round((masteredCount / allQuestions.length) * 100) : 0;

  const handleToggleTheme = useCallback(() => {
    const root = document.documentElement;
    root.classList.add('theme-switching');
    const next = cycleThemeManually(themeState.theme);
    applyThemeToDom(next.theme);
    setThemeState(next);
    setGlobalToast(
      next.isManual
        ? `已手动切换至：${THEME_META[next.theme].label}（当前时段内有效，下一北京时间时段自动恢复）`
        : `已恢复当前北京时间自动主题：${THEME_META[next.theme].label}`
    );
    window.setTimeout(() => setGlobalToast(null), 2600);
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        root.classList.remove('theme-switching');
      });
    });
  }, [themeState.theme]);

  const handleJumpPaper = (paperId) => {
    setMockPaperId(paperId);
    setMockSubTab('paper');
    switchView('mockbank');
  };

  const handleJumpQuestion = (qid) => {
    setJumpQuestionId(qid);
    switchView('mockbank');
  };

  const nextTheme = THEME_CYCLE[(THEME_CYCLE.indexOf(theme) + 1) % THEME_CYCLE.length];
  const themeTooltip = `当前：${THEME_META[theme].label}（${
    themeState.isManual ? '手动覆盖' : '自动'
  } · 北京时间 ${themeState.scheduled.timeLabel} ${themeState.scheduled.slotLabel}）· 点击切换至「${
    THEME_META[nextTheme].short
  }」`;

  return (
    <div className={mobileQuizFocus ? 'app-shell app-shell--quiz-focus' : 'app-shell'}>
      <ToastNotice message={globalToast} />
      <a href="#main-workspace" className="skip-link">
        跳到正文工作区
      </a>

      <header className={scrolled ? 'topbar topbar--scrolled' : 'topbar'}>
        <div className="topbar__inner">
          <a
            href="?view=framework"
            className="brand"
            onClick={(e) => {
              e.preventDefault();
              switchView('framework');
            }}
          >
            <span className="brand__mark" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <rect x="2.5" y="2.5" width="7" height="7" fill="currentColor" />
                <rect x="14.75" y="14.75" width="6.25" height="6.25" stroke="currentColor" strokeWidth="1.85" />
                <path d="M9.5 6H17.9V13.85" stroke="currentColor" strokeWidth="1.85" strokeLinecap="square" />
                <path
                  d="M12.5 3.6L15 6L12.5 8.4"
                  stroke="currentColor"
                  strokeWidth="1.85"
                  strokeLinecap="butt"
                  strokeLinejoin="miter"
                />
                <path d="M13.85 17.9H6V9.5" stroke="currentColor" strokeWidth="1.85" strokeLinecap="square" />
                <path
                  d="M11.5 15.5L9 17.9L11.5 20.3"
                  stroke="currentColor"
                  strokeWidth="1.85"
                  strokeLinecap="butt"
                  strokeLinejoin="miter"
                />
                <path
                  d="M8.6 14.1C11.1 14.1 12.9 9.9 15.4 9.9"
                  stroke="currentColor"
                  strokeWidth="1.85"
                  strokeLinecap="square"
                />
              </svg>
            </span>
            <span className="brand__name">互联非线性系统强化学习</span>
          </a>

          <nav className="primary-tabs" role="tablist" aria-label="论文复习工作台主视图">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const selected = activeView === item.id;
              return (
                <button
                  key={item.id}
                  id={`tab-${item.id}`}
                  type="button"
                  role="tab"
                  className="primary-tab"
                  aria-selected={selected}
                  aria-controls={`panel-${item.id}`}
                  title={item.title}
                  onClick={() => switchView(item.id)}
                >
                  <Icon size={16} aria-hidden="true" />
                  <span className="primary-tab__full">{item.label}</span>
                  <span className="primary-tab__short">{item.shortLabel}</span>
                </button>
              );
            })}
          </nav>

          <div className="topbar__actions">
            <button
              type="button"
              className="topbar-search-btn"
              onClick={() => setPaletteOpen(true)}
              aria-label="打开全局快搜与直达"
              title="打开全局快搜与直达"
            >
              <Search size={15} aria-hidden="true" />
              <span className="topbar-search-btn__label">搜索</span>
              <kbd className="kbd-hint">{isMac ? '⌘K' : 'Ctrl K'}</kbd>
            </button>

            {dueCount > 0 && (
              <button
                type="button"
                className="srs-due-pill num"
                onClick={() => {
                  setMockSubTab('due');
                  switchView('mockbank');
                }}
                title="点击前往今日待复习错题"
              >
                今日待复习 {dueCount} 题
              </button>
            )}

            <button
              type="button"
              className="progress-widget"
              onClick={() => switchView('mockbank')}
              title={`已掌握 ${masteredCount}/${allQuestions.length} · 占比 ${masteryPct}%`}
            >
              <ProgressRing value={masteredCount} max={allQuestions.length || 1} size={22} />
              <span className="progress-widget__pair num">
                <strong>
                  {masteredCount}/{allQuestions.length}
                </strong>
                <span>· {masteryPct}%</span>
              </span>
            </button>

            <button
              type="button"
              className="icon-btn topbar-help-btn"
              onClick={() => setShortcutsOpen(true)}
              aria-label="键盘快捷键速查"
              title="键盘快捷键速查"
            >
              <Keyboard size={16} aria-hidden="true" />
            </button>

            <button
              type="button"
              className="theme-cycle-btn"
              onClick={handleToggleTheme}
              aria-label={themeTooltip}
              title={themeTooltip}
            >
              {theme === 'suncoast' ? (
                <Waves size={16} aria-hidden="true" />
              ) : theme === 'suncoast-dark' ? (
                <CloudMoon size={16} aria-hidden="true" />
              ) : theme === 'light' ? (
                <Sun size={16} aria-hidden="true" />
              ) : (
                <Moon size={16} aria-hidden="true" />
              )}
              <span className="theme-cycle-btn__label">{THEME_META[theme].short}</span>
            </button>
          </div>
        </div>
      </header>

      <main id="main-workspace" className="workspace">
        <div
          id={`panel-${activeView}`}
          role="tabpanel"
          aria-labelledby={`tab-${activeView}`}
          className="workspace__panel"
        >
          {loading ? (
            <div className="surface-card" style={{ textAlign: 'center', padding: 48 }}>
              <strong>正在载入 34 篇 IEEE 顶刊论文与 701 道精读题库...</strong>
            </div>
          ) : loadError ? (
            <div className="surface-card" style={{ textAlign: 'center', padding: 48, color: 'var(--color-error)' }}>
              <strong>题库加载失败：{loadError}</strong>
            </div>
          ) : (
            <>
              {activeView === 'mockbank' && (
                <MockBankView
                  papers={papers}
                  allQuestions={allQuestions}
                  paperMap={paperMap}
                  state={state}
                  setState={setState}
                  initialSubTab={mockSubTab}
                  initialPaperId={mockPaperId}
                  jumpQuestionId={jumpQuestionId}
                  onClearJump={() => setJumpQuestionId('')}
                  onOpenLightbox={setLightbox}
                  onQuizFocusChange={setMobileQuizFocus}
                />
              )}

              {activeView === 'framework' && (
                <OverviewView
                  papers={papers}
                  state={state}
                  onJumpToPaper={handleJumpPaper}
                  onOpenLightbox={setLightbox}
                />
              )}

              {activeView === 'proofs' && (
                <ProofTopicsView
                  papers={papers}
                  allQuestions={allQuestions}
                  paperMap={paperMap}
                  state={state}
                  onJumpQuestion={handleJumpQuestion}
                  onOpenLightbox={setLightbox}
                />
              )}

              {activeView === 'reader' && (
                <ReaderSearchView
                  papers={papers}
                  paperMap={paperMap}
                  onJumpQuestion={handleJumpQuestion}
                  onOpenLightbox={setLightbox}
                />
              )}
            </>
          )}
        </div>
      </main>

      <nav className="mobile-bottom-nav" role="tablist" aria-label="移动端主导航">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const selected = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              className="mobile-bottom-nav__btn"
              aria-selected={selected}
              onClick={() => switchView(item.id)}
            >
              <Icon size={20} aria-hidden="true" />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      <LightboxModal payload={lightbox} onClose={() => setLightbox(null)} />
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        papers={papers}
        allQuestions={allQuestions}
        onSelectPaper={handleJumpPaper}
        onSelectQuestion={handleJumpQuestion}
      />
      {swWaitingWorker && (
        <div className="sw-update-toast no-print" role="status" aria-live="polite">
          <span>发现新版本内容已就绪</span>
          <button
            type="button"
            className="btn btn--primary btn--xs"
            onClick={() => swWaitingWorker.postMessage({ type: 'SKIP_WAITING' })}
          >
            <RefreshCw size={13} aria-hidden="true" />
            <span>点击刷新</span>
          </button>
          <button
            type="button"
            className="icon-btn icon-btn--xs"
            aria-label="稍后刷新"
            onClick={() => setSwWaitingWorker(null)}
          >
            <X size={14} aria-hidden="true" />
          </button>
        </div>
      )}

      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  );
}
