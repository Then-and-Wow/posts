"""Builds the owner's "coming up" page from schedule.json.

Usage (from the repository root):  python3 studio/preview.py [note.html]

It writes index.html, pictures and videos to studio/preview/ (not saved in
git), ready to publish to the artifact in studio/state.json: every post that
hasn't gone out, soonest first, then the last week's posts with their links.
note.html holds the paragraphs for "What the numbers say".
"""
import html, json, os, re, shutil, sys
from datetime import datetime, timedelta, timezone
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'studio', 'preview')
load = lambda f: json.load(open(os.path.join(ROOT, f)))
posts, posted, page, e = load('schedule.json')['posts'], load('posted.json'), load('studio/page.json'), html.escape
note = open(sys.argv[1]).read() if len(sys.argv) > 1 else '<p>Too early to say anything yet.</p>'
now = datetime.now(timezone.utc)
name = page.get('name', '@' + page['account'])
pause = load('pause.json') if os.path.exists(os.path.join(ROOT, 'pause.json')) else {}
last = max([pause[k] for k in ('at', 'flagged') if pause.get(k)], default='')
back = datetime.fromisoformat(last.replace('Z', '+00:00')) + timedelta(days=7) if last else now
stories = 'Every post is also shared as a story.' if back <= now else f'Stories are off until {back.day} {back:%B}, while we go gently after a spam warning from Instagram.'

CSS = """
@import url("https://fonts.googleapis.com/css2?family=Archivo:wght@500;800&display=swap");
:root{color-scheme:light dark;--bg:light-dark(#fff,#0b1d2a);--ink:light-dark(#0b1d2a,#f3f0e8)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}body{margin:0;background:var(--bg);color:var(--ink);font:500 16px/1.55 Archivo,Arial,sans-serif}
header{background:#67BFE9;color:#0b1d2a}header div,main{max-width:1100px;margin:auto;padding:32px 20px}
h1{font-size:44px;line-height:1.05;margin:0 0 14px}h2{font-size:32px;line-height:1.1;margin:28px 0 6px}h3{font-size:21px;margin:0}
p{max-width:68ch;margin:8px 0}article{border-top:3px solid;padding:18px 0 34px;margin-top:20px}.t span{opacity:.75}a{color:inherit}
.scroll{overflow-x:auto;margin:14px 0}.scroll img{display:block;height:400px;width:auto;max-width:none}video{display:block;height:480px;max-width:100%;margin:14px 0}
.cap{white-space:pre-line;overflow-wrap:anywhere}
"""

clock = lambda d: (f'{d.hour % 12 or 12}' + (f':{d.minute:02d}' if d.minute else '') + ('am' if d.hour < 12 else 'pm')) if d.hour != 12 or d.minute else 'noon'
day = lambda d: f'{d:%A} {d.day} {d:%B}'


def article(p):
    d, t, m = datetime.fromisoformat(p['when']), e(p['title']), p['id']
    if p['type'] == 'reel':
        Image.open(os.path.join(ROOT, p['cover'])).resize((315, 560)).save(f'{OUT}/{m}.jpg', quality=85)
        shutil.copy(os.path.join(ROOT, p['video']), f'{OUT}/{m}.mp4')
        song = f", with “{e(p['audio']['title'])}” by {e(p['audio']['artist'])} (you'll hear our own music here)" if p.get('audio') else ''
        kind = f'{"Trial Reel" if p.get("trial") else "Reel"}{song}'
        body = f'<video controls playsinline preload="none" poster="{m}.jpg" src="{m}.mp4"></video>'
    else:
        ims = [Image.open(os.path.join(ROOT, f)).resize((448, 560)) for f in p['media']]
        w = len(ims) * 460 - 12
        strip = Image.new('RGB', (w, 560), '#ffffff')
        for k, i in enumerate(ims):
            strip.paste(i, (k * 460, 0))
        strip.save(f'{OUT}/{m}.jpg', quality=85)
        kind = f'{len(ims)} slides, scroll sideways'
        body = f'<div class="scroll" tabindex="0" role="region" aria-label="Slides: {t}"><img src="{m}.jpg" width="{w}" height="560" alt="{t}"></div>'
    why = f'<p><b>Why this one:</b> {e(p["labels"]["why"])}.</p>' if p['labels'].get('why') else ''
    return f'<article><h3>{day(d)}, {clock(d)}</h3><p class="t">{t} <span>{kind}</span></p>{why}{body}<p class="cap">{e(p["caption"])}</p></article>'


shutil.rmtree(OUT, ignore_errors=True)
os.makedirs(OUT)
when = lambda p: datetime.fromisoformat(p['when'])
waiting = sorted((p for p in posts if p['id'] not in posted and when(p) > now), key=when)
recent = sorted((p for p in posts if posted.get(p['id'], {}).get('permalink') and now - when(p) < timedelta(days=7)), key=when, reverse=True)
out = '<h2>What the numbers say</h2>' + note
if recent:
    out += '<h2>Live now</h2><ul>' + ''.join(f'<li><a href="{e(posted[p["id"]]["permalink"])}">{e(p["title"])}</a>, {day(when(p))}</li>' for p in recent) + '</ul>'
# What we've learned, straight from LESSONS.md: its five-column tables, sorted by how sure we are.
rows = [[c.strip() for c in l.strip().strip('|').split(' | ')] for l in open(os.path.join(ROOT, 'studio', 'LESSONS.md')) if l.startswith('| ') and l.count(' | ') >= 3]
rows = [c for c in rows if len(c) >= 4 and re.match('Known|Strong|Likely|Hunch', c[2])]
plain = lambda t: e(re.sub(r'[*`]', '', t), quote=False)
for title, sure in (('What we know so far', ('Known', 'Strong')), ('Our best guesses, still being tested', ('Likely', 'Hunch'))):
    some = [c for c in rows if c[2].startswith(sure)]
    if some:
        out += f'<h2>{title}</h2><ul>' + ''.join(f'<li><b>{plain(c[0])}</b> {plain(c[1])}</li>' for c in some) + '</ul>'
out += '<h2>Coming up</h2>' + ''.join(map(article, waiting))
span = f'{day(when(waiting[0]))} to {day(when(waiting[-1]))}' if waiting else 'the next few days'
open(f'{OUT}/index.html', 'w').write(f"""<!DOCTYPE html><html lang="en-GB"><head><meta charset="utf-8"><title>{e(name)}: coming up</title>
<meta name="claude:search" content="A preview of Instagram posts for {e(name)}, with the day, time, slides or video, and caption for each. Every post shown is scheduled and goes out automatically unless the owner objects.">
<meta name="viewport" content="width=device-width"><style>{CSS}</style></head><body><header><div><h1>{e(name)}: coming up</h1>
<p>The {len(waiting)} posts from {span} are scheduled and <b>go out automatically</b> unless you object. To stop one, ask Claude to pull it, at least two hours before it's due.</p>
<p>Checked {now.day} {now:%B %Y}. Times are UK time. {stories}</p></div></header><main>{out}</main></body></html>""")
print(f'{len(waiting)} waiting, {len(recent)} live. {len(os.listdir(OUT))} files in studio/preview/')
