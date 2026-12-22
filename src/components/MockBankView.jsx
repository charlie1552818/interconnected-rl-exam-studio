import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Download,
  Eye,
  FileDown,
  FileText,
  Grid2x2,
  History,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Search,
  Send,
  Shuffle,
  Star,
  Timer,
  TrendingUp,
  Upload,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { MathText } from './MathText';
import { EvidencePanel } from './EvidencePanel';
import { AnalyticsDashboard } from './AnalyticsDashboard';
import {
  EmptyState,
  MobileSheet,
  PaperCombobox,
  ScrollStrip,
  ToastNotice,
  ToggleSwitch,
  UsageTipPopover,
} from './UiPrimitives';
import {
  SECTION_ORDER,
  downloadTextFile,
  exportExamMarkdown,
  exportWrongBookMarkdown,
  getShuffledOptions,
} from '../utils/storage';
import { captureAndCopyQuestionImage } from '../utils/questionScreenshot';

const SUBTABS = [
  { id: 'paper', label: '按论文套卷刷题' },
  { id: 'proofs', label: '★ 核心证明专项' },
  { id: 'exam100', label: '考场100分组卷' },
  { id: 'custom', label: '自由组卷冲刺' },
  { id: 'due', label: '今日复习' },
  { id: 'wrong', label: '错题本' },
  { id: 'bookmarks', label: '收藏夹' },
  { id: 'search', label: '全库检索' },
];

