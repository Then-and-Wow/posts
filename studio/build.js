// Renders a week's posts: slides to PNG, Reel frames to MP4 with original music.
// Usage (from the studio folder):  node build.js weeks/2027-01-04 [slug ...]
// Output goes to weeks/<date>/out/<slug>/ (not saved in git).
// Needs: npm install (fonts), Playwright with Chromium, ffmpeg, python3 with numpy.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');

const STUDIO = __dirname;
const WEEK_DIR = path.resolve(process.argv[2] || '');
if (!fs.existsSync(path.join(WEEK_DIR, 'week.js'))) {
  console.error('Usage: node build.js weeks/<monday-date> [slug ...]');
  process.exit(1);
}
const W = require(path.join(WEEK_DIR, 'week.js'));
const PAGE = require('./page.json');
const only = process.argv.slice(3);
const CSS = 'file://' + path.join(STUDIO, 'theme.css');

// A picture on the front: `picture: { file, at, shows }`. It fills the top of the
// slide, with the story's colour in the corner. The file lives in studio/pictures/.
// If the picture has lettering at the bottom, `dark: 28` blacks out its bottom 28%.
// If a head is right at the top of the picture, `down: 200` starts it 200px lower (Reels).
// If something near the bottom would sit behind the words, `up: 170` ends it 170px higher
// (use it with `dark: 15`, so the edge doesn't show).
// On a One picture Reel a wide photograph would lose its sides: `wide: 1000` shows it 1000px
// tall across the top, with the words underneath. Crop the file to about 1080 by that first.
function backdrop(pic) {
  if (!pic) return '';
  const f = path.join(STUDIO, 'pictures', pic.file);
  if (!fs.existsSync(f)) throw new Error(`picture not found: studio/pictures/${pic.file}`);
  if (pic.wide) return `<div class="photo" style="background-image:url('file://${f}');background-position:${pic.at || '50% 50%'};height:${pic.wide}px"></div><div class="shade" style="height:${pic.wide}px;background:linear-gradient(to top,#101114 0,rgba(16,17,20,0) 14%)"></div><div class="corner"></div>`;
  return `<div class="photo" style="background-image:url('file://${f}');background-position:${pic.at || '50% 50%'}${pic.down ? `;top:${pic.down}px;height:calc(66% - ${pic.down}px)` : pic.up ? `;height:calc(66% - ${pic.up}px)` : ''}"></div><div class="shade"${pic.dark ? ` style="background:linear-gradient(to top,#101114 ${pic.dark}%,rgba(16,17,20,.5) ${pic.dark + 9}%,rgba(16,17,20,0) ${pic.dark + 28}%)"` : ''}></div><div class="corner"></div>${pic.down ? `<div class="strip" style="height:${pic.down}px"></div>` : ''}`;
}

