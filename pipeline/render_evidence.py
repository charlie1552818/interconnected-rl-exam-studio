import json
import re
import sys
from pathlib import Path
from typing import List, Tuple, Optional

import pymupdf
from PIL import Image, ImageDraw

PROJ = Path(r"C:\Users\Charl\.gemini\antigravity\scratch\interconnected-rl-exam-studio")
BANKS_DIR = PROJ / "pipeline" / "banks"
EVIDENCE_DIR = PROJ / "public" / "evidence"
PAGES_DIR = PROJ / "public" / "pages"
READING_DIR = Path(r"C:\Users\Charl\Desktop\05_Coursework\Sophomore_Fall\Research\Lai_Guanyu\reading")


def norm_token(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "", s.lower())


def find_rects_for_anchor(page: pymupdf.Page, anchor: str) -> List[pymupdf.Rect]:
    if not anchor or not anchor.strip():
        return []
    cleaned = re.sub(r"\s+", " ", anchor).strip()
    # 1. Direct PyMuPDF search
    rects = page.search_for(cleaned, flags=pymupdf.TEXT_DEHYPHENATE | pymupdf.TEXT_MEDIABOX_CLIP)
    if rects:
        return rects

    # 2. Try shorter slices if direct search missed due to math symbols / ligatures
    words_raw = cleaned.split()
    if len(words_raw) >= 4:
        for n in (6, 5, 4, 3):
            if len(words_raw) >= n:
                sub = " ".join(words_raw[:n])
                rects = page.search_for(sub, flags=pymupdf.TEXT_DEHYPHENATE)
                if rects:
                    return rects
                sub_tail = " ".join(words_raw[-n:])
                rects = page.search_for(sub_tail, flags=pymupdf.TEXT_DEHYPHENATE)
                if rects:
                    return rects

    # 3. Fuzzy normalized word-sequence match over page words
    q_tokens = [norm_token(w) for w in words_raw if norm_token(w)]
    if not q_tokens:
        return []
    page_words = page.get_text("words")  # (x0, y0, x1, y1, word, block, line, word_no)
    p_tokens = [norm_token(w[4]) for w in page_words]

    # Sliding window match
    best_score = 0.0
    best_span: Optional[Tuple[int, int]] = None
    wlen = len(q_tokens)
    if wlen >= 2 and len(p_tokens) >= 2:
        q_set = set(q_tokens)
        win = min(max(wlen + 4, 4), len(p_tokens))
        for i in range(0, len(p_tokens) - 1):
            if p_tokens[i] not in q_set:
                continue
            j_end = min(i + win, len(p_tokens))
            # Count ordered subsequence matches
            qi = 0
            last_match = i
            for k in range(i, j_end):
                if qi < wlen and p_tokens[k] == q_tokens[qi]:
                    qi += 1
                    last_match = k
            score = qi / wlen
            if score > best_score and qi >= min(3, wlen):
                best_score = score
                best_span = (i, last_match)
            if best_score >= 0.99:
                break

    if best_span and best_score >= 0.55:
        i0, i1 = best_span
        return [pymupdf.Rect(page_words[k][:4]) for k in range(i0, i1 + 1)]

    # 4. Fallback: match longest distinctive tokens (len >= 6)
    distinct = [t for t in q_tokens if len(t) >= 6]
    if distinct:
        hits = []
        for idx, pt in enumerate(p_tokens):
            if pt in distinct:
                hits.append(pymupdf.Rect(page_words[idx][:4]))
        if hits:
            return hits[:6]

    return []


def group_rects_into_lines(rects: List[pymupdf.Rect]) -> List[pymupdf.Rect]:
    if not rects:
        return []
    sorted_r = sorted(rects, key=lambda r: (round(r.y0 / 4.0), r.x0))
    lines: List[pymupdf.Rect] = []
    for r in sorted_r:
        merged = False
        for i, lr in enumerate(lines):
            # Same line if vertical centers close and horizontal gap reasonable
            same_y = abs((r.y0 + r.y1) / 2 - (lr.y0 + lr.y1) / 2) < max(6.0, min(r.height, lr.height) * 0.75)
            close_x = (r.x0 - lr.x1) < 120.0 and (lr.x0 - r.x1) < 120.0
            if same_y and close_x:
                lines[i] = lr | r
                merged = True
                break
        if not merged:
            lines.append(pymupdf.Rect(r))
    return lines