function shuffleArray(arr, seed = Date.now()) {
  const copy = [...arr];
  let s = seed >>> 0;
  for (let i = copy.length - 1; i > 0; i -= 1) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function formatCountdown(sec) {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function MockBankView({
  papers,
  allQuestions,
  paperMap,
  state,
  setState,
  initialSubTab = 'paper',
  initialPaperId = '',
  jumpQuestionId = '',
  onClearJump,
  onOpenLightbox,
  onQuizFocusChange,
}) {
  const [subTab, setSubTab] = useState(initialSubTab);
  const [selectedPaperId, setSelectedPaperId] = useState(
    initialPaperId || (papers[0]?.paperId ?? '')
  );
  const [typeFilter, setTypeFilter] = useState('all');
  const [sectionFilter, setSectionFilter] = useState('all');
  const [showDashboard, setShowDashboard] = useState(true);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [activeReinfUid, setActiveReinfUid] = useState(null);
  const [revealedMap, setRevealedMap] = useState({});
  const [showHistoryMap, setShowHistoryMap] = useState({});
  const [toastMsg, setToastMsg] = useState(null);
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

  const [timerDurationMin, setTimerDurationMin] = useState(90);
  const [timerRemainingSec, setTimerRemainingSec] = useState(90 * 60);
  const [timerRunning, setTimerRunning] = useState(false);

  const [examPreset, setExamPreset] = useState('balanced');
  const [exam100Ids, setExam100Ids] = useState([]);

  const [customSections, setCustomSections] = useState(SECTION_ORDER.map((s) => s.id));
  const [customMcqOnly, setCustomMcqOnly] = useState(false);
  const [customShuffle, setCustomShuffle] = useState(true);
  const [customCount, setCustomCount] = useState(20);
  const [customIds, setCustomIds] = useState([]);

  const [adhocIds, setAdhocIds] = useState(null);

  const [searchText, setSearchText] = useState('');
  const [searchPaper, setSearchPaper] = useState('all');
  const [searchSection, setSearchSection] = useState('all');
  const [searchType, setSearchType] = useState('all');
  const [searchOnlyWrong, setSearchOnlyWrong] = useState(false);
  const [searchOnlyBookmarked, setSearchOnlyBookmarked] = useState(false);
  const [searchPage, setSearchPage] = useState(1);

  const importRef = useRef(null);
  const captureRef = useRef(null);
  const captureTimerRef = useRef(null);
  const searchCardRefs = useRef(new Map());
  const [captureState, setCaptureState] = useState('idle');
  const [searchCaptureMap, setSearchCaptureMap] = useState({});

  const showToast = (msg) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 2200);
  };

  useEffect(
    () => () => {
      if (captureTimerRef.current) window.clearTimeout(captureTimerRef.current);
    },
    []
  );

  useEffect(() => {
    if (initialSubTab) setSubTab(initialSubTab);
  }, [initialSubTab]);

  useEffect(() => {
    if (!selectedPaperId && papers[0]?.paperId) {
      setSelectedPaperId(papers[0].paperId);
    }
  }, [papers, selectedPaperId]);

  useEffect(() => {
    if (initialPaperId && paperMap.has(initialPaperId)) {
      setSelectedPaperId(initialPaperId);
      setSubTab('paper');
      setCurrentIdx(0);
      setActiveReinfUid(null);
      setAdhocIds(null);
    }
  }, [initialPaperId, paperMap]);

  useEffect(() => {
    if (!jumpQuestionId) return;
    const q = allQuestions.find((x) => x.id === jumpQuestionId);
    if (q) {
      setSelectedPaperId(q.paperId);
      setSubTab('paper');
      setTypeFilter('all');
      setSectionFilter('all');
      setAdhocIds(null);
      setActiveReinfUid(null);
      const p = paperMap.get(q.paperId);
      if (p) {
        const idx = p.questions.findIndex((item) => item.id === jumpQuestionId);
        if (idx >= 0) setCurrentIdx(idx);
      }
    }
    if (onClearJump) onClearJump();
  }, [jumpQuestionId, allQuestions, paperMap, onClearJump]);

  const now = Date.now();
  const dueQuestions = useMemo(
    () =>
      allQuestions.filter((q) => {
        const sr = state.spacedRep?.[q.id];
        return sr && sr.dueAt <= now;
      }),
    [allQuestions, state.spacedRep, now]
  );

  const wrongQuestions = useMemo(
    () => allQuestions.filter((q) => state.wrongBook?.[q.id]),
    [allQuestions, state.wrongBook]
  );

  const bookmarkedQuestions = useMemo(
    () => allQuestions.filter((q) => state.bookmarks?.[q.id]),
    [allQuestions, state.bookmarks]
  );

  const proofQuestions = useMemo(
    () => allQuestions.filter((q) => q.sectionId === 'proofs'),
    [allQuestions]
  );

  const generateExam100 = (preset) => {
    let pool = [...allQuestions];
    if (preset === 'switched') {
      const switched = pool.filter((q) => {
        const p = paperMap.get(q.paperId);
        return (
          p &&
          (p.title.toLowerCase().includes('switched') ||
            p.title.toLowerCase().includes('predefined') ||
            p.title.toLowerCase().includes('event'))
        );
      });
      if (switched.length >= 26) pool = switched;
    } else if (preset === 'weak') {
      pool.sort((a, b) => {
        const aw = state.wrongBook?.[a.id] ? 0 : state.attempts?.[a.id] ? 2 : 1;
        const bw = state.wrongBook?.[b.id] ? 0 : state.attempts?.[b.id] ? 2 : 1;
        return aw - bw;
      });
    }
    const mcqs = shuffleArray(pool.filter((q) => q.type === 'mcq'), Date.now()).slice(0, 20);
    const sols = shuffleArray(pool.filter((q) => q.type === 'solution'), Date.now() + 97).slice(0, 6);
    setExam100Ids([...mcqs, ...sols].map((q) => q.id));
    setCurrentIdx(0);
    setActiveReinfUid(null);
  };

  useEffect(() => {
    if (subTab === 'exam100' && exam100Ids.length === 0 && allQuestions.length > 0) {
      generateExam100(examPreset);
    }
  }, [subTab, exam100Ids.length, allQuestions.length]);

  const generateCustomSprint = () => {
    let pool = allQuestions.filter((q) => customSections.includes(q.sectionId));
    if (customMcqOnly) pool = pool.filter((q) => q.type === 'mcq');
    if (customShuffle) pool = shuffleArray(pool, Date.now());
    const sliced = customCount === 0 ? pool : pool.slice(0, customCount);
    setCustomIds(sliced.map((q) => q.id));
    setCurrentIdx(0);
    setActiveReinfUid(null);
  };

  useEffect(() => {
    if (subTab === 'custom' && customIds.length === 0 && allQuestions.length > 0) {
      generateCustomSprint();
    }
  }, [subTab, customIds.length, allQuestions.length]);

  const qById = useMemo(() => {
    const m = new Map();
    allQuestions.forEach((q) => m.set(q.id, q));
    return m;
  }, [allQuestions]);

  const baseQueue = useMemo(() => {
    if (adhocIds && adhocIds.length > 0) {
      return adhocIds.map((id) => qById.get(id)).filter(Boolean);
    }
    if (subTab === 'paper') {
      const p = paperMap.get(selectedPaperId) || papers[0];
      return p ? p.questions : [];
    }
    if (subTab === 'proofs') return proofQuestions;
    if (subTab === 'exam100') return exam100Ids.map((id) => qById.get(id)).filter(Boolean);
    if (subTab === 'custom') return customIds.map((id) => qById.get(id)).filter(Boolean);
    if (subTab === 'due') return dueQuestions;
    if (subTab === 'wrong') return wrongQuestions;
    if (subTab === 'bookmarks') return bookmarkedQuestions;
    return [];
  }, [
    adhocIds,
    subTab,
    selectedPaperId,
    paperMap,
    papers,
    proofQuestions,
    exam100Ids,
    customIds,
    dueQuestions,
    wrongQuestions,
    bookmarkedQuestions,
    qById,
  ]);

  const filteredQueue = useMemo(
    () =>
      baseQueue.filter((q) => {
        if (typeFilter !== 'all' && q.type !== typeFilter) return false;
        if (sectionFilter !== 'all' && q.sectionId !== sectionFilter) return false;
        return true;
      }),
    [baseQueue, typeFilter, sectionFilter]
  );

  useEffect(() => {
    if (currentIdx >= filteredQueue.length && filteredQueue.length > 0) {
      setCurrentIdx(0);
    }
  }, [filteredQueue.length, currentIdx]);

  useEffect(() => {
    if (onQuizFocusChange) {
      onQuizFocusChange(subTab !== 'search' && filteredQueue.length > 0);
    }
    return () => {
      if (onQuizFocusChange) onQuizFocusChange(false);
    };
  }, [subTab, filteredQueue.length, onQuizFocusChange]);

  useEffect(() => {
    if (!timerRunning || state.gradingMode !== 'exam') return undefined;
    const id = window.setInterval(() => {
      setTimerRemainingSec((s) => {
        if (s <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, state.gradingMode]);

  const reinfList = state.reinforcement || [];
  const activeReinfItem = activeReinfUid ? reinfList.find((r) => r.uid === activeReinfUid) : null;
  const activeQuestion = activeReinfItem
    ? qById.get(activeReinfItem.qid)
    : filteredQueue[currentIdx] || null;
  const activePaper = activeQuestion
    ? paperMap.get(activeQuestion.paperId || selectedPaperId)
    : paperMap.get(selectedPaperId) || papers[0] || null;
  const activeRound = activePaper ? state.roundByPaper?.[activePaper.paperId] || 1 : 1;

  const seedOffset = activeQuestion
    ? (state.shuffleSeeds?.[activeQuestion.id] || 0) +
      (activeReinfItem ? activeReinfItem.seed : 0) +
      (subTab === 'due' || subTab === 'wrong' ? 7 : 0)
    : 0;
  const optionBundle = useMemo(() => {
    if (!activeQuestion || activeQuestion.type !== 'mcq') return null;
    return getShuffledOptions(activeQuestion, state.shuffleOptions, seedOffset);
  }, [activeQuestion, state.shuffleOptions, seedOffset]);

  const attempt = activeQuestion ? state.attempts?.[activeQuestion.id] : null;
  const isUnlockedRetry = Boolean(activeReinfItem) || subTab === 'due' || subTab === 'wrong';

  useEffect(() => {
    setCaptureState('idle');
  }, [activeQuestion?.id]);
  const isLockedInstant =
    !isUnlockedRetry &&
    state.gradingMode === 'instant' &&
    attempt &&
    (attempt.status === 'correct' || attempt.status === 'wrong');

  const enqueueReinforcement = (prevState, wrongQ) => {
    const existing = prevState.reinforcement || [];
    const uidRetry = `retry-${wrongQ.id}-${Date.now()}`;
    const next = [...existing];
    if (!existing.some((x) => x.kind === 'retry' && x.qid === wrongQ.id)) {
      next.push({
        uid: uidRetry,
        qid: wrongQ.id,
        kind: 'retry',
        seed: Math.floor(Math.random() * 999) + 1,
      });
    }
    const relatedCandidates = allQuestions.filter(
      (q) =>
        q.id !== wrongQ.id &&
        (q.paperId === wrongQ.paperId || q.sectionId === wrongQ.sectionId) &&
        !existing.some((x) => x.qid === q.id)
    );
    relatedCandidates.slice(0, 2).forEach((rq, idx) => {
      next.push({
        uid: `rel-${rq.id}-${Date.now()}-${idx}`,
        qid: rq.id,
        kind: 'related',
        seed: idx + 11,
      });
    });
    return next.slice(-60);
  };

  const handleSelectMcq = (opt) => {
    if (!activeQuestion || !optionBundle || isLockedInstant) return;
    const isCorrect = opt.origKey === activeQuestion.answer;

    if (state.gradingMode === 'exam' && !activeReinfItem) {
      setState((prev) => ({
        ...prev,
        attempts: {
          ...prev.attempts,
          [activeQuestion.id]: {
            ...(prev.attempts?.[activeQuestion.id] || {}),
            status: 'pending',
            selectedKey: opt.displayKey,
            origSelectedKey: opt.origKey,
            round: activeRound,
            updatedAt: Date.now(),
          },
        },
      }));
      return;
    }

    setState((prev) => {
      const oldAtt = prev.attempts?.[activeQuestion.id];
      const history = [
        ...(oldAtt?.history || []),
        {
          time: new Date().toLocaleTimeString(),
          result: isCorrect ? 'correct' : 'wrong',
          chosen: opt.origKey,
          round: activeRound,
        },
      ].slice(-12);
      const nextWrong = { ...(prev.wrongBook || {}) };
      const nextSr = { ...(prev.spacedRep || {}) };
      let nextReinf = prev.reinforcement || [];

      if (isCorrect) {
        delete nextWrong[activeQuestion.id];
        const prevInt = nextSr[activeQuestion.id]?.intervalDays || 1;
        const nextInt = Math.min(14, prevInt * 2);
        nextSr[activeQuestion.id] = {
          intervalDays: nextInt,
          dueAt: Date.now() + nextInt * 86400000,
        };
        if (activeReinfItem) {
          nextReinf = nextReinf.filter((r) => r.uid !== activeReinfItem.uid);
        }
      } else {
        nextWrong[activeQuestion.id] = {
          count: (nextWrong[activeQuestion.id]?.count || 0) + 1,
          lastWrongAt: Date.now(),
        };
        nextSr[activeQuestion.id] = { intervalDays: 1, dueAt: Date.now() + 86400000 };
        nextReinf = enqueueReinforcement(prev, activeQuestion);
      }

      return {
        ...prev,
        attempts: {
          ...prev.attempts,
          [activeQuestion.id]: {
            status: isCorrect ? 'correct' : 'wrong',
            selectedKey: opt.displayKey,
            origSelectedKey: opt.origKey,
            round: activeRound,
            updatedAt: Date.now(),
            history,
          },
        },
        wrongBook: nextWrong,
        spacedRep: nextSr,
        reinforcement: nextReinf,
      };
    });
  };

  const handleSelfGrade = (grade) => {
    if (!activeQuestion) return;
    setState((prev) => {
      const oldAtt = prev.attempts?.[activeQuestion.id];
      const history = [
        ...(oldAtt?.history || []),
        { time: new Date().toLocaleTimeString(), result: grade, chosen: '自评', round: activeRound },
      ].slice(-12);
      const nextWrong = { ...(prev.wrongBook || {}) };
      const nextSr = { ...(prev.spacedRep || {}) };
      let nextReinf = prev.reinforcement || [];

      if (grade === 'correct') {
        delete nextWrong[activeQuestion.id];
        const prevInt = nextSr[activeQuestion.id]?.intervalDays || 1;
        const nextInt = Math.min(14, prevInt * 2);
        nextSr[activeQuestion.id] = {
          intervalDays: nextInt,
          dueAt: Date.now() + nextInt * 86400000,
        };
        if (activeReinfItem) {
          nextReinf = nextReinf.filter((r) => r.uid !== activeReinfItem.uid);
        }
      } else if (grade === 'wrong') {
        nextWrong[activeQuestion.id] = {
          count: (nextWrong[activeQuestion.id]?.count || 0) + 1,
          lastWrongAt: Date.now(),
        };
        nextSr[activeQuestion.id] = { intervalDays: 1, dueAt: Date.now() + 86400000 };
        nextReinf = enqueueReinforcement(prev, activeQuestion);
      } else {
        nextSr[activeQuestion.id] = { intervalDays: 1, dueAt: Date.now() + 86400000 };
      }

      return {
        ...prev,
        attempts: {
          ...prev.attempts,
          [activeQuestion.id]: {
            ...(oldAtt || {}),
            status: grade,
            round: activeRound,
            updatedAt: Date.now(),
            history,
          },
        },
        wrongBook: nextWrong,
        spacedRep: nextSr,
        reinforcement: nextReinf,
      };
    });
  };

  const handleRedoCurrent = () => {
    if (!activeQuestion) return;
    setState((prev) => {
      const nextAtt = { ...(prev.attempts || {}) };
      delete nextAtt[activeQuestion.id];
      return {
        ...prev,
        attempts: nextAtt,
        shuffleSeeds: {
          ...(prev.shuffleSeeds || {}),
          [activeQuestion.id]: (prev.shuffleSeeds?.[activeQuestion.id] || 0) + 1,
        },
      };
    });
    setRevealedMap((prev) => ({ ...prev, [activeQuestion.id]: false }));
    showToast('已重置当前题目并重新乱序选项');
  };

  const handleSettleRound = () => {
    if (filteredQueue.length === 0) return;
    setState((prev) => {
      const nextAttempts = { ...(prev.attempts || {}) };
      const nextWrong = { ...(prev.wrongBook || {}) };
      let correct = 0;
      const wrongIds = [];

      filteredQueue.forEach((q) => {
        const att = nextAttempts[q.id];
        if (!att) return;
        if (q.type === 'mcq' && att.status === 'pending') {
          const ok = att.origSelectedKey === q.answer;
          nextAttempts[q.id] = { ...att, status: ok ? 'correct' : 'wrong' };
          if (ok) {
            correct += 1;
            delete nextWrong[q.id];
          } else {
            wrongIds.push(q.id);
            nextWrong[q.id] = { count: (nextWrong[q.id]?.count || 0) + 1, lastWrongAt: Date.now() };
          }
        } else if (att.status === 'correct') {
          correct += 1;
        } else if (att.status === 'wrong') {
          wrongIds.push(q.id);
        }
      });

      const accuracy = Math.round((correct / filteredQueue.length) * 100);
      const title =
        subTab === 'paper' && activePaper
          ? `${activePaper.code} · ${activePaper.venueShort} ${activePaper.year}`
          : SUBTABS.find((t) => t.id === subTab)?.label || '刷题轮次';

      const subRecord = {
        id: `sub-${Date.now()}`,
        time: new Date().toLocaleTimeString(),
        title,
        round: activeRound,
        correct,
        total: filteredQueue.length,
        accuracy,
        wrongIds,
      };

      return {
        ...prev,
        attempts: nextAttempts,
        wrongBook: nextWrong,
        submissions: [...(prev.submissions || []), subRecord],
      };
    });
    showToast('已结算并记入历次正确率曲线');
  };

  const handleStartNextRound = () => {
    if (filteredQueue.length === 0) return;
    setState((prev) => {
      const nextAtt = { ...(prev.attempts || {}) };
      const nextSeeds = { ...(prev.shuffleSeeds || {}) };
      filteredQueue.forEach((q) => {
        delete nextAtt[q.id];
        nextSeeds[q.id] = (nextSeeds[q.id] || 0) + 1;
      });
      const nextRounds = { ...(prev.roundByPaper || {}) };
      if (subTab === 'paper' && selectedPaperId) {
        nextRounds[selectedPaperId] = (nextRounds[selectedPaperId] || 1) + 1;
      }
      return {
        ...prev,
        attempts: nextAtt,
        shuffleSeeds: nextSeeds,
        roundByPaper: nextRounds,
      };
    });
    setCurrentIdx(0);
    setActiveReinfUid(null);
    setRevealedMap({});
    showToast(`已开启第 ${activeRound + 1} 轮重刷`);
  };

  useEffect(() => {
    const onKey = (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (subTab === 'search') return;
      if (e.key === 'ArrowLeft') {
        setActiveReinfUid(null);
        setCurrentIdx((i) => Math.max(0, i - 1));
      } else if (e.key === 'ArrowRight') {
        setActiveReinfUid(null);
        setCurrentIdx((i) => Math.min(Math.max(0, filteredQueue.length - 1), i + 1));
      } else if (activeQuestion?.type === 'mcq' && optionBundle) {
        const map = { a: 0, b: 1, c: 2, d: 3, '1': 0, '2': 1, '3': 2, '4': 3 };
        const idx = map[e.key.toLowerCase()];
        if (idx !== undefined && optionBundle.options[idx]) {
          handleSelectMcq(optionBundle.options[idx]);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [subTab, filteredQueue.length, activeQuestion, optionBundle, isLockedInstant, state.gradingMode]);

  const queueStats = useMemo(() => {
    let done = 0;
    let correct = 0;
    let wrong = 0;
    let fuzzy = 0;
    let mcqDone = 0;
    let mcqTotal = 0;
    let solDone = 0;
    let solTotal = 0;
    filteredQueue.forEach((q) => {
      const a = state.attempts?.[q.id];
      if (q.type === 'mcq') mcqTotal += 1;
      else solTotal += 1;
      if (a?.status && a.status !== 'pending') {
        done += 1;
        if (q.type === 'mcq') mcqDone += 1;
        else solDone += 1;
        if (a.status === 'correct') correct += 1;
        else if (a.status === 'wrong') wrong += 1;
        else if (a.status === 'fuzzy') fuzzy += 1;
      }
    });
    const liveAcc = done > 0 ? Math.round((correct / done) * 100) : null;
    const totalPct = filteredQueue.length > 0 ? Math.round((done / filteredQueue.length) * 100) : 0;
    return { done, correct, wrong, fuzzy, mcqDone, mcqTotal, solDone, solTotal, liveAcc, totalPct };
  }, [filteredQueue, state.attempts]);

  const searchResults = useMemo(() => {
    if (subTab !== 'search') return [];
    const kw = searchText.trim().toLowerCase();
    return allQuestions.filter((q) => {
      if (searchPaper !== 'all' && q.paperId !== searchPaper) return false;
      if (searchSection !== 'all' && q.sectionId !== searchSection) return false;
      if (searchType !== 'all' && q.type !== searchType) return false;
      if (searchOnlyWrong && !state.wrongBook?.[q.id]) return false;
      if (searchOnlyBookmarked && !state.bookmarks?.[q.id]) return false;
      if (!kw) return true;
      const p = paperMap.get(q.paperId);
      const hay = `${q.id} ${q.stem} ${q.answer} ${q.explanation} ${q.evidence?.verbatimQuote || ''} ${p?.title || ''} ${p?.titleZh || ''} ${p?.authors || ''}`.toLowerCase();
      return hay.includes(kw);
    });
  }, [
    subTab,
    allQuestions,
    searchText,
    searchPaper,
    searchSection,
    searchType,
    searchOnlyWrong,
    searchOnlyBookmarked,
    state.wrongBook,
    state.bookmarks,
    paperMap,
  ]);

  const totalSearchPages = Math.max(1, Math.ceil(searchResults.length / 20));
  const pagedSearch = searchResults.slice((searchPage - 1) * 20, searchPage * 20);
  const mcqTotalAll = allQuestions.filter((q) => q.type === 'mcq').length;
  const solTotalAll = allQuestions.length - mcqTotalAll;
  const paperIdx = papers.findIndex((p) => p.paperId === selectedPaperId);

  const handleImportJson = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        setState((prev) => ({ ...prev, ...parsed }));
        showToast('已导入刷题进度备份');
      } catch {
        alert('备份文件解析失败，请确认是导出的 JSON 进度文件。');
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  const handleCopyPrompt = async () => {
    if (!activeQuestion || !activePaper) return;
    const prompt = `请深度讲解以下 IEEE 论文考题与数学推导：\n出处：${activePaper.title} (${activePaper.venue} ${activePaper.year})\n题干：${activeQuestion.stem}\n原文定位：${activeQuestion.evidence?.locator}\n原文引用："${activeQuestion.evidence?.verbatimQuote}"`;
    try {
      await navigator.clipboard.writeText(prompt);
      showToast('已复制精讲提问词');
    } catch {
      // ignore
    }
  };

  const handleCaptureQuestion = () => {
    const targetEl = captureRef.current;
    if (!targetEl || !activeQuestion || !activePaper || captureState === 'busy') return;
    if (captureTimerRef.current) {
      window.clearTimeout(captureTimerRef.current);
      captureTimerRef.current = null;
    }
    setCaptureState('busy');
    // Call synchronously inside click handler to preserve ClipboardItem user gesture
    captureAndCopyQuestionImage(targetEl, {
      fileName: `${activeQuestion.id}-${activePaper.code}`,
    })
      .then((res) => {
        const nextState = res.method === 'clipboard' ? 'copied' : 'downloaded';
        setCaptureState(nextState);
        showToast(
          res.method === 'clipboard'
            ? '题目与作答截图已写入剪贴板，可直接 Ctrl+V 粘贴'
            : '当前环境未开放剪贴板图片写入，已自动下载 PNG 截图'
        );
        captureTimerRef.current = window.setTimeout(() => setCaptureState('idle'), 2400);
      })
      .catch(() => {
        setCaptureState('idle');
        showToast('题目截图生成失败，请稍后重试');
      });
  };

  const handleCaptureSearchCard = (q, paper) => {
    const targetEl = searchCardRefs.current.get(q.id);
    if (!targetEl || searchCaptureMap[q.id] === 'busy') return;
    setSearchCaptureMap((prev) => ({ ...prev, [q.id]: 'busy' }));
    captureAndCopyQuestionImage(targetEl, {
      fileName: `${q.id}-${paper?.code || q.paperId}`,
    })
      .then((res) => {
        const nextState = res.method === 'clipboard' ? 'copied' : 'downloaded';
        setSearchCaptureMap((prev) => ({ ...prev, [q.id]: nextState }));
        showToast(
          res.method === 'clipboard'
            ? '题目与作答截图已写入剪贴板，可直接 Ctrl+V 粘贴'
            : '当前环境未开放剪贴板图片写入，已自动下载 PNG 截图'
        );
        window.setTimeout(() => {
          setSearchCaptureMap((prev) => ({ ...prev, [q.id]: 'idle' }));
        }, 2200);
      })
      .catch(() => {
        setSearchCaptureMap((prev) => ({ ...prev, [q.id]: 'idle' }));
        showToast('题目截图生成失败，请稍后重试');
      });
  };

  return (
    <div className="mock-page">
      <ToastNotice message={toastMsg} />

      {/* Exact ds-exam-studio Page Header */}
      <header className="page-header">
        <div className="page-header__main">
          <h1>在线刷题</h1>
          <p className="page-header__sub">
            {papers.length} 套 IEEE 顶刊论文共 {allQuestions.length} 题 · {mcqTotalAll} 道自动判分选择 + {solTotalAll} 道完整数学证明解答，每题均附原稿金橙高亮截图与逐字引用。
          </p>
        </div>
        <div className="page-header__meta">
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() => setShowDashboard((v) => !v)}
          >
            <TrendingUp size={14} aria-hidden="true" />
            <span>{showDashboard ? '收起曲线' : `正确率曲线 ${state.submissions?.length || 0}`}</span>
          </button>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() =>
              downloadTextFile(
                `错题本_${new Date().toISOString().slice(0, 10)}.md`,
                exportWrongBookMarkdown(papers, state),
                'text/markdown;charset=utf-8'
              )
            }
          >
            <FileDown size={14} aria-hidden="true" />
            <span>导出错题 .md</span>
          </button>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() =>
              downloadTextFile(
                `刷题进度备份_${new Date().toISOString().slice(0, 10)}.json`,
                JSON.stringify(state, null, 2),
                'application/json;charset=utf-8'
              )
            }
          >
            <Download size={14} aria-hidden="true" />
            <span>导出进度</span>
          </button>
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            onClick={() => importRef.current?.click()}
          >
            <Upload size={14} aria-hidden="true" />
            <span>导入备份</span>
          </button>
          <UsageTipPopover summary="支持即时判分和整卷模考双模式，键盘 A–D 或 1–4 快速作答，左右方向键切题。即时模式下答错自动在右侧答题卡追加原题重刷与同板块关联强化，每道题下方附原稿金橙高亮截图与整页原稿查看。" />
          <input
            ref={importRef}
            type="file"
            accept="application/json"
            className="visually-hidden"
            onChange={handleImportJson}
          />
        </div>
      </header>

      {/* 5-KPI + Trend Chart + Weakness Analysis Dashboard */}
      <AnalyticsDashboard
        papers={papers}
        allQuestions={allQuestions}
        state={state}
        showChart={showDashboard}
        onPracticeFilter={(filter) => {
          setAdhocIds(null);
          setSubTab('custom');
          if (filter.type) {
            setCustomIds(allQuestions.filter((q) => q.type === filter.type).map((q) => q.id));
          } else if (filter.sectionId) {
            setCustomIds(allQuestions.filter((q) => q.sectionId === filter.sectionId).map((q) => q.id));
          }
          setCurrentIdx(0);
          setActiveReinfUid(null);
        }}
        onRedoWrongSubmission={(ids) => {
          setAdhocIds(ids);
          setCurrentIdx(0);
          setActiveReinfUid(null);
        }}
      />

      {/* Exact ds-exam-studio Underline Sub-tabs + Mode Segmented Control */}
      <div className="subtabs-bar">
        <ScrollStrip role="tablist" ariaLabel="刷题入口模式" className="underline-tabs-strip">
          {SUBTABS.map((t) => {
            let count = null;
            if (t.id === 'paper') count = papers.length;
            if (t.id === 'proofs') count = proofQuestions.length;
            if (t.id === 'exam100') count = 26;
            if (t.id === 'due') count = dueQuestions.length;
            if (t.id === 'wrong') count = wrongQuestions.length;
            if (t.id === 'bookmarks') count = bookmarkedQuestions.length;
            if (t.id === 'search') count = allQuestions.length;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                className="underline-tab"
                aria-selected={subTab === t.id}
                onClick={() => {
                  setSubTab(t.id);
                  setAdhocIds(null);
                  setActiveReinfUid(null);
                  setCurrentIdx(0);
                }}
              >
                <span>{t.label}</span>
                {count !== null && <span className="underline-tab__count num">{count}</span>}
              </button>
            );
          })}
        </ScrollStrip>

        {subTab !== 'search' && (
          <div className="segmented" role="group" aria-label="判分方式">
            <button
              type="button"
              className="segmented__btn"
              aria-pressed={state.gradingMode === 'instant'}
              onClick={() => setState((prev) => ({ ...prev, gradingMode: 'instant' }))}
            >
              即时判分
            </button>
            <button
              type="button"
              className="segmented__btn"
              aria-pressed={state.gradingMode === 'exam'}
              onClick={() => setState((prev) => ({ ...prev, gradingMode: 'exam' }))}
            >
              整卷模考
            </button>
          </div>
        )}
      </div>

      {/* Mode A: Exact ds-exam-studio Paper Picker Bar with Prev/Next + PaperCombobox + Source PDF */}
      {subTab === 'paper' && (
        <div className="paper-picker-bar">
          <div className="paper-picker-nav">
            <button
              type="button"
              className="btn btn--secondary btn--sm paper-picker-nav__step"
              disabled={paperIdx <= 0}
              onClick={() => {
                setSelectedPaperId(papers[paperIdx - 1].paperId);
                setCurrentIdx(0);
                setActiveReinfUid(null);
              }}
            >
              <ArrowLeft size={14} aria-hidden="true" />
              <span>上一套</span>
            </button>
            <div className="paper-picker-bar__combo">
              <PaperCombobox
                papers={papers}
                selectedPaperId={selectedPaperId}
                paperRounds={state.roundByPaper}
                onSelectPaper={(id) => {
                  setSelectedPaperId(id);
                  setCurrentIdx(0);
                  setActiveReinfUid(null);
                }}
              />
            </div>
            <button
              type="button"
              className="btn btn--secondary btn--sm paper-picker-nav__step"
              disabled={paperIdx >= papers.length - 1}
              onClick={() => {
                setSelectedPaperId(papers[paperIdx + 1].paperId);
                setCurrentIdx(0);
                setActiveReinfUid(null);
              }}
            >
              <span>下一套</span>
              <ArrowRight size={14} aria-hidden="true" />
            </button>
          </div>

          {activePaper && (
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={() =>
                onOpenLightbox({
                  mode: 'page',
                  paper: activePaper,
                  question: activeQuestion,
                  page: 1,
                })
              }
            >
              <FileText size={14} aria-hidden="true" />
              <span>查看整篇原稿 PDF · {activePaper.pageCount} 页</span>
            </button>
          )}
        </div>
      )}

      {/* Mode: Exam 100 */}
      {subTab === 'exam100' && (
        <section className="surface-card" style={{ marginBottom: 14, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <strong>考场 100 分组卷 · 选择 20×2分 + 解答证明 6×10分</strong>
          {[
            { id: 'balanced', label: '全库均衡模考' },
            { id: 'switched', label: '切换与事件触发重心卷' },
            { id: 'weak', label: '错题与未刷优先冲刺' },
          ].map((p) => (
            <button
              key={p.id}
              type="button"
              className={examPreset === p.id ? 'chip chip--active chip--sm' : 'chip chip--sm'}
              onClick={() => {
                setExamPreset(p.id);
                generateExam100(p.id);
              }}
            >
              {p.label}
            </button>
          ))}
          <button type="button" className="btn btn--secondary btn--xs" onClick={() => generateExam100(examPreset)}>
            <Shuffle size={13} aria-hidden="true" />
            <span>重新随机组一套</span>
          </button>
          <button
            type="button"
            className="btn btn--primary btn--xs"
            onClick={() =>
              downloadTextFile(
                `全真100分论文试卷_${new Date().toISOString().slice(0, 10)}.md`,
                exportExamMarkdown('互联非线性系统强化学习全真 100 分模考卷', filteredQueue, paperMap),
                'text/markdown;charset=utf-8'
              )
            }
          >
            <FileDown size={13} aria-hidden="true" />
            <span>导出 100 分试卷 .md</span>
          </button>
        </section>
      )}

      {/* Mode: Custom Sprint */}
      {subTab === 'custom' && (
        <section className="surface-card custom-gen-card" style={{ marginBottom: 14 }}>
          <div className="content-section__head">
            <h3>自定义板块与题量冲刺卷</h3>
            <button type="button" className="btn btn--primary btn--sm" onClick={generateCustomSprint}>
              <Shuffle size={14} aria-hidden="true" />
              <span>生成新一轮冲刺卷</span>
            </button>
          </div>
          <ScrollStrip role="group" ariaLabel="选择抽题板块" className="custom-gen-card__chips">
            <button
              type="button"
              className={customSections.length === SECTION_ORDER.length ? 'chip chip--active' : 'chip'}
              onClick={() => setCustomSections(SECTION_ORDER.map((s) => s.id))}
            >
              全选 6 大板块
            </button>
            {SECTION_ORDER.map((s) => {
              const on = customSections.includes(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  className={on ? 'chip chip--active' : 'chip'}
                  onClick={() =>
                    setCustomSections((prev) =>
                      on
                        ? prev.length > 1
                          ? prev.filter((x) => x !== s.id)
                          : prev
                        : [...prev, s.id]
                    )
                  }
                >
                  {s.label}
                </button>
              );
            })}
          </ScrollStrip>
          <div className="custom-quiz-controls">
            <ToggleSwitch
              checked={customMcqOnly}
              onChange={setCustomMcqOnly}
              label="仅抽选择题"
            />
            <ToggleSwitch
              checked={customShuffle}
              onChange={setCustomShuffle}
              label="随机打乱题序"
            />
            <div className="btn-group">
              <span className="section-hint">题量：</span>
              {[10, 20, 30, 50, 0].map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  className={customCount === cnt ? 'chip chip--active chip--sm' : 'chip chip--sm'}
                  onClick={() => setCustomCount(cnt)}
                >
                  {cnt === 0 ? '全部' : `${cnt} 题`}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Exam Mode Countdown Timer Bar */}
      {subTab !== 'search' && state.gradingMode === 'exam' && (
        <div className="exam-timer-bar" role="region" aria-label="整卷模考计时器">
          <div className="exam-timer-bar__left">
            <Timer size={16} aria-hidden="true" />
            <strong>整卷模考倒计时</strong>
            <span
              className={
                timerRemainingSec <= 300
                  ? 'exam-timer-readout exam-timer-readout--warn num'
                  : 'exam-timer-readout num'
              }
            >
              {formatCountdown(timerRemainingSec)}
            </span>
          </div>
          <div className="btn-group">
            <select
              className="select-input"
              aria-label="选择模考时长"
              value={timerDurationMin}
              disabled={timerRunning}
              onChange={(e) => {
                const mins = Number(e.target.value);
                setTimerDurationMin(mins);
                setTimerRemainingSec(mins * 60);
              }}
            >
              {[30, 60, 90, 120].map((m) => (
                <option key={m} value={m}>
                  {m} 分钟
                </option>
              ))}
            </select>
            <button
              type="button"
              className={timerRunning ? 'btn btn--secondary btn--sm' : 'btn btn--primary btn--sm'}
              onClick={() => setTimerRunning((r) => !r)}
            >
              {timerRunning ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
              <span>{timerRunning ? '暂停' : '开始计时'}</span>
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => {
                setTimerRunning(false);
                setTimerRemainingSec(timerDurationMin * 60);
              }}
            >
              <RotateCcw size={13} aria-hidden="true" />
              <span>重置</span>
            </button>
          </div>
        </div>
      )}

      {/* Permanent Type Filter Bar + Option Shuffle Switch */}
      {subTab !== 'search' && (
        <div className="type-filter-bar" aria-label="题型筛选与选项乱序控制">
          <ScrollStrip role="group" ariaLabel="按题型与板块筛选" className="type-filter-bar__strip">
            {[
              { id: 'all', label: '全部题型', count: baseQueue.length },
              { id: 'mcq', label: '选择题', count: baseQueue.filter((q) => q.type === 'mcq').length },
              { id: 'solution', label: '解答题', count: baseQueue.filter((q) => q.type === 'solution').length },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                className={typeFilter === f.id ? 'chip chip--active chip--sm' : 'chip chip--sm'}
                aria-pressed={typeFilter === f.id}
                onClick={() => {
                  setTypeFilter(f.id);
                  setCurrentIdx(0);
                }}
              >
                <span>{f.label}</span>
                <span className="chip__count num">{f.count}</span>
              </button>
            ))}

            <select
              className="select-input"
              style={{ height: 32, padding: '0 10px', fontSize: 12.5 }}
              value={sectionFilter}
              onChange={(e) => {
                setSectionFilter(e.target.value);
                setCurrentIdx(0);
              }}
            >
              <option value="all">全部六大板块</option>
              {SECTION_ORDER.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </ScrollStrip>

          <div className="type-filter-bar__right">
            <ToggleSwitch
              id="option-shuffle-switch"
              checked={state.shuffleOptions}
              onChange={(val) => setState((prev) => ({ ...prev, shuffleOptions: val }))}
              label="选项自动乱序"
            />
          </div>
        </div>
      )}

      {/* Full Bank Search Tab */}
      {subTab === 'search' ? (
        <section className="surface-card">
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 14 }}>
            <div style={{ position: 'relative', flex: 1, minWidth: 240 }}>
              <Search
                size={15}
                style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-3)' }}
              />
              <input
                type="search"
                className="text-input"
                style={{ width: '100%', paddingLeft: 36 }}
                value={searchText}
                onChange={(e) => {
                  setSearchText(e.target.value);
                  setSearchPage(1);
                }}
                placeholder="输入定理名称、作者、公式关键词、Lyapunov、Zeno、HJB、原文英文句检索..."
              />
            </div>
            <select
              className="select-input"
              value={searchPaper}
              onChange={(e) => {
                setSearchPaper(e.target.value);
                setSearchPage(1);
              }}
            >
              <option value="all">全部 {papers.length} 篇论文</option>
              {papers.map((p) => (
                <option key={p.paperId} value={p.paperId}>
                  {p.code} · {p.venueShort} {p.year} · {p.titleZh.slice(0, 22)}
                </option>
              ))}
            </select>
            <select
              className="select-input"
              value={searchSection}
              onChange={(e) => {
                setSearchSection(e.target.value);
                setSearchPage(1);
              }}
            >
              <option value="all">全部板块</option>
              {SECTION_ORDER.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
            <select
              className="select-input"
              value={searchType}
              onChange={(e) => {
                setSearchType(e.target.value);
                setSearchPage(1);
              }}
            >
              <option value="all">全部题型</option>
              <option value="mcq">选择题</option>
              <option value="solution">解答证明题</option>
            </select>
            <button
              type="button"
              className={searchOnlyWrong ? 'chip chip--active chip--sm' : 'chip chip--sm'}
              onClick={() => {
                setSearchOnlyWrong((v) => !v);
                setSearchPage(1);
              }}
            >
              仅错题 {wrongQuestions.length}
            </button>
            <button
              type="button"
              className={searchOnlyBookmarked ? 'chip chip--active chip--sm' : 'chip chip--sm'}
              onClick={() => {
                setSearchOnlyBookmarked((v) => !v);
                setSearchPage(1);
              }}
            >
              仅收藏 {bookmarkedQuestions.length}
            </button>
          </div>

          <div className="section-hint num" style={{ marginBottom: 12 }}>
            匹配共 {searchResults.length} 题 · 第 {searchPage} / {totalSearchPages} 页
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {pagedSearch.map((q) => {
              const p = paperMap.get(q.paperId);
              const qAttempt = state.attempts?.[q.id];
              const qDraft = (state.drafts?.[q.id] || '').trim();
              const capSt = searchCaptureMap[q.id] || 'idle';
              return (
                <div
                  key={q.id}
                  ref={(el) => {
                    if (el) searchCardRefs.current.set(q.id, el);
                    else searchCardRefs.current.delete(q.id);
                  }}
                  className="role-card role-card--question"
                >
                  <div className="role-card__meta">
                    <div className="badge-row">
                      <span className="badge badge--ink num">{q.id}</span>
                      <span className="badge badge--accent num">
                        {p?.venueShort} {p?.year}
                      </span>
                      <span className="badge">{q.sectionLabel}</span>
                      <span className="badge badge--warning">{q.type === 'mcq' ? '选择题' : '解答证明题'}</span>
                      <span className="badge num">{q.evidence?.locator}</span>
                    </div>
                    <div className="btn-group" data-capture-ignore="true">
                      <button
                        type="button"
                        className={`btn btn--secondary btn--xs capture-copy-btn ${
                          capSt === 'copied' ? 'capture-copy-btn--done' : ''
                        }`}
                        disabled={capSt === 'busy'}
                        title="截图题目、选项与我的作答并复制到剪贴板，不含解析"
                        onClick={() => handleCaptureSearchCard(q, p)}
                      >
                        {capSt === 'copied' ? (
                          <Check size={13} aria-hidden="true" />
                        ) : (
                          <Camera size={13} aria-hidden="true" />
                        )}
                        <span>
                          {capSt === 'busy'
                            ? '截图中...'
                            : capSt === 'copied'
                            ? '已复制截图'
                            : capSt === 'downloaded'
                            ? '已下载'
                            : '截图复制'}
                        </span>
                      </button>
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
                          看高亮截图
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn--primary btn--xs"
                        onClick={() => {
                          setSelectedPaperId(q.paperId);
                          setSubTab('paper');
                          setTypeFilter('all');
                          setSectionFilter('all');
                          setAdhocIds(null);
                          const idx = p.questions.findIndex((x) => x.id === q.id);
                          setCurrentIdx(Math.max(0, idx));
                        }}
                      >
                        单题刷此题
                      </button>
                    </div>
                  </div>
                  <MathText text={q.stem} />

                  {q.type === 'mcq' && Array.isArray(q.options) && q.options.length > 0 && (
                    <div className="capture-only-block capture-inline-options" data-capture-only="true" data-capture-display="flex">
                      {q.options.map((opt) => {
                        const chosen =
                          qAttempt &&
                          (qAttempt.origSelectedKey === opt.key || qAttempt.selectedKey === opt.key);
                        return (
                          <div
                            key={opt.key}
                            className={`option-card ${chosen ? 'option-card--selected' : ''}`}
                          >
                            <span className="option-card__bubble">{opt.key}</span>
                            <span className="option-card__text">
                              <MathText text={opt.text} as="span" />
                            </span>
                            {chosen && <span className="capture-chosen-tag">我的作答</span>}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {q.type === 'solution' && (
                    <div className="capture-only-block capture-inline-draft" data-capture-only="true" data-capture-display="block">
                      <div className="capture-inline-draft__label">我的作答草稿</div>
                      <div className="capture-inline-draft__body">
                        {qDraft || '尚未填写主观题作答内容'}
                      </div>
                    </div>
                  )}

                  <div className="capture-only-block capture-attempt-footer" data-capture-only="true" data-capture-display="flex">
                    <span className="capture-attempt-footer__left">
                      {q.type === 'mcq'
                        ? qAttempt?.origSelectedKey || qAttempt?.selectedKey
                          ? `我的作答：已选 ${qAttempt.origSelectedKey || qAttempt.selectedKey}`
                          : '我的作答：尚未作答'
                        : qAttempt?.status === 'correct'
                        ? '我的自评：已掌握'
                        : qAttempt?.status === 'fuzzy'
                        ? '我的自评：有点模糊'
                        : qAttempt?.status === 'wrong'
                        ? '我的自评：不会'
                        : qDraft
                        ? '我的作答：已填写草稿'
                        : '我的作答：尚未作答'}
                    </span>
                    <span className="capture-attempt-footer__right num">
                      {q.id} · {p?.code} {p?.venueShort} {p?.year} · 互联非线性系统强化学习
                    </span>
                  </div>

                  <div className="section-hint" style={{ marginTop: 8 }} data-capture-ignore="true">
                    原文摘录：{q.evidence?.verbatimQuote?.slice(0, 170)}...
                  </div>
                </div>
              );
            })}
          </div>

          <div className="quiz-nav-footer" style={{ marginTop: 16 }}>
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              disabled={searchPage <= 1}
              onClick={() => setSearchPage((p) => Math.max(1, p - 1))}
            >
              上一页
            </button>
            <span className="pager-count num">
              {searchPage} / {totalSearchPages}
            </span>
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              disabled={searchPage >= totalSearchPages}
              onClick={() => setSearchPage((p) => Math.min(totalSearchPages, p + 1))}
            >
              下一页
            </button>
          </div>
        </section>
      ) : filteredQueue.length === 0 || !activeQuestion || !activePaper ? (
        <EmptyState
          icon={subTab === 'wrong' ? <CheckCircle2 size={24} /> : <Layers size={24} />}
          title={
            subTab === 'wrong'
              ? '错题列表目前为空'
              : subTab === 'bookmarks'
              ? '收藏夹暂无题目'
              : subTab === 'due'
              ? '今日待复习题目已全部完成'
              : '当前筛选下暂无题目'
          }
          description="可切回全部题型或返回按论文套卷继续刷题。"
          action={
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => {
                setSubTab('paper');
                setTypeFilter('all');
                setSectionFilter('all');
                setAdhocIds(null);
              }}
            >
              返回按论文套卷刷题
            </button>
          }
        />
      ) : (
        /* Exact ds-exam-studio Two-Column Quiz Workspace */
        <div className="quiz-layout">
          <section className="quiz-main" aria-label="当前刷题作答区">
            <div ref={captureRef} className="quiz-capture-scope">
            <header className="quiz-card-head">
              <div className="badge-row">
                {activeReinfItem && (
                  <span
                    className={
                      activeReinfItem.kind === 'retry'
                        ? 'badge badge--reinf-retry'
                        : 'badge badge--reinf-rel'
                    }
                  >
                    <Zap size={11} aria-hidden="true" />
                    {activeReinfItem.kind === 'retry' ? '原题重刷' : '同板块强化'}
                  </span>
                )}
                <span className="badge badge--accent">
                  {activePaper.code} · {activePaper.venueShort} {activePaper.year}
                </span>
                <span className="badge num">第 {activeRound} 轮</span>
                <span className="badge">{activeQuestion.type === 'mcq' ? '选择题' : '解答题'}</span>
                <span className="badge num">{activeQuestion.type === 'mcq' ? '2分' : '10分'}</span>
                <span className="badge">{activeQuestion.sectionLabel}</span>
                {state.spacedRep?.[activeQuestion.id] && (
                  <span className="badge badge--warning num">
                    <Clock size={11} aria-hidden="true" />
                    {state.spacedRep[activeQuestion.id].intervalDays} 天周期复刷
                  </span>
                )}
              </div>

              <div className="btn-group" data-capture-ignore="true">
                <button
                  type="button"
                  className={`btn btn--secondary btn--xs capture-copy-btn ${
                    captureState === 'copied' ? 'capture-copy-btn--done' : ''
                  }`}
                  disabled={captureState === 'busy'}
                  title="把题干、选项与我的作答截图复制到剪贴板，不含解析"
                  onClick={handleCaptureQuestion}
                >
                  {captureState === 'copied' ? (
                    <Check size={14} aria-hidden="true" />
                  ) : (
                    <Camera size={14} aria-hidden="true" />
                  )}
                  <span>
                    {captureState === 'busy'
                      ? '截图中...'
                      : captureState === 'copied'
                      ? '已复制截图'
                      : captureState === 'downloaded'
                      ? '已保存 PNG'
                      : '截图复制'}
                  </span>
                </button>
                <button
                  type="button"
                  className={state.bookmarks?.[activeQuestion.id] ? 'icon-btn icon-btn--active' : 'icon-btn'}
                  aria-pressed={Boolean(state.bookmarks?.[activeQuestion.id])}
                  title={state.bookmarks?.[activeQuestion.id] ? '已收藏，点击取消' : '收藏题目'}
                  onClick={() =>
                    setState((prev) => {
                      const next = { ...(prev.bookmarks || {}) };
                      if (next[activeQuestion.id]) delete next[activeQuestion.id];
                      else next[activeQuestion.id] = true;
                      return { ...prev, bookmarks: next };
                    })
                  }
                >
                  <Star
                    size={17}
                    fill={state.bookmarks?.[activeQuestion.id] ? 'currentColor' : 'none'}
                    aria-hidden="true"
                  />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  title="重做并重新乱序选项"
                  onClick={handleRedoCurrent}
                >
                  <RotateCcw size={16} aria-hidden="true" />
                </button>
              </div>
            </header>

            {/* Original Question Stem Card */}
            <div className="role-card role-card--question">
              <div className="role-card__meta">
                <div className="badge-row">
                  <span className="badge badge--ink num">
                    {activeReinfItem
                      ? '强化追加题'
                      : `原题 · 第 ${currentIdx + 1} / ${filteredQueue.length} 题`}
                  </span>
                  <span className="badge num">{activeQuestion.id}</span>
                  {activeQuestion.type === 'mcq' && (
                    <span className="badge">
                      <Shuffle size={12} aria-hidden="true" />
                      {state.shuffleOptions ? '选项已自动乱序' : '原题选项顺序'}
                    </span>
                  )}
                </div>
                <span className="kbd-tip" data-capture-ignore="true">
                  快捷键：A–D / 1–4 作答 · ← / → 切题
                </span>
              </div>
              <MathText text={activeQuestion.stem} />
            </div>

            {/* Multiple Choice Options */}
            {activeQuestion.type === 'mcq' && optionBundle && (
              <div className="option-list" role="group" aria-label="题目选项">
                {optionBundle.options.map((opt) => {
                  const isChosen =
                    attempt &&
                    (attempt.origSelectedKey === opt.origKey || attempt.selectedKey === opt.displayKey);
                  const isCorrectOpt = opt.origKey === activeQuestion.answer;
                  const showGraded =
                    (state.gradingMode === 'instant' && attempt && attempt.status !== 'pending') ||
                    Boolean(revealedMap[activeQuestion.id]);
                  const isPeekOnlyReveal = !attempt && Boolean(revealedMap[activeQuestion.id]) && isCorrectOpt;

                  let cls = 'option-card';
                  if (isLockedInstant) cls += ' option-card--locked';
                  if (showGraded && isCorrectOpt) cls += ' option-card--correct';
                  else if (showGraded && isChosen && !isCorrectOpt) cls += ' option-card--wrong';
                  else if (isChosen) cls += ' option-card--selected';

                  return (
                    <button
                      key={opt.displayKey}
                      type="button"
                      className={cls}
                      disabled={isLockedInstant}
                      aria-pressed={isChosen}
                      data-capture-strip-correct={isPeekOnlyReveal ? 'true' : undefined}
                      onClick={() => handleSelectMcq(opt)}
                    >
                      <span className="option-card__bubble">{opt.displayKey}</span>
                      <span className="option-card__text">
                        <MathText text={opt.text} as="span" />
                      </span>
                      {isChosen && (
                        <span
                          className="capture-only-block capture-chosen-tag"
                          data-capture-only="true"
                          data-capture-display="inline-flex"
                        >
                          我的作答
                        </span>
                      )}
                      {showGraded && isCorrectOpt && (
                        <span
                          className="option-card__status option-card__status--ok"
                          data-capture-ignore={isPeekOnlyReveal ? 'true' : undefined}
                        >
                          <CheckCircle2 size={18} aria-hidden="true" />
                        </span>
                      )}
                      {showGraded && isChosen && !isCorrectOpt && (
                        <span className="option-card__status option-card__status--err">
                          <XCircle size={18} aria-hidden="true" />
                        </span>
                      )}
                    </button>
                  );
                })}

                {isLockedInstant && (
                  <div className="option-lock-bar" role="status" data-capture-ignore="true">
                    <span className={attempt.status === 'correct' ? 'badge badge--success' : 'badge badge--error'}>
                      {attempt.status === 'correct'
                        ? `已判正确锁定，选 ${attempt.selectedKey}，原题选项 ${activeQuestion.answer}`
                        : `已判错锁定，选 ${attempt.selectedKey}，正确 ${optionBundle.correctDisplayKey}，已入错题并追加强化`}
                    </span>
                    <button type="button" className="btn btn--ghost btn--xs" onClick={handleRedoCurrent}>
                      <RotateCcw size={13} aria-hidden="true" />
                      <span>重做并乱序</span>
                    </button>
                  </div>
                )}

                {!isLockedInstant && !revealedMap[activeQuestion.id] && (
                  <div data-capture-ignore="true">
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() =>
                        setRevealedMap((prev) => ({ ...prev, [activeQuestion.id]: true }))
                      }
                    >
                      <Eye size={14} aria-hidden="true" />
                      <span>提前偷看解析</span>
                    </button>
                  </div>
                )}

                {((state.gradingMode === 'instant' && attempt && attempt.status !== 'pending') ||
                  revealedMap[activeQuestion.id]) && (
                  <div className="revealed-answer-bundle" data-capture-ignore="true">
                    <div className="role-card role-card--answer">
                      <div className="role-card__meta">
                        <span className="badge badge--success">标准答案与辅导解析</span>
                        <span className="badge badge--success num">
                          对应正确选项 {optionBundle.correctDisplayKey} · 原题 {activeQuestion.answer}
                        </span>
                      </div>
                      <MathText text={activeQuestion.explanation} />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Solution / Proof Question Body */}
            {activeQuestion.type === 'solution' && (
              <div className="practice-draft-wrap">
                <div className="practice-draft-head">
                  <span className="section-hint">
                    解答与证明草稿区 · 输入后自动保存并在右侧答题卡标注草稿
                  </span>
                  {attempt?.status === 'correct' ? (
                    <span className="badge badge--success">✓ 已掌握</span>
                  ) : attempt?.status === 'fuzzy' ? (
                    <span className="badge badge--warning">~ 有点模糊</span>
                  ) : attempt?.status === 'wrong' ? (
                    <span className="badge badge--error">✕ 不会，已入错题</span>
                  ) : null}
                </div>

                <textarea
                  className="textarea"
                  rows={3}
                  value={state.drafts?.[activeQuestion.id] || ''}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      drafts: { ...(prev.drafts || {}), [activeQuestion.id]: e.target.value },
                    }))
                  }
                  placeholder="写下你的证明思路、Lyapunov 候选函数或推导步骤，再点击下方按钮核对完整证明..."
                />

                <div className="practice-draft-actions" data-capture-ignore="true">
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    onClick={() =>
                      setRevealedMap((prev) => ({
                        ...prev,
                        [activeQuestion.id]: !prev[activeQuestion.id],
                      }))
                    }
                  >
                    <Eye size={14} aria-hidden="true" />
                    <span>
                      {revealedMap[activeQuestion.id] ? '隐藏标准答案与证明' : '查看标准答案与完整证明'}
                    </span>
                  </button>

                  <div className="btn-group">
                    {[
                      { id: 'correct', label: '已掌握' },
                      { id: 'fuzzy', label: '有点模糊' },
                      { id: 'wrong', label: '不会，加入错题' },
                    ].map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        className={attempt?.status === g.id ? 'chip chip--active chip--sm' : 'chip chip--sm'}
                        onClick={() => handleSelfGrade(g.id)}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                </div>

                {revealedMap[activeQuestion.id] && (
                  <div className="revealed-answer-bundle" style={{ marginTop: 12 }} data-capture-ignore="true">
                    <div className="role-card role-card--answer">
                      <div className="role-card__meta">
                        <span className="badge badge--success">核心结论与完整数学证明</span>
                      </div>
                      <MathText text={activeQuestion.answer} />
                      <div style={{ height: 10 }} />
                      <MathText text={activeQuestion.explanation} />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Capture-only footer rendered exclusively inside exported PNG */}
            <div
              className="capture-only-block capture-attempt-footer"
              data-capture-only="true"
              data-capture-display="flex"
            >
              <span className="capture-attempt-footer__left">
                {activeQuestion.type === 'mcq'
                  ? attempt?.selectedKey
                    ? `我的作答：已选 ${attempt.selectedKey}`
                    : '我的作答：尚未作答'
                  : attempt?.status === 'correct'
                  ? '我的自评：已掌握'
                  : attempt?.status === 'fuzzy'
                  ? '我的自评：有点模糊'
                  : attempt?.status === 'wrong'
                  ? '我的自评：不会'
                  : (state.drafts?.[activeQuestion.id] || '').trim()
                  ? '我的作答：已填写解答草稿'
                  : '我的作答：尚未填写'}
              </span>
              <span className="capture-attempt-footer__right num">
                {activeQuestion.id} · {activePaper.code} {activePaper.venueShort} {activePaper.year} · 互联非线性系统强化学习
              </span>
            </div>
            </div>

            {/* ALWAYS RENDERED BELOW EVERY QUESTION: Highlighted Original PDF Screenshot + Verbatim Quote */}
            <EvidencePanel
              question={activeQuestion}
              paper={activePaper}
              note={state.marginNotes?.[activeQuestion.id] || ''}
              marked={Boolean(state.markedEvidence?.[activeQuestion.id])}
              onChangeNote={(qid, val) =>
                setState((prev) => ({
                  ...prev,
                  marginNotes: { ...(prev.marginNotes || {}), [qid]: val },
                }))
              }
              onToggleMarked={(qid) =>
                setState((prev) => {
                  const next = { ...(prev.markedEvidence || {}) };
                  if (next[qid]) delete next[qid];
                  else next[qid] = true;
                  return { ...prev, markedEvidence: next };
                })
              }
              onOpenLightbox={onOpenLightbox}
            />

            {/* Provenance & Tool Chips matching ds-exam-studio */}
            <div className="source-chip-row">
              <span className="source-chip-row__label">溯源与工具：</span>
              <button
                type="button"
                className="source-chip source-chip--muted"
                onClick={() =>
                  onOpenLightbox({
                    mode: 'page',
                    paper: activePaper,
                    question: activeQuestion,
                    page: activeQuestion.evidence?.page || 1,
                  })
                }
              >
                <FileText size={13} aria-hidden="true" />
                <span>原稿 PDF P{activeQuestion.evidence?.page || 1}</span>
              </button>
              <button
                type="button"
                className="btn btn--secondary btn--xs"
                onClick={() => void handleCopyPrompt()}
              >
                <Copy size={13} aria-hidden="true" />
                <span>复制精讲提问词</span>
              </button>
            </div>

            {/* Collapsible Attempt History */}
            {attempt?.history?.length > 0 && (
              <div className="history-box">
                <button
                  type="button"
                  className="history-spoiler-btn"
                  aria-expanded={Boolean(showHistoryMap[activeQuestion.id])}
                  onClick={() =>
                    setShowHistoryMap((prev) => ({
                      ...prev,
                      [activeQuestion.id]: !prev[activeQuestion.id],
                    }))
                  }
                >
                  <span className="history-spoiler-btn__left num">
                    <History size={13} aria-hidden="true" />
                    <span>
                      历史作答 {attempt.history.length} 次 ·{' '}
                      {showHistoryMap[activeQuestion.id] ? '点击收起' : '默认折叠防剧透'}
                    </span>
                  </span>
                  {showHistoryMap[activeQuestion.id] ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
                {showHistoryMap[activeQuestion.id] && (
                  <ul className="attempt-list">
                    {attempt.history.map((h, i) => (
                      <li key={i} className="attempt-list__row">
                        <span className="attempt-list__time num">{h.time}</span>
                        <span className="badge badge--xs num">第 {h.round || 1} 轮</span>
                        <span
                          className={`badge badge--xs ${
                            h.result === 'correct'
                              ? 'badge--success'
                              : h.result === 'wrong'
                              ? 'badge--error'
                              : 'badge--warning'
                          }`}
                        >
                          {h.chosen} · {h.result === 'correct' ? '✓' : h.result === 'wrong' ? '✕' : '~'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {/* Prev / Next Footer */}
            <footer className="quiz-nav-footer">
              <button
                type="button"
                className="btn btn--secondary"
                disabled={!activeReinfItem && currentIdx <= 0}
                onClick={() => {
                  setActiveReinfUid(null);
                  setCurrentIdx((i) => Math.max(0, i - 1));
                }}
              >
                <ArrowLeft size={15} aria-hidden="true" />
                <span>上一题</span>
              </button>
              <span className="pager-count num">
                {activeReinfItem ? '强化题' : `${currentIdx + 1} / ${filteredQueue.length}`}
              </span>
              <button
                type="button"
                className="btn btn--primary"
                disabled={!activeReinfItem && currentIdx >= filteredQueue.length - 1}
                onClick={() => {
                  if (activeReinfItem) setActiveReinfUid(null);
                  else setCurrentIdx((i) => Math.min(filteredQueue.length - 1, i + 1));
                }}
              >
                <span>下一题</span>
                <ArrowRight size={15} aria-hidden="true" />
              </button>
            </footer>
          </section>

          {/* Exact ds-exam-studio Sticky Right Answer Sheet Rail */}
          {(() => {
            const renderAnswerSheet = (onAfterSelect) => (
              <div className="sheet-card">
                <div className="sheet-card__head">
                  <div>
                    <strong>答题卡</strong>
                    <span className="sheet-card__sub num">
                      {filteredQueue.length} 题
                      {reinfList.length > 0 ? ` + ${reinfList.length} 强化` : ''} · 第 {activeRound} 轮
                    </span>
                  </div>
                  <span className="badge badge--accent num">
                    已做 {queueStats.done}/{filteredQueue.length}
                  </span>
                </div>

                <div className="sheet-live-acc num" aria-label="实时正确率">
                  <span className="sheet-live-acc__ok">对 {queueStats.correct} 题</span>
                  <span className="sheet-live-acc__sep">·</span>
                  <span className="sheet-live-acc__err">错 {queueStats.wrong} 题</span>
                  {queueStats.fuzzy > 0 && (
                    <>
                      <span className="sheet-live-acc__sep">·</span>
                      <span className="sheet-live-acc__fuzzy">模糊 {queueStats.fuzzy}</span>
                    </>
                  )}
                  <strong
                    className={
                      queueStats.liveAcc === null
                        ? 'sheet-live-acc__pct'
                        : queueStats.liveAcc >= 80
                        ? 'sheet-live-acc__pct sheet-live-acc__pct--good'
                        : queueStats.liveAcc >= 60
                        ? 'sheet-live-acc__pct sheet-live-acc__pct--mid'
                        : 'sheet-live-acc__pct sheet-live-acc__pct--bad'
                    }
                  >
                    实时 {queueStats.liveAcc !== null ? `${queueStats.liveAcc}%` : '—'}
                  </strong>
                </div>

                <div className="sheet-progress">
                  <div className="mini-progress mini-progress--md">
                    <span className="mini-progress__fill" style={{ width: `${queueStats.totalPct}%` }} />
                  </div>
                  <div className="sheet-progress__meta num">
                    <span>
                      选择 {queueStats.mcqDone}/{queueStats.mcqTotal}
                    </span>
                    <span>
                      解答 {queueStats.solDone}/{queueStats.solTotal}
                    </span>
                  </div>
                </div>

                <div className="sheet-grid">
                  {filteredQueue.map((q, idx) => {
                    const a = state.attempts?.[q.id];
                    const hasDraft = Boolean(state.drafts?.[q.id]?.trim());
                    const isOk = a?.status === 'correct';
                    const isWrong = a?.status === 'wrong';
                    const isFuzzy = a?.status === 'fuzzy';
                    const isPending = a?.status === 'pending';
                    const isSubjDone = !isOk && !isWrong && !isFuzzy && !isPending && hasDraft;
                    const isCur = !activeReinfItem && idx === currentIdx;

                    let cls = 'sheet-cell num';
                    if (isCur) cls += ' sheet-cell--active';
                    if (isOk) cls += ' sheet-cell--ok';
                    else if (isWrong) cls += ' sheet-cell--wrong';
                    else if (isFuzzy) cls += ' sheet-cell--fuzzy';
                    else if (isSubjDone) cls += ' sheet-cell--done';
                    else if (isPending) cls += ' sheet-cell--picked';

                    return (
                      <button
                        key={q.id}
                        type="button"
                        className={cls}
                        title={`${q.id} · ${q.sectionLabel}`}
                        onClick={() => {
                          setActiveReinfUid(null);
                          setCurrentIdx(idx);
                          if (onAfterSelect) onAfterSelect();
                        }}
                      >
                        <span className="sheet-cell__num">{idx + 1}</span>
                        {isOk && <Check size={10} className="sheet-cell__mark" aria-hidden="true" />}
                        {isWrong && <X size={10} className="sheet-cell__mark" aria-hidden="true" />}
                        {isFuzzy && <span className="sheet-cell__glyph">~</span>}
                        {isSubjDone && <span className="sheet-cell__glyph sheet-cell__glyph--done">✎</span>}
                        {isPending && <span className="sheet-cell__dot" />}
                      </button>
                    );
                  })}
                </div>

                {reinfList.length > 0 && (
                  <div className="sheet-reinforce-block" aria-label="错题强化追加题号">
                    <div className="sheet-reinforce-block__head">
                      <span className="sheet-reinforce-block__title num">
                        <Zap size={12} aria-hidden="true" />
                        错题强化追加 · {reinfList.length}
                      </span>
                      <button
                        type="button"
                        className="btn btn--ghost btn--xs"
                        onClick={() => {
                          setActiveReinfUid(null);
                          setState((prev) => ({ ...prev, reinforcement: [] }));
                        }}
                      >
                        清空
                      </button>
                    </div>
                    <div className="sheet-grid sheet-grid--unbounded">
                      {reinfList.map((r, idx) => {
                        const cls = `sheet-cell sheet-cell--reinforce ${
                          r.kind === 'retry' ? 'sheet-cell--reinf-retry' : 'sheet-cell--reinf-rel'
                        } ${activeReinfUid === r.uid ? 'sheet-cell--active' : ''} num`;
                        return (
                          <button
                            key={r.uid}
                            type="button"
                            className={cls}
                            title={r.qid}
                            onClick={() => {
                              setActiveReinfUid(r.uid);
                              if (onAfterSelect) onAfterSelect();
                            }}
                          >
                            <span className="sheet-cell__num">
                              {r.kind === 'retry' ? `重${idx + 1}` : `关${idx + 1}`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="sheet-legend" aria-label="答题卡状态图例">
                  <span className="sheet-legend__item">
                    <span className="sheet-legend__dot sheet-legend__dot--ok">✓</span>正确
                  </span>
                  <span className="sheet-legend__item">
                    <span className="sheet-legend__dot sheet-legend__dot--wrong">✕</span>错误
                  </span>
                  <span className="sheet-legend__item">
                    <span className="sheet-legend__dot sheet-legend__dot--fuzzy">~</span>模糊
                  </span>
                  <span className="sheet-legend__item">
                    <span className="sheet-legend__dot sheet-legend__dot--done">✎</span>草稿
                  </span>
                  <span className="sheet-legend__item">
                    <span className="sheet-legend__dot sheet-legend__dot--picked">•</span>待交
                  </span>
                  <span className="sheet-legend__item">
                    <span className="sheet-legend__dot sheet-legend__dot--reinf-retry">重</span>重刷
                  </span>
                  <span className="sheet-legend__item">
                    <span className="sheet-legend__dot sheet-legend__dot--reinf-rel">关</span>关联
                  </span>
                  <span className="sheet-legend__item">
                    <span className="sheet-legend__dot sheet-legend__dot--cur" />当前
                  </span>
                </div>

                <div className="sheet-actions">
                  <button
                    type="button"
                    className="btn btn--primary btn--full"
                    onClick={() => {
                      handleSettleRound();
                      if (onAfterSelect) onAfterSelect();
                    }}
                  >
                    <Send size={15} aria-hidden="true" />
                    <span>{state.gradingMode === 'exam' ? '整卷交卷并计分' : '结算并记入历次正确率'}</span>
                  </button>
                  {queueStats.wrong > 0 && (
                    <button
                      type="button"
                      className="btn btn--accent-outline btn--full"
                      onClick={() => {
                        const ids = filteredQueue
                          .filter((q) => state.attempts?.[q.id]?.status === 'wrong')
                          .map((q) => q.id);
                        if (ids.length > 0) {
                          setAdhocIds(ids);
                          setCurrentIdx(0);
                          setActiveReinfUid(null);
                          if (onAfterSelect) onAfterSelect();
                        }
                      }}
                    >
                      <RotateCcw size={14} aria-hidden="true" />
                      <span>重做错题 {queueStats.wrong} 题</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn--secondary btn--full"
                    onClick={() => {
                      handleStartNextRound();
                      if (onAfterSelect) onAfterSelect();
                    }}
                  >
                    <Play size={14} aria-hidden="true" />
                    <span>开第 {activeRound + 1} 轮重刷</span>
                  </button>
                </div>
              </div>
            );

            return (
              <>
                <aside className="quiz-rail desktop-only-rail" aria-label="题号答题卡">
                  {renderAnswerSheet()}
                </aside>

                <div className="mobile-quiz-bar">
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    disabled={!activeReinfItem && currentIdx <= 0}
                    onClick={() => {
                      setActiveReinfUid(null);
                      setCurrentIdx((i) => Math.max(0, i - 1));
                    }}
                  >
                    <ArrowLeft size={15} aria-hidden="true" />
                    <span>上一题</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => setMobileSheetOpen(true)}
                  >
                    <Grid2x2 size={15} aria-hidden="true" />
                    <span className="num">
                      {activeReinfItem ? '强化题' : `${currentIdx + 1} / ${filteredQueue.length}`} · 答题卡
                    </span>
                  </button>
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    disabled={!activeReinfItem && currentIdx >= filteredQueue.length - 1}
                    onClick={() => {
                      if (activeReinfItem) setActiveReinfUid(null);
                      else setCurrentIdx((i) => Math.min(filteredQueue.length - 1, i + 1));
                    }}
                  >
                    <span>下一题</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </button>
                </div>

                <MobileSheet
                  open={mobileSheetOpen}
                  title={`答题卡（${filteredQueue.length} 题）`}
                  variant="sheet"
                  onClose={() => setMobileSheetOpen(false)}
                >
                  {renderAnswerSheet(() => setMobileSheetOpen(false))}
                </MobileSheet>
              </>
            );
          })()}
        </div>
      )}
    </div>
  );
}
