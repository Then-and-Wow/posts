// Prints the last week of trends.json as one short list, for the weekly run.
//   node studio/scout.mjs [days]
import fs from 'node:fs';
const file = new URL('../trends.json', import.meta.url).pathname;
if (!fs.existsSync(file)) { console.log('No trends collected yet. Use web search on its own.'); process.exit(0); }
const days = Object.entries(JSON.parse(fs.readFileSync(file, 'utf8')).days).sort().slice(-(+process.argv[2] || 7));
const num = (t) => +String(t || 0).replace(/[^\d.]/g, '') * (/k/i.test(t) ? 1e3 : /m/i.test(t) ? 1e6 : 1);
const S = new Map(), W = new Map();
for (const [d, x] of days) {
  for (const s of x.searches || []) { const o = S.get(s.q) || { n: 0, top: 0, in: new Set() }; for (const c of s.in || []) o.in.add(c); S.set(s.q, { n: o.n + 1, top: Math.max(o.top, num(s.traffic)), in: o.in, news: s.news?.[0] || o.news }); }
  for (const w of x.wikipedia || []) { const o = W.get(w.article) || { n: 0, views: 0, rise: 0 }; W.set(w.article, { n: o.n + 1, views: Math.max(o.views, w.views), rise: Math.max(o.rise, w.rise), last: d }); }
}
console.log(`Trends from ${days[0][0]} to ${days.at(-1)[0]}. Days seen shows what lasts: 1 is a flash, 3 or more is still going. More countries means a bigger story.`);
if (Date.now() - Date.parse(days.at(-1)[0]) > 3 * 864e5) console.log('WARNING: nothing new for over 3 days. The daily job may be failing.');
for (const [d, x] of days) if (x.down) console.log(`(${d}: ${Object.entries(x.down).map(([k, v]) => `${k} unavailable, ${v}`).join('; ')})`);
console.log('\nSEARCHES (days seen, searches, countries, headline)');
for (const [q, o] of [...S].sort((a, b) => b[1].in.size - a[1].in.size || b[1].n - a[1].n || b[1].top - a[1].top).slice(0, 80)) console.log(`${o.n}  ${String(o.top).padEnd(8)} ${(o.in.size > 3 ? o.in.size + ' countries' : [...o.in].join(' ')).padEnd(13)} ${q}${o.news ? '  | ' + o.news.slice(0, 90) : ''}`);
console.log('\nWIKIPEDIA (days seen, readers that day, times the usual)');
for (const [a, o] of [...W].sort((x, y) => y[1].n - x[1].n || y[1].views - x[1].views).slice(0, 80)) console.log(`${o.n}  ${String(o.views).padEnd(8)} ${(o.rise + 'x').padEnd(7)} ${a}`);
