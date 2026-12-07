# python3 scripts/film/assemble-final.py ["../Epicenter Launch Video.mov"]
#
# Builds film-out/final/Epicenter-Launch-Final.mp4 frame by frame (30 fps, 1080×1920) from:
#   the PO's edit (founder footage, the yellow ripple, the yellow wipe), read only;
#   film-out/00-film.mp4 (the centred 30 fps re-render, frame-identical in timing to what's in the edit);
#   film-out/cardcut-N.mp4 (typography cards and their transitions, timed to the voice);
#   film-out/t-burst-wipe_alpha.mov over the founder's last word, then film-out/end-card-v2.mp4.
# Audio: the edit's own track, untouched (padded with silence for end-card-v2's extra length), with
# film-out/final/sfx-final.wav (scripts/film/sfx.py --final) mixed underneath. Every source is decoded
# with the bt709 matrix and the output is tagged bt709, so nothing shifts in colour between shots.
import os, subprocess, sys
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
OUT = os.path.join(ROOT, "film-out")
EDIT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "../Epicenter Launch Video.mov")
W, H, FPS = 1080, 1920, 30
FILM0 = 462  # 00-film's first frame in the edit (15.400 s)
CARDS = [(1, 468, 552), (2, 723, 783), (3, 942, 993), (4, 1353, 1413), (5, 1515, 1608)]  # card-cuts/data.ts × 30
WIPE = (1925, 1937)  # the edit's yellow wipe while it covers 00-film: composite it over the new render
BURST = (2089, 2102)  # burst wipe over the founder; end-card-v2 starts at 2102
END_FRAMES = 168
TOTAL = BURST[1] + END_FRAMES
DEC = "scale=in_color_matrix=bt709:in_range=tv,format=rgb24"

class Reader:
    """Sequential frames from a file, starting at frame `start` (frame-accurate)."""
    def __init__(self, path, start=0, alpha=False, fps=FPS):
        self.c = 4 if alpha else 3
        self.p = subprocess.Popen(["ffmpeg", "-v", "error", "-ss", f"{start / fps:.6f}", "-i", path, "-vf", DEC.replace("rgb24", "rgba") if alpha else DEC,
                                   "-f", "rawvideo", "-"], stdout=subprocess.PIPE)
    def read(self):
        b = self.p.stdout.read(W * H * self.c)
        if len(b) < W * H * self.c: raise RuntimeError("source ran out of frames")
        return np.frombuffer(b, np.uint8).reshape(H, W, self.c)
    def close(self): self.p.kill()

SUB = 8  # t-burst-wipe sub-frames per output frame (rendered at 30 × SUB fps, --blur=1)
class ReaderSub:
    """An RGBA clip at 30×SUB fps, read SUB sub-frames at a time and averaged (premultiplied) to one 30 fps frame."""
    def __init__(self, path): self.r = Reader(path, alpha=True, fps=FPS * SUB)
    def over(self, under):
        acc = np.zeros((H, W, 3), np.float32); aacc = np.zeros((H, W, 1), np.float32)
        for _ in range(SUB):
            o = self.r.read().astype(np.float32); a = o[..., 3:4] / 255; acc += o[..., :3] * a; aacc += a
        return (acc / SUB + under.astype(np.float32) * (1 - aacc / SUB)).clip(0, 255).astype(np.uint8)

def yellowness(f):  # 1 inside the edit's yellow (≈ 240,183,0), soft at its antialiased edge
    d = np.sqrt(((f.astype(np.int16) - np.array([240, 183, 0])) ** 2).sum(axis=2))
    return np.clip((110 - d) / 50, 0, 1)[..., None]

def main():
    os.makedirs(os.path.join(OUT, "final"), exist_ok=True)
    final = os.path.join(OUT, "final/Epicenter-Launch-Final.mp4")
    sfx = os.path.join(OUT, "final/sfx-final.wav")
    if not os.path.exists(sfx): subprocess.run([sys.executable, os.path.join(ROOT, "scripts/film/sfx.py"), "--final"], check=True)
    enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                            "-i", EDIT, "-i", sfx,
                            "-filter_complex", "[0:v]scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[vo];"
                            f"[1:a]apad=whole_dur={TOTAL / FPS:.6f}[o];[o][2:a]amix=inputs=2:normalize=0:duration=longest,atrim=0:{TOTAL / FPS:.6f}[a]",
                            "-map", "[vo]", "-map", "[a]",
                            "-c:v", "libx264", "-preset", "slow", "-crf", "14", "-profile:v", "high", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
                            "-c:a", "aac", "-b:a", "320k", "-ar", "48000", "-movflags", "+faststart", "-r", str(FPS), final], stdin=subprocess.PIPE)
    edit = Reader(EDIT); film = None; burst = None; end = None; card_r = {}
    for n in range(TOTAL):
        e = edit.read() if n < 2217 else None  # every source is read every frame it's live, so it stays in sync
        if n == FILM0: film = Reader(os.path.join(OUT, "00-film.mp4"))
        f = film.read() if film is not None else None
        if n == WIPE[1] - 1: film.close(); film = None
        card = next(((c, a, b) for c, a, b in CARDS if a <= n < b), None)
        if card:
            c, a, b = card
            if n == a: card_r[c] = Reader(os.path.join(OUT, f"cardcut-{c}.mp4"))
            frame = card_r[c].read()
            if n == b - 1: card_r[c].close()
        elif CARDS[0][1] <= n < WIPE[0]:  # product run: the new centred render (the edit's yellow ripple covers until card 1)
            frame = f
        elif WIPE[0] <= n < WIPE[1]:  # the edit's yellow wipe, over the new render
            m = yellowness(e); frame = (e * m + f * (1 - m)).astype(np.uint8)
        elif BURST[0] <= n < BURST[1]:  # burst wipe over the founder's "Epicenter."
            # t-burst-wipe is rendered at 240 fps without blur (see render.mjs); 8 sub-frames per frame are
            # averaged here, premultiplied: a full-frame motion blur for the fastest move in the film.
            if n == BURST[0]: burst = ReaderSub(os.path.join(OUT, "t-burst-wipe_alpha.mov"))
            frame = burst.over(e)
        elif n >= BURST[1]:
            if n == BURST[1]: end = Reader(os.path.join(OUT, "end-card-v2.mp4"))
            frame = end.read()
        else:
            frame = e
        enc.stdin.write(np.ascontiguousarray(frame).tobytes())
        if n % 150 == 0: print(f"{n / FPS:5.1f}s", flush=True)
    enc.stdin.close(); enc.wait()
    print(final)

if __name__ == "__main__":
    main()
