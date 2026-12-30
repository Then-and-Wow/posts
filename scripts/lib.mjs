// Shared helpers for the posting robot. No outside packages: runs on the Node
// that GitHub's machines already have.
import fs from 'node:fs';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

export const ROOT = new URL('..', import.meta.url).pathname;
export const readJSON = (f) => JSON.parse(fs.readFileSync(ROOT + f, 'utf8'));
export const writeJSON = (f, v) => fs.writeFileSync(ROOT + f, JSON.stringify(v, null, 2) + '\n');
export const exists = (f) => fs.existsSync(ROOT + f);
export const log = (...a) => console.log(...a);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const iso = (t = Date.now()) => new Date(t).toISOString();
export const ukTime = (t) =>
  new Date(t).toLocaleString('en-GB', { timeZone: 'Europe/London', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

// A plain-English line for the owner. It goes into the GitHub issue the
// workflow opens when a run fails.
export function problem(msg) {
  if (process.env.RUNNER_TEMP) fs.appendFileSync(process.env.RUNNER_TEMP + '/problem.txt', '- ' + msg + '\n');
  console.log('::error::' + msg);
  process.exitCode = 1;
}

// ---------- Instagram ----------
// Meta has two services, and a key only works on the one it was made for:
//   instagram: keys from "API setup with Instagram login"
//   facebook:  keys from "API setup with Unified login" or "Facebook login"
// The paths for posting and for reading numbers are the same on both.
const HOSTS = { instagram: 'https://graph.instagram.com', facebook: 'https://graph.facebook.com/v27.0' };
const hostOf = new Map(); // which service each key turned out to belong to

// How much of Meta's hourly allowance is used, from the last reply that said so.
export const usage = {};

// retry: false for calls that must never run twice (publishing).
export async function ig(method, path, params, token, { retry = true } = {}) {
  const url = new URL(HOSTS[hostOf.get(token) || 'instagram'] + path);
  const opts = { method };
  if (method === 'GET') {
    for (const [k, v] of Object.entries(params || {})) url.searchParams.set(k, v);
    url.searchParams.set('access_token', token);
  } else {
    opts.body = new URLSearchParams({ ...params, access_token: token });
  }
  const tries = retry ? 3 : 1;
  let res, data;
  for (let attempt = 1; ; attempt++) {
    try {
      res = await fetch(url, opts);
      data = await res.json().catch(() => ({}));
    } catch (e) {
      if (attempt < tries) { await sleep(5000 * attempt); continue; }
      const err = new Error('Could not reach Instagram (' + e.message + ')');
      err.network = true;
      throw err;
    }
    for (const h of ['x-app-usage', 'x-business-use-case-usage']) if (res.headers.get(h)) usage[h] = res.headers.get(h);
    if (res.status >= 500 && attempt < tries) { await sleep(5000 * attempt); continue; }
    break;
  }
  if (!res.ok || data.error) {
    const x = data.error || {}, said = [x.message || 'HTTP ' + res.status, x.error_user_msg].filter(Boolean).join(' / ');
    const err = new Error(`Instagram said: ${said}${x.code ? ` (code ${x.code}${x.error_subcode ? '/' + x.error_subcode : ''})` : ''}`);
    err.code = x.code;
    err.subcode = x.error_subcode;
    // Meta's error table: 2207051 means it suspects spam, whatever the words say
    // ("Application request limit reached"). Trying again makes that worse.
    err.blocked = x.error_subcode === 2207051;
    // A real "too many requests": it clears by itself, usually within the hour.
    err.busy = !err.blocked && [4, 17, 32, 613].includes(x.code);
    throw err;
  }
  return data;
}

// True when Instagram refuses because the key wasn't given that permission.
export const noPermission = (e) => !/not enough viewers/i.test(e.message || '') && (e.code === 10 || (e.code >= 200 && e.code < 300) || /permission/i.test(e.message || ''));

// ---------- The Instagram key, stored encrypted after each renewal ----------
const KDF = { N: 1 << 15, r: 8, p: 1, maxmem: 128 * 1024 * 1024 };

export function encrypt(text, password) {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const key = crypto.scryptSync(password, salt, 32, KDF);
  const c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const data = Buffer.concat([c.update(text, 'utf8'), c.final()]);
  return { v: 1, salt: salt.toString('base64'), iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), data: data.toString('base64') };
}

export function decrypt(o, password) {
  const key = crypto.scryptSync(password, Buffer.from(o.salt, 'base64'), 32, KDF);
  const d = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(o.iv, 'base64'));
  d.setAuthTag(Buffer.from(o.tag, 'base64'));
  return Buffer.concat([d.update(Buffer.from(o.data, 'base64')), d.final()]).toString('utf8');
}

