// Posts whatever in schedule.json is due, one post per run, and records it in
// posted.json so nothing is ever posted twice.
// DRY_RUN=1 checks the key, the account and the next week's files without posting.
import { readJSON, writeJSON, ig, getToken, keyDetails, commitPush, problem, log, sleep, iso, ukTime, validateSchedule, noPermission, usage, readPause, pausedNow, nextPause, easingBack } from './lib.mjs';

const DRY = !!process.env.DRY_RUN;
const LATE_HOURS = 12; // later than this, skip and flag rather than post out of order

const sched = readJSON('schedule.json');
const posted = readJSON('posted.json');
const base = sched.media_base.replace(/\/?$/, '/');
// Fallback for pictures if GitHub Pages is off. (It labels videos wrongly, so videos need Pages.)
const RAW = `https://raw.githubusercontent.com/${process.env.GITHUB_REPOSITORY || 'Then-and-Wow/posts'}/main/`;
const byWhen = (a, b) => Date.parse(a.when) - Date.parse(b.when);
const label = (p) => `"${p.title}" (${ukTime(p.when)})`;
const save = (msg, ...also) => { writeJSON('posted.json', posted); if (!DRY) commitPush(['posted.json', ...also], msg); };
const pause = (why) => { const p = nextPause(readPause(), why); writeJSON('pause.json', p); return p; };
// Instagram called it spam but put it up all the same: note it, and carry on.
const flag = (why) => writeJSON('pause.json', { ...readPause(), flagged: iso(), why });
// A post is up, so any run of refusals is over.
const clearCount = () => { const { times, until, ...z } = readPause(); if (!times) return []; writeJSON('pause.json', z); return ['pause.json']; };

// Finds a web address for a file that Instagram will accept. New files take a
// minute or two to appear, so a check gives them time before calling it a problem.
const patience = DRY ? Date.now() + 4 * 60e3 : 0;
async function urlFor(f) {
  const want = /\.mp4$/i.test(f) ? /^video\/mp4/ : /^image\/jpeg/;
  let why = '';
  for (const b of [base, RAW]) {
    try {
      const res = await fetch(b + f, { method: 'HEAD' });
      const type = res.headers.get('content-type') || '';
      if (res.ok && want.test(type)) return b + f;
      why = res.ok ? `served as "${type}"` : `HTTP ${res.status}`;
    } catch (e) { why = e.message; }
  }
  if (Date.now() < patience) { await sleep(10e3); return urlFor(f); }
  throw new Error(`the file ${f} isn't online in a form Instagram accepts (${why}). Is GitHub Pages switched on (Settings > Pages)?`);
}
const filesOf = (p) => (p.type === 'carousel' ? p.media : p.type === 'reel' ? [p.video, p.cover].filter(Boolean) : [p.image]);

async function waitReady(id, token, minutes) {
  const end = Date.now() + minutes * 60e3;
  for (;;) {
    const s = await ig('GET', `/${id}`, { fields: 'status_code,status' }, token);
    if (s.status_code === 'FINISHED') return;
    if (s.status_code === 'ERROR' || s.status_code === 'EXPIRED') throw new Error(`Instagram couldn't process it (${s.status || s.status_code})`);
    if (Date.now() > end) throw new Error('Instagram took too long to process it');
    await sleep(5000);
  }
}

