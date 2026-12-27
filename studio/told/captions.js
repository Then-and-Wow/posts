// Draws every caption and the fixed parts of each look as see-through pictures.
// node captions.js <story folder> <voice> <look: full|frame>
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const [, , story, voice, look] = process.argv; const J = JSON.parse(fs.readFileSync(`${story}/story.json`)), T = JSON.parse(fs.readFileSync(`${story}/out/timing-${voice}.json`)), out = `${story}/out/captions-${look}-${voice}`; fs.mkdirSync(out, { recursive: true });
const css = fs.readFileSync(path.join(__dirname, '../theme.css'), 'utf8').replace(/url\(node_modules/g, `url(file://${path.resolve(__dirname, '../node_modules')}`);
const W = look === 'full'
  ? `.cap{position:absolute;left:70px;right:150px;top:1180px;font:800 84px/1.06 Archivo;letter-spacing:-2px;color:#fff;text-shadow:0 0 26px rgba(0,0,0,.85),0 4px 10px rgba(0,0,0,.7)}
     .cap{text-wrap:balance}.cap b{color:#8FD3F5}.badge{position:absolute;left:70px;top:210px}.badge .logo{width:104px;height:104px;font-size:40px}`
  : `body{color:#0b1d2a}.cap{position:absolute;left:70px;right:150px;top:1330px;font:800 80px/1.06 Archivo;letter-spacing:-2px;color:#0b1d2a}
     .cap{text-wrap:balance}.cap b{background:#0b1d2a;color:#67BFE9;padding:0 16px 4px;margin-left:-4px;border-radius:12px;box-decoration-break:clone;-webkit-box-decoration-break:clone}
     .head{position:absolute;left:70px;right:150px;top:200px;display:flex;gap:26px;align-items:center;font:800 50px/1.05 Archivo;letter-spacing:-1px}.head .logo{width:104px;height:104px;font-size:40px}`;
const page = (h) => `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${css}
html,body{width:1080px;height:1920px;background:transparent!important}${W}</style></head><body>${h}</body></html>`;
const logo = '<div class="logo"><span>T&amp;<span class="w">W</span></span></div>';
const STRONG = J.strong || [];
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1080, height: 1920 } });
  await p.goto('about:blank'); fs.writeFileSync(path.join(out, 'p.html'), page('')); const url = 'file://' + path.resolve(out, 'p.html');
  const shot = async (h, f) => { fs.writeFileSync(path.join(out, 'p.html'), page(h)); await p.goto(url); await p.evaluate(() => document.fonts.ready); await p.screenshot({ path: path.join(out, f), omitBackground: true });
    return p.evaluate(() => { const c = document.querySelector('.cap'); if (!c) return 0; const r = document.createRange(); r.selectNodeContents(c); const q = r.getBoundingClientRect(); return [Math.round(q.height), Math.round(q.right)]; }); };
  await shot(look === 'full' ? `<div class="badge">${logo}</div>` : `<div class="head">${logo}<div>${J.title}</div></div>`, 'fixed.png');
  const caps = [];
  for (const l of T.lines) {
    const n = l.caps.map((c) => c.replace(/[^\p{L}\p{N}]/gu, '').length + (/[.,?]$/.test(c) ? 3 : 0)), sum = n.reduce((a, x) => a + x, 0); let t = l.start;
    for (let i = 0; i < l.caps.length; i++) {
      const d = (l.end - l.start) * n[i] / sum, f = `c${String(caps.length).padStart(2, '0')}.png`, s = l.caps[i], h = s.replace('&', '&amp;');
      const m = await shot(`<div class="cap">${STRONG.includes(s) ? `<b>${h}</b>` : h}</div>`, f); if (m[1] > 935 || m[0] > 190) console.log('BIG', s, m);
      caps.push({ f, a: +t.toFixed(3), b: +(t + d).toFixed(3), s }); t += d;
    }
  }
  fs.writeFileSync(path.join(out, 'caps.json'), JSON.stringify(caps)); console.log(look, caps.length, 'captions'); await b.close();
})();
