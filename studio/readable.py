"""Checks that a post is easy to read on a phone, in a hurry.

  python3 studio/readable.py studio/weeks/2027-01-04 [slug ...]

It flags long sentences, slides with too many words, hard words and Reel frames
that go by too fast. publish.py runs it too. It can't tell whether something
reads well: read it aloud for that.
"""
import html, json, os, re, subprocess, sys

SENTENCE = 18     # words in a sentence
SLIDE = 45        # words on a slide, not counting a list of sources
READ = 4          # words a second on a Reel frame
HARD = 5          # syllables that make a word hard, unless it's a name
PLAIN = {  # said another way
    'utilise': 'use', 'utilised': 'used', 'commence': 'start', 'commenced': 'started', 'subsequently': 'later', 'prior to': 'before', 'approximately': 'about',
    'numerous': 'many', 'individuals': 'people', 'purchase': 'buy', 'purchased': 'bought', 'attempted': 'tried', 'obtain': 'get', 'obtained': 'got', 'however': 'but',
    'therefore': 'so', 'despite': 'even though', 'whilst': 'while', 'remedy': 'cure', 'apothecaries': 'chemists', 'consequently': 'so', 'sufficient': 'enough',
    'regarding': 'about', 'constructed': 'built', 'demonstrated': 'showed', 'established': 'set up', 'initially': 'at first', 'ceased': 'stopped', 'deceased': 'dead', 'supposedly': 'the story goes', 'abbreviation': 'short for', 'industrialise': 'build factories',
}


def words(slide):
    # Each heading or paragraph ends a sentence, whether or not it has a full stop.
    text = re.sub(r'</(h\d|p|div|li|td|span)>|<br[^>]*>', ' ¶ ', slide)
    return re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', text)).replace('\u00a0', ' ')).strip()


def syllables(w):
    w = re.sub(r'(?:[^laeiouy]es|ed|[^laeiouy]e)$', '', w.lower())
    return max(1, len(re.findall(r'[aeiouy]+', w)))


def check(post):
    out = []
    reel = post['kind'] == 'reel'
    for k, item in enumerate(post['frames'] if reel else post['slides'], 1):
        raw = item[1] if reel else item
        if re.search(r'class="(src|rows|chip)|<table|display:grid', raw) or len(re.findall(r'<(?:div|span|td)', raw)) > 12:
            continue
        text = words(re.sub(r'<div class="(kicker|label|tag[^"]*|pill|stamp[^"]*)">.*?</div>', '', raw))
        text = text.replace('Answer in 3 seconds.', '')  # nobody needs to read this to follow it
        count = len(re.findall(r"[\w£$%'’-]+", text))
        for s in re.split(r'¶|(?<=[.!?…])\s+', text):
            n = len(re.findall(r"[\w£$%'’-]+", s))
            if n > SENTENCE:
                out.append(f'#{k}: {n}-word sentence: "{s.strip()}"')
        if not reel and count > SLIDE:
            out.append(f'#{k}: {count} words on one slide; aim for {SLIDE} or fewer')
        if reel and item[2] not in ('count',) and count / item[0] > READ:
            out.append(f'#{k}: {count} words in {item[0]} seconds; give it {count / READ:.1f}, or cut it')
        for w in re.findall(r"[A-Za-z][A-Za-z'’-]+", text):
            if w.lower() in PLAIN:
                out.append(f'#{k}: "{w}": try "{PLAIN[w.lower()]}"')
            elif w[0].islower() and '-' not in w and syllables(w) >= HARD:
                out.append(f'#{k}: "{w}" is a long word')
    return out


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    f = os.path.join(os.path.abspath(sys.argv[1]), 'week.js')
    week = json.loads(subprocess.run(['node', '-e', f'console.log(JSON.stringify(require({json.dumps(f)})))'], capture_output=True, text=True, check=True).stdout)
    for p in week['posts']:
        if len(sys.argv) > 2 and p['slug'] not in sys.argv[2:]:
            continue
        found = check(p)
        print(f"{p['date']} {p['slug']}: " + ('easy' if not found else ''))
        for x in found:
            print('   ', x)
