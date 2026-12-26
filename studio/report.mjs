// Turns stats.json into a report for the weekly run: how each post did, and
// which labels (source, format, hook, story, time of day) really do better.
//   node studio/report.mjs [stats.json] [schedule.json]
//
// Views swing wildly from post to post, so most apparent winners are luck. The
// report sorts what it finds into three kinds:
//   TEST RESULT  a planned A/B test (posts labelled test: "name:A" / "name:B")
//   SIGNAL       a label that stands out even allowing for every comparison made
//   HUNCH        looks different, but is often luck; test it before believing it
// All need at least 4 week-old posts on each side and a 1.5 times difference.
import fs from 'node:fs';
import { judge, median, MIN } from './judge.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const read = (f, or) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return or; } };
const stats = read(process.argv[2] || ROOT + 'stats.json', null);
const sched = read(process.argv[3] || ROOT + 'schedule.json', { posts: [] });
const MIN_REACH = 100;

if (!stats || !Object.keys(stats.posts || {}).length) {
  console.log('No numbers yet. Follow the plan as it is, and write "no numbers yet" in studio/learnings.md.');
  process.exit(0);
}

const f1 = (v, unit = '') => (v == null ? '-' : (Math.abs(v) >= 100 ? Math.round(v) : v.toFixed(1)) + unit);
const pad = (v, n) => String(v).slice(0, n).padEnd(n);
const posted = read(ROOT + 'posted.json', {});
const byId = Object.fromEntries(sched.posts.map((p) => [p.id, p]));

const rows = Object.entries(stats.posts).filter(([id]) => byId[id]?.labels && byId[id].labels.hook !== 'welcome' && !byId[id].trial && !byId[id].labels.uncounted).map(([id, s]) => {
  const p = byId[id], n = s.d7 || s.d3 || s.latest || {}, L = p.labels;
  const per = (v) => (n.reach >= MIN_REACH && v != null ? (v / n.reach) * 1000 : null);
  // Instagram gives watch time in milliseconds.
  const secs = n.ig_reels_avg_watch_time == null ? null : n.ig_reels_avg_watch_time / 1000;
  return {
    id, at: Date.parse(s.posted), kind: p.type === 'reel' ? 'reel' : 'carousel', ...L, ready: !!s.d7, age: n.age_days,
    // Songs get withdrawn, so go by the music it really had.
    ...(p.type === 'reel' && { opening: L.opening || 'still' }),
    ...(L.test?.startsWith('music:') && { test: posted[id]?.music === 'trending' ? 'music:B' : 'music:A' }),
    time: ((h) => (h < 10 ? 'morning' : h < 15 ? 'midday' : h < 18 ? 'afternoon' : h < 21 ? 'evening' : 'late'))(+new Date(s.posted).toLocaleString('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Europe/London' })),
    day: new Date(s.posted).toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'Europe/London' }),
    reach: n.reach ?? null, views: n.views ?? null,
    shares: per(n.shares), saves: per(n.saved), comments: per(n.comments), follows: per(n.follows),
    watched: secs != null && L.seconds ? (secs / L.seconds) * 100 : null, skipped: n.reels_skip_rate ?? null,
  };
}).sort((a, b) => b.at - a.at);

// Reach against what was usual for that kind of post around then, so a growing
// page doesn't make every recent post look like a winner.
for (const r of rows) {
  const near = rows.filter((o) => o.ready && o.kind === r.kind && o.reach != null && Math.abs(o.at - r.at) <= 28 * 864e5);
  const m = median(near.map((o) => o.reach));
  r.x = r.ready && near.length >= MIN && m ? r.reach / m : null;
}

