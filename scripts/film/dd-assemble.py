# python3 scripts/film/dd-assemble.py
#
# Demo Day Pitch Video, Step 3: assemble and mix → film-out/demo-day/Demo Day Pitch Video.mp4
# (H.264 CRF 16, 30 fps, 1920×1080, AAC 48 kHz), then copy it to the outer project folder.
#
# Inputs (all read only):
#   film-out/demo-day/vo-timings.json         scene order, starts, durations, VO trims and word times
#   film-out/demo-day/dd-02-… dd-18-*.mp4     `pnpm film:render <dd ids> --out=film-out/demo-day --no-alpha`
#   ../Epicenter Launch Video.mov             scene 01: its opening sentence (0–7.6 s) and its own audio
#   ../Demo Day VO/NN.wav, music.*            the takes and the music bed, when they exist
#
# Mix rules (the brief): the voice is used exactly as delivered, only the silence at each take's edges
# trimmed (to vo-timings' trimIn/trimOut): no EQ, compression, normalisation, noise reduction,
# de-essing or gain. The music is lowered instead: full under 01, −24 dB under the text scenes, off
# for 04–07 (and 08, which holds silence), −18 dB from 09, a slight lift under 16, then down to
# silence across 18. SFX: a soft tick when the ticker lands, a light tap for each tag and each strike.
import glob, json, os, shutil, subprocess, sys, wave
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
OUTER = os.path.abspath(os.path.join(ROOT, ".."))
DD = os.path.join(ROOT, "film-out/demo-day")
WORK = os.path.join(DD, "work")
FINAL = os.path.join(DD, "Demo Day Pitch Video.mp4")
LAUNCH = os.path.join(OUTER, "Epicenter Launch Video.mov")
VO_DIR = os.path.join(OUTER, "Demo Day VO")
SR, FPS = 48000, 30
INTRO_CUT = 7.6  # s: end of the launch film's first sentence ("…who they were."), on the breath (RMS dip)
sys.path.insert(0, os.path.dirname(__file__))
import sfx  # synthesised tick / click, shared with the launch film (numpy only)

T = json.load(open(os.path.join(DD, "vo-timings.json")))
SC = T["scenes"]; IDS = list(SC)
os.makedirs(WORK, exist_ok=True)
def ff(*a): subprocess.run(["ffmpeg", "-v", "error", "-y", *a], check=True)
def probe(p, what="format=duration"): return subprocess.run(["ffprobe", "-v", "error", "-show_entries", what, "-of", "csv=p=0", p], capture_output=True, text=True, check=True).stdout.strip()

# ---------- scene 01: the launch film's intro as a centred portrait panel on #FDFDFD ----------
# Never crop-zoomed: the whole 9:16 frame, rounded (radius 48 source px), on a soft shadow, with a
# slow 4% push over the shot, clearing to white over its last 450 ms (the film's depth-drift out).
intro = os.path.join(WORK, "dd-01-intro.mp4")
d01 = SC["dd-01-intro"]["duration"] / 1000
h0, h1 = 900, 936  # panel height (px) at the start / end of the push
r = 48
alpha = f"if(gt(abs(X-W/2),W/2-{r})*gt(abs(Y-H/2),H/2-{r}),if(lte(hypot(abs(X-W/2)-(W/2-{r}),abs(Y-H/2)-(H/2-{r})),{r}),255,0),255)"
ff("-i", LAUNCH, "-f", "lavfi", "-i", f"color=c=0xFDFDFD:s=1920x1080:r={FPS}:d={d01}",
   "-f", "lavfi", "-i", f"color=c=black@0.10:s=520x930:r={FPS}:d={d01},format=rgba",
   "-filter_complex",
   f"[0:v]trim=0:{d01},setpts=PTS-STARTPTS,fps={FPS},format=yuva444p,geq=lum='lum(X,Y)':cb='cb(X,Y)':cr='cr(X,Y)':a='{alpha}',"
   f"scale=w=-2:h='{h0}+{h1 - h0}*t/{d01}':eval=frame:flags=lanczos[p];"
   f"[2:v]pad=720:1130:100:100:color=black@0,gblur=sigma=34[s];"
   f"[1:v][s]overlay=x=(W-w)/2:y=(H-h)/2+14[bg];[bg][p]overlay=x='(W-w)/2':y='(H-h)/2':eval=frame,"
   f"fade=t=out:st={d01 - 0.55:.3f}:d=0.45:color=0xFDFDFD,format=yuv420p",
   "-t", f"{d01}", "-an", "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-r", str(FPS),
   "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", intro)

