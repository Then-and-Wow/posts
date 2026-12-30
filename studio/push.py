"""Films a Reel whose picture stays on screen: the picture slowly moves closer
while the words change over it. Called by build.js.

push.py <job.json>: { photo, top, height, focus: [x, y], zoom, front: [[png, seconds], ...], rest: [[png, seconds], ...], out }
"""
import json, os, subprocess, sys
from PIL import Image

J = json.load(open(sys.argv[1]))
here = os.path.dirname(sys.argv[1])
W, H, FPS = 1080, 1920, 30
photo = Image.open(os.path.join(here, J['photo'])).convert('RGB')
pw, ph = photo.size
fx, fy = J['focus']
ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                       '-vf', 'format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-profile:v', 'high', '-movflags', '+faststart', os.path.join(here, J['out'])], stdin=subprocess.PIPE)


def timeline(items, t=0.0):
    """Which picture shows on each frame, rounding the running time so nothing drifts."""
    out = []
    for f, sec in items:
        a, t = round(t * FPS), t + sec
        out += [f] * (round(t * FPS) - a)
    return out, t


front, end = timeline(J['front'])
rest, _ = timeline(J['rest'], end)
layers = {}
for n, f in enumerate(front):
    if f not in layers:
        im = Image.open(os.path.join(here, f)).convert('RGBA')
        layers[f] = (im.convert('RGB'), im.getchannel('A'))
    z = 1 + J['zoom'] * n / max(1, len(front) - 1)
    w, h = pw / z, ph / z
    x, y = (pw - w) * fx, (ph - h) * fy
    frame = Image.new('RGB', (W, H), (16, 17, 20))
    frame.paste(photo.resize((W, J['height']), Image.BICUBIC, box=(x, y, x + w, y + h)), (0, J['top']))
    frame.paste(layers[f][0], (0, 0), layers[f][1])
    ff.stdin.write(frame.tobytes())
seen = {}
for f in rest:
    if f not in seen:
        seen[f] = Image.open(os.path.join(here, f)).convert('RGB').tobytes()
    ff.stdin.write(seen[f])
ff.stdin.close()
sys.exit(ff.wait())
