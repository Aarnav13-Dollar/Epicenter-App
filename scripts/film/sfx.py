# python3 scripts/film/sfx.py ["../Epicenter Launch Video.mov"]
#
# Minimal SFX stem for the launch film, synthesised from scratch (numpy only: no samples, no
# downloads). Every cue sits on a frame of the edit (30 fps), placed from the scenes' own beat
# constants (apps/web/components/film/scenes/*/scene.tsx) and where 00-film sits in the edit.
# Writes film-out/sfx/epicenter-sfx-stem.wav (48 kHz, 24-bit stereo, exactly the video's length),
# film-out/sfx/cue-sheet.md and, if the edit is given, film-out/preview-with-sfx.mp4 (the edit's own
# mix untouched, the stem added on top). The edit itself is only read.
import os, subprocess, sys, wave
import numpy as np

SR, FPS = 48000, 30
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
OUT = os.path.join(ROOT, "film-out/sfx")
EDIT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "../Epicenter Launch Video.mov")
LENGTH = 73.9  # s, the edit's duration (ffprobe); re-read below when the edit is present
rng = np.random.default_rng(7)  # deterministic

# ---------- where things are in the edit ----------
FILM = 15.4  # 00-film starts here in the edit (measured: frame correlation, 0.81–0.91 match)
END_CARD = 70.067  # the end card's first frame in the edit (measured)
# 00-film scene starts (s): each scene's DURATION minus the 250 ms hand-off overlap
DUR = [4.0, 5.6, 4.8, 4.7, 4.7, 4.9, 4.4, 5.2, 5.0, 4.6, 4.6]
START = np.concatenate([[0], np.cumsum(np.array(DUR) - 0.25)])[:11]
def sc(n, ms): return FILM + START[n - 1] + ms / 1000  # scene n (1-based), beat ms → edit seconds

# (time s, sound, level dBFS peak, what happens on screen)
CUES = [
    (15.03, "whoosh", -27, "Yellow ripple wipe opens into the product"),
    (sc(1, 1870), "pop", -32, "Dashboard widgets land (Today / Awaiting / Overdue)"),
    (sc(1, 2750), "pop", -30, "Overdue count pops"),
    (sc(2, 950), "click", -24, "Tap: Record meeting"),
    (sc(2, 2500), "click", -25, "Tap: Stop and summarise"),
    (sc(2, 2700), "shimmer", -31, "Waveform melts into the draft text"),
    (sc(2, 4130), "click", -25, "Tap: Share update"),
    (sc(2, 4700), "pop", -29, "Note saved, AI-assisted badge lands"),
    (sc(3, 1900), "whoosh", -30, "Scores slide aside, 'Who you are' comes in"),
    (sc(4, 900), "click", -25, "Tap: Find my best matches"),
    (sc(4, 1350), "pop", -30, "Match cards land"),
    (sc(5, 2150), "click", -27, "Tab switch to Costs"),
    (sc(6, 1950), "click", -24, "Tap: Add to my plan"),
    (sc(6, 2080), "pop", -28, "Toast lands"),
    (sc(6, 2550), "whoosh", -31, "Item flies into the roadmap"),
    (sc(6, 3400), "pop", -29, "Item lands in Profile Builder"),
    (sc(6, 3650), "tick", -30, "Check tick draws"),
    (sc(7, 2050), "pop", -28, "Cards lock together"),
    (sc(8, 1200), "whoosh", -30, "Camera pushes in on Aarnav"),
    (sc(8, 2950), "click", -24, "Tap: Request mentoring"),
    (sc(8, 3080), "pop", -30, "Dialog lands"),
    (sc(8, 3800), "click", -26, "Tap: Send to counsellor"),
    (sc(9, 2050), "click", -24, "Tap: Review and approve 3"),
    (sc(9, 2180), "pop", -30, "Confirm dialog lands"),
    (sc(9, 2950), "click", -24, "Tap: Approve and add"),
    (sc(9, 3150), "tick", -30, "Tasks land on his roadmap"),
    (sc(10, 1500), "whoosh", -31, "Parent-view layers assemble"),
    (sc(11, 1350), "click", -25, "Tap: archive entry"),
    (sc(11, 1500), "pop", -30, "Entry opens"),
    (sc(11, 2250), "whoosh", -33, "Graduate Brief pages fan out"),
    (64.17, "whoosh", -27, "Yellow wipe back to the founder"),
    (END_CARD + 0.0, "whoosh", -33, "End card: rings close in"),
    (END_CARD + 0.95, "hit", -18, "Logo resolves (the mark settles)"),
]