function page(body, { reel, tall, paper, story, theme, week, n, total, first, picture, one }) {
  // From its second screen on, a Reel gives a reason to follow: most people leave after about
  // 5 seconds, so at the end hardly anyone saw it (2 January 2027).
  const bottom = one ? `<div class="bottom"${n < total ? ' style="visibility:hidden"' : ''}><div class="pill">The story is in the caption</div></div>` : reel ? (n > 1 && PAGE.follow_line ? `<div class="bottom"><div class="pill">${PAGE.follow_line}</div></div>` : '') : tall ? `<div class="bottom"><div class="pill">New post: tap our name to read it</div></div>` : `<div class="bottom"><span class="h">@${PAGE.account}</span>${first ? '<span class="swipe">Swipe<i></i></span>' : `<span>${n}/${total}</span>`}</div>`;
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><link rel="stylesheet" href="${CSS}"></head>
<body class="${reel ? 'reel' : ''} ${tall ? 'reel story-pic' : ''} ${story || ''} ${paper ? 'paper' : ''} ${picture ? 'pic' : ''} ${one ? 'one' : ''}">${backdrop(picture)}<div class="frame">
<div class="top"><div class="logo"><span>T&amp;<span class="w">W</span></span></div><div class="theme">${theme}<span>${week}</span></div></div>
<div class="main">${body}</div>${bottom}</div><script>
const tw=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let t;while((t=tw.nextNode())){t.nodeValue=t.nodeValue.replace(/(^|[\\s(\u2014])"/g,'$1\u201C').replace(/"/g,'\u201D').replace(/'/g,'\u2019').replace(/(\\d) (?=(January|February|March|April|May|June|July|August|September|October|November|December|days|minutes|seconds|years)\\b)/g,'$1\u00A0');}
</script></body></html>`;
}

// The front slide has to stop someone scrolling, so its headline grows until it
// fills the space. If it's still tiny or overflows, it has too many words. (Runs inside the page.)
function growHeadline(picture) {
  // With a picture behind it, it leaves the top half clear.
  const [min, max, share] = picture ? [80, 124, 0.48] : [112, 176, 0.86];
  const main = document.querySelector('.main'), h = main.querySelector('h1,h2');
  if (!h) return;
  const top = () => Math.min(...[...main.children].map((c) => c.getBoundingClientRect().top));
  const bottom = () => Math.max(...[...main.children].map((c) => c.getBoundingClientRect().bottom));
  const fits = () => h.scrollWidth <= h.clientWidth && bottom() - top() <= main.clientHeight * share;
  let size = min;
  while (size < max) {
    h.style.fontSize = size + 4 + 'px';
    if (!fits()) break;
    size += 4;
  }
  h.style.fontSize = size + 'px';
}

// `opening: 'moving'` on a Reel: the headline's words land one after another instead
// of the first frame sitting still. The first two are there from the start, so it's
// never blank, and it ends exactly like the still version. (These run inside the page.)
const FPS = 30;
function splitHeadline() {
  const h = document.querySelector('.main h1,.main h2');
  const walk = document.createTreeWalker(h, NodeFilter.SHOW_TEXT), nodes = [];
  while (walk.nextNode()) nodes.push(walk.currentNode);
  for (const n of nodes) {
    const bits = document.createDocumentFragment();
    for (const part of n.nodeValue.split(/([ \n]+)/)) {
      if (!part) continue;
      if (/^[ \n]+$/.test(part)) { bits.append(part); continue; }
      const s = document.createElement('span');
      s.className = 'word';
      s.style.display = 'inline-block';
      s.textContent = part;
      bits.append(s);
    }
    n.replaceWith(bits);
  }
  return document.querySelectorAll('.word').length;
}
function moveTo(t) {
  const words = [...document.querySelectorAll('.word')], gap = Math.min(0.11, 1 / words.length);
  const show = (el, start) => {
    const p = Math.max(0, Math.min(1, (t - start) / 0.16)), e = 1 - (1 - p) ** 3;
    el.style.opacity = e;
    el.style.transform = p === 1 ? '' : `translateY(${(1 - e) * 46}px) scale(${0.8 + 0.2 * e})`;
  };
  words.forEach((w, k) => show(w, k < 2 ? -1 : (k - 1) * gap));
  document.querySelectorAll('.main > p').forEach((p) => show(p, words.length * gap));
}

// Music cue points come from the frame tags, so the sound follows the screen.
function cues(post) {
  let t = 0;
  const at = {};
  const starts = [];
  for (const [dur, , tag] of post.frames) {
    if (tag && !(tag in at)) at[tag] = t;
    if (tag === 'myth' || tag === 'fact') starts.push(t);
    t += dur;
  }
  const k = post.music.kind;
  if (post.one) return [0.7, post.frames[0][0] - 0.5, post.frames[0][0]];
  if (k === 'guess') return [at.count, at.reveal];
  if (k === 'sametime') return [at.twist1, at.twist2, at.explain];
  if (k === 'myth') return starts;
  throw new Error(`${post.slug}: unknown music kind ${k}`);
}

(async () => {
  const b = await chromium.launch();
  const problems = [];
  for (const post of W.posts) {
    if (only.length && !only.includes(post.slug)) continue;
    const out = path.join(WEEK_DIR, 'out', post.slug);
    const htmlDir = path.join(WEEK_DIR, 'html');
    fs.rmSync(out, { recursive: true, force: true });
    fs.mkdirSync(out, { recursive: true });
    fs.mkdirSync(htmlDir, { recursive: true });
    if (!post.theme && !PAGE.stories[post.story]) throw new Error(`${post.slug}: story is ${post.story}; pick one from page.json: ${Object.keys(PAGE.stories).join(', ')}`);
    if (post.told) {
      const { story, voice, look } = post.told, dir = path.join(STUDIO, 'told', story);
      execFileSync('python3', [path.join(STUDIO, 'told', 'make.py'), story, voice, look], { stdio: 'inherit' });
      fs.copyFileSync(path.join(dir, 'out', `${look}-${voice}.mp4`), path.join(out, 'reel.mp4'));
      const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 }), f = path.join(htmlDir, `${post.slug}-cover.html`);
      const pic = { file: `../told/${story}/out/cover-${look}-${voice}.png`, at: post.told.at || '50% 40%' };
      fs.writeFileSync(f, page(`<h1>${post.cover}</h1>`, { reel: true, story: post.story, theme: PAGE.stories[post.story], week: '', n: 1, total: 2, first: true, picture: pic }));
      await p.goto('file://' + f);
      await p.evaluate(() => document.fonts.ready);
      await p.evaluate(growHeadline, true);
      await p.screenshot({ path: path.join(out, 'cover.png') });
      await p.close();
      console.log('built', post.slug, '(told story)');
      continue;
    }
    const reel = post.kind === 'reel';
    const items = reel ? post.frames.map((f) => f[1]) : post.slides;
    // With a picture, a countdown keeps the front exactly as it is and only the number changes.
    const front = new Set([0]);
    let moves = 0;
    if (post.picture && reel) items.forEach((it, k) => {
      const n = it.match(/class="cd">(\d)</);
      if (!n) return;
      items[k] = items[0].replace(/<p class="big">.*?<\/p>/, `<p class="big">Answer in <span class="tick">${n[1]}</span></p>`);
      front.add(k);
    });
    // The picture stays, slowly coming closer, until the last frame explains it.
    // (Three myths in a row need their own cards. `carry: false` turns it off.)
    // `one: true` is a One picture Reel: the picture stays to the very end, and the story is in the caption.
    const carry = reel && post.picture && post.picture.carry !== false && post.music.kind !== 'myth';
    if (carry) for (let k = 0; k < items.length - (post.one ? 0 : 1); k++) front.add(k);
    const lift = []; // the words alone, see-through, to lay over the moving picture
    const p = await b.newPage({ viewport: { width: 1080, height: reel ? 1920 : 1350 }, deviceScaleFactor: 1 });
    p.on('pageerror', (e) => problems.push(post.slug + ': ' + e.message));
    for (let k = 0; k < items.length; k++) {
      const html = page(items[k], { reel, paper: post.paper, story: post.story, theme: post.theme || PAGE.stories[post.story], week: post.week || W.week || '', n: k + 1, total: items.length, first: k === 0, picture: front.has(k) && post.picture, one: post.one });
      const f = path.join(htmlDir, `${post.slug}-${k + 1}.html`);
      fs.writeFileSync(f, html);
      await p.goto('file://' + f);
      await p.evaluate(() => document.fonts.ready);
      if (front.has(k) && !post.one) await p.evaluate(growHeadline, !!post.picture);
      const o = await p.evaluate(() => { const m = document.querySelector('.main'); return { sh: m.scrollHeight, ch: m.clientHeight, sw: document.body.scrollWidth }; });
      if (o.sh > o.ch + 2 || o.sw > 1080) problems.push(`${post.slug} #${k + 1} overflows (${o.sh}>${o.ch}, w ${o.sw})`);
      const name = reel ? `frame-${String(k + 1).padStart(2, '0')}.png` : `slide-${k + 1}.png`;
      await p.screenshot({ path: path.join(out, name) });
      if (carry && front.has(k)) {
        if (k === 0) {
          const big = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 2 });
          await big.goto('file://' + f);
          await big.addStyleTag({ content: '.shade,.corner,.strip,.frame{display:none!important}' });
          lift.box = await big.evaluate(() => { const r = document.querySelector('.photo').getBoundingClientRect(); return { top: Math.round(r.top), height: Math.round(r.height) }; });
          await big.screenshot({ path: path.join(out, 'photo.png'), clip: { x: 0, y: lift.box.top, width: 1080, height: lift.box.height } });
          await big.close();
        }
        await p.addStyleTag({ content: 'html,body.pic{background:transparent!important}.photo{display:none}' });
        await p.screenshot({ path: path.join(out, `over-${k}.png`), omitBackground: true });
        lift.push([`over-${k}.png`, post.frames[k][0]]);
      }
      if (reel && k === 0 && post.opening === 'moving') {
        const n = await p.evaluate(splitHeadline);
        moves = Math.ceil((n * Math.min(0.11, 1 / n) + 0.16) * FPS);
        for (let m = 0; m < moves; m++) {
          await p.evaluate(moveTo, m / FPS);
          await p.screenshot({ path: path.join(out, `move-${String(m).padStart(2, '0')}.png`), omitBackground: !!carry });
        }
      }
    }
    // The same opening as a tall picture, which the robot shares as a story.
    // (A Reel is already the right shape, so its story is the Reel itself.)
    if (!reel && post.storyPic !== false) {
      const f = path.join(htmlDir, `${post.slug}-story.html`);
      fs.writeFileSync(f, page(post.storyPic || items[0], { tall: true, picture: post.picture, paper: post.paper, story: post.story, theme: post.theme || PAGE.stories[post.story], week: post.week || W.week || '' }));
      await p.setViewportSize({ width: 1080, height: 1920 });
      await p.goto('file://' + f);
      await p.evaluate(() => document.fonts.ready);
      await p.evaluate(growHeadline, !!post.picture);
      const o = await p.evaluate(() => { const m = document.querySelector('.main'); return { sh: m.scrollHeight, ch: m.clientHeight, sw: document.body.scrollWidth }; });
      if (o.sh > o.ch + 2 || o.sw > 1080) problems.push(`${post.slug} story picture overflows (${o.sh}>${o.ch}, w ${o.sw})`);
      await p.screenshot({ path: path.join(out, 'story.png') });
    }
    await p.close();
    if (reel) {
      const opening = Array.from({ length: moves }, (_, m) => `file 'move-${String(m).padStart(2, '0')}.png'\nduration ${1 / FPS}\n`).join('');
      const list = opening + post.frames.map((f, k) => `file 'frame-${String(k + 1).padStart(2, '0')}.png'\nduration ${k ? f[0] : f[0] - moves / FPS}`).join('\n') + `\nfile 'frame-${String(post.frames.length).padStart(2, '0')}.png'\n`;
      fs.writeFileSync(path.join(out, 'frames.txt'), list);
      const total = post.frames.reduce((s, f) => s + f[0], 0);
      if (carry) {
        const words = Array.from({ length: moves }, (_, m) => [`move-${String(m).padStart(2, '0')}.png`, 1 / FPS]);
        lift[0][1] -= moves / FPS;
        const at = (post.picture.at || '50% 50%').split(' ').map((x) => parseFloat(x) / 100);
        const n = post.frames.length;
        fs.writeFileSync(path.join(out, 'push.json'), JSON.stringify({ photo: 'photo.png', ...lift.box, focus: post.picture.focus || [0.5, at[1] ?? 0.5], zoom: post.picture.zoom ?? 0.12, front: [...words, ...lift], rest: post.one ? [] : [[`frame-${String(n).padStart(2, '0')}.png`, post.frames[n - 1][0]]], out: 'silent.mp4' }));
        execFileSync('python3', [path.join(STUDIO, 'push.py'), path.join(out, 'push.json')]);
        for (const x of ['photo.png', 'push.json', ...lift.map((l) => l[0])]) fs.unlinkSync(path.join(out, x));
      } else execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', 'frames.txt',
        '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-profile:v', 'high',
        '-t', String(total), '-movflags', '+faststart', 'silent.mp4'], { cwd: out });
      fs.unlinkSync(path.join(out, 'frames.txt'));
      for (let m = 0; m < moves; m++) fs.unlinkSync(path.join(out, `move-${String(m).padStart(2, '0')}.png`));
      fs.copyFileSync(path.join(out, 'frame-01.png'), path.join(out, 'cover.png'));
      const c = cues(post);
      if (c.some((x) => x === undefined)) problems.push(`${post.slug}: frames are missing the tags its music needs`);
      else {
        execFileSync('python3', [path.join(STUDIO, 'music.py'), post.music.kind, path.join(out, 'music.wav'), String(post.music.seed), c.join(','), String(total)]);
        execFileSync('python3', [path.join(STUDIO, 'mux.py'), path.join(out, 'silent.mp4'), path.join(out, 'music.wav'), path.join(out, 'reel.mp4')]);
      }
    }
    console.log('built', post.slug);
  }
  await b.close();
  console.log(problems.length ? 'PROBLEMS:\n' + problems.join('\n') : 'no problems');
  if (problems.length) process.exitCode = 1;
})();
