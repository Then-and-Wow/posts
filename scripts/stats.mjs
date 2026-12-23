// Collects each post's numbers from Instagram once a day and saves them in
// stats.json, so the weekly run can learn what works.
//
// Older posts have had longer to collect views, so comparing totals isn't fair.
// Each post is therefore measured at the same ages: 3, 7 and 28 days.
import { readJSON, writeJSON, exists, ig, getToken, commitPush, problem, log, iso, noPermission } from './lib.mjs';

const DAY = 864e5;
const STOP_AFTER = 35; // days: after this a post's numbers are final
const AGES = { d3: [3, 4.5], d7: [7, 10], d28: [28, 35] }; // [from, to]: a late reading isn't comparable, so it's left out

const BOTH = ['views', 'reach', 'likes', 'comments', 'saved', 'shares', 'total_interactions'];
const METRICS = {
  reel: [...BOTH, 'ig_reels_avg_watch_time', 'reels_skip_rate'],
  carousel: [...BOTH, 'follows', 'profile_visits'],
};

const STORY = ['reach', 'views', 'replies', 'shares', 'follows', 'profile_visits'];

const parse = (r) => {
  const out = {};
  for (const m of r.data || []) {
    const v = m.values?.[0]?.value ?? m.total_value?.value;
    if (typeof v === 'number') out[m.name] = v; // Instagram leaves out what it doesn't have; that isn't a zero
  }
  return out;
};

// All the metrics in one request. If Instagram rejects one of them, ask one at
// a time so a renamed metric only costs us that number.
async function insights(id, metrics, token) {
  try {
    return parse(await ig('GET', `/${id}/insights`, { metric: metrics.join(',') }, token));
  } catch (e) {
    if (noPermission(e) || e.network) throw e;
  }
  const out = {};
  for (const m of metrics) {
    try { Object.assign(out, parse(await ig('GET', `/${id}/insights`, { metric: m }, token))); } catch (e) {
      if (noPermission(e) || e.network) throw e;
      log(`  no "${m}" for ${id}: ${e.message}`);
    }
  }
  return out;
}

async function main() {
  const stats = exists('stats.json') ? readJSON('stats.json') : {};
  stats._about = 'How each post is doing, collected daily by scripts/stats.mjs. d3, d7 and d28 are readings at 3, 7 and 28 days old, so posts can be compared fairly.';
  stats.followers ||= {};
  stats.posts ||= {};
  const posted = readJSON('posted.json');
  const sched = Object.fromEntries(readJSON('schedule.json').posts.map((p) => [p.id, p]));
  const now = Date.now();
  const live = Object.entries(posted).filter(([id, r]) => r.status === 'posted' && r.media_id && METRICS[sched[id]?.type] && (now - Date.parse(r.at)) / DAY <= STOP_AFTER);
  if (!live.length) return log('Nothing has been posted in the last few weeks, so there are no numbers to collect.');

  const { token, me, self } = await getToken();
  if (me.username !== readJSON('schedule.json').account) return problem(`The key belongs to @${me.username}, so no numbers were collected.`);

  const acc = await ig('GET', self, { fields: 'followers_count' }, token).catch(() => ({}));
  if (typeof acc.followers_count === 'number') stats.followers[iso().slice(0, 10)] = acc.followers_count;

  // When followers are online, so posts can go out then. Instagram only says once there are 100.
  if (acc.followers_count >= 100) {
    try {
      const o = await ig('GET', `${self === '/me' ? `/${me.user_id || me.id}` : self}/insights`, { metric: 'online_followers', period: 'lifetime' }, token);
      const days = (o.data?.[0]?.values || []).filter((v) => v.value && Object.keys(v.value).length);
      if (days.length) stats.online = { _about: 'Followers online by hour, as Instagram gives it (its hours are believed to be US Pacific time: check before relying on it).', days: days.slice(-14) };
    } catch (e) { log(`Couldn't read when followers are online: ${e.message}`); }
  }

  let blocked = null, failed = 0;
  for (const [id, r] of live) {
    const age = (now - Date.parse(r.at)) / DAY;
    const s = (stats.posts[id] ||= { posted: r.at });
    let n = {};
    try {
      const f = await ig('GET', `/${r.media_id}`, { fields: 'like_count,comments_count' }, token);
      if (typeof f.like_count === 'number') n.likes = f.like_count;
      if (typeof f.comments_count === 'number') n.comments = f.comments_count;
      if (!blocked) Object.assign(n, await insights(r.media_id, METRICS[sched[id].type], token));
    } catch (e) {
      if (noPermission(e)) blocked = e.message;
      else { failed++; log(`Couldn't read "${id}": ${e.message}`); }
    }
    // A story's numbers vanish after a day, so take them while they're there.
    if (r.story?.media_id && now - Date.parse(r.story.at) < DAY) {
      try { s.story = await insights(r.story.media_id, STORY, token); } catch (e) { log(`No story numbers for "${id}": ${e.message}`); }
    }
    if (!Object.keys(n).length) continue;
    const reading = { age_days: +age.toFixed(1), ...n };
    s.latest = reading;
    // Only full readings count: likes alone can't be compared.
    if ('reach' in n) for (const [k, [from, to]] of Object.entries(AGES)) if (!s[k] && age >= from && age <= to) s[k] = reading;
  }
  stats.updated = iso();

  // Say it once a week, not every day.
  let alert = null;
  if (blocked && !(now - Date.parse(stats.permission_warned || 0) < 7 * DAY)) {
    stats.permission_warned = iso();
    alert = 'The Instagram key can post, but isn\'t allowed to read the numbers, so Claude can\'t learn what works. Make a new key in the Meta app with "insights" ticked, and paste it over IG_TOKEN. Posting isn\'t affected.';
  }
  if (!blocked) delete stats.permission_warned;
  writeJSON('stats.json', stats);
  commitPush(['stats.json'], 'Daily numbers');
  log(`Collected numbers for ${live.length - failed} of ${live.length} post(s). Followers: ${acc.followers_count ?? 'unknown'}.`);
  if (alert) problem(alert);
  else if (failed === live.length) problem('Instagram didn\'t return numbers for any post today. If this happens again tomorrow, send it to Claude.');
}

main().catch((e) => problem(e.message));
