"""Moves a finished post that hasn't gone out yet to another day or time.

  python3 studio/move.py 2027-01-04-before-the-quake 2027-01-02 08:00

It changes schedule.json, the media/ folder and the week.js the post was written
in, then checks the whole schedule. It won't touch a post that has gone out, or
use a time that's taken or less than two hours away. The post stays in the
week.js it was written in, even if its new day is in another week.
"""
import glob, json, os, re, sys
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo
import subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
old, day, clock = sys.argv[1:4]
slug, was = old[11:], old[:10]
new = f'{day}-{slug}'
sched, posted = json.load(open('schedule.json')), json.load(open('posted.json'))
post = next((p for p in sched['posts'] if p['id'] == old), None) or sys.exit(f'{old} is not in schedule.json')
if old in posted:
    sys.exit(f"{old} is already {posted[old]['status']}")
when = datetime.fromisoformat(f'{day}T{clock}:00').replace(tzinfo=ZoneInfo('Europe/London'))
if when - datetime.now(timezone.utc) < timedelta(hours=2):
    sys.exit('That is less than two hours away')
for p in sched['posts']:
    if p is not post and datetime.fromisoformat(p['when']) == when:
        sys.exit(f"{p['id']} is already going out then. Move it first")
    if p is not post and p['id'] == new:
        sys.exit(f'There is already a {new}')

# Where it was written: the slug, followed by its old date and its time.
for f in glob.glob('studio/weeks/*/week.js'):
    text = open(f).read()
    m = re.search(r"""slug["']?: *["']%s["'](?:(?!slug["']?:).){0,900}?date["']?: *["'](%s)["'],\s*["']?time["']?: *["']([\d:]+)["']""" % (re.escape(slug), was), text, re.S)
    if m:
        text = text[:m.start(1)] + day + text[m.end(1):m.start(2)] + clock + text[m.end(2):]
        open(f, 'w').write(text)
        break
else:
    sys.exit(f'Could not find {old} in any week.js, so nothing was changed')

if new != old:
    os.rename(f'media/{old}', f'media/{new}')
    entry = json.loads(json.dumps(post, ensure_ascii=False).replace(f'media/{old}/', f'media/{new}/'))
    post.clear()
    post.update(entry, id=new)
post['when'] = when.isoformat()
sched['posts'].sort(key=lambda p: datetime.fromisoformat(p['when']))
with open('schedule.json', 'w') as out:
    json.dump(sched, out, indent=2, ensure_ascii=False)
    out.write('\n')
print(f'moved: {old} to {when:%a %-d %b, %H:%M}')
sys.exit(subprocess.run(['node', 'scripts/validate.mjs'], stdout=subprocess.DEVNULL).returncode)