# ---------- synthesis ----------
def env(n, a, d):  # attack (samples), exponential decay time constant (samples)
    x = np.arange(n); e = 1 - np.exp(-x / max(a, 1)); return e * np.exp(-x / d)

def band(noise, lo, hi):  # FFT band-pass
    f = np.fft.rfft(noise); fr = np.fft.rfftfreq(len(noise), 1 / SR)
    m = np.clip((fr - lo * 0.8) / (lo * 0.4 + 1), 0, 1) * np.clip((hi * 1.25 - fr) / (hi * 0.5 + 1), 0, 1)
    return np.fft.irfft(f * m, len(noise))

def click():
    n = int(0.045 * SR); t = np.arange(n) / SR
    body = np.sin(2 * np.pi * 1850 * t) * env(n, 0.0004 * SR, 0.006 * SR)
    tap = band(rng.standard_normal(n), 2500, 7000) * env(n, 0.0002 * SR, 0.0025 * SR)
    thump = np.sin(2 * np.pi * 180 * t) * env(n, 0.001 * SR, 0.01 * SR) * 0.5
    s = body * 0.6 + tap * 0.5 + thump; return np.stack([s, s])

def pop():
    n = int(0.16 * SR); t = np.arange(n) / SR
    f = 300 + 320 * np.exp(-t / 0.018)  # quick, gentle downward pitch
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.003 * SR, 0.035 * SR)
    s += 0.25 * np.sin(2 * np.pi * 2 * np.cumsum(f) / SR) * env(n, 0.002 * SR, 0.015 * SR)
    return np.stack([s, s])

def tick():
    n = int(0.03 * SR); t = np.arange(n) / SR
    s = np.sin(2 * np.pi * 3400 * t) * env(n, 0.0003 * SR, 0.004 * SR) + 0.3 * band(rng.standard_normal(n), 4000, 9000) * env(n, 0.0002 * SR, 0.0015 * SR)
    return np.stack([s, s])

def whoosh(dur=0.5):
    n = int(dur * SR); x = np.linspace(0, 1, n)
    shape = np.sin(np.pi * x) ** 2 * (1 - 0.35 * x)  # swells, then releases
    out = np.zeros(n)
    # air bands that open one after another: the "filter sweep" of a soft whoosh
    for k, (lo, hi) in enumerate([(250, 700), (600, 1500), (1300, 3200), (2800, 6000)]):
        c = 0.3 + 0.15 * k; w = np.exp(-((x - c) / 0.22) ** 2)
        out += band(rng.standard_normal(n), lo, hi) * w * (1.0 - 0.18 * k)
    s = out * shape
    pan = 0.5 + 0.18 * (x - 0.5)  # a slight left→right drift
    return np.stack([s * np.sqrt(1 - pan), s * np.sqrt(pan)])

def shimmer():
    n = int(0.9 * SR); t = np.arange(n) / SR; x = t / t[-1]
    L = np.zeros(n); R = np.zeros(n)
    for k, f in enumerate([2093, 2637, 3136, 3951, 4699, 5274]):  # C-major partials, high and airy
        on = 0.06 * k; e = np.clip((x - on) / 0.12, 0, 1) * np.exp(-np.clip(x - on, 0, None) / 0.35)
        ph = rng.uniform(0, 2 * np.pi); trem = 1 + 0.25 * np.sin(2 * np.pi * (5 + k) * t + ph)
        s = np.sin(2 * np.pi * f * t + ph) * e * trem / (1 + 0.15 * k)
        p = 0.3 + 0.4 * (k % 2); L += s * np.sqrt(1 - p); R += s * np.sqrt(p)
    air = band(rng.standard_normal(n), 6000, 12000) * np.sin(np.pi * np.clip(x / 0.7, 0, 1)) * 0.12
    return np.stack([L + air, R + air])

def hit():
    n = int(2.2 * SR); t = np.arange(n) / SR
    low = np.sin(2 * np.pi * 55 * t) * env(n, 0.004 * SR, 0.55 * SR)
    body = 0.45 * np.sin(2 * np.pi * 110 * t + 0.3) * env(n, 0.003 * SR, 0.3 * SR)
    fifth = 0.12 * np.sin(2 * np.pi * 165 * t) * env(n, 0.003 * SR, 0.18 * SR)
    knock = 0.25 * band(rng.standard_normal(n), 120, 900) * env(n, 0.0005 * SR, 0.012 * SR)
    s = low + body + fifth + knock
    s *= np.clip(t / 0.003, 0, 1)  # no click at the start
    return np.stack([s, s])