const fol = Object.entries(stats.followers || {}).sort();
const last = fol.at(-1);
const back = (d) => { const t = Date.parse(last[0]) - d * 864e5; const e = fol.filter(([k]) => Date.parse(k) <= t).at(-1); return e ? `${last[1] - e[1] >= 0 ? '+' : ''}${last[1] - e[1]}` : 'not known yet'; };
const page = JSON.parse(fs.readFileSync(new URL('./page.json', import.meta.url)));
if (last && last[1] >= page.trial_from_followers && !Object.values(byId).some((p) => p.trial)) console.log(`TRIAL REELS UNLOCKED: ${last[1]} followers. Tell the owner and make the first one (see PLAYBOOK.md).`);
const mix = ['reel', 'carousel'].map((kind) => {
  const mine = rows.filter((r) => r.kind === kind && r.ready && r.reach != null);
  return { kind, n: mine.length, reach: median(mine.map((r) => r.reach)), shares: mine.reduce((t, r) => t + (stats.posts[r.id].d7.shares || 0), 0) / mine.length };
});
const mixLine = mix.every((m) => m.n >= 6)
  ? `THE MIX (a typical post): ${mix.map((m) => `${m.kind} ${Math.round(m.reach)} reached, ${m.shares.toFixed(1)} shares (${m.n} posts)`).join('; ')}. See "One swipe post a day" in PLAYBOOK.md.`
  : `THE MIX: too early to compare Reels and carousels (${mix.map((m) => `${m.n} ${m.kind}`).join(', ')} a week old; needs 6 of each).`;
console.log(`Numbers as of ${stats.updated?.slice(0, 16).replace('T', ' ')} UTC.`);
if (Date.now() - Date.parse(stats.updated) > 3 * 864e5) console.log('WARNING: these are more than 3 days old. The daily job may be failing; check the GitHub issues.');
if (stats.permission_warned) console.log('WARNING: the Instagram key isn\'t allowed to read the numbers. Only likes and comments are coming in. Tell the owner.');
if (last) console.log(`Followers: ${last[1]} (7 days: ${back(7)}, 28 days: ${back(28)})`);
// The followers that open each way of being paid (see "The goal" in PLAYBOOK.md).
const DOORS = [[500, 'Instagram Gifts'], [1000, 'something in the bio that earns'], [10000, "Instagram Subscriptions and TikTok's rewards"], [20000, "Facebook's Creator Fast Track"]];
if (last && last[1] >= 18000) console.log('TELL THE OWNER: Facebook is about to open. They are waiting for us to say when (see "The goal" in PLAYBOOK.md).');
if (last) {
  const next = DOORS.find(([n]) => n > last[1]);
  console.log(next ? `NEXT MONEY DOOR: ${next[1]}, at about ${next[0].toLocaleString('en-GB')} followers (${(next[0] - last[1]).toLocaleString('en-GB')} to go)` : 'Every follower door is open. Check which ones we use.');
}
console.log(mixLine);

// A young post that has already passed what's usual for a week-old one.
const hot = rows.filter((r) => !r.ready && r.reach != null).map((r) => {
  const base = rows.filter((o) => o.ready && o.kind === r.kind && o.reach != null).slice(0, 12).map((o) => o.reach);
  return { r, base: base.length >= MIN ? r.reach / median(base) : 0 };
}).filter((h) => h.base >= 3);
for (const h of hot) console.log(`TAKING OFF: ${h.r.id} has reached ${h.r.reach} people in ${h.r.age} days, already ${h.base.toFixed(1)} times a typical ${h.r.kind}. Follow it up now.`);

console.log('\nPOSTS (newest first; the reading is at 7 days old, or marked "early")');
console.log('reach x = against the usual for that kind of post. Shares, saves, comments and follows are per 1,000 people reached.\n');
console.log(pad('post', 30), pad('source', 7), pad('hook', 10), pad('story', 9), pad('time', 8), pad('reach', 8), pad('reach x', 8), pad('shares', 7), pad('saves', 7), pad('comm.', 6), pad('follows', 8), pad('watched', 8), pad('skipped', 8));
for (const r of rows.slice(0, 60)) {
  console.log(pad(r.id, 30), pad(r.source, 7), pad(r.hook, 10), pad(r.story, 9), pad(r.time, 8), pad(r.reach ?? '-', 8), pad(r.ready ? f1(r.x, 'x') : 'early', 8), pad(f1(r.shares), 7), pad(f1(r.saves), 7), pad(f1(r.comments), 6), pad(f1(r.follows), 8), pad(f1(r.watched, '%'), 8), pad(f1(r.skipped, '%'), 8));
}

const { found, thin, ready } = judge(rows, read(ROOT + 'studio/page.json', {}).topic_test);
console.log(`\nWHAT STANDS OUT (${ready.length} posts are a week old or more)`);
console.log(found.length ? found.map((f) => f.text).join('\n') : 'Nothing yet. No label stands out clearly enough to act on.');
if (thin.length) console.log(`\nToo few posts to judge (count in brackets; needs ${MIN}): ${thin.join(', ')}`);
