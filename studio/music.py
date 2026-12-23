"""Original music for Then & Wow Reels, synthesised from scratch (no samples,
no library tracks), so there are no rights issues.

The style is lo-fi: electric piano, soft drums, vinyl crackle. Every Reel uses
the same four-note bell "reveal" sting, the page's sound logo, and the music
follows the on-screen beats: ticks on a countdown, a tape-stop on a twist,
muffled sound for a myth, a stamp and clear sound for the fact.

Usage: python3 music.py <kind> <out.wav> <seed> <cue,cue,...> <total>
  kind: guess | sametime | myth
"""
import sys, wave
import numpy as np

SR = 48000


def secs(d):
    return np.arange(int(round(d * SR))) / SR


def hz(m):
    return 440.0 * 2 ** ((m - 69) / 12)


def ffilt(x, lo=None, hi=None, order=2, pad=0.5):
    """Static high-pass (lo) / low-pass (hi) filter done in the frequency domain."""
    n0 = len(x)
    x = np.concatenate([x, np.zeros(int(pad * SR))])
    X = np.fft.rfft(x)
    f = np.fft.rfftfreq(len(x), 1 / SR)
    H = np.ones_like(f)
    if hi:
        H /= np.sqrt(1 + (f / hi) ** (2 * order))
    if lo:
        H /= np.sqrt(1 + (lo / np.maximum(f, 1e-3)) ** (2 * order))
    return np.fft.irfft(X * H, len(x))[:n0]


def fftconv(x, h):
    n = len(x) + len(h) - 1
    N = 1 << (n - 1).bit_length()
    return np.fft.irfft(np.fft.rfft(x, N) * np.fft.rfft(h, N), N)[: len(x)]


class Mix:
    def __init__(self, total, rng):
        self.n = int(round(total * SR))
        self.rng = rng
        self.bus = {k: np.zeros((2, self.n)) for k in ('music', 'drums', 'fx', 'verb')}

    def add(self, sig, start, bus='music', gain=1.0, pan=0.0, send=0.0):
        i = int(round(start * SR))
        if i >= self.n or len(sig) == 0:
            return
        j = min(self.n, i + len(sig))
        s = sig[: j - i] * gain
        a = (pan + 1) * np.pi / 4
        self.bus[bus][0, i:j] += s * np.cos(a)
        self.bus[bus][1, i:j] += s * np.sin(a)
        if send:
            self.bus['verb'][0, i:j] += s * send
            self.bus['verb'][1, i:j] += s * send


# ---------------- instruments ----------------
def ep(m, dur, vel, rng):
    """Electric piano: two-operator FM with a short metallic 'tine' at the start."""
    f = hz(m)
    t = secs(dur + 1.0)
    idx = 1.8 * vel * np.exp(-t / 0.22) + 0.35
    car = np.sin(2 * np.pi * f * t + idx * np.sin(2 * np.pi * f * t))
    tine = np.sin(2 * np.pi * f * 14.0 * t) * np.exp(-t / 0.01) * 0.12
    amp = (1 - np.exp(-t / 0.003)) * np.exp(-t / 1.4)
    rel = np.where(t > dur, np.exp(-(t - dur) / 0.2), 1.0)
    trem = 1 + 0.06 * np.sin(2 * np.pi * 4.2 * t + rng.uniform(0, 6))
    return (car * amp + tine * vel) * rel * trem * vel


def bass(m, dur, vel):
    f = hz(m)
    t = secs(dur + 0.12)
    s = np.sin(2 * np.pi * f * t) + 0.22 * np.sin(4 * np.pi * f * t) + 0.08 * np.sin(6 * np.pi * f * t)
    amp = (1 - np.exp(-t / 0.006)) * np.exp(-t / 1.2)
    rel = np.where(t > dur, np.exp(-(t - dur) / 0.035), 1.0)
    return np.tanh(1.4 * s * amp * rel) * vel


def kick(vel, rng):
    t = secs(0.5)
    f = 46 + 75 * np.exp(-t / 0.035)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.26)
    click = ffilt(rng.standard_normal(len(t)), hi=4000) * np.exp(-t / 0.003) * 0.25
    return np.tanh((s + click) * 1.5) * vel


def snare(vel, rng):
    t = secs(0.35)
    n = ffilt(rng.standard_normal(len(t)), lo=800, hi=4500) * np.exp(-t / 0.07)
    tone = np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.045)
    return (n * 0.55 + tone * 0.45) * vel


def hat(vel, rng, open_=False):
    t = secs(0.28 if open_ else 0.09)
    n = ffilt(rng.standard_normal(len(t)), lo=6500, hi=13000)
    return n * np.exp(-t / (0.1 if open_ else 0.016)) * vel


