import React, { useMemo, useRef, useState } from 'react';
import { Camera, Check, Expand, Play } from 'lucide-react';
import { MathText, VerbatimQuote } from './MathText';
import { ToastNotice } from './UiPrimitives';
import { captureAndCopyQuestionImage } from '../utils/questionScreenshot';

export function ProofTopicsView({ papers, allQuestions, paperMap, state = {}, onJumpQuestion, onOpenLightbox }) {
  const [paperFilter, setPaperFilter] = useState('all');
  const [kw, setKw] = useState('');
  const [expanded, setExpanded] = useState({});
  const [captureMap, setCaptureMap] = useState({});
  const [toastMsg, setToastMsg] = useState(null);
  const cardRefs = useRef(new Map());

  const showToast = (msg) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 2200);
  };

  const handleCaptureProof = (q, paper) => {
    const targetEl = cardRefs.current.get(q.id);
    if (!targetEl || captureMap[q.id] === 'busy') return;
    setCaptureMap((prev) => ({ ...prev, [q.id]: 'busy' }));
    captureAndCopyQuestionImage(targetEl, {
      fileName: `${q.id}-${paper?.code || q.paperId}`,
    })
      .then((res) => {
        const nextState = res.method === 'clipboard' ? 'copied' : 'downloaded';
        setCaptureMap((prev) => ({ ...prev, [q.id]: nextState }));
        showToast(
          res.method === 'clipboard'
            ? '题目与作答截图已写入剪贴板，可直接 Ctrl+V 粘贴'
            : '当前环境未开放剪贴板图片写入，已自动下载 PNG 截图'
        );
        window.setTimeout(() => {
          setCaptureMap((prev) => ({ ...prev, [q.id]: 'idle' }));
        }, 2200);
      })
      .catch(() => {
        setCaptureMap((prev) => ({ ...prev, [q.id]: 'idle' }));
        showToast('题目截图生成失败，请稍后重试');
      });
  };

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
      <ToastNotice message={toastMsg} />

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
          const qAttempt = state.attempts?.[q.id];
          const qDraft = (state.drafts?.[q.id] || '').trim();
          const capSt = captureMap[q.id] || 'idle';
          return (
            <article
              key={q.id}
              ref={(el) => {
                if (el) cardRefs.current.set(q.id, el);
                else cardRefs.current.delete(q.id);
              }}
              className="surface-card"
            >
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
                <div className="btn-group" data-capture-ignore="true">
                  <button
                    type="button"
                    className={`btn btn--secondary btn--xs capture-copy-btn ${
                      capSt === 'copied' ? 'capture-copy-btn--done' : ''
                    }`}
                    disabled={capSt === 'busy'}
                    title="把题干、选项与我的作答截图复制到剪贴板，不含解析"
                    onClick={() => handleCaptureProof(q, p)}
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
                        ? '已保存 PNG'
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

              {q.type === 'mcq' && Array.isArray(q.options) && q.options.length > 0 && (
                <div
                  className="capture-only-block capture-inline-options"
                  data-capture-only="true"
                  data-capture-display="flex"
                >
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
                <div
                  className="capture-only-block capture-inline-draft"
                  data-capture-only="true"
                  data-capture-display="block"
                >
                  <div className="capture-inline-draft__label">我的作答草稿</div>
                  <div className="capture-inline-draft__body">
                    {qDraft || '尚未填写主观题作答内容'}
                  </div>
                </div>
              )}

              <div
                className="capture-only-block capture-attempt-footer"
                data-capture-only="true"
                data-capture-display="flex"
              >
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

              <div style={{ marginTop: 12 }} data-capture-ignore="true">
                <button
                  type="button"
                  className="btn btn--secondary btn--xs"
                  onClick={() => setExpanded((prev) => ({ ...prev, [q.id]: !prev[q.id] }))}
                >
                  {isOpen ? '收起完整证明与高亮截图' : '展开完整证明步骤与原文高亮截图'}
                </button>
              </div>

              {isOpen && (
                <div
                  style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 12 }}
                  data-capture-ignore="true"
                >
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