GEN = {"click": click, "pop": pop, "tick": tick, "whoosh": whoosh, "shimmer": shimmer, "hit": hit}
# A whoosh peaks mid-way: start it early so the swell's peak lands on the move.
LEAD = {"whoosh": 0.22, "shimmer": 0.0}

def main():
    global LENGTH
    if os.path.exists(EDIT):
        LENGTH = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", EDIT], capture_output=True, text=True).stdout.strip())
    n = int(round(LENGTH * SR))
    mix = np.zeros((2, n))
    rows = []
    for t, kind, db, what in sorted(CUES):
        frame = int(round(t * FPS)); at = frame / FPS  # snap to the edit's frame
        s = GEN[kind](); s = s / np.max(np.abs(s)) * 10 ** (db / 20)
        i = int(round((at - LEAD.get(kind, 0)) * SR))
        j = min(n, i + s.shape[1]); mix[:, max(i, 0):j] += s[:, max(0, -i):j - i]
        tc = f"{int(at // 60):02d}:{int(at % 60):02d}:{frame % FPS:02d}"
        rows.append((tc, f"{at:.3f}", what, kind, db))
    peak = 20 * np.log10(np.max(np.abs(mix)) + 1e-12)
    os.makedirs(OUT, exist_ok=True)
    pcm = (np.clip(mix.T, -1, 1) * (2 ** 23 - 1)).astype("<i4")
    b = pcm.tobytes(); b3 = b"".join(b[k:k + 3] for k in range(0, len(b), 4))  # 24-bit little-endian
    with wave.open(os.path.join(OUT, "epicenter-sfx-stem.wav"), "wb") as w:
        w.setnchannels(2); w.setsampwidth(3); w.setframerate(SR); w.writeframes(b3)
    with open(os.path.join(OUT, "cue-sheet.md"), "w") as f:
        f.write("# SFX cue sheet: Epicenter Launch Video\n\n")
        f.write(f"Stem: `epicenter-sfx-stem.wav`, 48 kHz / 24-bit stereo, {LENGTH:.3f} s (the edit's length), place at 00:00:00:00. ")
        f.write(f"Every sound is synthesised in `scripts/film/sfx.py` (no samples, nothing downloaded). Stem peak {peak:.1f} dBFS. ")
        f.write("Levels are each cue's own peak, set to sit under the music; ride the stem fader as a whole, not the cues. ")
        f.write("Timecode is HH-less `MM:SS:FF` at 30 fps; whooshes start ~0.22 s before the listed frame so their swell peaks on it.\n\n")
        f.write("| Timecode | Seconds | On screen | Sound | Level (dBFS peak) |\n|---|---|---|---|---|\n")
        for r in rows: f.write(f"| {r[0]} | {r[1]} | {r[2]} | {r[3]} | {r[4]} |\n")
        f.write("\nIf the end card is swapped for `end-card-v2`, move the logo hit to the v2 settle (1.60 s after its first frame).\n")
    print(f"stem {LENGTH:.3f}s, {len(rows)} cues, peak {peak:.1f} dBFS")
    if os.path.exists(EDIT):
        prev = os.path.join(ROOT, "film-out/preview-with-sfx.mp4")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", EDIT, "-i", os.path.join(OUT, "epicenter-sfx-stem.wav"),
                        "-filter_complex", "[1:a]volume=-3dB[s];[0:a][s]amix=inputs=2:normalize=0:duration=first[a]",
                        "-map", "0:v:0", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "320k", "-ar", "48000", "-movflags", "+faststart", prev], check=True)
        print("preview", prev)

# ---------- the final cut (scripts/film/assemble-final.py) ----------
# Cards replace picture between their in and out transitions: effects for animation the viewer no
# longer sees are dropped; each card transition gets a very soft whoosh; the logo hit moves to
# end-card-v2's settle; anything that lands on a spoken word is nudged or ducked.
CARDS = [  # (in lands, out lands) in edit seconds: apps/web/components/film/scenes/card-cuts/data.ts
    (15.6, 16.46, 18.28), (24.1, 24.6, 25.98), (31.4, 31.92, 33.02), (45.1, 45.66, 47.02), (50.5, 51.07, 53.46),
]
END_V2 = 2102 / 30  # end-card-v2's first frame in the final cut
FINAL_LEN = (2102 + 168) / 30  # end-card-v2 is 168 frames

