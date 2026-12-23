"""Finds genuine, out-of-copyright pictures for the front of a post.

  python3 studio/pictures.py find "Thomas Hicks 1904 marathon"   lists candidates
  python3 studio/pictures.py look "File:Name.jpg" ["File:..."]    saves small copies in studio/preview/look/ to choose from
  python3 studio/pictures.py get "File:Name.jpg" marathon-by-car  saves studio/pictures/marathon-by-car.jpg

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
            time.sleep(12 if len(data) > 200_000 else 2)  # big files count for more
            return data
        except urllib.error.HTTPError as e:
            wait = min(int(e.headers.get('Retry-After') or 5), 30)
            if e.code != 429 or time.time() + wait > STOP:
                raise SystemExit(f'Wikimedia Commons said no ({e.code}). Wait a few minutes and try again, or use a front without a picture.')
            time.sleep(wait)
    raise SystemExit('Wikimedia Commons is busy. Try again later, or use a front without a picture.')


def ask(**q):
    q = {'action': 'query', 'format': 'json', 'prop': 'imageinfo', 'iiprop': 'url|size|extmetadata', **q}
    found = json.loads(fetch('https://commons.wikimedia.org/w/api.php?' + urllib.parse.urlencode(q))).get('query', {}).get('pages', {})
    out = []
    for p in sorted(found.values(), key=lambda p: p.get('index', 0)):
        info = (p.get('imageinfo') or [None])[0]
        if not info:
            continue
        meta = {k: re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', str(v.get('value', ''))))).strip() for k, v in info.get('extmetadata', {}).items()}
        out.append({'title': p['title'], 'url': info['url'], 'bytes': info.get('size', 0), 'page': info['descriptionurl'], 'width': info['width'], 'height': info['height'],
                    'licence': meta.get('LicenseShortName', ''), 'date': meta.get('DateTimeOriginal', '')[:60], 'by': meta.get('Artist', '')[:80], 'what': meta.get('ImageDescription', '')[:240]})
    return out


def save(p, to, width):
    """Downloads the original and shrinks it here. (Ready-made small copies live at another address.)"""
    if p['bytes'] > 40_000_000:
        raise SystemExit(f"{p['title']} is {p['bytes'] // 1_000_000} MB, which is too big. Pick another.")
    pic = Image.open(io.BytesIO(fetch(p['url']))).convert('RGB')
    pic.thumbnail((width, 10_000))
    pic.save(to, 'JPEG', quality=90)


def named(titles):
    by = {p['title']: p for p in ask(titles='|'.join(titles))}
    missing = [t for t in titles if t.replace('_', ' ') not in by]
    if missing:
        raise SystemExit('Not on Commons under that exact name: ' + '; '.join(missing))
    return [by[t.replace('_', ' ')] for t in titles]


def main():
    if len(sys.argv) < 3:
        raise SystemExit(__doc__)
    job, args = sys.argv[1], sys.argv[2:]
    if job == 'find':
        for q in args:
            print(f'\n{q}')
            for p in ask(generator='search', gsrnamespace=6, gsrlimit=12, gsrsearch=f'{q} filetype:bitmap'):
                if FREE.match(p['licence']) and min(p['width'], p['height']) >= 700:
                    print(f"  {p['title']}\n      {p['width']}x{p['height']} | {p['date'] or 'no date'} | {p['by'] or 'unknown'} | {p['what'][:120]}")
    elif job == 'look':
        folder = os.path.join(HERE, 'preview', 'look')
        os.makedirs(folder, exist_ok=True)
        for k, p in enumerate(named(args), 1):
            save(p, os.path.join(folder, f'{k}.jpg'), 600)
            print(f"studio/preview/look/{k}.jpg  {p['title']}")
    elif job == 'get':
        title, slug = args
        p = named([title])[0]
        if not FREE.match(p['licence']):
            raise SystemExit(f"{title} isn't free to use ({p['licence'] or 'no licence given'}). Pick another.")
        folder = os.path.join(HERE, 'pictures')
        os.makedirs(folder, exist_ok=True)
        save(p, os.path.join(folder, f'{slug}.jpg'), 1920)
        book = os.path.join(folder, 'sources.json')
        have = json.load(open(book)) if os.path.exists(book) else {}
        have[slug] = {k: p[k] for k in ('title', 'page', 'licence', 'date', 'by', 'what')}
        json.dump(have, open(book, 'w'), indent=2, ensure_ascii=False)
        print(f"studio/pictures/{slug}.jpg  {p['licence']}  {p['date']}  {p['by']}\n{p['what']}")
    else:
        raise SystemExit(__doc__)


if __name__ == '__main__':
    main()
