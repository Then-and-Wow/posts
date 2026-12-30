"""Finds genuine, out-of-copyright pictures for the front of a post.

  python3 studio/pictures.py find "Thomas Hicks 1904 marathon"   lists candidates
  python3 studio/pictures.py inside "One Times Square"           lists what's in a Commons category. Much
                                                       quicker than `find`, whose search is often busy
  python3 studio/pictures.py look "File:Name.jpg" ["File:..."]    saves small copies in studio/look/ to choose from
  python3 studio/pictures.py get "File:Name.jpg" marathon-by-car  saves studio/pictures/marathon-by-car.jpg
  python3 studio/pictures.py get "File:Name.jpg" moon-hoax 21,45,79,82   the same, keeping only that part
                                                       (left, top, right, bottom in %)

Everything comes from Wikimedia Commons, and only pictures marked public domain
or CC0 are offered. Where each one came from is kept in
studio/pictures/sources.json. Commons asks robots to say who they are and to go
slowly, so this sends the page's public address and makes one request at a time.
"""
import html, io, json, os, re, sys, time, urllib.error, urllib.parse, urllib.request
from PIL import Image

Image.MAX_IMAGE_PIXELS = 200_000_000

HERE = os.path.dirname(os.path.abspath(__file__))
PAGE = json.load(open(os.path.join(HERE, 'page.json')))
AGENT = f"HistoryPagePictures/1.0 (https://www.instagram.com/{PAGE['account']}/)"
FREE = re.compile(r'^(public domain|pdm|cc0|no restrictions)', re.I)
STOP = time.time() + 300


def fetch(url):
    for _ in range(12):
        try:
            data = urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': AGENT}), timeout=25).read()
            time.sleep(2)
            return data
        except urllib.error.HTTPError as e:
            wait = int(e.headers.get('Retry-After') or 5) + 0.3  # its counter resets then
            if e.code != 429 or time.time() + wait > STOP:
                raise SystemExit(f'Wikimedia Commons said no ({e.code}) and asks for a {wait / 60:.0f}-minute wait. Leave it alone until then, or use a front without a picture.')
            print(f'  busy, waiting {wait:.0f} seconds', file=sys.stderr, flush=True)
            time.sleep(wait)
    raise SystemExit('Wikimedia Commons is busy. Try again later, or use a front without a picture.')


