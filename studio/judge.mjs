// Decides which differences between posts are worth believing. Used by report.mjs.
export const MIN = 4; // posts needed on each side
const RATIO = 1.5; // how different the typical post must be
const CHANCE = 0.1; // for signals: the chance that luck alone produces even one

export const median = (a) => {
  const s = [...a].sort((x, y) => x - y), m = s.length >> 1;
  return s.length ? (s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2) : null;
};

// Mann-Whitney test: how likely is a gap this big if the label made no
// difference? Compares rankings, so one viral post can't decide the result.
export function pValue(a, b) {
  let u = 0;
  for (const x of a) for (const y of b) u += x > y ? 1 : x === y ? 0.5 : 0;
  const m = a.length, n = b.length, big = Math.ceil(Math.max(u, m * n - u) - 0.5);
  if (m * n > 1500) {
    const z = (big - 0.5 - (m * n) / 2) / Math.sqrt((m * n * (m + n + 1)) / 12);
    return Math.min(1, 2 * (1 - cdf(z)));
  }
  // Exact: count the orderings that give each value of u.
  let ways = Array.from({ length: n + 1 }, () => [1]);
  for (let i = 1; i <= m; i++) {
    const next = [[1]];
    for (let j = 1; j <= n; j++) {
      const row = new Array(i * j + 1).fill(0);
      next[j - 1].forEach((v, k) => { row[k] += v; });
      ways[j].forEach((v, k) => { row[k + j] += v; });
      next.push(row);
    }
    ways = next;
  }
  const all = ways[n], total = all.reduce((x, y) => x + y, 0);
  return Math.min(1, (2 * all.slice(big).reduce((x, y) => x + y, 0)) / total);
}
const cdf = (z) => { // normal distribution, good to about 7 decimal places
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const q = 0.3989422804 * Math.exp((-z * z) / 2) * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z > 0 ? 1 - q : q;
};

// Few on purpose: every extra measure is another chance to be fooled.
const MEASURES = {
  carousel: { x: ['reach', 1], shares: ['shares', 1] },
  reel: { x: ['reach', 1], shares: ['shares', 1], watched: ['watched', 1] },
};
const show = (v) => (v == null ? '-' : v >= 100 ? Math.round(v) : v.toFixed(1));

function compare(a, b, k) {
  const va = a.map((r) => r[k]).filter((v) => v != null), vb = b.map((r) => r[k]).filter((v) => v != null);
  if (va.length < MIN || vb.length < MIN) return null;
  const ma = median(va), mb = median(vb), ratio = mb ? ma / mb : ma ? Infinity : 1;
  return { ma, mb, na: va.length, nb: vb.length, up: ratio > 1, big: ratio >= RATIO || ratio <= 1 / RATIO, p: pValue(va, vb) };
}