async function makeContainer(p, uid, token, urls) {
  const url = (f) => urls[f];
  if (p.type === 'carousel') {
    const kids = [];
    for (const [k, f] of p.media.entries()) {
      const params = { image_url: url(f), is_carousel_item: 'true' };
      if (p.alt?.[k]) params.alt_text = p.alt[k];
      kids.push((await ig('POST', `/${uid}/media`, params, token)).id);
    }
    for (const k of kids) await waitReady(k, token, 3);
    const c = await ig('POST', `/${uid}/media`, { media_type: 'CAROUSEL', children: kids.join(','), caption: p.caption }, token);
    await waitReady(c.id, token, 5);
    return c.id;
  }
  if (p.type === 'reel') {
    const params = { media_type: 'REELS', video_url: url(p.video), caption: p.caption };
    // A computer voice must carry Instagram's AI label, or new people aren't shown the Reel.
    if (p.ai_voice) params.is_ai_generated = 'true';
    // A trial is shown to people who don't follow us, and joins the page only if it does well.
    if (p.trial) params.trial_params = JSON.stringify({ graduation_strategy: 'SS_PERFORMANCE' });
    else params.share_to_feed = 'true';
    if (p.cover) params.cover_url = url(p.cover);
    if (p.audio) {
      // A song from Instagram's own list, over our video. Songs can be withdrawn
      // at any time, so if it's refused the Reel goes out with our own music.
      try {
        const audio_configuration = JSON.stringify({ audio_id: String(p.audio.id), audio_volume: 100, video_volume: 1 });
        const c = await ig('POST', `/${uid}/media`, { ...params, audio_configuration }, token);
        await waitReady(c.id, token, 10);
        log(`Music: ${p.audio.title} (${p.audio.artist}).`);
        p.music = 'trending';
        return c.id;
      } catch (e) {
        if (e.network || e.blocked || e.busy) throw e;
        log(`::warning::Instagram wouldn't use "${p.audio.title}", so this Reel has our own music instead: ${e.message}`);
      }
    }
    const c = await ig('POST', `/${uid}/media`, params, token);
    await waitReady(c.id, token, 15);
    p.music = 'ours';
    return c.id;
  }
  if (p.type === 'image') {
    const c = await ig('POST', `/${uid}/media`, { image_url: url(p.image), caption: p.caption }, token);
    await waitReady(c.id, token, 3);
    return c.id;
  }
  if (p.type === 'story') {
    const c = await ig('POST', `/${uid}/media`, { media_type: 'STORIES', image_url: url(p.image) }, token);
    await waitReady(c.id, token, 3);
    return c.id;
  }
  throw new Error('unknown post type ' + p.type);
}

async function storyContainer(p, uid, token) {
  const video = /\.mp4$/i.test(p.story);
  const c = await ig('POST', `/${uid}/media`, { media_type: 'STORIES', [video ? 'video_url' : 'image_url']: await urlFor(p.story), ...(p.ai_voice ? { is_ai_generated: 'true' } : {}) }, token);
  await waitReady(c.id, token, video ? 10 : 3);
  return c.id;
}

// Shares the post as a story too. A story is a bonus: if it fails, the post
// itself is safely up, so this is only noted and never tried twice.
async function shareStory(p, uid, token) {
  try {
    const s = await ig('POST', `/${uid}/media_publish`, { creation_id: await storyContainer(p, uid, token) }, token, { retry: false });
    log('Shared it as a story too.');
    return { status: 'posted', at: iso(), media_id: s.id };
  } catch (e) {
    log(`::warning::The post is up, but its story didn't go out: ${e.message}`);
    if (e.blocked) {
      flag(e.message);
      log('No more stories for a week. Posts carry on.');
      return { status: 'failed', at: iso(), error: e.message, flagged: true };
    }
    return { status: 'failed', at: iso(), error: e.message };
  }
}

// What's really on the page, newest first.
const live = async (uid, token, limit = 20) =>
  (await ig('GET', `/${uid}/media`, { fields: 'id,caption,media_type,media_product_type,permalink,timestamp', limit }, token)).data || [];
const same = (a, b) => (a || '').trim().slice(0, 150) === (b || '').trim().slice(0, 150);

// Instagram sometimes publishes a post and still answers with an error, so look
// before calling it a failure. Only the last half hour counts.
async function wentUpAnyway(p, uid, token) {
  for (const wait of [15e3, 45e3]) {
    await sleep(wait);
    try {
      const m = (await live(uid, token)).find((x) => same(x.caption, p.caption) && Date.now() - Date.parse(x.timestamp) < 30 * 60e3);
      if (m) return m;
    } catch (e) { log(`Couldn't check whether it went up anyway: ${e.message}`); }
  }
  return null;
}

// A post that was refused may still turn up a little later. Keep looking for six
// hours, and if it's there, put the record straight and end the pause it caused.
async function lookAgain() {
  const missing = sched.posts.filter((p) => posted[p.id]?.error && ['held', 'needs-check'].includes(posted[p.id].status) && Date.now() - Date.parse(posted[p.id].at) < 6 * 36e5);
  if (!missing.length) return;
  try {
    const { token, uid } = await getToken();
    const on = await live(uid, token, 30);
    for (const p of missing) {
      const m = on.find((x) => same(x.caption, p.caption) && Date.parse(x.timestamp) > Date.parse(p.when) - 36e5);
      if (!m) continue;
      const was = posted[p.id];
      posted[p.id] = { status: 'posted', at: iso(Date.parse(m.timestamp)), media_id: m.id, permalink: m.permalink, warned: was.error };
      const z = readPause();
      if (was.status === 'held' && z.until) writeJSON('pause.json', { ...z, until: iso(), flagged: z.at, times: Math.max(0, (z.times || 1) - 1) });
      save(`${p.id} did go up after all`, ...(z.until ? ['pause.json'] : []));
      log(`${label(p)} did go up after all, so posting carries on: ${m.permalink}`);
    }
  } catch (e) { log(`Couldn't look again for ${missing.map((p) => p.id).join(', ')}: ${e.message}`); }
}