def bell(m, dur, vel):
    f = hz(m)
    t = secs(dur)
    idx = 2.6 * np.exp(-t / 0.35)
    s = np.sin(2 * np.pi * f * t + idx * np.sin(2 * np.pi * f * 3.5 * t))
    s += 0.25 * np.sin(2 * np.pi * f * 2.0 * t) * np.exp(-t / 0.25)
    amp = (1 - np.exp(-t / 0.002)) * np.exp(-t / 0.7)
    return s * amp * vel


def tick(freq, vel):
    t = secs(0.09)
    s = np.sin(2 * np.pi * freq * t) + 0.45 * np.sin(2 * np.pi * freq * 1.51 * t)
    return s * np.exp(-t / 0.016) * vel


def boom(vel):
    t = secs(1.4)
    f = 38 + 30 * np.exp(-t / 0.08)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.55) * (1 - np.exp(-t / 0.004)) * vel


def riser(dur, rng):
    n = int(dur * SR)
    x = rng.standard_normal(n)
    fc = np.geomspace(250, 9000, n)
    a = np.exp(-2 * np.pi * fc / SR)
    y = np.empty(n)
    p = 0.0
    for i in range(n):
        p = (1 - a[i]) * x[i] + a[i] * p
        y[i] = p
    return y * np.linspace(0, 1, n) ** 2.2


def bwomp(vel):
    t = secs(0.5)
    f = 170 * np.exp(-t / 0.5) + 60
    s = np.sin(2 * np.pi * np.cumsum(f) / SR)
    s = np.tanh(2.2 * s) * np.exp(-t / 0.22) * (1 - np.exp(-t / 0.01))
    return ffilt(s, hi=900) * vel


def stamp(vel, rng):
    t = secs(0.4)
    f = 42 + 65 * np.exp(-t / 0.025)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.1)
    slap = ffilt(rng.standard_normal(len(t)), lo=500, hi=6000) * np.exp(-t / 0.022) * 0.9
    return np.tanh((s + slap) * 1.6) * vel


def pad(notes, dur, vel, rng):
    t = secs(dur)
    s = np.zeros_like(t)
    for m in notes:
        for det in (-0.08, 0.08):
            f = hz(m + det)
            for h in range(1, 16):
                if f * h > 7000:
                    break
                s += np.sin(2 * np.pi * f * h * t + rng.uniform(0, 6.3)) / h
    s = ffilt(s, hi=1400)
    amp = np.minimum(1, t / 0.5) * np.clip((dur - t) / 0.12, 0, 1)
    return s * amp * vel / (2 * len(notes))


def crackle(dur, rng, density=14):
    n = int(dur * SR)
    x = np.zeros(n)
    k = rng.poisson(density * dur)
    x[rng.integers(0, n, k)] = rng.uniform(-1, 1, k) * rng.uniform(0.15, 1, k) ** 2
    x = ffilt(x, lo=1200, hi=9000) * 3
    hiss = ffilt(rng.standard_normal(n), lo=2500, hi=11000) * 0.012
    return x + hiss


# ---------------- harmony ----------------
QUAL = {'maj7': [4, 7, 11], 'maj9': [4, 7, 11, 14], 'm7': [3, 7, 10], 'm9': [3, 7, 10, 14],
        'dom9': [4, 10, 14], '7sus': [5, 7, 10], 'add9': [4, 7, 14]}
PROGS = [
    [(5, 'maj7'), (4, 'm7'), (2, 'm9'), (0, 'maj9')],
    [(2, 'm9'), (7, 'dom9'), (0, 'maj9'), (9, 'm7')],
    [(0, 'maj9'), (9, 'm9'), (2, 'm7'), (7, '7sus')],
    [(9, 'm9'), (5, 'maj7'), (0, 'add9'), (7, 'dom9')],
]


def voicing(root, qual):
    notes = []
    for iv in QUAL[qual]:
        m = root + iv
        while m < 53:
            m += 12
        while m >= 72:
            m -= 12
        notes.append(m)
    return sorted(notes)


def sting(mx, at, tonic, rng, notes=(7, 12, 16, 19), gain=0.5):
    """The Then & Wow sound logo: four quick rising bell notes."""
    for k, d in enumerate(notes):
        last = k == len(notes) - 1
        mx.add(bell(tonic + 12 + d, 2.2 if last else 0.9, 0.55 if last else 0.4),
               at + k * 0.085, 'fx', gain, pan=(-0.3 + 0.2 * k), send=0.45)