function hide(secret) {
  if (process.env.GITHUB_ACTIONS && secret) console.log('::add-mask::' + secret);
}

// Which Instagram account a key is for, on one of the two services.
async function whoIs(token, service) {
  hostOf.set(token, service);
  if (service === 'instagram') {
    const me = await ig('GET', '/me', { fields: 'user_id,username' }, token);
    return { service, me, uid: me.user_id || me.id, self: '/me' };
  }
  let found = [], why;
  try { found = (await ig('GET', '/me/assigned_instagram_accounts', { fields: 'id,username' }, token)).data || []; } catch (e) { why = e; }
  if (!found.length) {
    try {
      const pages = (await ig('GET', '/me/accounts', { fields: 'instagram_business_account{id,username}' }, token)).data || [];
      found = pages.map((p) => p.instagram_business_account).filter(Boolean);
    } catch (e) { why ||= e; }
  }
  if (!found.length) throw why || new Error('it isn\'t linked to any Instagram account');
  // One key can cover several pages: use the one this folder is for.
  const me = found.find((a) => a.username === readJSON('schedule.json').account) || found[0];
  return { service, me, uid: me.id, self: `/${me.id}` };
}

// Marks which IG_TOKEN a renewed key came from, without revealing either.
export const mark = (token, pw) => crypto.createHmac('sha256', pw).update((token || '').trim()).digest('hex').slice(0, 16);

// Tries the renewed key first (token.enc), then the IG_TOKEN secret. If a new
// key has been pasted into IG_TOKEN since, that one goes first.
export async function getToken() {
  const tries = [];
  const pw = process.env.TOKEN_PASSWORD;
  let replaced = false;
  if (exists('token.enc') && pw) {
    try {
      const saved = readJSON('token.enc');
      const t = decrypt(saved, pw);
      replaced = !!process.env.IG_TOKEN && saved.from !== mark(process.env.IG_TOKEN, pw);
      hide(t);
      tries.push(['renewed key', t]);
    } catch {
      log('The saved key could not be unlocked (has TOKEN_PASSWORD changed?). Trying IG_TOKEN instead.');
    }
  }
  if (process.env.IG_TOKEN) {
    const t = process.env.IG_TOKEN.trim();
    hide(t);
    tries[replaced ? 'unshift' : 'push'](['IG_TOKEN', t]);
  }
  if (!tries.length) {
    throw new Error('There is no Instagram key yet. Add it as the IG_TOKEN secret: Settings > Secrets and variables > Actions.');
  }
  for (const [src, token] of tries) {
    const order = /^IG/.test(token) ? ['instagram', 'facebook'] : ['facebook', 'instagram'];
    for (const service of order) {
      try {
        return { token, src, ...(await whoIs(token, service)) };
      } catch (e) {
        log(`The ${src} didn't work as a key for the ${service} service: ${e.message}`);
      }
    }
  }
  throw new Error('The Instagram key has stopped working (expired or cancelled). Make a new one in the Meta app (Generate token) and paste it over the IG_TOKEN secret.');
}

// For keys from the facebook service: when it runs out and what it may do.
// expires is null if it never does; undefined if Meta won't say.
export async function keyDetails(token) {
  let d;
  try { d = (await ig('GET', '/debug_token', { input_token: token }, token)).data || {}; } catch (e) {
    // Some keys may not ask about themselves that way, so try the other two.
    const [info, perms] = await Promise.all([
      ig('GET', '/oauth/access_token_info', {}, token).catch((x) => ({ why: x.message })),
      ig('GET', '/me/permissions', {}, token).catch((x) => ({ why: x.message })),
    ]);
    if (info.why && perms.why) throw new Error([e.message, info.why, perms.why].join(' | '));
    d = {
      expires_at: info.expires_in ? Math.floor(Date.now() / 1000) + Number(info.expires_in) : undefined,
      scopes: (perms.data || []).filter((p) => p.status === 'granted').map((p) => p.permission),
    };
  }
  return { expires: d.expires_at === 0 ? null : d.expires_at ? new Date(d.expires_at * 1000) : undefined, scopes: d.scopes || [] };
}

// ---------- Backing off when Instagram blocks posting ----------
// pause.json: { until, at, times, why, flagged }. until, at and times are only
// written when a post was refused and really isn't on the page. times counts
// refusals in a row: the first costs only that post, and the next one goes out
// as planned. After that, wait a little before each new try, because hammering
// a block can cost the account. The first post that goes up clears the count.
// flagged is the last time Instagram called something spam, whether or not it went up.
const PAUSE_HOURS = [0, 12, 24];
export const readPause = () => (exists('pause.json') ? readJSON('pause.json') : {});
export const pausedNow = (p = readPause()) => !!p.until && Date.parse(p.until) > Date.now();
export function nextPause(prev, why, now = Date.now()) {
  const times = (prev.times || 0) + 1;
  const hours = PAUSE_HOURS[Math.min(times, PAUSE_HOURS.length) - 1];
  // A few minutes short, so a post due exactly then can go.
  return { ...(prev.flagged && { flagged: prev.flagged }), until: new Date(now + Math.max(0, hours * 36e5 - 45 * 60e3)).toISOString(), at: new Date(now).toISOString(), times, why };
}
// For a week after a block or a spam warning, only the posts themselves go out, not their stories.
export const easingBack = (p = readPause()) => [p.at, p.flagged].some((t) => t && Date.now() - Date.parse(t) < 7 * 864e5);

