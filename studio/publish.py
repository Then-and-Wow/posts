"""Adds a built week to the robot's schedule.

Usage (from the repository root):  python3 studio/publish.py studio/weeks/2027-01-04 [slug ...]

For each post it converts the slides to JPEG, copies the Reel and its cover
into media/<id>/, and adds or updates the entry in schedule.json. It refuses
to touch a post that has already gone out, or to schedule one less than two
hours away (pass --force to allow that).

Each post also needs a `hook` and a `topic` from studio/tags.json, so its
numbers can be compared later. Every full week from 11 January 2027 needs one
post with `new`, saying what it tries for the first time. --labels updates only those labels, and
leaves pictures, captions and times alone.
"""
import json, os, re, shutil, subprocess, sys
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UK = ZoneInfo('Europe/London')


def labels(post, tags):
    """What this post was trying, for studio/report.mjs."""
    for k in ('hook', 'topic'):
        if post.get(k) not in tags[k]:
            sys.exit(f"{post['slug']}: {k} is {post.get(k)!r}; pick one from studio/tags.json: {', '.join(tags[k])}")
    out = {'format': post['format'], 'hook': post['hook'], 'topic': post['topic']}
    if post.get('test'):
        if not re.fullmatch(r'[a-z0-9-]+:[AB]', post['test']):
            sys.exit(f"{post['slug']}: test should look like 'length:A' or 'length:B', not {post['test']!r}")
        out['test'] = post['test']
    if post.get('new'):
        out['new'] = post['new']
    if post['kind'] == 'reel':
        out['seconds'] = round(sum(f[0] for f in post['frames']), 1)
    else:
        out['slides'] = len(post['slides'])
    return out


def check_week(week, by_id, only):
    """Two promises to the owner that no run of good numbers may override."""
    plan = {k: v.get('labels', {}) for k, v in by_id.items()}
    for post in week['posts']:
        if not only or post['slug'] in only:
            plan[f"{post['date']}-{post['slug']}"] = post
    monday = lambda pid: (d := datetime.fromisoformat(pid[:10])) - timedelta(days=d.weekday())
    for start in {monday(f"{p['date']}-") for p in week['posts']}:
        mine = [v for k, v in plan.items() if monday(k) == start]
        name = f'the week of {start:%d %B %Y}'
        grim = sum(v.get('hook') == 'grim' for v in mine)
        if grim > 2:
            sys.exit(f'{name} has {grim} grim posts; the limit is 2, whatever the numbers say')
        if start >= datetime(2027, 1, 11) and len(mine) >= 6 and not any(v.get('new') for v in mine):
            sys.exit(f"{name} only repeats what we've done before. Give one post something we haven't tried, and say what: new: 'first post about sport'")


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
            entry.update(type='carousel', media=files)
        entry['caption'] = post['caption']
        if post.get('note'):
            entry['note'] = post['note']
        if post.get('auto') is False:
            entry['auto'] = False
        by_id[pid] = entry
        done.append(pid)
    sched['posts'] = sorted(by_id.values(), key=lambda p: datetime.fromisoformat(p['when']))
    with open(sched_path, 'w') as f:
        json.dump(sched, f, indent=2, ensure_ascii=False)
        f.write('\n')
    print('labelled:' if '--labels' in sys.argv else 'scheduled:', ', '.join(done) or 'nothing')
    subprocess.run(['node', os.path.join(ROOT, 'scripts', 'validate.mjs')], check=True)


if __name__ == '__main__':
    main()