def groove(mx, t0, t1, bpm, tonic, prog, rng, kick_on=True, density=1.0, swing=0.12):
    beat = 60 / bpm
    bar = 4 * beat
    nbars = int(np.ceil((t1 - t0) / bar)) + 1
    for b in range(nbars):
        bt = t0 + b * bar
        if bt >= t1:
            break
        deg, qual = prog[b % len(prog)]
        root = tonic + deg
        chord = voicing(root, qual)
        # electric piano: strummed on beat 1, a softer push on the 'and' of 3
        for k, m in enumerate(chord):
            mx.add(ep(m, beat * 2.4, 0.42, rng), bt + k * 0.012 + rng.uniform(0, 0.006), 'music', 0.5, pan=-0.25 + 0.17 * k, send=0.25)
        for k, m in enumerate(chord[1:]):
            mx.add(ep(m + 0, beat * 1.0, 0.28, rng), bt + 2.5 * beat + k * 0.01, 'music', 0.4, pan=0.2, send=0.25)
        # bass: root, then a fifth or octave pickup
        bm = 36 + ((root - 36) % 12)
        mx.add(bass(bm, beat * 1.6, 0.55), bt, 'music', 0.9)
        mx.add(bass(bm + (7 if b % 2 == 0 else 12), beat * 0.7, 0.42), bt + 2.5 * beat, 'music', 0.9)
        # drums
        for s16 in range(16):
            st = bt + s16 * beat / 4 + (swing * beat / 2 if s16 % 4 == 2 else 0)
            if st >= t1:
                break
            if kick_on and s16 in (0, 10) or (kick_on and s16 == 7 and b % 2 == 1):
                mx.add(kick(0.85 if s16 == 0 else 0.6, rng), st, 'drums', 0.9)
            if kick_on and s16 in (4, 12):
                mx.add(snare(0.5, rng), st, 'drums', 0.6, pan=0.05, send=0.07)
            if s16 % 2 == 0:
                v = (0.32 if s16 % 4 == 0 else 0.22) * density * rng.uniform(0.8, 1.1)
                mx.add(hat(v, rng, open_=(s16 == 14 and b % 2 == 1)), st, 'drums', 0.8, pan=0.3)
    return [t0 + i * beat for i in range(int((t1 - t0) / beat) + 1)]


def duck(mx, times, depth=0.28):
    t = np.arange(mx.n) / SR
    g = np.ones(mx.n)
    for tk in times:
        m = t >= tk
        g[m] *= 1 - depth * np.exp(-(t[m] - tk) / 0.14)
    mx.bus['music'] *= g


def tape_stop(x, a, b):
    """Slow the audio between a and b to a halt, like a record player switched off."""
    i, j = int(a * SR), int(b * SR)
    n = j - i
    rate = np.linspace(1, 0, n) ** 1.6
    pos = i + np.cumsum(rate)
    for ch in range(2):
        seg = np.interp(pos, np.arange(x.shape[1]), x[ch])
        x[ch, i:j] = seg * np.linspace(1, 0.2, n)
    x[:, j:] = 0
    return x


def master(mx, total, fade_out=0.7):
    # reverb from the send bus
    nir = int(1.6 * SR)
    t = np.arange(nir) / SR
    for ch in range(2):
        ir = mx.rng.standard_normal(nir) * np.exp(-t * 6.9 / 1.5)
        ir = ffilt(ir, hi=4500)
        ir /= np.sqrt(np.sum(ir ** 2))
        mx.bus['fx'][ch] += fftconv(mx.bus['verb'][ch], ir) * 0.5
    out = mx.bus['music'] + mx.bus['drums'] + mx.bus['fx']
    for ch in range(2):
        out[ch] = ffilt(out[ch], lo=28, hi=9500)  # warm, slightly lo-fi top end
    out = np.tanh(out / (np.max(np.abs(out)) + 1e-9) * 1.3) / np.tanh(1.3)
    tt = np.arange(mx.n) / SR
    env = np.clip(tt / 0.03, 0, 1) * np.clip((total - tt) / fade_out, 0, 1)
    return out * env * 0.89


def write(path, x):
    pcm = (np.clip(x, -1, 1) * 32767).astype('<i2').T.copy()
    with wave.open(path, 'wb') as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())


