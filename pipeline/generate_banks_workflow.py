import json
from pathlib import Path

PROJ = Path(r"C:\Users\Charl\.gemini\antigravity\scratch\interconnected-rl-exam-studio")
EXTRACTED_DIR = PROJ / "pipeline" / "extracted"
BANKS_DIR = PROJ / "pipeline" / "banks"

paper_ids = args.get("paper_ids", [])
batch_size = int(args.get("batch_size", 5))
paper_urls = args.get("paper_urls", {})

SCHEMA = {
    "type": "object",
    "properties": {
        "paperId": {"type": "string"},
        "bankPath": {"type": "string"},
        "questionCount": {"type": "integer"},
        "mcqCount": {"type": "integer"},
        "solutionCount": {"type": "integer"},
        "sectionsCovered": {"type": "array", "items": {"type": "string"}},
        "status": {"type": "string"},
    },
    "required": ["paperId", "bankPath", "questionCount", "mcqCount", "solutionCount", "status"],
}


def make_prompt(pid: str) -> str:
    meta_path = EXTRACTED_DIR / f"{pid}.meta.json"
    txt_path = EXTRACTED_DIR / f"{pid}.txt"
    out_path = BANKS_DIR / f"{pid}.json"
    meta = json.loads(meta_path.read_text(encoding="utf-8"))
    url = paper_urls.get(pid, "")
    return f"""Build a complete, zero-omission academic exam question bank JSON for paper {pid}.

INPUT FILES (read the ENTIRE extracted text file from page 1 to page {meta['page_count']} using read_file in chunks so nothing is missed):
- Metadata: `{meta_path}`
- Full extracted text ({meta['page_count']} pages, {meta['chars']} chars): `{txt_path}`
- Paper URL: `{url}`
- PDF filename: `{meta['filename']}`
- Target output JSON path: `{out_path}`

REQUIREMENTS — ZERO OMISSIONS:
1. Read EVERY page of `{txt_path}` completely (split into <=750-line read_file calls in parallel). Do NOT skip any section, assumption, definition, lemma, theorem, corollary, proof step, remark, algorithm, simulation model, or conclusion.
2. Design **18 to 22 high-quality questions** for this paper, split into:
   - **10 to 11 Multiple Choice Questions** (`"type": "mcq"`, `"points": 2`, exact 4 options A/B/C/D with strong, non-trivial distractors).
   - **8 to 11 Comprehensive Solution / Proof Questions** (`"type": "solution"`, `"points": 10`, with thorough step-by-step derivations and complete mathematical proofs).
3. **Full 6-zone paper coverage** (`sectionId` values):
   - `"intro"` (`"引言与研究动机"`): background, core bottlenecks in prior literature, main contributions listed in Introduction (at least 2 questions: 1+ MCQ, 1 Solution).
   - `"formulation"` (`"系统建模与核心假设"`): exact system dynamics equations, interconnection structure (matched/mismatched/switching/constraints), control objective, ALL Definitions & ALL Assumptions (at least 3 questions).
   - `"design"` (`"控制器与强化学习算法设计"`): auxiliary systems / cost functions / HJB or HJI equations / critic-actor-identifier / fuzzy or NN approximators / weight update laws / event-triggered or self-triggered or predefined-performance mechanisms / Algorithm flow (at least 4 questions).
   - `"proofs"` (`"引理、定理与完整数学证明"`): cover EVERY Lemma, Theorem, Corollary, and Proposition in the paper! Include exact Lyapunov function candidates, derivative calculations, Young's inequality / dwell-time / small-gain / experience replay / PE relaxation steps, UUB / asymptotic / finite-time / predefined-time stability proof, and Zeno-freeness proof where applicable (at least 5–7 questions, with full step-by-step math in `explanation`).
   - `"simulation"` (`"仿真实验与结果分析"`): exact numerical / physical simulation plant equations, parameter settings, baseline comparison methods, quantitative metrics and figures/tables (at least 2 questions).
   - `"conclusion"` (`"结论与未来展望"`): main conclusions, theoretical/practical limitations, and future research directions explicitly stated in the Conclusion (at least 2 questions: 1 MCQ + 1 Solution).
4. **EXACT VERBATIM EVIDENCE FOR EVERY SINGLE QUESTION**:
   Every question MUST include an `"evidence"` object pointing to the EXACT page in `{txt_path}`:
   - `"page"`: exact 1-based integer page number from `=== PAGE N / M ===`.
   - `"locator"`: e.g. `"P6 · Section IV · Theorem 1 Proof"`.
   - `"verbatimQuote"`: 35–110 words copied **WORD-FOR-WORD VERBATIM** from that exact page of `{txt_path}` (you may normalize line breaks to single spaces, but NEVER paraphrase or invent English text!).
   - `"highlightAnchors"`: array of **2 to 3 EXACT contiguous text phrases** (each 4–9 plain English words, avoiding complex broken math glyphs) copied verbatim from that exact PDF page so PyMuPDF `page.search_for()` locates the exact passage to paint golden-orange highlights on the original PDF screenshot! Always include a phrase near the start of the cited passage and a phrase near the end of the cited passage on the same page.
   - `"highlightKeywords"`: array of 1–3 exact phrases inside `verbatimQuote` to emphasize with `.verbatim-mark` in the UI.
5. **STYLE & MATH RULES (STRICT)**:
   - Use standard KaTeX syntax (`$...$` inline, `$$...$$` display). Never use custom LaTeX macros (`\\dd`, `\\ee`, `\\sinc`, `\\abs`, `\\norm`, `\\cref`, `\\eqref`). Always write standard KaTeX (`\\mathrm{{d}}`, `\\|x\\|`, `|x|`, `\\dot{{x}}`, `\\tilde{{W}}`, `\\mathcal{{L}}`, `\\lambda_{{\\min}}`). Never put raw `%` inside math (write `\\%`).
   - In all Chinese prose (stems, options, explanations, summaries, takeaways):
     * NEVER use banned words: `而非`, `口径`, `严禁`, `本`, `审计`, `零……` (except exact technical terms like `零和博弈`), `适用范围`, `界定`, `触发条件`, `边界`, `先` (as standalone time adverb), `绝不`.
     * NEVER use `→`, `->`, `=>` in Chinese prose (use words like `可得`, `推导出`, `对应`, `转化为`).
     * Avoid parentheses `（...）` and `(...)` in Chinese prose (use commas, colons, or short clauses instead; parentheses are only allowed inside math formulas and verbatim English text).
     * Write literally, thoroughly, and objectively — no metaphors, no personification, no meta-language.
6. **JSON SCHEMA TO WRITE TO `{out_path}`**:
   ```json
   {{
     "paperId": "{pid}",
     "code": "{pid}",
     "order": {int(pid[1:])},
     "title": "exact paper title",
     "titleZh": "accurate Chinese title",
     "authors": "full author list from page 1",
     "year": 2026,
     "venue": "exact IEEE journal or conference name from page 1",
     "venueShort": "TCYB|TNNLS|TSMC-S|TFS|T-ASE|TCAS-II|T-Rel|TETCI|CDC|OJCS",
     "volIssuePages": "Vol. X, No. Y, pp. Z-W, Month Year",
     "doi": "exact DOI from page 1",
     "url": "{url}",
     "pdfFilename": "{meta['filename']}",
     "pageCount": {meta['page_count']},
     "tags": ["3 to 6 concise Chinese technical tags"],
     "summaryZh": "3-4 sentence rigorous Chinese overview of the whole paper",
     "sectionCoverage": [
       {{"id": "intro", "name": "引言与研究动机", "pages": "P1-P2", "keyPoints": ["...", "..."]}},
       {{"id": "formulation", "name": "系统建模与核心假设", "pages": "...", "keyPoints": ["..."]}},
       {{"id": "design", "name": "控制器与强化学习算法设计", "pages": "...", "keyPoints": ["..."]}},
       {{"id": "proofs", "name": "引理、定理与完整数学证明", "pages": "...", "keyPoints": ["..."]}},
       {{"id": "simulation", "name": "仿真实验与结果分析", "pages": "...", "keyPoints": ["..."]}},
       {{"id": "conclusion", "name": "结论与未来展望", "pages": "...", "keyPoints": ["..."]}}
     ],
     "questions": [
       {{
         "id": "{pid}-Q01",
         "type": "mcq",
         "sectionId": "intro",
         "sectionLabel": "引言与研究动机",
         "difficulty": "基础",
         "points": 2,
         "stem": "...",
         "options": [
           {{"key": "A", "text": "..."}},
           {{"key": "B", "text": "..."}},
           {{"key": "C", "text": "..."}},
           {{"key": "D", "text": "..."}}
         ],
         "answer": "A",
         "explanation": "...",
         "keyTakeaway": "...",
         "evidence": {{
           "page": 1,
           "locator": "P1 · Section I · Introduction",
           "verbatimQuote": "...",
           "highlightAnchors": ["...", "..."],
           "highlightKeywords": ["..."]
         }}
       }}
     ]
   }}
   ```
   For `"type": "solution"`, omit `"options"`, set `"points": 10`, put the structured final result/key conclusions in `"answer"`, and put the complete step-by-step derivation / mathematical proof in `"explanation"`.

7. **MANDATORY VALIDATION BEFORE CALLING `finish`**:
   After writing `{out_path}` via `write_file`, run a quick Python check via `run_command` confirming:
   - `json.loads` succeeds cleanly;
   - Every MCQ has 4 options and answer in A/B/C/D;
   - All 6 `sectionId` values are covered;
   - Every question has non-empty `evidence.page`, `evidence.verbatimQuote`, and `evidence.highlightAnchors` that actually appear (case-insensitive whitespace-normalized) on that page in `{txt_path}`;
   - No banned Chinese words or stray parentheses appear in Chinese fields (fix any found!).
   Then call `finish` with the structured summary.
"""


async def run_batch(batch):
    return await parallel(
        batch,
        lambda pid: agent(
            make_prompt(pid),
            schema=SCHEMA,
            role=f"Bank Author {pid}",
        ),
    )


all_results = []
for idx in range(0, len(paper_ids), batch_size):
    batch = paper_ids[idx : idx + batch_size]
    phase(f"Generate Banks {batch[0]}-{batch[-1]}")
    res = await run_batch(batch)
    for r in res:
        log(f"{r['paperId']}: {r['questionCount']}Q ({r['mcqCount']} MCQ + {r['solutionCount']} Sol) -> {r['status']}")
        all_results.append(r)

print(json.dumps(all_results, ensure_ascii=False, indent=2))
