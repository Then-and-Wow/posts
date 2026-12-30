"""Makes a told story from start to finish: voice, music, captions, picture, cover.

  python3 told/make.py <story> [bm_george|bf_emma] [full|frame]     (from the studio folder)

The first run on a new machine sets the voices up by itself (about a minute).
Result: told/<story>/out/<look>-<voice>.mp4, plus told/<story>/made.json with the
length and the captions, which week.js reads through told/post.js.
"""
import hashlib, json, os, subprocess, sys, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
V = os.path.join(HERE, 'voices')
PY = os.path.join(V, 'venv', 'bin', 'python')
BASE = 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/'
FILES = {'kokoro.onnx': ('kokoro-v1.0.int8.onnx', '6e742170d309016e5891a994e1ce1559c702a2ccd0075e67ef7157974f6406cb'),
         'voices.bin': ('voices-v1.0.bin', 'bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d')}
MOST_MB = 15


def ready():
    os.makedirs(V, exist_ok=True)
    if not os.path.exists(PY):
        subprocess.run([sys.executable, '-m', 'venv', os.path.join(V, 'venv')], check=True)
    if subprocess.run([PY, '-c', 'import kokoro_onnx, soundfile, numpy'], capture_output=True).returncode:
        subprocess.run([PY, '-m', 'pip', 'install', '-q', 'kokoro-onnx==0.6.1', 'soundfile==0.14.0', 'numpy'], check=True)
    for name, (remote, want) in FILES.items():
        f = os.path.join(V, name)
        if not os.path.exists(f):
            print('fetching', remote, flush=True)
            urllib.request.urlretrieve(BASE + remote, f + '.part')
            os.replace(f + '.part', f)
        if hashlib.sha256(open(f, 'rb').read()).hexdigest() != want:
            os.remove(f)
            sys.exit(f"{remote} isn't the file we checked before. Don't use it.")


def main():
    story, voice, look = (sys.argv[1:] + ['bm_george', 'full'][len(sys.argv) - 2:])[:3]
    os.chdir(HERE)
    if not os.path.exists(f'{story}/story.json'):
        sys.exit(f'no told/{story}/story.json')
    ready()
    run = lambda *a: subprocess.run(a, check=True)
    run(PY, 'voice.py', story, voice)
    run(PY, 'sound.py', story, voice)
    run('node', 'captions.js', story, voice, look)
    run(sys.executable, 'cut.py', story, voice, look)
    out = f'{story}/out/{look}-{voice}.mp4'
    T = json.load(open(f'{story}/out/timing-{voice}.json'))
    mb = os.path.getsize(out) / 1e6
    json.dump({'voice': voice, 'look': look, 'seconds': T['total'], 'mb': round(mb, 1),
               'lines': [[round(l['end'] - l['start'], 2), ' '.join(l['caps'])] for l in T['lines']]},
              open(f'{story}/made.json', 'w'), indent=1, ensure_ascii=False)
    sheet = f'{story}/out/sheet.png'
    run('ffmpeg', '-loglevel', 'error', '-y', '-i', out, '-vf', 'fps=1/2,scale=216:384,tile=10x4', '-frames:v', '1', sheet)
    print(f'{out}: {T["total"]} s, {mb:.1f} MB. Now look at {sheet}')
    if mb > MOST_MB:
        print(f'CHECK: over {MOST_MB} MB. Raise "crf" in story.json (29 now unless set), or use shorter clips')


main()