# ---------- picture: every scene in order ----------
parts, problems = [intro], []
for sid in IDS[1:]:
    p = os.path.join(DD, f"{sid}.mp4")
    if not os.path.exists(p): sys.exit(f"Missing render: {p}  (pnpm film:render {sid} --out=film-out/demo-day --no-alpha)")
    got = float(probe(p)); want = SC[sid]["duration"] / 1000
    if abs(got - want) > 1.5 / FPS: problems.append(f"{sid}: {got:.3f}s rendered, timings say {want:.3f}s")
    parts.append(p)
lst = os.path.join(WORK, "concat.txt")
open(lst, "w").write("".join(f"file '{p}'\n" for p in parts))
picture = os.path.join(WORK, "picture.mp4")
ff("-f", "concat", "-safe", "0", "-i", lst, "-c", "copy", picture)
LEN = float(probe(picture)); N = int(round(LEN * SR))

# ---------- sound ----------
def decode(path, start=0.0, end=None):
    a = ["ffmpeg", "-v", "error", "-ss", f"{start}", *(["-to", f"{end}"] if end else []), "-i", path, "-vn", "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"]
    return np.frombuffer(subprocess.run(a, capture_output=True, check=True).stdout, dtype="<f4").reshape(-1, 2).T.copy()
def place(bus, s, at):
    i = int(round(at * SR)); j = min(bus.shape[1], i + s.shape[1])
    if j > i: bus[:, i:j] += s[:, : j - i]

voice = np.zeros((2, N)); music = np.zeros((2, N)); fx = np.zeros((2, N)); notes = []
# 01: the intro's own audio, untouched, cut on the breath at INTRO_CUT with a 40 ms de-click at the cut only.
a = decode(LAUNCH, 0, INTRO_CUT); k = int(0.04 * SR); a[:, -k:] *= np.linspace(1, 0, k)
place(voice, a, 0)
# 02–17: the takes, as delivered, trimmed only at their silent edges.
takes = 0
for sid in IDS:
    v = SC[sid]["vo"]
    if not v: continue
    f = os.path.join(VO_DIR, f"{SC[sid]['n']}.wav")
    if not os.path.exists(f): continue
    if v.get("trimIn") is None: notes.append(f"{sid}: take present but timings are placeholders: re-run dd-timings.mjs --real first"); continue
    place(voice, decode(f, v["trimIn"] / 1000, v["trimOut"] / 1000), (SC[sid]["start"] + v["in"]) / 1000); takes += 1
if not takes: notes.append("No VO takes in ../Demo Day VO/: rendered with scene 01's own audio and SFX only.")

# Music bed, level automation per scene (dB; None = off), 0.5 s ramps between levels.
mfile = next(iter(sorted(glob.glob(os.path.join(VO_DIR, "music.*")))), None)
if mfile:
    m = decode(mfile)[:, :N]; music[:, : m.shape[1]] = m
    LEVEL = {"01": 0, "02": -24, "03": -24, "04": None, "05": None, "06": None, "07": None, "08": None,
             "09": -18, "10": -18, "11": -18, "12": -18, "13": -18, "14": -18, "15": -18, "16": -15, "17": -18, "18": -18}
    g = np.zeros(N); tgt = np.zeros(N)
    for sid in IDS:
        s = SC[sid]; i = int(s["start"] / 1000 * SR); j = int((s["start"] + s["duration"]) / 1000 * SR)
        db = LEVEL[s["n"]]; tgt[i:j] = 0 if db is None else 10 ** (db / 20)
    s03 = SC["dd-03-turn-heard"]; i = int(s03["start"] / 1000 * SR); j = int((s03["start"] + s03["duration"]) / 1000 * SR)
    tgt[i:j] *= np.linspace(1, 0, j - i)  # 03: "music fades out"
    s18 = SC["dd-18-end-card"]; i = int(s18["start"] / 1000 * SR); tgt[i:] *= np.linspace(1, 0, N - i) ** 1.5  # resolves to silence
    ramp = int(0.5 * SR); kern = np.ones(ramp) / ramp
    g = np.convolve(tgt, kern, mode="same")
    music *= g
else: notes.append("No ../Demo Day VO/music.*: no music bed (voice and SFX only).")

