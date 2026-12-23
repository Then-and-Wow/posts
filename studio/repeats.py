"""Finds posts that say the same thing as an earlier one.

Usage (from the repository root):
  python3 studio/repeats.py                 compare every post with every other
  python3 studio/repeats.py "some idea"     has anything like this been done?

publish.py runs it on every new post. Two posts may share a topic; they may
not tell the same story. It compares the words on the slides and in the
caption (not sources or hashtags), and counts rare words most: names, places
and years matter, "history" doesn't. It can't spot the same fact told in
completely different words, so used-facts.md still has to be read.
"""
import glob, html, json, math, os, re, subprocess, sys
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAME, CLOSE, PART = 0.33, 0.22, 0.42  # block, warn, warn about one slide
COMMON = set('''a about after all also an and answer any are as at back be because been before being but by can check
could day did do does down every first follow for from get go going got guess had has have he her him his history how i if in
into is it its just know last like made make many more most much myth never no not now of off on one only or other our out
over own people post same second seconds send she so some someone than that the their them then there they this time to
today told true false two under until up use used very was way we well were what when where which who why will with would
year years you your comment friend'''.split())


def words(text):
    text = html.unescape(re.sub(r'<[^>]+>', ' ', text)).lower().replace('\u2019', "'")
    text = re.sub(r"'s\b", '', re.sub(r'\bsources?:.*', ' ', text, flags=re.S))
    out = []
    for w in re.findall(r"[a-zà-ÿ]+|\d+", text):
        if w in COMMON or (len(w) < 3 and not w.isdigit()) or (w.isdigit() and len(w) < 2):
            continue
        out.append(re.sub(r'(ies|es|s|ed|ing)$', '', w) if len(w) > 5 else w)
    return out


def everything():
    """Every post ever written, from the week folders."""
    js = "const o=[];for(const f of process.argv.slice(1))for(const p of require(f).posts)o.push(p);console.log(JSON.stringify(o))"
    files = sorted(glob.glob(os.path.join(ROOT, 'studio', 'weeks', '*', 'week.js')))
    posts = json.loads(subprocess.run(['node', '-e', js, *files], capture_output=True, text=True, check=True).stdout)
    # Round-ups and the welcome post repeat things on purpose.
    return [p for p in posts if p.get('hook') not in ('list', 'welcome')]


def text(p):
    body = p.get('slides') or [f[1] for f in p.get('frames', [])]
    body = [s for s in dict.fromkeys(body) if 'class="src"' not in s]
    return ' '.join([p.get('title', '').split(':', 1)[-1], *body, p.get('caption', '')])


def vectors(texts):
    counts = [Counter(words(t)) for t in texts]
    seen = Counter(w for c in counts for w in c)
    n = len(texts)
    out = []
    for c in counts:
        v = {w: (1 + math.log(k)) * math.log((n + 1) / seen[w] + 1) for w, k in c.items()}
        size = math.sqrt(sum(x * x for x in v.values())) or 1
        out.append({w: x / size for w, x in v.items()})
    return out


def score(a, b):
    shared = sorted(((a[w] * b[w], w) for w in a.keys() & b.keys()), reverse=True)
    return sum(s for s, _ in shared), [w for _, w in shared[:6]]


def parts(p):
    """Each slide or frame by itself, if it says enough to compare."""
    body = p.get('slides') or [f[1] for f in p.get('frames', [])]
    return [s for s in dict.fromkeys(body) if 'class="src"' not in s and 'class="pill"' not in s and len(set(words(s))) >= 4]


def same_fact(post, posts):
    """Single slides that match a slide in another post: one fact used twice."""
    mine = parts(post)
    theirs = [(p, s) for p in posts if name(p) != name(post) for s in parts(p)]
    v = vectors(mine + [s for _, s in theirs])
    best = {}
    for x in v[:len(mine)]:
        for y, (p, s) in zip(v[len(mine):], theirs):
            n, why = score(x, y)
            if n >= PART and len(why) >= 3 and n > best.get(name(p), (0,))[0]:
                best[name(p)] = (n, why)
    return best


def check(post, posts):
    """For publish.py: (problem or None, notes)."""
    notes, top = [], like(post, posts)[:1]
    if top and top[0][0] >= SAME and not post.get('again'):
        s, why, p = top[0]
        return f"{name(post)} looks like a repeat of {name(p)} ({', '.join(why)}). Tell a different story. If it really is one, say how in `again` in week.js", notes
    notes += [f"{name(post)} is close to {name(p)} ({', '.join(why)}): same topic is fine, same story isn't" for s, why, p in top if s >= CLOSE]
    notes += [f"{name(post)} has a slide very like one in {other} ({', '.join(why)}): make sure it isn't the same fact" for other, (n, why) in same_fact(post, posts).items()]
    return None, notes


name = lambda p: f"{p['date']}-{p['slug']}"


def like(post, posts):
    """Earlier or waiting posts closest to this one, closest first."""
    others = [p for p in posts if name(p) != name(post)]
    v = vectors([text(post)] + [text(p) for p in others])
    return sorted(((*score(v[0], x), p) for x, p in zip(v[1:], others)), key=lambda r: -r[0])


def main():
    posts = everything()
    if len(sys.argv) > 1:
        idea = {'date': 'new', 'slug': 'idea', 'title': '', 'caption': ' '.join(sys.argv[1:])}
        for s, why, p in like(idea, posts)[:5]:
            print(f"{s:.2f}  {name(p):36} {p['title']}  ({', '.join(why)})")
        return
    v = vectors([text(p) for p in posts])
    pairs = sorted(((*score(v[i], v[j]), posts[i], posts[j]) for i in range(len(posts)) for j in range(i)), key=lambda r: -r[0])
    print(f'{len(posts)} posts compared.')
    for s, why, a, b in pairs[:8]:
        print(f"{'SAME ' if s >= SAME else 'close' if s >= CLOSE else 'fine '} {s:.2f}  {name(a)}  /  {name(b)}  ({', '.join(why)})")


if __name__ == '__main__':
    main()
