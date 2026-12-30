"""Fetches pieces of a long film from Wikimedia Commons, one request per piece.

  python3 told/clips.py <address of a .webm under /commons/transcoded/> <folder> name=start+seconds ...

Each piece is saved as <folder>/<name>.webm. It begins at the nearest point the
film can be cut, a little before what you asked for; <folder>/starts.json has the
exact second each one begins at (that's the "from" for films.json). Run it again
to carry on: pieces already there are skipped.
"""
import json, os, sys, time, urllib.error, urllib.request

AGENT = 'HistoryPagePictures/1.0 (https://www.instagram.com/thenandwowhistory/)'
SEGMENT, SEEKHEAD, SEEK, SEEKID, SEEKPOS, CLUSTER, CUES, CUEPOINT, CUETIME, CUETRACK, CUECLUSTER = \
    0x18538067, 0x114D9B74, 0x4DBB, 0x53AB, 0x53AC, 0x1F43B675, 0x1C53BB6B, 0xBB, 0xB3, 0xB7, 0xF1


def get(url, a, b):
    """Bytes a to b. One request at a time, waiting as long as the site asks."""
    for _ in range(20):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': AGENT, 'Range': f'bytes={a}-{b}'}), timeout=120) as r:
                if r.status != 206:
                    sys.exit('the site sent the whole film instead of a piece')
                data = r.read()
            time.sleep(5)
            return data
        except urllib.error.HTTPError as e:
            if e.code != 429:
                raise
            wait = max(45, int(e.headers.get('Retry-After') or 0))
            print(time.strftime('%T'), 'asked to wait', wait, 's', flush=True)
            time.sleep(wait + 1)
    sys.exit('still being asked to wait: try again later')


def item(d, p):
    """One labelled item of the file: its label, where its contents start, and their length."""
    n = 9 - d[p].bit_length(); label = int.from_bytes(d[p:p + n], 'big'); p += n
    m = 9 - d[p].bit_length(); size = int.from_bytes(d[p:p + m], 'big') & ((1 << 7 * m) - 1)
    return label, p + m, size


def inside(d, a, b):
    while a < b:
        label, start, size = item(d, a)
        yield label, a, start, size
        a = start + size


def main():
    url, folder, want = sys.argv[1], sys.argv[2], sys.argv[3:]
    os.makedirs(folder, exist_ok=True)
    index = os.path.join(folder, 'index.json'); top = os.path.join(folder, 'top.bin')
    if not os.path.exists(index):
        d = get(url, 0, 600_000); num = lambda s, n: int.from_bytes(d[s:s + n], 'big')
        _, s, n = item(d, 0); _, seg, size = item(d, s + n); cues = first = None
        for label, a, s, n in inside(d, seg, len(d)):
            if label == SEEKHEAD:
                for _, _, s2, n2 in inside(d, s, s + n):
                    got = {l: num(s3, n3) for l, _, s3, n3 in inside(d, s2, s2 + n2)}
                    if got.get(SEEKID) == CUES: cues = seg + got[SEEKPOS]
            if label == CLUSTER:
                first = a; break
        open(top, 'wb').write(d[:first])
        if cues is None: sys.exit('this film has no index: fetch it whole, or pick another copy')
        c = d[cues:] if cues < 400_000 else get(url, cues, cues + 2_000_000)
        _, s, n = item(c, 0); marks = []
        for label, _, s2, n2 in inside(c, s, min(s + n, len(c))):
            if label != CUEPOINT: continue
            t = pos = None
            for l3, _, s3, n3 in inside(c, s2, s2 + n2):
                if l3 == CUETIME: t = int.from_bytes(c[s3:s3 + n3], 'big')
                if l3 == CUETRACK and pos is None: pos = next(int.from_bytes(c[s4:s4 + n4], 'big') for l4, _, s4, n4 in inside(c, s3, s3 + n3) if l4 == CUECLUSTER)
            marks.append([t / 1000, seg + pos])
        json.dump(sorted(marks), open(index, 'w'))
    marks = json.load(open(index)); head = open(top, 'rb').read()
    book = os.path.join(folder, 'starts.json'); starts = json.load(open(book)) if os.path.exists(book) else {}
    for w in want:
        name, when = w.split('='); a, n = (float(x) for x in when.split('+')); f = os.path.join(folder, name + '.webm')
        if name in starts and os.path.exists(f): continue
        i = max(k for k, m in enumerate(marks) if m[0] <= a); j = next((k for k, m in enumerate(marks) if m[0] >= a + n and m[1] > marks[i][1]), None)
        data = get(url, marks[i][1], marks[j][1] - 1 if j else marks[i][1] + 20_000_000)
        open(f, 'wb').write(head + data); starts[name] = marks[i][0]; json.dump(starts, open(book, 'w'), indent=1)
        print(time.strftime('%T'), 'got', name, 'from', marks[i][0], f'{len(data) / 1e6:.1f} MB', flush=True)
    print('all pieces are there')


if __name__ == '__main__':
    main()
