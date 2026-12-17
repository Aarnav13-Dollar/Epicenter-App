# python3 scripts/film/dd-section.py
#
# Demo Day product section (09–15) as one file: film-out/demo-day/Demo Day - Product Section.mp4,
# copied to the outer project folder. Picture: `pnpm film:render dd-product-section --out=film-out/demo-day
# --no-alpha` (one continuous take, scenes overlapping by section.overlap). Sound: the takes exactly as
# delivered (decoded, edge silence trimmed, nothing else), placed at section start + voIn; the music bed
# (if a music.* exists next to the takes) at −18 dB under the section; the light taps from sfx-extra.json.
# Never overwrites an existing video: refuses if the output exists.
import glob, json, os, shutil, subprocess, sys, wave
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
# Films, voice takes and music live in the company OS since the Dec 2026 move.
OUTER = os.path.abspath(os.path.join(ROOT, "..", "os", "assets", "films"))
DD = os.path.join(ROOT, "film-out/demo-day")
SR, FPS = 48000, 30
NAME = "Demo Day - Product Section.mp4"
FINAL, DEST = os.path.join(DD, NAME), os.path.join(OUTER, NAME)
sys.path.insert(0, os.path.dirname(__file__))
import sfx

T = json.load(open(os.path.join(DD, "vo-timings.json"))); SC = T["scenes"]; SEC = T["section"]
PIC = os.path.join(DD, f"{SEC['id']}.mp4")
for p in (FINAL, DEST):
    if os.path.exists(p) and "--replace" not in sys.argv: sys.exit(f"{p} exists: not overwriting (pass --replace for a file this script made)")
LEN = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", PIC], capture_output=True, text=True, check=True).stdout)
N = int(round(LEN * SR))

def decode(path, start=0.0, end=None):
    a = ["ffmpeg", "-v", "error", "-ss", f"{start}", *(["-to", f"{end}"] if end else []), "-i", path, "-vn", "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"]
    return np.frombuffer(subprocess.run(a, capture_output=True, check=True).stdout, dtype="<f4").reshape(-1, 2).T.copy()
def place(bus, s, at):
    i = int(round(at * SR)); j = min(bus.shape[1], i + s.shape[1])
    if j > i: bus[:, i:j] += s[:, : j - i]

voice, music, fx = np.zeros((2, N)), np.zeros((2, N)), np.zeros((2, N)); notes, gaps = [], []
prev_end = None
for sid in SEC["ids"]:
    v = SC[sid]["vo"]; at = SEC["starts"][sid] / 1000
    place(voice, decode(os.path.join(OUTER, v["file"]), v["trimIn"] / 1000, v["trimOut"] / 1000), at + v["in"] / 1000)
    first, last = at + v["words"][0]["start"] / 1000, at + v["words"][-1]["end"] / 1000
    if prev_end is not None: gaps.append((sid, round(first - prev_end, 2)))
    prev_end = last
mfile = next(iter(sorted(f for d in ("VO updated", "VO Demo Day", "Demo Day VO") for f in glob.glob(os.path.join(OUTER, d, "music.*")))), None)
if mfile:
    m = decode(mfile)[:, :N]; music[:, : m.shape[1]] = m * 10 ** (-18 / 20)
    k = int(1.5 * SR); music[:, -k:] *= np.linspace(1, 0, k)  # resolves at the section's end
else: notes.append("No music.* next to the takes: voice and SFX only.")
extra = os.path.join(DD, "sfx-extra.json")
if os.path.exists(extra):
    for sid, ms, kind, db, what in json.load(open(extra)):
        if sid in SEC["starts"]:
            s = sfx.GEN[kind](); s = s / np.max(np.abs(s)) * 10 ** (db / 20); place(fx, s, round((SEC["starts"][sid] + ms) / 1000 * FPS) / FPS)
mix = voice + music + fx
peak = 20 * np.log10(np.max(np.abs(mix)) + 1e-12)
wav = os.path.join(DD, "work-section-mix.wav")
pcm = (np.clip(mix.T, -1, 1) * (2 ** 23 - 1)).astype("<i4").tobytes()
with wave.open(wav, "wb") as w:
    w.setnchannels(2); w.setsampwidth(3); w.setframerate(SR); w.writeframes(b"".join(pcm[k:k + 3] for k in range(0, len(pcm), 4)))
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", PIC, "-i", wav, "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p",
                "-r", str(FPS), "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-c:a", "aac", "-b:a", "256k", "-ar", str(SR), "-movflags", "+faststart", "-shortest", FINAL], check=True)
os.remove(wav)
shutil.copyfile(FINAL, DEST)
print(f"{FINAL}\n→ {DEST}\n{LEN:.3f} s, peak {peak:.1f} dBFS\nsilence between takes (last word → next first word): {gaps}")
for n in notes: print("NOTE:", n)