def expand_passage_lines(page: pymupdf.Page, anchor_rects: List[pymupdf.Rect]) -> List[pymupdf.Rect]:
    """If anchors mark start and end of a paragraph/theorem in one column, highlight all lines between them."""
    if not anchor_rects:
        return []
    pw = page.rect.width
    mid = pw * 0.5
    # Determine if all anchors belong to left column, right column, or both using rect centers
    left_hits = [r for r in anchor_rects if (r.x0 + r.x1) / 2.0 < mid and r.x1 <= mid + 6]
    right_hits = [r for r in anchor_rects if (r.x0 + r.x1) / 2.0 > mid and r.x0 >= mid - 6]

    col_mode = "full"
    if len(left_hits) == len(anchor_rects):
        col_mode = "left"
    elif len(right_hits) == len(anchor_rects):
        col_mode = "right"

    y_min = min(r.y0 for r in anchor_rects)
    y_max = max(r.y1 for r in anchor_rects)

    # Only fill intermediate lines when span is reasonable (<= 240pt, i.e., one theorem/paragraph)
    if y_max - y_min <= 240 and len(anchor_rects) >= 2:
        raw_dict = page.get_text("dict")
        filled = []
        for blk in raw_dict.get("blocks", []):
            if blk.get("type") != 0:
                continue
            for line in blk.get("lines", []):
                lr = pymupdf.Rect(line["bbox"])
                lcx = (lr.x0 + lr.x1) / 2.0
                if col_mode == "left" and (lcx >= mid or lr.x1 > mid + 6):
                    continue
                if col_mode == "right" and (lcx <= mid or lr.x0 < mid - 2):
                    continue
                cy = (lr.y0 + lr.y1) / 2
                if y_min - 2 <= cy <= y_max + 2:
                    filled.append(lr)
        if filled:
            return filled
    return group_rects_into_lines(anchor_rects)


