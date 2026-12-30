"""Adds a built week to the robot's schedule.

Usage (from the repository root):  python3 studio/publish.py studio/weeks/2027-01-04 [slug ...]

For each post it converts the slides to JPEG, copies the Reel and its cover
into media/<id>/, and adds or updates the entry in schedule.json. It refuses
to touch a post that has already gone out, or to schedule one less than two
hours away (pass --force to allow that).

Each post also needs a `story` from studio/page.json (it sets the colour), and a
`source`, a `hook` and a `topic` from studio/tags.json, so its numbers can be
compared later. The limits come from studio/page.json, and every full week needs
one post with source 'new' and several kinds of story. --labels updates only those labels, and
leaves pictures, captions and times alone.
"""
import html, json, os, re, shutil, subprocess, sys
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
from PIL import Image
import readable, repeats

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UK = ZoneInfo('Europe/London')


MAX_HEADLINE = 13  # words on the front slide
PAGE = json.load(open(os.path.join(ROOT, 'studio', 'page.json')))


def labels(post, tags):
    """What this post was trying, for studio/report.mjs."""
    if post.get('story') not in PAGE['stories'] and not post.get('theme'):
        sys.exit(f"{post['slug']}: story is {post.get('story')!r}; pick one from studio/page.json: {', '.join(PAGE['stories'])}")
    for k in ('source', 'hook', 'topic'):
        if post.get(k) not in tags[k]:
            sys.exit(f"{post['slug']}: {k} is {post.get(k)!r}; pick one from studio/tags.json: {', '.join(tags[k])}")
    out = {'picture': 'film' if post.get('told') else 'picture' if post.get('picture') else 'plain', 'format': post['format'], 'source': post['source'], 'hook': post['hook'], 'story': post.get('story', 'page'), 'topic': post['topic']}
    if post.get('test'):
        if not re.fullmatch(r'[a-z0-9-]+:[AB]', post['test']):
            sys.exit(f"{post['slug']}: test should look like 'length:A' or 'length:B', not {post['test']!r}")
        out['test'] = post['test']
    if post['source'] != 'plan':
        if not post.get('why'):
            sys.exit(f"{post['slug']}: say why in one line (the trend, the proof, or what's new about it), so we can check later whether that reason was any good")
        out['why'] = post['why']
    if post['kind'] == 'reel':
        if post.get('opening', 'still') not in ('still', 'moving'):
            sys.exit(f"{post['slug']}: opening should be 'moving' or left out, not {post['opening']!r}")
        out['opening'] = post.get('opening', 'still')
        out['seconds'] = round(sum(f[0] for f in post['frames']), 1)
    else:
        out['slides'] = len(post['slides'])
    return out


def describe(slide):
    """The words on a slide, for screen readers and Instagram's search."""
    text = re.sub(r'<(br|/h\d|/p|/div|/li|/span)[^>]*>', ' ', slide)
    text = html.unescape(re.sub(r'<[^>]+>', '', text)).replace('\u00a0', ' ')
    return re.sub(r'\s+', ' ', text).strip()[:1000]


def followers():
    try:
        return list(sorted(json.load(open(os.path.join(ROOT, 'stats.json')))['followers'].items()))[-1][1]
    except (OSError, KeyError, IndexError):
        return 0