async function main() {
  const errs = validateSchedule(sched);
  if (errs.length) { errs.forEach((e) => problem('Schedule problem: ' + e)); return; }

  const now = Date.now();
  const status = (p) => posted[p.id]?.status;

  // A run that stopped between "publishing" and "posted" can't tell whether the
  // post went up, so it is flagged once for a human to look, never retried.
  for (const [id, r] of Object.entries(posted)) {
    if (r.status === 'publishing' && now - Date.parse(r.at) > 30 * 60e3) {
      posted[id] = { ...r, status: 'needs-check' };
      save(`Flag ${id} for a check`);
      problem(`A run stopped part-way through posting "${id}". Check Instagram: if it's there, nothing to do; if not, ask Claude to post it again.`);
    }
  }

  if (!DRY) await lookAgain();
  const waiting = sched.posts.filter((p) => p.auto !== false && (!status(p) || status(p) === 'retry')).sort(byWhen);
  const due = waiting.filter((p) => Date.parse(p.when) <= now);

  if (DRY) {
    const soon = waiting.filter((p) => Date.parse(p.when) < now + 7 * 864e5);
    let bad = 0;
    for (const p of soon) {
      for (const f of filesOf(p)) await urlFor(f).catch((e) => { bad++; problem(`${label(p)}: ${e.message}`); });
    }
    log(`Checked the files for ${soon.length} post(s) in the next 7 days: ${bad ? bad + ' problem(s)' : 'all fine'}.`);
    try {
      const { me, src, token, uid, service } = await getToken();
      log(`Key works (${src}). Account: @${me.username}.`);
      if (me.username !== sched.account) problem(`The key belongs to @${me.username}, not @${sched.account}.`);
      try {
        await ig('GET', `/${uid}/insights`, { metric: 'reach', period: 'day', metric_type: 'total_value' }, token);
        log('The key can read the numbers too.');
      } catch (e) {
        log('::warning::' + (noPermission(e)
          ? 'The key can\'t read the numbers (how posts are doing). Posting still works. To fix it, make the key again in the Meta app with "insights" ticked.'
          : `Couldn't check whether the key can read the numbers: ${e.message}`));
      }
      try {
        const q = (await ig('GET', `/${uid}/content_publishing_limit`, { fields: 'quota_usage,config' }, token)).data?.[0] || {};
        log(`Posts and stories published in the last 24 hours, by Instagram's count: ${q.quota_usage} of ${q.config?.quota_total ?? '?'} allowed.`);
      } catch (e) { log(`Instagram wouldn't say how much of the daily allowance is used: ${e.message}`); }
      // Percentages only: the full header includes account numbers.
      const used = Object.values(usage).flatMap((h) => h.match(/"(?:call_count|total_cputime|total_time|estimated_time_to_regain_access)":\d+/g) || []);
      log(`Meta's hourly allowance for apps: ${used.length ? used.join(', ').replace(/"/g, '') + ' (percent used, and minutes to wait)' : 'not reported'}.`);
      try {
        const on = await live(uid, token, 30);
        const rows = await Promise.all(on.slice(0, 12).map(async (m) => {
          const n = await ig('GET', `/${m.id}/insights`, { metric: 'reach,views,likes' }, token).then((r) => r.data.map((x) => `${x.name} ${x.values?.[0]?.value ?? x.total_value?.value}`).join(', '), (e) => e.message.slice(0, 80));
          return `  ${ukTime(m.timestamp)}  ${m.media_type}  ${m.id}  ${m.permalink}  ${n}  ${(m.caption || '').split('\n')[0].slice(0, 50)}`;
        }));
        log(`On the page now (the newest ${rows.length}):\n` + rows.join('\n'));
        const twice = on.filter((m, k) => m.caption && on.findIndex((o) => same(o.caption, m.caption)) < k);
        if (twice.length) problem(`These are on the page more than once: ${twice.map((m) => m.permalink).join(', ')}`);
      } catch (e) { log(`Couldn't list what's on the page: ${e.message}`); }
      if (pausedNow()) log(`Posting is paused until ${ukTime(readPause().until)}: ${readPause().why}`);
      if (service === 'facebook') {
        const d = await keyDetails(token).catch((e) => log(`Meta wouldn't say when the key runs out or what it may do: ${e.message}`));
        if (d) {
          log('The key ' + (d.expires === null ? 'never runs out.' : d.expires ? `runs out on ${d.expires.toISOString().slice(0, 10)}.` : 'has no end date that Meta would tell us.'));
          if (d.scopes.length) log('It is allowed to: ' + d.scopes.join(', '));
          if (d.scopes.length && !d.scopes.includes('instagram_content_publish')) problem('The key isn\'t allowed to post. Make it again in the Meta app with instagram_content_publish switched on.');
        }
        try {
          const b = (await ig('GET', `/${uid}`, { fields: 'business_discovery.username(history){username,followers_count}' }, token)).business_discovery;
          log(`It can look up other Instagram pages too (tested on @${b.username}).`);
        } catch (e) { log(`It can't look up other Instagram pages yet: ${e.message}`); }
      }
      // Uploads the next post of each kind and lets Instagram process it, but
      // never publishes. Instagram throws unpublished uploads away after a day.
      if (process.env.REHEARSE && me.username === sched.account) {
        const next = [...new Set([...['carousel', 'reel', 'image'].map((t) => waiting.find((p) => p.type === t)), waiting.find((p) => p.ai_voice)])].filter(Boolean);
        await Promise.all(next.map(async (p) => {
          const urls = {};
          try {
            for (const f of filesOf(p)) urls[f] = await urlFor(f);
            await makeContainer(p, uid, token, urls);
            if (p.story) await storyContainer(p, uid, token);
            log(`Rehearsal: Instagram accepted the ${p.type} ${label(p)}${p.story ? ' and its story' : ''}. Nothing was published.`);
          } catch (e) { problem(`Rehearsal: Instagram refused the ${p.type} ${label(p)}: ${e.message}`); }
        }));
      }
    } catch (e) { problem(e.message); }
    log('Coming up:\n' + waiting.slice(0, 8).map((p) => `  ${ukTime(p.when)}  ${p.title}`).join('\n'));
    const held = sched.posts.filter((p) => p.auto === false && !status(p));
    if (held.length) log('Held back (posted by hand or waiting for a decision):\n' + held.map((p) => `  ${ukTime(p.when)}  ${p.title}`).join('\n'));
    return;
  }

  if (!due.length) {
    log(waiting.length ? `Nothing due. Next: ${label(waiting[0])}.` : 'Nothing due, and nothing else scheduled.');
    return;
  }

  // Instagram has blocked posting. Leave it alone until the pause is over, and
  // set aside what falls due meanwhile rather than flood the page afterwards.
  if (pausedNow()) {
    for (const p of due) posted[p.id] = { ...posted[p.id], status: 'held', at: iso() };
    save(`Paused: set aside ${due.map((p) => p.id).join(', ')}`);
    return log(`Posting is paused until ${ukTime(readPause().until)}, so ${due.map(label).join(' and ')} ${due.length > 1 ? 'were' : 'was'} set aside.`);
  }

  const p = due[0];
  if ((now - Date.parse(p.when)) / 36e5 > LATE_HOURS) {
    posted[p.id] = { status: 'missed', at: iso() };
    save(`Skip ${p.id} (too late)`);
    return problem(`${label(p)} was skipped: the robot didn't get to it within ${LATE_HOURS} hours. Ask Claude to reschedule it.`);
  }

  const { token, me, uid } = await getToken();
  if (me.username !== sched.account) return problem(`The key belongs to @${me.username}, not @${sched.account}. Nothing was posted.`);

  // Never post what's already there, whatever our own records say.
  let on;
  try { on = await live(uid, token, 30); } catch (e) {
    if (status(p) === 'retry') return problem(`${label(p)} wasn't tried again, because Instagram wouldn't say whether it's already up: ${e.message}. The robot will look again within about an hour.`);
    on = [];
  }
  const already = p.type !== 'story' && on.find((m) => same(m.caption, p.caption));
  if (already) {
    posted[p.id] = { ...posted[p.id], status: 'posted', at: iso(Date.parse(already.timestamp)), media_id: already.id, permalink: already.permalink };
    save(`${p.id} was already up`);
    return log(`${label(p)} is already on the page, so it wasn't posted again: ${already.permalink}`);
  }

  const urls = {};
  try { for (const f of filesOf(p)) urls[f] = await urlFor(f); } catch (e) {
    return problem(`${label(p)} wasn't posted yet: ${e.message}. The robot will try again within about an hour.`);
  }

  // Claim it first. If this can't be saved, stop before posting anything.
  const attempts = (posted[p.id]?.attempts || 0) + 1;
  posted[p.id] = { status: 'publishing', at: iso(), attempts };
  save(`Publishing ${p.id}`);
  log(`Posting ${label(p)}...`);

  const failed = (e) => {
    if (e.blocked) {
      const { until, times } = pause(e.message);
      posted[p.id] = { status: 'held', at: iso(), attempts, error: e.message };
      save(`${p.id}: refused by Instagram`, 'pause.json');
      return problem(`${label(p)} really didn't go up: it isn't on the page, and Instagram says it suspects spam. ${times > 1 ? `That's ${times} in a row, so the robot will wait until ${ukTime(until)} and then carry on at full pace.` : 'The next post will go out as planned.'} Send this to Claude, and check Account Status in the Instagram app.`);
    }
    if (e.busy) {
      // Not this post's fault, so it doesn't count as one of its three tries.
      posted[p.id] = { status: 'retry', at: iso(), attempts: attempts - 1, error: e.message };
      save(`${p.id}: Instagram is busy, trying later`);
      return problem(`${label(p)} didn't post: ${e.message}. The robot will try again within about an hour.`);
    }
    posted[p.id] = { status: attempts >= 3 ? 'gave-up' : 'retry', at: iso(), attempts, error: e.message };
    save(`${p.id}: attempt ${attempts} failed`);
    problem(`${label(p)} didn't post: ${e.message}. ${attempts >= 3 ? 'It has failed 3 times, so the robot has stopped trying. Send this to Claude.' : 'The robot will try again within about an hour.'}`);
  };

  let creation;
  try { creation = await makeContainer(p, uid, token, urls); } catch (e) {
    if (p.trial && !e.network) {
      // Extra posts for eligible pages only, so a refusal isn't a problem to report.
      posted[p.id] = { status: 'skipped', at: iso(), attempts, error: e.message };
      save(`${p.id}: Instagram refused the trial`);
      return log(`Instagram refused the trial Reel, so it was skipped: ${e.message}`);
    }
    return failed(e);
  }

  let media;
  try {
    media = await ig('POST', `/${uid}/media_publish`, { creation_id: creation }, token, { retry: false });
  } catch (e) {
    log(`Instagram answered with an error, so checking whether it went up anyway: ${e.message}`);
    const up = await wentUpAnyway(p, uid, token);
    if (up) {
      posted[p.id] = { status: 'posted', at: iso(), media_id: up.id, permalink: up.permalink, ...(p.music && { music: p.music }), warned: e.message };
      const also = clearCount();
      if (e.blocked) flag(e.message);
      save(`Posted ${p.id}, with a warning`, ...(e.blocked ? ['pause.json'] : also));
      return log(`${e.blocked ? '::warning::Instagram called it spam, but it' : 'It'} went up all the same: ${up.permalink}`);
    }
    if (e.network) {
      // We don't know whether Instagram got it, so don't risk a double post.
      posted[p.id] = { status: 'needs-check', at: iso(), attempts, error: e.message };
      save(`${p.id}: needs a check`);
      return problem(`The connection dropped while posting ${label(p)}. Check Instagram: if it isn't there, ask Claude to post it again.`);
    }
    return failed(e);
  }

  const info = await ig('GET', `/${media.id}`, { fields: 'permalink' }, token).catch(() => ({}));
  posted[p.id] = { status: 'posted', at: iso(), media_id: media.id, permalink: info.permalink || null, ...(p.music && { music: p.music }) };
  save(`Posted ${p.id}`, ...clearCount());
  if (p.story && !p.trial && easingBack()) log('No story this time: going gently for a week after a block.');
  else if (p.story && !p.trial) {
    posted[p.id].story = await shareStory(p, uid, token);
    save(`Story for ${p.id}`, ...(posted[p.id].story.flagged ? ['pause.json'] : []));
  }
  log(`Posted: ${info.permalink || media.id}`);
  if (p.note) log('Reminder: ' + p.note);
  if (due.length > 1) log(`${due.length - 1} more due; the next run will post the next one.`);
}

main().catch((e) => problem(e.message));