def render_highlighted_crop(
    doc: pymupdf.Document,
    page_num: int,
    anchors: List[str],
    verbatim_quote: str,
    out_path: Path,
    zoom: float = 2.2,
) -> dict:
    p_idx = max(0, min(doc.page_count - 1, int(page_num) - 1))
    page = doc[p_idx]
    pw, ph = page.rect.width, page.rect.height
    mid = pw * 0.5

    all_rects: List[pymupdf.Rect] = []
    matched_anchors = 0
    for anc in anchors:
        r = find_rects_for_anchor(page, anc)
        if r:
            matched_anchors += 1
            all_rects.extend(r)

    # Fallback: try chunks of verbatim_quote if anchors missed
    if not all_rects and verbatim_quote:
        sentences = [s.strip() for s in re.split(r"[.;:]\s+", verbatim_quote) if len(s.strip()) >= 18]
        for s in sentences[:4]:
            r = find_rects_for_anchor(page, s)
            if r:
                all_rects.extend(r)

    # Second fallback: try adjacent page if off-by-one
    used_page = p_idx + 1
    if not all_rects:
        for delta in (-1, 1):
            alt_idx = p_idx + delta
            if 0 <= alt_idx < doc.page_count:
                alt_page = doc[alt_idx]
                for anc in anchors:
                    r = find_rects_for_anchor(alt_page, anc)
                    if r:
                        all_rects.extend(r)
                if all_rects:
                    page = alt_page
                    pw, ph = page.rect.width, page.rect.height
                    mid = pw * 0.5
                    used_page = alt_idx + 1
                    matched_anchors = max(matched_anchors, 1)
                    break

    line_rects = expand_passage_lines(page, all_rects) if all_rects else []

    # Compute crop box
    if line_rects:
        x0 = min(r.x0 for r in line_rects)
        y0 = min(r.y0 for r in line_rects)
        x1 = max(r.x1 for r in line_rects)
        y1 = max(r.y1 for r in line_rects)

        # Smart IEEE 2-column snapping using centers so left/right column stays razor-sharp
        if x1 <= mid + 6:
            crop_x0 = max(12.0, min(x0 - 18.0, 26.0))
            crop_x1 = min(pw - 12.0, max(x1 + 16.0, mid + 2.0))
        elif x0 >= mid - 6:
            crop_x0 = max(12.0, min(x0 - 18.0, mid - 2.0))
            crop_x1 = min(pw - 12.0, max(x1 + 16.0, pw - 22.0))
        else:
            crop_x0 = 16.0
            crop_x1 = pw - 16.0

        pad_top = 68.0
        pad_bot = 68.0
        crop_y0 = max(18.0, y0 - pad_top)
        crop_y1 = min(ph - 18.0, y1 + pad_bot)
        if crop_y1 - crop_y0 < 230.0:
            extra = (230.0 - (crop_y1 - crop_y0)) / 2.0
            crop_y0 = max(18.0, crop_y0 - extra)
            crop_y1 = min(ph - 18.0, crop_y1 + extra)
        clip = pymupdf.Rect(crop_x0, crop_y0, crop_x1, crop_y1)
    else:
        # Fallback: upper half of page so image is never broken
        clip = pymupdf.Rect(16.0, 24.0, pw - 16.0, min(ph - 24.0, ph * 0.55))

    mat = pymupdf.Matrix(zoom, zoom)
    pix = page.get_pixmap(matrix=mat, clip=clip, alpha=False)
    img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples).convert("RGBA")

    # Paint translucent golden-orange highlight & coral underline matching Suncoast UI
    overlay = Image.new("RGBA", img.size, (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    if line_rects:
        for lr in line_rects:
            rx0 = (lr.x0 - clip.x0) * zoom - 2
            ry0 = (lr.y0 - clip.y0) * zoom - 1
            rx1 = (lr.x1 - clip.x0) * zoom + 2
            ry1 = (lr.y1 - clip.y0) * zoom + 1
            # Golden-orange highlight fill
            draw.rectangle([rx0, ry0, rx1, ry1], fill=(255, 204, 68, 92))
            # Coral subtle bottom accent line
            draw.line([(rx0, ry1), (rx1, ry1)], fill=(224, 96, 74, 185), width=2)

        # Left margin coral indicator bar covering the whole highlighted block
        bx = max(4.0, (min(r.x0 for r in line_rects) - clip.x0) * zoom - 10)
        by0 = (min(r.y0 for r in line_rects) - clip.y0) * zoom - 2
        by1 = (max(r.y1 for r in line_rects) - clip.y0) * zoom + 2
        draw.rectangle([bx - 4, by0, bx, by1], fill=(224, 96, 74, 225))

    out = Image.alpha_composite(img, overlay).convert("RGB")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out.save(out_path, format="WEBP", quality=86, method=2)
    return {
        "used_page": used_page,
        "matched_anchors": matched_anchors,
        "highlight_lines": len(line_rects),
        "width": out.width,
        "height": out.height,
        "size_bytes": out_path.stat().st_size,
    }


def render_full_pages(doc: pymupdf.Document, paper_id: str, zoom: float = 1.65) -> int:
    out_dir = PAGES_DIR / paper_id
    out_dir.mkdir(parents=True, exist_ok=True)
    mat = pymupdf.Matrix(zoom, zoom)
    for i, page in enumerate(doc, 1):
        out_p = out_dir / f"p{i:02d}.webp"
        if out_p.exists() and out_p.stat().st_size > 1000:
            continue
        pix = page.get_pixmap(matrix=mat, alpha=False)
        img = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
        img.save(out_p, format="WEBP", quality=80, method=2)
    return doc.page_count


def process_paper(paper_id: str) -> dict:
    bank_path = BANKS_DIR / f"{paper_id}.json"
    if not bank_path.exists():
        raise FileNotFoundError(f"Missing bank: {bank_path}")
    bank = json.loads(bank_path.read_text(encoding="utf-8"))
    pdf_path = READING_DIR / bank["pdfFilename"]
    if not pdf_path.exists():
        # Match by prefix
        prefix = paper_id.lstrip("P")
        matches = list(READING_DIR.glob(f"{prefix} *.pdf"))
        if not matches:
            raise FileNotFoundError(f"Missing PDF for {paper_id}: {bank['pdfFilename']}")
        pdf_path = matches[0]
        bank["pdfFilename"] = pdf_path.name

    doc = pymupdf.open(pdf_path)
    pages_rendered = render_full_pages(doc, paper_id)

    matched_q = 0
    fallback_q = 0
    for q in bank["questions"]:
        ev = q["evidence"]
        out_rel = f"evidence/{paper_id}/{q['id']}.webp"
        out_abs = PROJ / "public" / out_rel
        info = render_highlighted_crop(
            doc=doc,
            page_num=ev.get("page", 1),
            anchors=ev.get("highlightAnchors", []),
            verbatim_quote=ev.get("verbatimQuote", ""),
            out_path=out_abs,
        )
        ev["image"] = out_rel
        ev["fullPageImage"] = f"pages/{paper_id}/p{info['used_page']:02d}.webp"
        ev["page"] = info["used_page"]
        ev["highlightLines"] = info["highlight_lines"]
        if info["highlight_lines"] > 0:
            matched_q += 1
        else:
            fallback_q += 1

    doc.close()
    bank["pageCount"] = pages_rendered
    bank_path.write_text(json.dumps(bank, ensure_ascii=False, indent=2), encoding="utf-8")
    return {
        "paperId": paper_id,
        "pages": pages_rendered,
        "questions": len(bank["questions"]),
        "matched": matched_q,
        "fallback": fallback_q,
    }


if __name__ == "__main__":
    from concurrent.futures import ProcessPoolExecutor, as_completed

    pids = sys.argv[1:]
    if not pids:
        pids = sorted([p.stem for p in BANKS_DIR.glob("P*.json")], key=lambda s: int(s[1:]))
    results = []
    workers = min(6, max(1, len(pids)))
    if workers == 1:
        for pid in pids:
            r = process_paper(pid)
            results.append(r)
            print(f"{r['paperId']}: {r['pages']}p | {r['questions']}Q | highlighted={r['matched']} | fallback={r['fallback']}", flush=True)
    else:
        with ProcessPoolExecutor(max_workers=workers) as ex:
            futs = {ex.submit(process_paper, pid): pid for pid in pids}
            for fut in as_completed(futs):
                r = fut.result()
                results.append(r)
                print(f"{r['paperId']}: {r['pages']}p | {r['questions']}Q | highlighted={r['matched']} | fallback={r['fallback']}", flush=True)
    results.sort(key=lambda r: int(r["paperId"][1:]))
    print("TOTAL_PROCESSED:", len(results), flush=True)
