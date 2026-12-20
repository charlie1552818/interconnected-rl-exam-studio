import React from 'react';
import { AlertTriangle, CheckCircle2, ClipboardCheck, Layers, TrendingUp } from 'lucide-react';
import { SECTION_ORDER } from '../utils/storage';

export function AnalyticsDashboard({
  papers,
  allQuestions,
  state,
  showChart = true,
  onPracticeFilter,
  onRedoWrongSubmission,
}) {
  const totalQ = allQuestions.length;
  const attempts = state.attempts || {};
  const attemptedIds = Object.keys(attempts).filter(
    (id) => attempts[id]?.status && attempts[id].status !== 'pending'
  );
  const submissions = state.submissions || [];
  const wrongCount = Object.keys(state.wrongBook || {}).length;

  const latestAcc = submissions.length ? submissions[submissions.length - 1].accuracy : null;
  const avgAcc = submissions.length
    ? Math.round(submissions.reduce((s, r) => s + r.accuracy, 0) / submissions.length)
    : null;
  const maxAcc = submissions.length ? Math.max(...submissions.map((r) => r.accuracy)) : null;

  const typeStats = ['mcq', 'solution'].map((tp) => {
    const qs = allQuestions.filter((q) => q.type === tp);
    const done = qs.filter((q) => attempts[q.id]?.status && attempts[q.id].status !== 'pending');
    const correct = done.filter((q) => attempts[q.id]?.status === 'correct');
    const rate = done.length ? Math.round((correct.length / done.length) * 100) : null;
    return {
      key: tp,
      label: tp === 'mcq' ? '选择题' : '解答题',
      total: qs.length,
      done: done.length,
      correct: correct.length,
      rate,
    };
  });

  const sectionStats = SECTION_ORDER.map((sec) => {
    const qs = allQuestions.filter((q) => q.sectionId === sec.id);
    const done = qs.filter((q) => attempts[q.id]?.status && attempts[q.id].status !== 'pending');
    const correct = done.filter((q) => attempts[q.id]?.status === 'correct');
    const rate = done.length ? Math.round((correct.length / done.length) * 100) : null;
    return {
      key: sec.id,
      label: sec.label,
      total: qs.length,
      done: done.length,
      correct: correct.length,
      rate,
    };
  }).sort((a, b) => {
    if (a.rate === null && b.rate === null) return 0;
    if (a.rate === null) return 1;
    if (b.rate === null) return -1;
    return a.rate - b.rate;
  });

  const W = 720;
  const H = 190;
  const padL = 44;
  const padR = 24;
  const padT = 18;
  const padB = 30;
  const innerW = W - padL - padR;
  const innerH = H - padT - padB;
  const yOf = (pct) => padT + innerH * (1 - pct / 100);
  const pts = submissions.map((s, idx) => {
    const x =
      submissions.length === 1
        ? padL + innerW / 2
        : padL + (idx / (submissions.length - 1)) * innerW;
    return { x, y: yOf(s.accuracy), s, idx };
  });
  const polylinePoints = pts.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <section className="dashboard-panel" aria-label="刷题统计与正确率走势">
      <div className="kpi-grid kpi-grid--5">
        <div className="kpi-tile">
          <span className="kpi-tile__icon kpi-tile__icon--info" aria-hidden="true">
            <ClipboardCheck size={18} />
          </span>
          <div className="kpi-tile__body">
            <span className="kpi-tile__val num">
              {attemptedIds.length} / {totalQ}
            </span>
            <span className="kpi-tile__label">已刷总覆盖</span>
          </div>
        </div>

        <div className="kpi-tile">
          <span className="kpi-tile__icon kpi-tile__icon--accent" aria-hidden="true">
            <Layers size={18} />
          </span>
          <div className="kpi-tile__body">
            <span className="kpi-tile__val num">{submissions.length}</span>
            <span className="kpi-tile__label">已交卷刷题轮次</span>
          </div>
        </div>

        <div className="kpi-tile">
          <span className="kpi-tile__icon kpi-tile__icon--success" aria-hidden="true">
            <CheckCircle2 size={18} />
          </span>
          <div className="kpi-tile__body">
            <span className="kpi-tile__val num">
              {latestAcc !== null ? `${latestAcc}%` : '—'}
            </span>
            <span className="kpi-tile__label">最近一次正确率</span>
          </div>
        </div>

        <div className="kpi-tile">
          <span className="kpi-tile__icon kpi-tile__icon--info" aria-hidden="true">
            <TrendingUp size={18} />
          </span>
          <div className="kpi-tile__body">
            <span className="kpi-tile__val num">
              {avgAcc !== null ? `${avgAcc}% / ${maxAcc}%` : '—'}
            </span>
            <span className="kpi-tile__label">历史平均 / 最高</span>
          </div>
        </div>

        <div className="kpi-tile">
          <span className="kpi-tile__icon kpi-tile__icon--warn" aria-hidden="true">
            <AlertTriangle size={18} />
          </span>
          <div className="kpi-tile__body">
            <span className="kpi-tile__val num">{wrongCount}</span>
            <span className="kpi-tile__label">当前错题待消灭</span>
          </div>
        </div>
      </div>

      {showChart && (
        <div className="dashboard-panel__chart">
          <div className="chart-card">
            <div className="chart-card__head">
              <strong>历次正确率趋势</strong>
              <span className="section-hint num">共 {papers.length} 套顶刊论文</span>
            </div>
            {submissions.length === 0 ? (
              <div style={{ padding: '18px 8px', textAlign: 'center', fontSize: 13.5, color: 'var(--color-text-3)' }}>
                在右侧答题卡点击「结算并记入历次正确率」后，自动绘制折线走势图与 85% 优秀线、60% 及格线。
              </div>
            ) : (
              <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', maxHeight: 210, display: 'block' }}>
                {[0, 60, 85, 100].map((v) => (
                  <g key={v}>
                    <line
                      x1={padL}
                      y1={yOf(v)}
                      x2={W - padR}
                      y2={yOf(v)}
                      stroke={
                        v === 85
                          ? 'var(--color-success)'
                          : v === 60
                          ? 'var(--color-warning)'
                          : 'var(--color-border)'
                      }
                      strokeDasharray={v === 85 || v === 60 ? '5 4' : undefined}
                      strokeWidth={v === 85 || v === 60 ? 1.5 : 1}
                    />
                    <text
                      x={padL - 8}
                      y={yOf(v) + 4}
                      textAnchor="end"
                      fontSize="11"
                      fill="var(--color-text-3)"
                      className="num"
                    >
                      {v}%
                    </text>
                  </g>
                ))}
                <text x={W - padR} y={yOf(85) - 4} textAnchor="end" fontSize="11" fill="var(--color-success)" fontWeight="700">
                  优秀线 85%
                </text>
                <text x={W - padR} y={yOf(60) - 4} textAnchor="end" fontSize="11" fill="var(--color-warning)" fontWeight="700">
                  及格线 60%
                </text>
                {pts.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="var(--sc-deep, var(--color-accent))"
                    strokeWidth="3"
                    strokeLinejoin="round"
                    points={polylinePoints}
                  />
                )}
                {pts.map((p) => (
                  <g key={p.s.id}>
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r="5.5"
                      fill="var(--sc-yellow, var(--color-accent))"
                      stroke="var(--color-text)"
                      strokeWidth="2"
                    >
                      <title>{`第${p.idx + 1}次 ${p.s.title}：${p.s.correct}/${p.s.total}，正确率 ${p.s.accuracy}%`}</title>
                    </circle>
                    <text x={p.x} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--color-text-2)">
                      第{p.idx + 1}次
                    </text>
                  </g>
                ))}
              </svg>
            )}
          </div>

          <div className="weak-analysis-grid" aria-label="题型与板块弱项分析">
            <div className="weak-panel">
              <div className="weak-panel__head">
                <strong>按题型正确率分析</strong>
                <span className="weak-panel__hint">优先专练薄弱题型</span>
              </div>
              <div className="weak-panel__list">
                {typeStats.map((row) => (
                  <div key={row.key} className="weak-row">
                    <div className="weak-row__main">
                      <span className="weak-row__label">{row.label}</span>
                      <span className="weak-row__meta num">
                        {row.done > 0
                          ? `对 ${row.correct}/${row.done} · ${row.rate}% · 共 ${row.total} 题`
                          : `未作答 · 共 ${row.total} 题`}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn btn--secondary btn--xs"
                      onClick={() => onPracticeFilter({ type: row.key })}
                    >
                      专练这一类
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="weak-panel">
              <div className="weak-panel__head">
                <strong>按论文板块正确率分析</strong>
                <span className="weak-panel__hint">按正确率从低到高排序</span>
              </div>
              <div className="weak-panel__list">
                {sectionStats.map((row) => (
                  <div key={row.key} className="weak-row">
                    <div className="weak-row__main">
                      <span className="weak-row__label">{row.label}</span>
                      <span className="weak-row__meta num">
                        {row.done > 0
                          ? `对 ${row.correct}/${row.done} · ${row.rate}% · 共 ${row.total} 题`
                          : `未作答 · 共 ${row.total} 题`}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn btn--secondary btn--xs"
                      onClick={() => onPracticeFilter({ sectionId: row.key })}
                    >
                      专练这一类
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {submissions.length > 0 && (
            <div className="table-scroll" style={{ marginTop: 'var(--space-4)' }}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>时间</th>
                    <th>套卷 / 自由组卷</th>
                    <th>轮次</th>
                    <th>答对 / 总题</th>
                    <th>正确率</th>
                    <th>错题</th>
                    <th>操作</th>
                  </tr>
                </thead>
                <tbody>
                  {[...submissions].reverse().slice(0, 10).map((sub) => {
                    const pctCls =
                      sub.accuracy >= 85
                        ? 'badge badge--success'
                        : sub.accuracy >= 60
                        ? 'badge badge--accent'
                        : 'badge badge--error';
                    return (
                      <tr key={sub.id}>
                        <td className="num">{sub.time}</td>
                        <td>
                          <strong>{sub.title}</strong>
                        </td>
                        <td className="num">第 {sub.round} 轮</td>
                        <td className="num">
                          {sub.correct} / {sub.total}
                        </td>
                        <td>
                          <span className={`${pctCls} num`}>{sub.accuracy}%</span>
                        </td>
                        <td className="num">{sub.wrongIds?.length || 0} 题</td>
                        <td>
                          {sub.wrongIds?.length > 0 && (
                            <button
                              type="button"
                              className="btn btn--secondary btn--xs"
                              onClick={() => onRedoWrongSubmission(sub.wrongIds)}
                            >
                              重刷 {sub.wrongIds.length} 错题
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