# SFX from the scenes' own sync points (the same vo-timings words the scenes animate on).
def word(sid, w, nth=1, key="start"):
    seen = 0
    for x in SC[sid]["vo"]["words"]:
        if x["w"].lower().strip("'’") == w and (seen := seen + 1) == nth: return (SC[sid]["start"] + x[key]) / 1000
    raise KeyError(f"{w} not in {sid}")
cues = [(word("dd-04-ticker", "hundred", key="end"), "tick", -30, "04: the ticker lands on 300")]
cues += [(word("dd-05-scatter", w), "click", -32, f"05: tag drops ({w})") for w in ["google", "email", "drive", "outlook", "recorded"]]
cues += [(word("dd-06-split", w) + 2 / FPS, "click", -32, f"06: strike ({w})") for w in ["grades", "goals", "family", "careers"]]
extra = os.path.join(DD, "sfx-extra.json")  # optional: [[scene_id, ms, "click", dB, "what"], …] from scene beats
if os.path.exists(extra):
    for sid, ms, kind, db, what in json.load(open(extra)): cues.append(((SC[sid]["start"] + ms) / 1000, kind, db, what))
for t, kind, db, what in cues:
    at = round(t * FPS) / FPS; s = sfx.GEN[kind](); s = s / np.max(np.abs(s)) * 10 ** (db / 20); place(fx, s, at)

mix = voice + music + fx
peak = 20 * np.log10(np.max(np.abs(mix)) + 1e-12)
if peak > -0.3: notes.append(f"Mix peak {peak:.1f} dBFS: lower the music, never the voice.")
wav = os.path.join(WORK, "mix.wav")
pcm = (np.clip(mix.T, -1, 1) * (2 ** 23 - 1)).astype("<i4").tobytes()
with wave.open(wav, "wb") as w:
    w.setnchannels(2); w.setsampwidth(3); w.setframerate(SR); w.writeframes(b"".join(pcm[k:k + 3] for k in range(0, len(pcm), 4)))

# ---------- final encode ----------
ff("-i", picture, "-i", wav, "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p",
   "-r", str(FPS), "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
   "-c:a", "aac", "-b:a", "256k", "-ar", str(SR), "-movflags", "+faststart", "-shortest", FINAL)
dest = os.path.join(OUTER, "Demo Day Pitch Video.mp4")
shutil.copyfile(FINAL, dest)

# ---------- checks: hold stills, palette ----------
stills = os.path.join(DD, "stills"); os.makedirs(stills, exist_ok=True)
for sid in IDS:
    s = SC[sid]; at = (s["start"] + s["duration"] - 700) / 1000
    ff("-ss", f"{at:.3f}", "-i", FINAL, "-frames:v", "1", os.path.join(stills, f"final-{sid}.png"))
def off_palette(sid):
    # Pixels that are clearly coloured but not Epicenter Yellow (hue ≈ 45–55°): green, gold-brown, blue, pink…
    s = SC[sid]; raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", f"{(s['start'] + 300) / 1000}", "-t", f"{(s['duration'] - 600) / 1000}", "-i", FINAL,
        "-vf", "fps=2,scale=480:270", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], capture_output=True, check=True).stdout
    px = np.frombuffer(raw, np.uint8).reshape(-1, 3).astype(float) / 255
    mx, mn = px.max(1), px.min(1); sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    r_, g_, b_ = px.T; d = np.maximum(mx - mn, 1e-6)
    hue = np.where(mx == r_, ((g_ - b_) / d) % 6, np.where(mx == g_, (b_ - r_) / d + 2, (r_ - g_) / d + 4)) * 60
    yellow = (hue >= 40) & (hue <= 58) & (mx > 0.75)
    bad = (sat > 0.3) & (mx > 0.25) & ~yellow
    return bad.mean()
pal = {sid: off_palette(sid) for sid in IDS if sid not in ("dd-01-intro",)}
dur = float(probe(FINAL)); frames = probe(FINAL, "stream=nb_frames").split("\n")[0]
print(f"\n{FINAL}\n→ {dest}\n{dur:.3f} s ({int(dur // 60)}:{dur % 60:05.2f}), {frames} frames, mix peak {peak:.1f} dBFS, timings: {T['status']}")
print("off-palette pixel share per scene (logo gradient on 18 is expected):")
for sid, v in pal.items(): print(f"  {sid:24s} {v * 100:5.2f}%{'  ← check' if v > 0.002 and sid != 'dd-18-end-card' else ''}")
for x in problems + notes: print("NOTE:", x)
