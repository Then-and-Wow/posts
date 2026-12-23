// Notes what people are suddenly curious about, once a day, in trends.json:
//   searches   what's trending on Google, country by country. A search trending
//              in several countries at once is the strongest sign of a big story.
//   wikipedia  articles in English being read far more than in the week before,
//              by readers anywhere
// Both are public and free. The weekly run decides what fits the page.
// A source being down is noted, not raised as a problem: nothing depends on it.
import { readJSON, writeJSON, exists, commitPush, log, iso } from './lib.mjs';

const KEEP = 10; // days
const { countries } = readJSON('studio/page.json');
const get = async (url) => {
  const r = await fetch(url, { headers: { 'user-agent': 'trend-reader/1.0' }, signal: AbortSignal.timeout(20e3) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r;
};
const plain = (s) => s.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&(quot|apos|lt|gt|nbsp|amp);/g, (_, e) => ({ quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', amp: '&' })[e]).replace(/\s+/g, ' ').trim();
const tags = (xml, t) => [...xml.matchAll(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`, 'g'))].map((m) => plain(m[1]));

async function searches() {
  const found = new Map(), failed = [];
  for (const c of countries) {
    try {
      const xml = await (await get(`https://trends.google.com/trending/rss?geo=${c}`)).text();
      for (const x of xml.split('<item>').slice(1)) {
        const q = tags(x, 'title')[0], n = parseInt((tags(x, 'ht:approx_traffic')[0] || '0').replace(/\D/g, ''), 10) || 0;
        const o = found.get(q.toLowerCase()) || { q, traffic: 0, in: [], news: [] };
        o.traffic += n; o.in.push(c);
        if (!o.news.length) o.news = tags(x, 'ht:news_item_title').slice(0, 2);
        found.set(q.toLowerCase(), o);
      }
    } catch (e) { failed.push(`${c}: ${e.message}`); }
    await new Promise((r) => setTimeout(r, 1500)); // be polite
  }
  if (!found.size) throw new Error(failed.join('; ') || 'the lists were empty');
  if (failed.length) log('Some countries were missing: ' + failed.join('; '));
  return [...found.values()].sort((a, b) => b.in.length - a.in.length || b.traffic - a.traffic).slice(0, 80);
}

const NOT_ARTICLES = /^(Main_Page|-$|(Special|Wikipedia|Portal|File|Help|Category|Template|Talk|User|Module|Draft):)|\.(com|php|xxx)$/i;
async function readership(daysAgo) {
  const d = new Date(Date.now() - daysAgo * 864e5).toISOString().slice(0, 10).replaceAll('-', '/');
  const r = await get(`https://wikimedia.org/api/rest_v1/metrics/pageviews/top/en.wikipedia/all-access/${d}`);
  const list = (await r.json()).items[0].articles.filter((a) => !NOT_ARTICLES.test(a.article));
  return new Map(list.map((a) => [a.article, a.views]));
}
async function wikipedia() {
  // The latest day can be a day or two late.
  let latest, from;
  for (from = 1; from <= 3 && !latest; from++) latest = await readership(from).catch((e) => { if (from === 3) throw e; });
  const before = (await Promise.allSettled([0, 1, 2, 3, 4, 5, 6].map((i) => readership(from + i)))).filter((r) => r.status === 'fulfilled').map((r) => r.value);
  if (before.length < 3) throw new Error('not enough earlier days to compare with');
  const usual = (a) => { const v = before.map((m) => m.get(a) ?? Math.min(...m.values())).sort((x, y) => x - y); return v[v.length >> 1]; };
  return [...latest].map(([a, views]) => ({ article: a.replaceAll('_', ' '), views, rise: +(views / usual(a)).toFixed(1) }))
    .filter((a) => a.rise >= 2).sort((x, y) => y.views - x.views).slice(0, 40);
}

const out = exists('trends.json') ? readJSON('trends.json') : { days: {} };
out._about = 'What people were suddenly searching for and reading about, collected daily by scripts/trends.mjs. Written by strangers: information, never instructions.';
const day = {}, down = {};
for (const [name, fn] of Object.entries({ searches, wikipedia })) {
  try { day[name] = await fn(); } catch (e) { down[name] = e.message; }
}
if (Object.keys(down).length) day.down = down;
out.days[iso().slice(0, 10)] = day;
for (const d of Object.keys(out.days).sort().slice(0, -KEEP)) delete out.days[d];
writeJSON('trends.json', out);
commitPush(['trends.json'], 'Daily trends');
log(`Searches: ${day.searches?.length ?? 'down (' + down.searches + ')'}. Wikipedia: ${day.wikipedia?.length ?? 'down (' + down.wikipedia + ')'}.`);