def ask(**q):
    q = {'action': 'query', 'format': 'json', 'prop': 'imageinfo', 'iiprop': 'url|size|extmetadata', **q}
    url = 'https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode(q)
    for wait in (10, 25, 45, None):
        reply = json.loads(fetch(url))
        if 'error' not in reply:
            break
        if wait is None or time.time() + wait > STOP:
            raise SystemExit(f"Wikimedia Commons couldn't answer: {reply['error'].get('info')} Try again in a few minutes.")
        print(f'  search is busy, waiting {wait} seconds', file=sys.stderr, flush=True)
        time.sleep(wait)
    found = reply.get('query', {}).get('pages', {})
    out = []
    for p in sorted(found.values(), key=lambda p: p.get('index', 0)):
        info = (p.get('imageinfo') or [None])[0]
        if not info:
            continue
        meta = {k: re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', str(v.get('value', ''))))).strip() for k, v in info.get('extmetadata', {}).items()}
        out.append({'title': p['title'], 'url': info.get('thumburl') or info['url'], 'page': info['descriptionurl'], 'width': info['width'], 'height': info['height'],
                    'licence': meta.get('LicenseShortName', ''), 'date': meta.get('DateTimeOriginal', '')[:60], 'by': meta.get('Artist', '')[:80], 'what': meta.get('ImageDescription', '')[:240]})
    return out


def save(p, to, crop=None):
    pic = Image.open(io.BytesIO(fetch(p['url']))).convert('RGB')
    if crop:  # left, top, right, bottom, in % of the picture
        l, t, r, b = (float(n) / 100 for n in crop.split(','))
        pic = pic.crop((round(l * pic.width), round(t * pic.height), round(r * pic.width), round(b * pic.height)))
    if min(pic.size) < 700:
        print(f'CHECK: only {pic.width}x{pic.height}, so it may look soft') if to.startswith(os.path.join(HERE, 'pictures')) else None
    pic.save(to, 'JPEG', quality=90)


def named(titles, width):
    """`width` has to be one of Commons' ready-made sizes: 500, 960, 1280 or 1920."""
    by = {p['title']: p for p in ask(titles='|'.join(titles), iiurlwidth=width)}
    missing = [t for t in titles if t.replace('_', ' ') not in by]
    if missing:
        print('Not on Commons under that exact name: ' + '; '.join(missing), file=sys.stderr)
    return [by[t.replace('_', ' ')] for t in titles if t not in missing]


def main():
    if len(sys.argv) < 3:
        raise SystemExit(__doc__)
    job, args = sys.argv[1], sys.argv[2:]
    if job in ('find', 'inside'):
        for q in args:
            print(f'\n{q}')
            shown = 0
            how = dict(generator='search', gsrnamespace=6, gsrlimit=12, gsrsearch=f'{q} filetype:bitmap') if job == 'find' else \
                dict(generator='categorymembers', gcmtitle='Category:' + q.removeprefix('Category:'), gcmtype='file', gcmlimit=50)
            for p in ask(**how):
                if job == 'inside' and re.search(r'19[6-9]\d|20\d\d', p['date']):
                    continue  # modern photos are no use to us
                if FREE.match(p['licence']) and min(p['width'], p['height']) >= 700:
                    print(f"  {p['title']}\n      {p['width']}x{p['height']} | {p['date'] or 'no date'} | {p['by'] or 'unknown'} | {p['what'][:120]}")
                    shown += 1
            if not shown:
                print('  nothing free and big enough; try other words')
            if job == 'inside':
                more = json.loads(fetch('https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode({'action': 'query', 'format': 'json', 'list': 'categorymembers', 'cmtype': 'subcat', 'cmlimit': 50, 'cmtitle': how['gcmtitle']})))
                subs = [c['title'].removeprefix('Category:') for c in more.get('query', {}).get('categorymembers', [])]
                print('  categories inside it: ' + ('; '.join(subs) or 'none'))
    elif job == 'look':
        folder = os.path.join(HERE, 'look')
        os.makedirs(folder, exist_ok=True)
        for k, p in enumerate((p for p in named(args, 500) if FREE.match(p['licence'])), 1):
            save(p, os.path.join(folder, f'{k}.jpg'))
            print(f"studio/look/{k}.jpg  {p['title']}  {p['width']}x{p['height']} | {p['date']} | {p['by']}")
    elif job == 'get':
        title, slug, crop = (args + [None])[:3]
        p = (named([title], 1920) or [None])[0]
        if not p:
            raise SystemExit('Check the name, or search again.')
        if p['width'] <= 1920:  # asking for more than there is gets the original, which Commons soon refuses
            time.sleep(2)
            p = named([title], next((w for w in (1280, 960) if w < p['width']), 500))[0]
        if not FREE.match(p['licence']):
            raise SystemExit(f"{title} isn't free to use ({p['licence'] or 'no licence given'}). Pick another.")
        folder = os.path.join(HERE, 'pictures')
        os.makedirs(folder, exist_ok=True)
        save(p, os.path.join(folder, f'{slug}.jpg'), crop)
        book = os.path.join(folder, 'sources.json')
        have = json.load(open(book)) if os.path.exists(book) else {}
        have[slug] = {k: p[k] for k in ('title', 'page', 'licence', 'date', 'by', 'what')}
        json.dump(have, open(book, 'w'), indent=2, ensure_ascii=False)
        print(f"studio/pictures/{slug}.jpg  {p['licence']}  {p['date']}  {p['by']}\n{p['what']}")
    else:
        raise SystemExit(__doc__)


if __name__ == '__main__':
    main()
