// The evidence behind LESSONS.md: what each kind of post did, on every page we run.
//   node studio/evidence.mjs            this page, plus the `sisters` in page.json
//   node studio/evidence.mjs --all      also the kinds with nothing to say yet
//
// report.mjs waits until posts are a week old. This one looks after a day, so it's
// quicker and less sure: use it to see which lessons are firming up or fading.
// Reach is measured against the usual for its own page, so a big page and a new
// one can be added together. Reels only.
import fs from 'node:fs';
import { median, pValue } from './judge.mjs';

const ROOT = new URL('..', import.meta.url).pathname, ALL = process.argv.includes('--all');
const MIN = 5, SEEN = 10; // posts needed on each side; people a post must reach before its "left" score counts
const page = JSON.parse(fs.readFileSync(ROOT + 'studio/page.json'));

async function load(repo) {
  const get = async (f) => {
    if (!repo) return JSON.parse(fs.readFileSync(ROOT + f));
    const r = await fetch(`https://raw.githubusercontent.com/${repo}/main/${f}`, { signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error(`${f}: ${r.status}`);
    return r.json();
  };
  const [stats, sched, posted] = await Promise.all(['stats.json', 'schedule.json', 'posted.json'].map(get));
  const by = Object.fromEntries(sched.posts.map((p) => [p.id, p]));
  const rows = Object.entries(stats.posts || {}).flatMap(([id, s]) => {
    const p = by[id], L = p?.labels, n = s.d7 || s.d3 || (s.latest?.age_days >= 1 ? s.latest : null);
    if (!n || n.reach == null || p?.type !== 'reel' || !L || L.hook === 'welcome' || L.uncounted || p.trial) return [];
    const hour = +new Date(s.posted).toLocaleString('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Europe/London' });
    return [{ reach: n.reach, views: n.views || 0, likes: n.likes || 0, follows: n.follows || 0, left: n.reels_skip_rate ?? null, secs: n.ig_reels_avg_watch_time == null ? null : n.ig_reels_avg_watch_time / 1000,
      front: { picture: 'real picture', film: 'real film' }[L.picture] || 'plain card', opening: L.opening === 'moving' ? 'words land one by one' : 'whole card at once',
      time: `${String(hour).padStart(2, '0')}:00`, 'time of day': hour < 15 ? 'before 3pm' : 'after 3pm', hook: L.hook, story: L.story, topic: L.topic, format: L.format, source: L.source,
      length: L.seconds < 12 ? 'under 12 seconds' : L.seconds < 20 ? '12 to 20 seconds' : 'over 20 seconds', music: posted[id]?.music }];
  });
  const usual = median(rows.map((r) => r.reach)) || 1;
  for (const r of rows) r.x = r.reach / usual;
  return rows;
}

const rows = [];
for (const repo of [null, ...(page.sisters || [])]) {
  try { const got = await load(repo); rows.push(...got); console.log(`${repo || page.name || page.account}: ${got.length} Reels at least a day old`); }
  catch (e) { console.log(`${repo}: couldn't read its numbers (${e.message}). Carry on without them, and say so.`); }
}
if (rows.length < 2 * MIN) { console.log('Too few posts to compare anything yet.'); process.exit(0); }

const sum = (a, k) => a.reduce((t, r) => t + r[k], 0);
const by = (a, k) => { const v = a.filter((r) => r[k] != null && r.views); return v.length ? v.reduce((t, r) => t + r[k] * r.views, 0) / sum(v, 'views') : null; };
const show = (v, unit = '', d = 0) => (v == null ? '-' : v.toFixed(d) + unit);
console.log(`\nAll together: ${sum(rows, 'reach')} reached (added up post by post), ${show(by(rows, 'left'), '%')} left within 3 seconds, ${show(by(rows, 'secs'), 's', 1)} watched, ${show(1000 * sum(rows, 'likes') / sum(rows, 'reach'))} likes per 1,000.\n`);

const out = [], seen = new Map();
for (const dim of ['front', 'opening', 'time of day', 'time', 'format', 'length', 'hook', 'source', 'story', 'topic', 'music']) {
  const names = [...new Set(rows.map((r) => r[dim]).filter(Boolean))];
  for (const name of names.length === 2 ? names.slice(0, 1) : names) { // two kinds are one question, not two
    const a = rows.filter((r) => r[dim] === name), b = rows.filter((r) => r[dim] && r[dim] !== name);
    // The same posts under another label are one finding, and nobody can say which label did it.
    const same = seen.get(a.map((r) => rows.indexOf(r)).join());
    if (same && a.length > 1) { same.also.push(`${dim} "${name}"`); continue; }
    const s = [a, b].map((g) => g.filter((r) => r.reach >= SEEN && r.left != null));
    const luck = (x, y, k) => (x.length < MIN || y.length < MIN ? null : pValue(x.map((r) => r[k]), y.map((r) => r[k])));
    const o = { dim, name, a, b, also: [], reach: luck(a, b, 'x'), left: luck(...s, 'left'), against: names.length === 2 ? names[1] : 'the rest' };
    out.push(o);
    seen.set(a.map((r) => rows.indexOf(r)).join(), o);
  }
}
const asked = out.flatMap((o) => [o.reach, o.left]).filter((p) => p != null).length;
const grade = (p, n) => (p == null ? 'too few' : p * asked < 0.05 && n >= 10 ? 'STRONG' : p < 0.05 && n >= 8 ? 'LIKELY' : p < 0.2 ? 'hunch' : 'no difference');
for (const o of out) {
  const n = Math.min(o.a.length, o.b.length), g = [grade(o.reach, n), grade(o.left, n)];
  if (!ALL && g.every((x) => x === 'too few' || x === 'no difference')) continue;
  console.log(`${o.dim}: ${o.name} (${o.a.length} posts) against ${o.against} (${o.b.length})${o.also.length ? `. The same posts are ${o.also.join(' and ')}, so it could be any of these` : ''}`);
  console.log(`   reach  ${show(median(o.a.map((r) => r.reach)))} against ${show(median(o.b.map((r) => r.reach)))}   ${g[0]}${o.reach == null ? '' : `, luck does this ${Math.max(1, Math.round(o.reach * 100))} times in 100`}`);
  console.log(`   left   ${show(by(o.a, 'left'), '%')} against ${show(by(o.b, 'left'), '%')}   ${g[1]}${o.left == null ? '' : `, luck does this ${Math.max(1, Math.round(o.left * 100))} times in 100`}`);
  console.log(`   watched ${show(by(o.a, 'secs'), 's', 1)} against ${show(by(o.b, 'secs'), 's', 1)}; follows ${sum(o.a, 'follows')} against ${sum(o.b, 'follows')}`);
}
console.log(`\n${asked} comparisons were made, so expect about ${Math.max(1, Math.round(asked * 0.05))} "likely" by luck alone. STRONG allows for that; LIKELY and hunch don't.`);