export function judge(rows, topic) {
  const ready = rows.filter((r) => r.ready), found = [], thin = [], tried = [];
  for (const kind of ['carousel', 'reel']) {
    const set = ready.filter((r) => r.kind === kind), seen = new Set();
    for (const dim of ['source', 'format', 'hook', 'story', 'time']) {
      for (const name of new Set(set.map((r) => r[dim]).filter(Boolean))) {
        const mine = set.filter((r) => r[dim] === name), rest = set.filter((r) => r[dim] !== name);
        const key = mine.map((r) => r.id).join();
        if (seen.has(key)) continue; // the same posts under another label: one comparison, not two
        seen.add(key);
        const also = ['source', 'format', 'hook', 'story', 'time'].filter((d) => d !== dim && mine.length > 1 && new Set(mine.map((r) => r[d])).size === 1 && !rest.some((r) => r[d] === mine[0][d])).map((d) => `${d} "${mine[0][d]}"`);
        if (mine.length < MIN || rest.length < MIN) { thin.push(`${kind} ${dim} "${name}" (${mine.length})`); continue; }
        for (const [k, [label, good]] of Object.entries(MEASURES[kind])) {
          const c = compare(mine, rest, k);
          if (c) tried.push({ ...c, label, good, what: `${kind} ${dim} "${name}"${also.length ? ` (always with ${also.join(' and ')}, so it could be either)` : ''}`, vs: 'the rest' });
        }
      }
    }
    // Planned tests: the question was fixed in advance, so no allowance is needed.
    for (const t of new Set(set.map((r) => r.test?.split(':')[0]).filter(Boolean))) {
      const A = set.filter((r) => r.test === `${t}:A`), B = set.filter((r) => r.test === `${t}:B`);
      const c = compare(A, B, 'x');
      if (!c) { found.push({ level: 0, text: `TEST RUNNING  ${kind} "${t}": A has ${A.length} and B has ${B.length} week-old posts; needs ${MIN} each` }); continue; }
      const clear = c.big && c.p < CHANCE;
      found.push({ level: 0, text: `TEST RESULT   ${kind} "${t}": ${clear ? (c.up ? 'A' : 'B') + ' wins' : 'no clear winner'}. Reach A ${show(c.ma)}x vs B ${show(c.mb)}x of the usual (${c.na} vs ${c.nb} posts)` });
    }
  }
  // Pictures on the front: a question fixed in advance, so no allowance is needed.
  // Trend posts and the rest are shown apart, in case it's the news and not the picture.
  for (const kind of ['carousel', 'reel']) {
    const set = ready.filter((r) => r.kind === kind && r.picture), pics = set.filter((r) => r.picture === 'picture');
    if (!pics.length) continue;
    const plain = set.filter((r) => r.picture === 'plain'), c = compare(pics, plain, 'x');
    if (pics.length < 12 || plain.length < 12 || !c) { found.push({ level: 0, text: `TEST RUNNING  ${kind} pictures: ${pics.length} with and ${plain.length} without are a week old; needs 12 each` }); continue; }
    const part = (name, f) => { const m = (a) => median(a.filter(f).map((r) => r.x).filter((v) => v != null)); return `${name} ${show(m(pics))}x vs ${show(m(plain))}x`; };
    found.push({ level: 0, text: `TEST RESULT   ${kind} pictures: ${c.p < CHANCE / 2 && (c.ma / c.mb >= 1.25 || c.mb / c.ma >= 1.25) ? (c.up ? 'pictures win' : 'plain wins') : 'no clear winner'}. Reach with ${show(c.ma)}x vs without ${show(c.mb)}x of the usual (${c.na} vs ${c.nb} posts); ${part('trend posts', (r) => r.source === 'trend')}, ${part('the rest', (r) => r.source !== 'trend')}` });
  }
  // Moving or still first frame on Reels: judged on how many swipe away in the first 3 seconds.
  {
    const set = ready.filter((r) => r.opening && r.reach >= 10 && r.skipped != null);
    const move = set.filter((r) => r.opening === 'moving'), still = set.filter((r) => r.opening === 'still');
    const c = compare(move, still, 'skipped');
    if (move.length < 10 || still.length < 10 || !c) { if (ready.some((r) => r.opening === 'moving')) found.push({ level: 0, text: `TEST RUNNING  reel openings: ${move.length} moving and ${still.length} still are a week old and reached 10 or more; needs 10 each` }); }
    else found.push({ level: 0, text: `TEST RESULT   reel openings: ${c.p < CHANCE && Math.abs(c.ma - c.mb) >= 5 ? (c.up ? 'still wins' : 'moving wins') : 'no clear winner'}. Skipped in the first 3 seconds: moving ${show(c.ma)}% vs still ${show(c.mb)}% (${c.na} vs ${c.nb} posts)` });
  }
  // One topic the owner wants an answer on (topic_test in page.json): also fixed in advance.
  for (const kind of topic ? ['carousel', 'reel'] : []) {
    const set = ready.filter((r) => r.kind === kind), mine = set.filter((r) => r.topic === topic), rest = set.filter((r) => r.topic !== topic);
    const c = compare(mine, rest, 'x'), s = compare(mine, rest, 'shares');
    if (mine.length < 6 || rest.length < 6 || !c) { found.push({ level: 0, text: `TEST RUNNING  ${kind} topic "${topic}": ${mine.length} are a week old; needs 6` }); continue; }
    const verdict = (v) => (!v ? 'too few numbers' : v.p < CHANCE / 2 && (v.ma >= 1.25 * v.mb || v.mb >= 1.25 * v.ma) ? (v.up ? 'better' : 'worse') : 'no clear difference');
    found.push({ level: 0, text: `TEST RESULT   ${kind} topic "${topic}": reach ${verdict(c)} (${show(c.ma)}x vs ${show(c.mb)}x of the usual), shares ${verdict(s)}${s ? ` (${show(s.ma)} vs ${show(s.mb)} per 1,000)` : ''}; ${c.na} vs ${c.nb} posts` });
  }
  // Allow for the number of comparisons (Holm's method).
  tried.sort((a, b) => a.p - b.p);
  let passing = true;
  tried.forEach((c, i) => {
    passing &&= c.p <= CHANCE / (tried.length - i);
    if (!c.big || c.p >= 0.05) return;
    const level = passing ? 1 : 2;
    found.push({ level, better: c.up === c.good > 0, text: `${level === 1 ? 'SIGNAL' : 'HUNCH '}  ${c.up === c.good > 0 ? 'better' : 'worse '}  ${c.what}: ${c.label} ${show(c.ma)} vs ${show(c.mb)} for ${c.vs} (${c.na} vs ${c.nb} posts)` });
  });
  return { found: found.sort((a, b) => a.level - b.level), thin, ready };
}