def check_week(week, by_id, only):
    """Promises to the owner that no run of good numbers may override."""
    page = PAGE
    plan = {k: v.get('labels', {}) for k, v in by_id.items()}
    for post in week['posts']:
        if not only or post['slug'] in only:
            plan[f"{post['date']}-{post['slug']}"] = post
    monday = lambda pid: (d := datetime.fromisoformat(pid[:10])) - timedelta(days=d.weekday())
    for start in {monday(f"{p['date']}-") for p in week['posts']}:
        mine = [v for k, v in plan.items() if monday(k) == start]
        name = f'the week of {start:%d %B %Y}'
        for hook, most in page['limits'].items():
            n = sum(v.get('hook') == hook for v in mine)
            if n > most:
                sys.exit(f'{name} has {n} {hook} posts; the limit is {most}, whatever the numbers say')
        if start >= datetime.fromisoformat(page['new_slot_from']) and len(mine) >= 6 and not any(v.get('source') == 'new' for v in mine):
            sys.exit(f"{name} only repeats what we've done before. Give one post something we haven't tried: source 'new', and say what in 'why'")
        kinds = {v.get('story') for v in mine}
        if start >= datetime.fromisoformat(page['new_slot_from']) and len(mine) >= 6 and len(kinds) < page['stories_a_week']:
            sys.exit(f"{name} has only {len(kinds)} kinds of story; it needs at least {page['stories_a_week']}, so the page stays varied and we keep learning which kind people want")


def check_opening(post, scheduled):
    """The front slide decides whether anyone stops, so it has to be chosen, not just written."""
    first = post['slides'][0] if post.get('slides') else post['frames'][0][1]
    head = re.search(r'<h[12][^>]*>(.*?)</h[12]>', first, re.S)
    words = describe(head.group(1)).split() if head else []
    if len(words) > MAX_HEADLINE:
        sys.exit(f"{post['slug']}: the front slide's headline has {len(words)} words ({' '.join(words)}). Get it down to {MAX_HEADLINE} or fewer")
    if re.match(r'(In|On)$', words[0] if words else '') and any(re.fullmatch(r'\d{3,4},?', w) for w in words[1:5]):
        print(f"CHECK: {post['slug']} opens with a date ({' '.join(words[:4])}...). Start with the strange part and put the year later, unless the date is the surprise")
    if post.get('hook') == 'welcome' or (scheduled and scheduled['title'] == post['title']):
        return
    if len(set(post.get('openings') or [])) < 4:
        sys.exit(f"{post['slug']}: write at least 4 other openings, compare them with the front slide, and list the ones you turned down in `openings` in week.js (see \"The front slide\" in PLAYBOOK.md)")


def check_picture(post):
    """A picture on the front has to be allowed yet, free to use, and explained."""
    if post.get('told'):
        book = os.path.join(ROOT, 'studio', 'told', post['told']['story'], 'films.json')
        for name, f in json.load(open(book)).items():
            if not f.get('page') or not re.match(r'(public domain|cc0|pdm|no restrictions)', f.get('licence', ''), re.I):
                sys.exit(f"{post['slug']}: {name} in told/{post['told']['story']}/films.json has no page, or no free licence")
        if 'computer' not in post['caption']:
            sys.exit(f"{post['slug']}: the caption has to say the film is real and the voice is a computer's (see told/README.md)")
        return
    pic = post.get('picture')
    if not pic:
        if post['date'] >= PAGE.get('pictures_every_post_from', '9999') and not post.get('plain'):
            sys.exit(f"{post['slug']}: every post opens on a real picture now, because plain cards lose most people in three seconds. Find one, or pick a story that has one. If there's truly none, say why in `plain`")
        return
    start = PAGE.get('pictures_from')
    if not start or post['date'] < start:
        sys.exit(f"{post['slug']}: no pictures on the front {'before ' + start if start else 'yet'} (`pictures_from` in studio/page.json)")
    book = os.path.join(ROOT, 'studio', 'pictures', 'sources.json')
    if os.path.splitext(pic['file'])[0] not in (json.load(open(book)) if os.path.exists(book) else {}):
        sys.exit(f"{post['slug']}: {pic['file']} isn't in studio/pictures/sources.json. Fetch it with pictures.py, which checks it's free to use")
    if not pic.get('shows'):
        sys.exit(f"{post['slug']}: say what the picture is, who made it and when, in `shows`. It goes in the caption")


def with_credit(post):
    """The caption, saying what the picture is just before the sources."""
    if not post.get('picture'):
        return post['caption']
    text, mark, rest = post['caption'].partition('\n\nSources')
    return f"{text}\n\nPicture: {post['picture']['shows']}{mark}{rest}"