# ---------------- one function per Reel format ----------------
def compose(kind, cues, total, seed):
    rng = np.random.default_rng(seed)
    mx = Mix(total, rng)
    tonic = 60 + int(rng.choice([-7, -5, -4, -2, 0, 2, 3, 5]))  # key centre for this Reel
    prog = PROGS[int(rng.integers(len(PROGS)))]
    bpm = float(rng.choice([82, 86, 88, 90]))
    mx.add(crackle(total, rng), 0, 'fx', 0.5)

    if kind == 'guess':
        # cues: [countdown start, reveal]
        c0, rev = cues
        minor = tonic - 3
        mx.add(pad(voicing(minor, 'm9'), rev - 0.08, 0.5, rng), 0, 'music', 0.9, send=0.3)
        beat = 60 / bpm
        k = 0
        while k * beat / 2 < rev - 0.1:  # pulsing bass under the question
            mx.add(bass(36 + ((minor - 36) % 12), beat / 2 * 0.8, 0.35), k * beat / 2, 'music', 0.8)
            if k * beat / 2 < c0:
                mx.add(tick(2300, 0.12), k * beat / 2, 'fx', 0.6, pan=0.35 if k % 2 else -0.35)
            k += 1
        for i in range(3):  # the 3, 2, 1 countdown
            mx.add(tick(1250 + 230 * i, 0.75), c0 + i * (rev - c0) / 3, 'fx', 0.9, send=0.2)
        mx.add(riser(rev - c0, rng), c0, 'fx', 0.22)
        mx.add(boom(0.9), rev, 'fx', 0.8)
        sting(mx, rev, tonic, rng)
        kicks = groove(mx, rev, total, bpm, tonic, prog, rng)
        duck(mx, [t for t in kicks if t >= rev])
        return master(mx, total)

    if kind == 'sametime':
        # cues: [first twist ("same date"), second twist ("not the same day"), explanation]
        a, b, c = cues
        groove(mx, 0, b, bpm, tonic, prog, rng, kick_on=False, density=0.7)
        for k in range(2):  # 'ding ding': two matching notes for "same date"
            mx.add(bell(tonic + 24 + 7, 1.2, 0.5), a + k * 0.16, 'fx', 0.55, pan=-0.3 + 0.6 * k, send=0.4)
        x = mx.bus['music'] + mx.bus['drums']
        tape_stop(x, b - 0.4, b)
        mx.bus['music'][:] = x
        mx.bus['drums'][:] = 0
        mx.bus['verb'][:, int((b - 0.4) * SR):int(b * SR)] = 0
        beat = 60 / bpm
        # suspense: a low held note and a clock
        mx.add(bass(36 + ((tonic - 2 - 36) % 12), c - b - 0.1, 0.4), b + 0.05, 'music', 0.7)
        k = 0
        while b + 0.15 + k * 0.42 < c - 0.1:
            mx.add(tick(1900 if k % 2 == 0 else 1500, 0.35), b + 0.15 + k * 0.42, 'fx', 0.7, pan=0.3 if k % 2 else -0.3)
            k += 1
        mx.add(boom(0.9), c, 'fx', 0.8)
        sting(mx, c, tonic, rng)
        kicks = groove(mx, c, total, bpm, tonic, prog, rng)
        duck(mx, [t for t in kicks if t >= c])
        return master(mx, total)

    if kind == 'myth':
        # cues: myth, fact, myth, fact, ... start times
        kicks = groove(mx, 0, total, bpm, tonic, prog, rng)
        duck(mx, kicks)
        # muffle the music during each myth, open it up for each fact
        clear = mx.bus['music'] + mx.bus['drums']
        muff = np.stack([ffilt(clear[0], hi=650, order=3), ffilt(clear[1], hi=650, order=3)]) * 1.15
        t = np.arange(mx.n) / SR
        w = np.zeros(mx.n)  # 1 = muffled
        bounds = list(cues) + [total]
        for i in range(0, len(cues), 2):
            s, e = bounds[i], bounds[i + 1]
            w += np.clip((t - s) / 0.05, 0, 1) * np.clip((e - t) / 0.04, 0, 1)
        mx.bus['music'][:] = clear * (1 - w) + muff * w
        mx.bus['drums'][:] = 0
        v = mx.bus['verb']
        vm = np.stack([ffilt(v[0], hi=650, order=3), ffilt(v[1], hi=650, order=3)])
        mx.bus['verb'][:] = v * (1 - w) + vm * w
        finals = [(7, 12, 16), (7, 12, 19), (7, 12, 16, 24)]
        for i, cue in enumerate(cues):
            if i % 2 == 0:
                mx.add(bwomp(0.8), cue, 'fx', 0.7)
            else:
                mx.add(stamp(0.9, rng), cue, 'fx', 0.8, send=0.15)
                sting(mx, cue + 0.03, tonic, rng, notes=finals[min(i // 2, 2)], gain=0.42)
        return master(mx, total)

    raise SystemExit('unknown kind ' + kind)


if __name__ == '__main__':
    kind, out, seed = sys.argv[1], sys.argv[2], int(sys.argv[3])
    cues = [float(c) for c in sys.argv[4].split(',')]
    total = float(sys.argv[5])
    write(out, compose(kind, cues, total, seed))
    print('wrote', out)
