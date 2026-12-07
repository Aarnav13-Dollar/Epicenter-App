# python3 scripts/film/dd-qa.py <video.mp4> [--planned=ms,ms,…] [--out=dir] [--window=1.0]
#
# Glitch pass for Demo Day renders (PO checklist, 7 Dec 2026):
#   1. blackdetect: any black frames.
#   2. scene-change pass, select='gt(scene,0.25)': every hard change. Changes within ±0.4 s of a
#      --planned transition time are expected; every other one is a suspected pop, jump or layout shift.
#   3. freezedetect (−60 dB, 0.6 s): frames that don't change. Holds must drift, so any freeze is suspect.
#   4. duplicate/dropped frames: an exact repeat (mean |Δ| == 0) between two moving frames.
#   5. stills every 0.25 s within ±window of each flagged moment → <out>/qa-<t>.png, to look at.
# Exit code 0 always; read the report.
import os, re, subprocess, sys
import numpy as np

args = [a for a in sys.argv[1:] if not a.startswith("--")]
opt = {a.split("=")[0][2:]: a.split("=", 1)[1] for a in sys.argv[1:] if a.startswith("--") and "=" in a}
VIDEO = args[0]
PLANNED = [float(x) / 1000 for x in opt.get("planned", "").split(",") if x]
OUT = opt.get("out", os.path.join(os.path.dirname(VIDEO), "qa"))
WIN = float(opt.get("window", "1.0"))
os.makedirs(OUT, exist_ok=True)

def ff_log(vf):
    return subprocess.run(["ffmpeg", "-hide_banner", "-i", VIDEO, "-vf", vf, "-an", "-f", "null", "-"], capture_output=True, text=True).stderr

dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", VIDEO], capture_output=True, text=True).stdout)
black = re.findall(r"black_start:([\d.]+) black_end:([\d.]+)", ff_log("blackdetect=d=0.03:pix_th=0.10"))
scenes = [float(x) for x in re.findall(r"pts_time:([\d.]+)", ff_log("select='gt(scene,0.25)',showinfo"))]
fz = ff_log("freezedetect=n=-60dB:d=0.6")
freezes = list(zip(re.findall(r"freeze_start: ([\d.]+)", fz), re.findall(r"freeze_end: ([\d.]+)", fz)))
# per-frame mean |Δ| on a small greyscale copy
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", VIDEO, "-vf", "scale=240:135,format=gray", "-f", "rawvideo", "-"], capture_output=True).stdout
fr = np.frombuffer(raw, np.uint8).reshape(-1, 135 * 240).astype(np.int16)
d = np.abs(np.diff(fr, axis=0)).mean(1)
dups = [i + 1 for i in range(1, len(d) - 1) if d[i] == 0 and d[i - 1] > 0.05 and d[i + 1] > 0.05]
spikes = [i + 1 for i in range(1, len(d) - 1) if d[i] > 4 * max(d[i - 1], d[i + 1], 0.3)]

planned = lambda t: any(abs(t - p) <= 0.4 for p in PLANNED)
flags = sorted({round(t, 2) for t in scenes if not planned(t)} | {round(i / 30, 2) for i in spikes if not planned(i / 30)} | {round(i / 30, 2) for i in dups})
print(f"{VIDEO}\n{dur:.3f} s, {len(fr)} frames")
print(f"blackdetect: {black or 'none'}")
print(f"scene changes >0.25: {len(scenes)} ({sum(planned(t) for t in scenes)} at planned transitions)")
print(f"single-frame spikes: {[round(i / 30, 2) for i in spikes] or 'none'}")
print(f"duplicate frames inside motion: {[round(i / 30, 2) for i in dups] or 'none'}")
print(f"freezedetect (−60 dB, ≥0.6 s): {freezes or 'none'}")
print(f"UNPLANNED flags: {flags or 'none'}")
for t in flags:
    for k in np.arange(max(0, t - WIN), min(dur, t + WIN) + 1e-6, 0.25):
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", f"{k:.3f}", "-i", VIDEO, "-frames:v", "1", "-vf", "scale=960:540", os.path.join(OUT, f"qa-{t:07.2f}-{k:07.2f}.png")])
if flags: print(f"stills → {OUT}")
