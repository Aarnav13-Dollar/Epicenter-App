# python3 scripts/film/transcribe.py ["../Epicenter Launch Video.mov"] [path/to/ggml-small.en.bin]
#
# Local word-level transcript of the edit's voiceover (no cloud): whisper.cpp (`brew install whisper-cpp`)
# with the ggml small.en model, DTW token timestamps (-dtw small.en, flash attention off), then each word
# snapped to the nearest speech onset (250–3500 Hz log-energy rise within 0.5 s before the DTW time) and
# kept monotonic. Misheard words are corrected from context and the edit's burned-in captions (FIXES).
# Writes scripts/film/data/vo-words.json: [{"w": word, "at": seconds}], read by sfx.py and card-cuts.
import json, os, subprocess, sys, tempfile, wave
import numpy as np

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../.."))
EDIT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "../Epicenter Launch Video.mov")
MODEL = sys.argv[2] if len(sys.argv) > 2 else os.path.expanduser("~/.cache/whisper/ggml-small.en.bin")
PROMPT = "Epicenter, an AI-native counselling workspace built at Indus for IB students: Compass, what you're good at, where the two meet, tuition, verified opportunities, counsellors decide."
# whisper's word → what was said (checked against the script's meaning and the captions)
FIXES = {"intuitions,": "tuition,", "draft": "drafts,", "details": "details,", "recent": "reason", "influence.": "it fits.", "becomes": "become"}
DROP = {"set,"}  # "AI draft set" was "AI drafts,"

def main():
    tmp = tempfile.mkdtemp()
    wav = os.path.join(tmp, "vo16k.wav")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", EDIT, "-map", "0:a", "-ac", "1", "-ar", "16000", "-c:a", "pcm_s16le", wav], check=True)
    subprocess.run(["whisper-cli", "-m", MODEL, "-f", wav, "-ojf", "-of", os.path.join(tmp, "vo"), "-dtw", "small.en", "-nfa", "-l", "en", "--prompt", PROMPT],
                   check=True, capture_output=True)
    d = json.load(open(os.path.join(tmp, "vo.json")))
    words = []
    for seg in d["transcription"]:
        for tok in seg["tokens"]:
            txt = tok["text"]
            if txt.startswith("[_") or txt.startswith("<|"): continue
            if txt.startswith(" ") or not words: words.append([txt.strip(), tok.get("t_dtw", -1) / 100])
            else: words[-1][0] += txt
    # speech-onset strength, 10 ms hop
    w = wave.open(wav); x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(float) / 32768
    hop, win = 160, 512; F = np.fft.rfftfreq(win, 1 / 16000); band = (F > 250) & (F < 3500)
    E = np.array([np.sum(np.abs(np.fft.rfft(x[i * hop:i * hop + win] * np.hanning(win)))[band] ** 2) for i in range((len(x) - win) // hop)])
    L = np.log(E + 1e-9); on = np.convolve(np.maximum(0, np.diff(L, prepend=L[0])), np.ones(3) / 3, "same")
    out, prev = [], -1.0
    for wd, t in words:
        a, b = int(max(0, t - 0.5) * 100), int((t + 0.06) * 100)
        s = (a + int(on[a:b].argmax())) / 100 if b > a else t
        s = s if s > prev + 0.08 else max(prev + 0.1, t - 0.2); prev = s
        if wd in DROP: continue
        out.append({"w": FIXES.get(wd, wd), "at": round(s, 2)})
    for o in out:  # context fixes that depend on position
        if o["w"] == "what" and 33.1 < o["at"] < 33.3: o["w"] = "where"
        if o["w"] == "the" and 18.7 < o["at"] < 18.85: o["w"] = "their"
    json.dump(out, open(os.path.join(ROOT, "scripts/film/data/vo-words.json"), "w"), indent=0)
    print(" ".join(o["w"] for o in out))

if __name__ == "__main__":
    main()