// ---------- Saving progress back to GitHub ----------
export function commitPush(files, message) {
  const git = (...a) => execFileSync('git', a, { cwd: ROOT, stdio: 'pipe' }).toString();
  git('add', ...files);
  if (!git('status', '--porcelain', ...files).trim()) return;
  git('commit', '-m', message);
  for (let i = 1; ; i++) {
    try {
      git('pull', '--rebase', '--quiet', 'origin', 'main');
      git('push', '--quiet', 'origin', 'HEAD:main');
      return;
    } catch (e) {
      if (i >= 4) throw new Error('Could not save progress to GitHub: ' + String(e.stderr || e.message).trim());
      execFileSync('sleep', [String(i * 4)]);
    }
  }
}

// ---------- Room on the web space ----------
// GitHub's web space holds 1 GB, and Instagram keeps its own copy of everything we post.
// So a post's files are cleared this many days after it went up (scripts/tidy.mjs).
export const KEEP_DAYS = 30;
const longGone = (p) => Date.parse(p.when) < Date.now() - KEEP_DAYS * 864e5;
export const toClear = (sched, posted) => sched.posts.filter((p) => longGone(p) && posted[p.id]?.status === 'posted' && /^[\w-]+$/.test(p.id)).map((p) => p.id);

// ---------- Checks on the schedule itself ----------
export function validateSchedule(sched) {
  const errs = [];
  const ids = new Set();
  const IMG = /\.jpe?g$/i;
  for (const p of sched.posts) {
    const where = `"${p.id}"`;
    if (ids.has(p.id)) errs.push(`${where} is listed twice`);
    ids.add(p.id);
    if (!/[+-]\d\d:\d\d$|Z$/.test(p.when || '') || isNaN(Date.parse(p.when))) errs.push(`${where} has an unclear time: ${p.when}`);
    const files = [];
    if (p.type === 'carousel') {
      if (!(p.media?.length >= 2 && p.media.length <= 10)) errs.push(`${where} needs 2 to 10 slides`);
      files.push(...(p.media || []));
      if ((p.media || []).some((f) => !IMG.test(f))) errs.push(`${where}: slides must be JPEGs`);
    } else if (p.type === 'reel') {
      files.push(p.video);
      if (p.cover) files.push(p.cover);
      if (!/\.mp4$/i.test(p.video || '')) errs.push(`${where}: the video must be an MP4`);
    } else if (p.type === 'image' || p.type === 'story') {
      files.push(p.image);
      if (!IMG.test(p.image || '')) errs.push(`${where}: the picture must be a JPEG`);
    } else errs.push(`${where} has an unknown type: ${p.type}`);
    if (p.story) {
      files.push(p.story);
      if (!/\.(jpe?g|mp4)$/i.test(p.story)) errs.push(`${where}: the story must be a JPEG or an MP4`);
    }
    if (p.alt && p.alt.length !== p.media?.length) errs.push(`${where}: needs one description per slide`);
    if (p.audio && (p.type !== 'reel' || !/^\d+$/.test(p.audio.id || '') || !p.audio.title)) errs.push(`${where}: music needs a Reel, an id from audio.json and a title`);
    if (p.trial && p.type !== 'reel') errs.push(`${where}: only a Reel can be a trial`);
    if (p.labels?.format === 'Told story' && typeof p.ai_voice !== 'boolean') errs.push(`${where}: a told story must say "ai_voice": true (a computer voice, which needs Instagram's AI label) or false (a real person's)`);
    if (p.ai_voice && p.type !== 'reel') errs.push(`${where}: only a Reel can have a computer voice`);
    for (const f of files) if (!f || (!exists(f) && !longGone(p))) errs.push(`${where}: missing file ${f}`);
    if (p.type !== 'story') {
      const cap = p.caption || '';
      if (!cap.trim()) errs.push(`${where} has no caption`);
      if ([...cap].length > 2200) errs.push(`${where}: caption is over 2,200 characters`);
      if ((cap.match(/#[\p{L}\p{N}_]+/gu) || []).length > 5) errs.push(`${where}: more than 5 hashtags, which is Instagram's limit`);
    }
  }
  return errs;
}
