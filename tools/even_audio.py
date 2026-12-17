"""Even out the volume of the clips in audio/ without re-encoding them.

Each MP3 frame stores its loudness as a "global gain" number; one step is 1.5 dB.
This changes only that number, by the same amount through a whole clip, so the
recording itself is untouched. Needs ffmpeg and numpy. Safe to run again: clips
already at the target stay as they are.

  python tools/even_audio.py            show what would change
  python tools/even_audio.py --write    change the files
  python tools/even_audio.py --test     check the frame editing on one clip

Family recordings in audio/parent/ are never touched.
"""
import concurrent.futures as cf, glob, math, os, subprocess, sys
import numpy as np

TARGET = -20.0   # dBFS, loudness of the spoken part only
CEILING = -1.5   # dBTP, so phones never distort
STEP = 20 * math.log10(2 ** 0.25)
RATES = {3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000]}
KBPS = {True: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
        False: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]}


def frames(b):
    """Yield (offset of frame, offset of side info, mpeg1, channels) for each Layer III frame."""
    i = 0
    if b[:3] == b"ID3":
        i = 10 + (b[6] << 21 | b[7] << 14 | b[8] << 7 | b[9])
    while i + 4 <= len(b):
        ver, layer, crc = b[i + 1] >> 3 & 3, b[i + 1] >> 1 & 3, not b[i + 1] & 1
        rate, sr = b[i + 2] >> 4, b[i + 2] >> 2 & 3
        if b[i] != 255 or b[i + 1] >> 5 != 7 or ver == 1 or layer != 1 or rate in (0, 15) or sr == 3:
            i += 1
            continue
        m1 = ver == 3
        size = (144 if m1 else 72) * KBPS[m1][rate] * 1000 // RATES[ver][sr] + (b[i + 2] >> 1 & 1)
        if i + size > len(b):
            return
        if crc:
            raise ValueError("frame has a checksum")
        yield i, i + 4, m1, 1 if b[i + 3] >> 6 == 3 else 2
        i += size


def gain_bits(b):
    """Bit position of every 8-bit global gain that has sound behind it."""
    for _, side, m1, ch in frames(b):
        if m1:
            first, part, grans = 9 + (5 if ch == 1 else 3) + 4 * ch, 59, 2
        else:
            first, part, grans = 8 + (1 if ch == 1 else 2), 63, 1
        for k in range(grans * ch):
            p = side * 8 + first + k * part
            if int.from_bytes(b[p >> 3:(p >> 3) + 3], "big") >> 12 - (p & 7) & 4095:   # 0 = no sound stored, gain is junk
                yield p + 21


def shift(b, steps):
    """The same MP3 with every global gain moved by `steps`."""
    out = bytearray(b)
    for p in gain_bits(b):
        q, r = p >> 3, p & 7
        v = (out[q] << 8 | out[q + 1]) >> (8 - r) & 255
        n = v + steps
        if not 0 <= n <= 255:
            raise ValueError("gain out of range")
        w = (out[q] << 8 | out[q + 1]) & ~(255 << (8 - r)) | n << (8 - r)
        out[q], out[q + 1] = w >> 8, w & 255
    return bytes(out)


def decode(b, rate=44100):
    p = subprocess.run(["ffmpeg", "-v", "error", "-i", "-", "-af", f"aresample={rate}:resampler=swr:filter_size=64",
                        "-f", "f32le", "-"], input=b, capture_output=True)
    if p.stderr or not p.stdout:
        raise ValueError(p.stderr.decode("utf8", "ignore")[:200] or "no sound")
    return np.frombuffer(p.stdout, "<f4")


def measure(b):
    """(loudness of the spoken part, true peak), both in dB."""
    x = decode(b)
    n = 2048
    e = np.array([np.mean(x[i:i + n] ** 2) for i in range(0, max(1, len(x) - n), n // 2)])
    loud = e[e > e.max() * 10 ** -2.5]   # within 25 dB of the loudest moment, so pauses do not count
    db = lambda v: 10 * math.log10(v + 1e-12)
    return db(loud.mean()), db(float(np.abs(decode(b, 176400)).max()) ** 2)


def plan(path):
    b = open(path, "rb").read()
    loud, peak = measure(b)
    return path, loud, peak, min(round((TARGET - loud) / STEP), math.floor((CEILING - peak) / STEP))


def apply(job):
    path, loud, peak, steps = job
    if steps:
        b = open(path, "rb").read()
        new = shift(b, steps)
        assert len(new) == len(b) and shift(new, -steps) == b, path
        l2, p2 = measure(new)
        while p2 > CEILING + 0.05:   # a hot recording can peak higher once it stops clipping
            steps -= 1
            new = shift(b, steps)
            l2, p2 = measure(new)
        open(path, "wb").write(new)
        return path, l2, p2, steps
    return job


def report(title, rows):
    for name, k in (("loudness", 1), ("peak", 2)):
        q = np.percentile([r[k] for r in rows], [0, 5, 50, 95, 100])
        print(f"{title} {name:8} min {q[0]:6.1f}  5% {q[1]:6.1f}  middle {q[2]:6.1f}  95% {q[3]:6.1f}  max {q[4]:6.1f}")


if __name__ == "__main__":
    os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
    files = sorted(glob.glob("audio/*.mp3"))
    if "--test" in sys.argv:
        b = open(files[0], "rb").read()
        down = shift(b, -4)
        assert shift(down, 4) == b
        assert abs(measure(b)[0] - measure(down)[0] - 4 * STEP) < 0.1
        sys.exit(print("ok  gain moves by exact steps and can be undone"))
    with cf.ThreadPoolExecutor(8) as ex:
        jobs = list(ex.map(plan, files))
        report("before", jobs)
        print("clips to change:", sum(1 for j in jobs if j[3]), "of", len(jobs))
        if "--write" in sys.argv:
            done = list(ex.map(apply, jobs))
            report("after ", done)
            print("still quiet (held back by a peak):", [os.path.basename(d[0]) for d in done if d[1] < TARGET - 3])