def hours(post):
    h, m = post['time'].split(':')
    return int(h) + int(m) / 60


def check_repeats(posts):
    """No post may tell the same story as another, or share a day with its twin."""
    everything = repeats.everything()
    for post in posts:
        if post.get('hook') in ('list', 'welcome'):
            continue
        problem, notes = repeats.check(post, everything)
        if problem:
            sys.exit(problem)
        for n in notes:
            print('CHECK:', n)
        slots = [d['times'] for d in PAGE['posts_a_day'] if d['from'] <= post['date']]
        n = len(slots[-1]) if slots else 1
        most, apart = (1, 24) if n < 5 else (2, 6) if n < 7 else (3, 4) if n < 9 else (4, 3)  # more posts a day, so formats come round sooner
        twins = [o for o in everything if o['date'] == post['date'] and o['slug'] != post['slug'] and o.get('format') == post.get('format')]
        if len(twins) >= most:
            sys.exit(f"{post['date']} would have {len(twins) + 1} \"{post['format']}\" posts ({', '.join([post['slug']] + [o['slug'] for o in twins])}). Give one of them another format")
        for o in twins:
            if abs(hours(o) - hours(post)) < apart:
                sys.exit(f"{post['date']}: {post['slug']} and {o['slug']} are both \"{post['format']}\" and less than {apart} hours apart. Move one, or give it another format")


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    force = '--force' in sys.argv
    week_dir = os.path.abspath(args[0])
    only = set(args[1:])
    tags = json.load(open(os.path.join(ROOT, 'studio', 'tags.json')))
    week = json.loads(subprocess.run(['node', '-e', f"console.log(JSON.stringify(require({json.dumps(os.path.join(week_dir, 'week.js'))})))"],
                                     capture_output=True, text=True, check=True).stdout)
    sched_path = os.path.join(ROOT, 'schedule.json')
    sched = json.load(open(sched_path))
    posted = json.load(open(os.path.join(ROOT, 'posted.json')))
    by_id = {p['id']: p for p in sched['posts']}
    check_week(week, by_id, only)
    if '--labels' not in sys.argv:
        check_repeats([p for p in week['posts'] if (not only or p['slug'] in only) and f"{p['date']}-{p['slug']}" not in posted])
        for p in week['posts']:
            pid = f"{p['date']}-{p['slug']}"
            if (not only or p['slug'] in only) and pid not in posted:
                check_opening(p, by_id.get(pid))
                check_picture(p)
                hard = readable.check(p)
                if hard:
                    sys.exit(f"{p['slug']} isn't easy enough to read. Fix these (see \"Easy to read\" in PLAYBOOK.md):\n  " + '\n  '.join(hard))
    now = datetime.now(timezone.utc)
    done = []
    for post in week['posts']:
        if only and post['slug'] not in only:
            continue
        pid = f"{post['date']}-{post['slug']}"
        local = datetime.fromisoformat(f"{post['date']}T{post['time']}:00").replace(tzinfo=UK)
        if '--labels' in sys.argv:
            if pid in by_id:
                by_id[pid]['labels'] = labels(post, tags)
                done.append(pid)
            continue
        if pid in posted:
            print(f'skip {pid}: already {posted[pid]["status"]}')
            continue
        if local - now < timedelta(hours=2) and not force:
            sys.exit(f'{pid} is less than two hours away; use --force if you really mean it')
        tagged = labels(post, tags)
        src = os.path.join(week_dir, 'out', post['slug'])
        rel = f'media/{pid}'
        dst = os.path.join(ROOT, rel)
        shutil.rmtree(dst, ignore_errors=True)
        os.makedirs(dst)
        if post['kind'] != 'reel' and post['date'] < PAGE.get('no_carousels_until', ''):
            sys.exit(f"{pid}: no swipe posts before {PAGE['no_carousels_until']}. Instagram flagged the last two as spam. Make it a Reel (see 'When Instagram blocks posting')")
        entry = {'id': pid, 'title': post['title'], 'when': local.isoformat(), 'labels': tagged}
        if post['kind'] == 'reel':
            shutil.copy(os.path.join(src, 'reel.mp4'), os.path.join(dst, 'reel.mp4'))
            Image.open(os.path.join(src, 'cover.png')).convert('RGB').save(os.path.join(dst, 'cover.jpg'), 'JPEG', quality=92, subsampling=0, optimize=True)
            entry.update(type='reel', video=f'{rel}/reel.mp4', cover=f'{rel}/cover.jpg')
        else:
            files = []
            for k in range(1, len(post['slides']) + 1):
                Image.open(os.path.join(src, f'slide-{k}.png')).convert('RGB').save(os.path.join(dst, f'{k:02d}.jpg'), 'JPEG', quality=92, subsampling=0, optimize=True)
                files.append(f'{rel}/{k:02d}.jpg')
            alt = [describe(s) for s in post['slides']]
            if post.get('picture'):
                alt[0] = f"{alt[0]} Picture: {post['picture']['shows']}"[:1000]
            entry.update(type='carousel', media=files, alt=alt)
        if post.get('audio'):
            entry['audio'] = post['audio']
        if post.get('trial'):
            if post['kind'] != 'reel':
                sys.exit(f'{pid}: only a Reel can be a trial')
            if followers() < PAGE['trial_from_followers']:
                sys.exit(f"{pid}: trial Reels are for {PAGE['trial_from_followers']} followers or more; the page has {followers()}. Below that, every Reel mostly reaches strangers anyway")
            entry['trial'] = True
        elif post['kind'] == 'reel':
            if post.get('storyPic') is not False:
                entry['story'] = f'{rel}/reel.mp4'
        elif os.path.exists(os.path.join(src, 'story.png')):
            Image.open(os.path.join(src, 'story.png')).convert('RGB').save(os.path.join(dst, 'story.jpg'), 'JPEG', quality=92, subsampling=0, optimize=True)
            entry['story'] = f'{rel}/story.jpg'
        if 'ai_voice' in post:
            entry['ai_voice'] = post['ai_voice']
        entry['caption'] = with_credit(post)
        if post.get('note'):
            entry['note'] = post['note']
        if post.get('auto') is False:
            entry['auto'] = False
        by_id[pid] = entry
        done.append(pid)
    for day in sorted({pid[:10] for pid in done}):
        if PAGE.get('pictures_from') and day >= PAGE['pictures_from']:
            pics = [pid for pid, p in by_id.items() if pid.startswith(day) and p['labels'].get('picture') == 'picture']
            every = day >= PAGE.get('pictures_every_post_from', '9999')
            if len(pics) > 1 and not every:
                sys.exit(f"{day} has {len(pics)} posts with a picture on the front ({', '.join(pics)}). One a day, or the comparison means nothing")
            if not pics:
                print(f'CHECK: no post on {day} has a picture on the front yet')
        monday = datetime.fromisoformat(day) - timedelta(days=datetime.fromisoformat(day).weekday())
        week = {f'{monday + timedelta(days=k):%Y-%m-%d}' for k in range(7)}
        want, swipes = PAGE.get('carousels_a_week'), sum(p['type'] == 'carousel' and pid[:10] in week for pid, p in by_id.items())
        if want is not None and swipes > want:
            print(f'CHECK: {swipes} swipe posts in the week of {day}; {want} at most, the rest Reels')
    sched['posts'] = sorted(by_id.values(), key=lambda p: datetime.fromisoformat(p['when']))
    with open(sched_path, 'w') as f:
        json.dump(sched, f, indent=2, ensure_ascii=False)
        f.write('\n')
    print('labelled:' if '--labels' in sys.argv else 'scheduled:', ', '.join(done) or 'nothing')
    subprocess.run(['node', os.path.join(ROOT, 'scripts', 'validate.mjs')], check=True)


if __name__ == '__main__':
    main()
