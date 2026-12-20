const STORAGE_KEY = 'irl-exam-studio-state-v1';

export const THEME_ORDER = [
  { id: 'suncoast', label: '海岸' },
  { id: 'suncoast-dark', label: '海岸夜' },
  { id: 'archival', label: '白天' },
  { id: 'dark', label: '黑夜' },
];

export const SECTION_ORDER = [
  { id: 'intro', label: '引言与研究动机' },
  { id: 'formulation', label: '系统建模与核心假设' },
  { id: 'design', label: '控制器与强化学习算法设计' },
  { id: 'proofs', label: '引理、定理与完整数学证明' },
  { id: 'simulation', label: '仿真实验与结果分析' },
  { id: 'conclusion', label: '结论与未来展望' },
];

export function createDefaultState() {
  return {
    theme: 'suncoast',
    shuffleOptions: true,
    gradingMode: 'instant', // 'instant' | 'exam'
    roundByPaper: {}, // { P01: 1 }
    attempts: {}, // { [qid]: { status: 'correct'|'wrong'|'fuzzy'|'pending', selectedKey, origSelectedKey, round, updatedAt, history: [] } }
    drafts: {}, // { [qid]: string }
    bookmarks: {}, // { [qid]: true }
    wrongBook: {}, // { [qid]: { count, lastWrongAt } }
    spacedRep: {}, // { [qid]: { intervalDays, dueAt } }
    marginNotes: {}, // { [qid]: string }
    markedEvidence: {}, // { [qid]: true }
    reinforcement: [], // [{ uid, qid, kind: 'retry'|'related', seed }]
    submissions: [], // [{ id, time, title, round, correct, total, accuracy, wrongIds }]
    shuffleSeeds: {}, // { [qid]: number }
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw);
    return { ...createDefaultState(), ...parsed };
  } catch {
    return createDefaultState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

export function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getShuffledOptions(question, enabled, seedOffset = 0) {
  const opts = question.options || [];
  if (!enabled || opts.length <= 1) {
    return {
      options: opts.map((o) => ({ displayKey: o.key, origKey: o.key, text: o.text })),
      correctDisplayKey: question.answer,
    };
  }
  const indices = opts.map((_, i) => i);
  let seed = hashString(`${question.id}:${seedOffset}`);
  for (let i = indices.length - 1; i > 0; i -= 1) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const tmp = indices[i];
    indices[i] = indices[j];
    indices[j] = tmp;
  }
  const letters = ['A', 'B', 'C', 'D', 'E', 'F'];
  const mapped = indices.map((origIdx, pos) => ({
    displayKey: letters[pos] || String(pos + 1),
    origKey: opts[origIdx].key,
    text: opts[origIdx].text,
  }));
  const correctObj = mapped.find((m) => m.origKey === question.answer);
  return {
    options: mapped,
    correctDisplayKey: correctObj ? correctObj.displayKey : question.answer,
  };
}

export function exportWrongBookMarkdown(papers, state) {
  const wrongIds = Object.keys(state.wrongBook || {});
  const qMap = new Map();
  papers.forEach((p) => {
    p.questions.forEach((q) => qMap.set(q.id, { paper: p, q }));
  });
  const lines = [
    '# 互联非线性系统强化学习论文错题本',
    '',
    `导出时间：${new Date().toLocaleString()}`,
    `待消灭错题数：${wrongIds.length}`,
    '',
  ];
  wrongIds.forEach((qid, idx) => {
    const entry = qMap.get(qid);
    if (!entry) return;
    const { paper, q } = entry;
    lines.push(`## ${idx + 1}. [${q.id}] ${paper.titleZh}`);
    lines.push(`- 论文来源：${paper.venueShort} ${paper.year} · ${paper.authors}`);
    lines.push(`- 板块与题型：${q.sectionLabel} · ${q.type === 'mcq' ? '选择题' : '解答题'}`);
    lines.push(`- 题干：${q.stem}`);
    if (q.options) {
      q.options.forEach((o) => lines.push(`  - ${o.key}. ${o.text}`));
    }
    lines.push(`- 标准答案：${q.answer}`);
    lines.push(`- 解析与推导：${q.explanation}`);
    if (q.evidence) {
      lines.push(`- 原文定位：${q.evidence.locator}`);
      lines.push(`- 引用原文：> ${q.evidence.verbatimQuote}`);
    }
    if (state.marginNotes?.[qid]) {
      lines.push(`- 个人批注：${state.marginNotes[qid]}`);
    }
    lines.push('');
  });
  return lines.join('\n');
}

export function exportExamMarkdown(title, items, paperMap) {
  const lines = [
    `# ${title}`,
    '',
    `生成时间：${new Date().toLocaleString()}`,
    `总题数：${items.length}`,
    '',
  ];
  items.forEach((q, idx) => {
    const p = paperMap.get(q.paperId);
    lines.push(`### 第 ${idx + 1} 题 · ${q.id} · ${q.type === 'mcq' ? '选择题 2分' : '解答题 10分'}`);
    if (p) lines.push(`出处：${p.code} ${p.venueShort} ${p.year} · ${q.evidence?.locator || ''}`);
    lines.push('');
    lines.push(q.stem);
    if (q.options) {
      lines.push('');
      q.options.forEach((o) => lines.push(`- ${o.key}. ${o.text}`));
    }
    lines.push('');
    lines.push(`**答案**：${q.answer}`);
    lines.push('');
    lines.push(`**解析**：${q.explanation}`);
    if (q.evidence?.verbatimQuote) {
      lines.push('');
      lines.push(`> 原文引用：${q.evidence.verbatimQuote}`);
    }
    lines.push('');
  });
  return lines.join('\n');
}

export function downloadTextFile(filename, content, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
