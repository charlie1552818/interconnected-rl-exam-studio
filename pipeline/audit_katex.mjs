import fs from 'fs';
import katex from 'katex';

const banks = JSON.parse(fs.readFileSync('public/data/banks.json', 'utf8'));
const pattern = /(\$\$[\s\S]+?\$\$|\\\[[\s\S]+?\\\]|\\\([\s\S]+?\\\)|\$(?!\s)(?:\\.|[^$\\])+\$)/g;

let totalMath = 0;
const errors = [];

for (const p of banks) {
  for (const q of p.questions) {
    const fields = [
      ['stem', q.stem],
      ['answer', q.answer],
      ['explanation', q.explanation],
      ...(q.options || []).map((o) => [`opt_${o.key}`, o.text]),
    ];
    for (const [fname, txt] of fields) {
      if (!txt) continue;
      pattern.lastIndex = 0;
      let m;
      while ((m = pattern.exec(txt)) !== null) {
        totalMath += 1;
        const tok = m[0];
        const display = tok.startsWith('$$') || tok.startsWith('\\[');
        const inner =
          tok.startsWith('$$') || tok.startsWith('\\[') || tok.startsWith('\\(')
            ? tok.slice(2, -2)
            : tok.slice(1, -1);
        try {
          katex.renderToString(inner.trim(), {
            displayMode: display,
            throwOnError: true,
            strict: false,
          });
        } catch (e) {
          errors.push({
            paperId: p.paperId,
            id: q.id,
            field: fname,
            tex: inner.slice(0, 120),
            err: e.message.slice(0, 140),
          });
        }
      }
    }
  }
}

console.log(`TOTAL_MATH: ${totalMath} | KATEX_ERRORS: ${errors.length}`);
for (const e of errors.slice(0, 40)) {
  console.log(JSON.stringify(e));
}