def final_cues(words):
    cues, notes = [], []
    for t, kind, db, what in CUES:
        hidden = any(i - 0.3 <= t < o - 0.42 for s, i, o in CARDS) or t >= END_CARD - 0.01  # while a card covers the picture
        if hidden: notes.append(f"dropped: {what} ({t:.2f} s), under a card or the old end card"); continue
        cues.append([t, kind, db, what])
    for s, i, o in CARDS:
        # swell peaks mid-move and has cleared by the word the transition lands on
        cues.append([i - 0.2, "whoosh", -37, "Card transition in"]); cues.append([o - 0.2, "whoosh", -37, "Card transition out"])
    cues.append([END_V2 - 0.2, "whoosh", -34, "Burst wipe into end-card-v2"])
    cues.append([END_V2 + 1.6, "hit", -18, "Logo resolves (end-card-v2 settle)"])
    onsets = [w["at"] for w in words]
    for c in cues:  # clash check against the voice
        if c[3].startswith("Card transition") or c[3].startswith("Burst wipe"): continue  # placed on purpose
        near = min(onsets, key=lambda o: abs(o - c[0]))
        if abs(near - c[0]) < 0.09:
            if c[1] in ("click", "tick", "hit"):  # locked to picture: duck instead of moving
                c[2] -= 3; notes.append(f"ducked 3 dB: {c[3]} ({c[0]:.2f} s) sits on a spoken word at {near:.2f} s")
            else:
                nt = near + 0.12; notes.append(f"moved {c[3]} {c[0]:.2f} → {nt:.2f} s, off the word at {near:.2f} s"); c[0] = nt
    return [tuple(c) for c in cues], notes

def write(path, cues, length):
    n = int(round(length * SR)); mix = np.zeros((2, n)); rows = []
    for t, kind, db, what in sorted(cues):
        frame = int(round(t * FPS)); at = frame / FPS
        s = GEN[kind](); s = s / np.max(np.abs(s)) * 10 ** (db / 20)
        i = int(round((at - LEAD.get(kind, 0)) * SR)); j = min(n, i + s.shape[1])
        mix[:, max(i, 0):j] += s[:, max(0, -i):j - i]
        rows.append((f"{int(at // 60):02d}:{int(at % 60):02d}:{frame % FPS:02d}", f"{at:.3f}", what, kind, db))
    pcm = (np.clip(mix.T, -1, 1) * (2 ** 23 - 1)).astype("<i4"); b = pcm.tobytes()
    with wave.open(path, "wb") as w:
        w.setnchannels(2); w.setsampwidth(3); w.setframerate(SR); w.writeframes(b"".join(b[k:k + 3] for k in range(0, len(b), 4)))
    return rows, 20 * np.log10(np.max(np.abs(mix)) + 1e-12)

if __name__ == "__main__":
    if "--final" in sys.argv:
        import json
        words = json.load(open(os.path.join(ROOT, "scripts/film/data/vo-words.json")))
        cues, notes = final_cues(words)
        os.makedirs(os.path.join(ROOT, "film-out/final"), exist_ok=True)
        rows, peak = write(os.path.join(ROOT, "film-out/final/sfx-final.wav"), cues, FINAL_LEN)
        with open(os.path.join(OUT, "cue-sheet-final.md"), "w") as f:
            f.write(f"# SFX cue sheet: Epicenter-Launch-Final.mp4\n\nStem `film-out/final/sfx-final.wav`, {FINAL_LEN:.3f} s, peak {peak:.1f} dBFS, mixed under the original audio. Timecode MM:SS:FF at 30 fps.\n\n")
            f.write("| Timecode | Seconds | On screen | Sound | Level (dBFS peak) |\n|---|---|---|---|---|\n")
            for r in rows: f.write(f"| {r[0]} | {r[1]} | {r[2]} | {r[3]} | {r[4]} |\n")
            f.write("\n## Changes from the edit's stem\n\n" + "".join(f"- {x}\n" for x in notes))
        print(f"final stem {FINAL_LEN:.3f}s, {len(rows)} cues, peak {peak:.1f} dBFS"); print("\n".join(notes))
    else:
        main()
