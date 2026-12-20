import json
import sys
from pathlib import Path

PROJ = Path(r"C:\Users\Charl\.gemini\antigravity\scratch\interconnected-rl-exam-studio")
BANKS_DIR = PROJ / "pipeline" / "banks"
PUBLIC_DIR = PROJ / "public"
OUT_JSON = PUBLIC_DIR / "data" / "banks.json"

REQUIRED_SECTIONS = {"intro", "formulation", "design", "proofs", "simulation", "conclusion"}


def main():
    wanted = set(sys.argv[1:])
    bank_files = sorted(BANKS_DIR.glob("P*.json"), key=lambda p: int(p.stem[1:]))
    if wanted:
        bank_files = [bf for bf in bank_files if bf.stem in wanted]
    banks = []
    total_q = 0
    total_mcq = 0
    total_sol = 0
    missing_images = 0
    highlighted_q = 0

    for bf in bank_files:
        data = json.loads(bf.read_text(encoding="utf-8"))
        qs = data.get("questions", [])
        secs = set()
        for q in qs:
            secs.add(q.get("sectionId"))
            if q.get("type") == "mcq":
                total_mcq += 1
            else:
                total_sol += 1
            ev = q.get("evidence", {})
            img_rel = ev.get("image", "")
            img_path = PUBLIC_DIR / img_rel if img_rel else None
            if not img_path or not img_path.exists() or img_path.stat().st_size < 500:
                missing_images += 1
            if ev.get("highlightLines", 0) > 0:
                highlighted_q += 1
        total_q += len(qs)
        missing_secs = REQUIRED_SECTIONS - secs
        if missing_secs:
            print(f"WARN {data['paperId']} missing sections: {missing_secs}")
        banks.append(data)

    banks.sort(key=lambda b: int(b.get("order", 999)))

    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.write_text(json.dumps(banks, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    print(
        f"COMPILED: papers={len(banks)} | totalQ={total_q} (MCQ={total_mcq}, Sol={total_sol}) "
        f"| highlighted={highlighted_q}/{total_q} | missing_images={missing_images} "
        f"| banks.json={OUT_JSON.stat().st_size:,d}B"
    )


if __name__ == "__main__":
    main()
