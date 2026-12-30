// How other history pages are doing: which formats travel, and which posts did far
// better than usual. Run by hand: Actions > Collect the numbers > "others".
// It only prints. Nothing is saved, because Meta limits what may be kept.
import { readFileSync } from 'node:fs';
import { getToken, ig, log } from './lib.mjs';

const extra = (process.env.PAGES || '').split(/[\s,]+/).filter(Boolean);
const pages = extra.length ? extra : JSON.parse(readFileSync(new URL('../studio/page.json', import.meta.url))).watch.instagram;
const { token, uid } = await getToken();
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
const sh = (n) => (n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(n < 1e4 ? 1 : 0) + 'K' : String(Math.round(n)));
const hits = [];
for (const h of pages) {
  try {
    const b = (await ig('GET', `/${uid}`, { fields: `business_discovery.username(${h}){username,followers_count,media_count,media.limit(50){caption,like_count,comments_count,view_count,media_product_type,media_type,timestamp,permalink}}` }, token)).business_discovery;
    const P = (b.media?.data || []).map((p) => ({ ...p, h, kind: p.media_product_type === 'REELS' ? 'reel' : p.media_type === 'CAROUSEL_ALBUM' ? 'slides' : p.media_type === 'VIDEO' ? 'video' : 'photo', n: (p.like_count || 0) + (p.comments_count || 0) }));
    const days = (Date.parse(P[0]?.timestamp) - Date.parse(P.at(-1)?.timestamp)) / 864e5;
    const by = ['reel', 'slides', 'photo'].map((k) => { const m = P.filter((p) => p.kind === k); return m.length ? `${k} x${m.length}: ${sh(med(m.map((p) => p.n)))} likes+comments${k === 'reel' ? `, ${sh(med(m.map((p) => p.view_count || 0)))} views` : ''}` : ''; }).filter(Boolean).join(' | ');
    log(`@${h}  ${sh(b.followers_count)} followers, ${b.media_count} posts, ${(P.length / days).toFixed(1)} a day  ${by}`);
    for (const k of ['reel', 'slides', 'photo']) {
      const m = P.filter((p) => p.kind === k), usual = med(m.map((p) => p.n));
      if (m.length >= 4 && usual) for (const p of m) if (p.n >= 2.5 * usual) hits.push({ ...p, x: p.n / usual });
    }
  } catch (e) { log(`@${h}: ${e.message.slice(0, 110)}`); if (e.blocked || e.busy) break; }
}
log('\nFar better than usual for their page (times usual | likes+comments | views | kind | page | caption):');
hits.sort((a, b) => b.x - a.x).slice(0, 60).forEach((p) => log(`${p.x.toFixed(1)}x | ${sh(p.n)} | ${p.view_count ? sh(p.view_count) : '-'} | ${p.kind} | @${p.h} | ${(p.caption || '').replace(/\s+/g, ' ').slice(0, 170)}`));
