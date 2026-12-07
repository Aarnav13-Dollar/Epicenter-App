// Demo Day Pitch Video, Step 1: voiceover timings → film-out/demo-day/vo-timings.json.
//
//   node scripts/film/dd-timings.mjs                 placeholder timings from the storyboard timecodes
//   node scripts/film/dd-timings.mjs --real          real takes from "../Demo Day VO/02.wav … 17.wav"
//        [--vo=<dir>] [--model=<ggml model>]        (default model: $WHISPER_MODEL)
//
// Every dd-* scene reads its duration and word times from that JSON (components/film/dd/vo.ts), so
// re-timing is: run this with --real, then re-render. No scene code changes.
//
// Real mode, all local (never sends audio anywhere):
//   - ffprobe: each take's length.  ffmpeg silencedetect: the speech's first and last sample, so only
//     the silence at the edges is trimmed (the assembly trims to exactly these points, nothing else).
//   - whisper.cpp (`whisper-cli`, token timestamps, one word per segment) for word starts/ends.
//   Times are in ms from the trimmed take's start + the scene's VO offset (VO_IN).
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const OUT = join(root, "film-out/demo-day/vo-timings.json");
const args = process.argv.slice(2);
const val = (n) => args.find((a) => a.startsWith(`--${n}=`))?.split("=").slice(1).join("=");
const REAL = args.includes("--real");
const VO_DIR = val("vo") ?? join(root, "../Demo Day VO");
const MODEL = val("model") ?? process.env.WHISPER_MODEL;

// The storyboard (canvas "Demo Day Pitch Video: Storyboard", 7 Dec 2026): id, scene number,
// storyboard length (ms), the VO line, and when the voice starts inside the scene.
// Product scenes (09–15) have fixed lengths: the extra time is silent product on screen.
// `hold` is the still time after the last word (≈1 s; 08 holds 1.5 s of silence; 17 holds 2 s).
export const SCENES = [
  { id: "dd-01-intro", n: "01", ms: 8000, vo: null, note: "Existing intro from Epicenter Launch Video.mov, its own audio" },
  { id: "dd-02-ucl", n: "02", ms: 8000, voIn: 900, hold: 1000, vo: "Today I'm at UCL, and I'm a proud Indus alumnus." },
  { id: "dd-03-turn-heard", n: "03", ms: 8000, voIn: 500, hold: 1000, vo: "I've spoken to counsellors at Indus and beyond. This is what I heard." },
  { id: "dd-04-ticker", n: "04", ms: 8000, voIn: 300, hold: 700, vo: "Counsellors from Indus told us they each guide two to three hundred students, with notes on paper. So students repeat their story, every single meeting." },
  { id: "dd-05-scatter", n: "05", ms: 8000, voIn: 400, hold: 1000, vo: "Their work is spread across Google Forms, email, Drive and Outlook, and most meetings are never recorded at all." },
  { id: "dd-06-split", n: "06", ms: 10000, voIn: 400, hold: 1000, vo: "Psychometric tests only measure interest. They miss your grades. Your goals. Your family context. And careers that actually fit Indians." },
  { id: "dd-07-thread", n: "07", ms: 7000, voIn: 500, hold: 1000, vo: "And parents? Their updates get lost in long emails and Excel sheets." },
  { id: "dd-08-turn-solves", n: "08", ms: 6000, voIn: 600, hold: 1500, vo: "Epicenter solves all of this." },
  { id: "dd-09-dashboard", n: "09", ms: 11000, voIn: 400, fixed: true, vo: "Every counsellor gets one home: their whole caseload, today's meetings, and what needs review, all in one place." },
  { id: "dd-10-profile-notes", n: "10", ms: 12000, voIn: 400, fixed: true, vo: "Every student has one living profile. AI tidies the meeting notes, but only the counsellor can save them. No one repeats their story again." },
  { id: "dd-11-roadmap", n: "11", ms: 12000, voIn: 400, fixed: true, vo: "The roadmap replaces the forms and email chains. A student ticks a task, the counsellor confirms it, and only then is it done." },
  { id: "dd-12-universities", n: "12", ms: 12000, voIn: 400, fixed: true, vo: "Recommendations read the whole profile: grades, interests, goals and context. They aren't built on one interest test, and they're made for Indian students applying anywhere." },
  { id: "dd-13-alumni", n: "13", ms: 11000, voIn: 400, fixed: true, vo: "Every student gets access to a whole alumni network: Indus graduates at universities around the world, ready to help." },
  { id: "dd-14-archive", n: "14", ms: 11000, voIn: 400, fixed: true, vo: "And when a class graduates, nothing is lost. The graduates archive keeps every journey, so each new class learns from the last." },
  { id: "dd-15-parent", n: "15", ms: 11000, voIn: 400, fixed: true, vo: "Parents get a simple view, just the four things that matter. No more lost emails." },
  { id: "dd-16-one-platform", n: "16", ms: 7000, voIn: 500, hold: 1200, vo: "One platform, for every student, every counsellor, and every parent." },
  { id: "dd-17-turn-epicenter", n: "17", ms: 5000, voIn: 500, hold: 2000, vo: "This is Epicenter." },
  { id: "dd-18-end-card", n: "18", ms: 7000, vo: null, note: "No VO. Music resolves to silence." },
];

const words = (line) => line.split(/\s+/).filter(Boolean);
const norm = (w) => w.toLowerCase().replace(/[^a-z0-9']/g, "");

// Placeholder: words spread over the scene's speaking window, weighted by length, with pauses at
// punctuation (130 wpm feel; 06's four misses get a real beat each). Clearly flagged as placeholder.
function placeholder(s) {
  const ws = words(s.vo); const end = s.ms - (s.hold ?? 1000) - (s.fixed ? Math.max(0, s.ms - 9500) : 0);
  const weight = (w) => 1.6 + norm(w).length * 0.35;
  const pause = (w) => (/[.?!:]$/.test(w) ? 3.2 : /,$/.test(w) ? 1.4 : 0) * (s.n === "06" ? 1.8 : 1);
  const total = ws.reduce((a, w, i) => a + weight(w) + (i < ws.length - 1 ? pause(w) : 0), 0);
  const k = (end - s.voIn) / total; let t = s.voIn;
  return ws.map((w, i) => { const start = Math.round(t); t += weight(w) * k; const out = { w: w.replace(/[^\w'’-]/g, ""), start, end: Math.round(t) }; if (i < ws.length - 1) t += pause(w) * k; return out; });
}

function run(cmd, a, opts = {}) { return execFileSync(cmd, a, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...opts }); }
function edges(file) {
  // silencedetect logs to stderr.
  const log = String(spawnSync("ffmpeg", ["-hide_banner", "-i", file, "-af", "silencedetect=noise=-45dB:d=0.25", "-f", "null", "-"], { encoding: "utf8" }).stderr ?? "");
  const dur = Number(run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file]).trim()) * 1000;
  const starts = [...log.matchAll(/silence_start: ([\d.]+)/g)].map((m) => Number(m[1]) * 1000);
  const ends = [...log.matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]) * 1000);
  const speechIn = starts[0] !== undefined && starts[0] < 50 && ends[0] !== undefined ? ends[0] : 0;
  const lastStart = starts.at(-1); const speechOut = lastStart !== undefined && lastStart > speechIn && (ends.length < starts.length || ends.at(-1) >= dur - 30) ? lastStart : dur;
  return { dur: Math.round(dur), trimIn: Math.max(0, Math.round(speechIn - 120)), trimOut: Math.min(Math.round(dur), Math.round(speechOut + 200)) };
}
function whisper(file, tmp) {
  const wav = join(tmp, "in16k.wav");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", file, "-ar", "16000", "-ac", "1", wav]);
  const base = join(tmp, "out");
  run("whisper-cli", ["-m", MODEL, "-f", wav, "-ml", "1", "-sow", "-ojf", "-of", base, "-l", "en", "-np"]);
  const j = JSON.parse(readFileSync(`${base}.json`, "utf8"));
  return (j.transcription ?? []).map((seg) => ({ w: seg.text.trim().replace(/[^\w'’-]/g, ""), start: seg.offsets.from, end: seg.offsets.to })).filter((x) => x.w);
}

const out = { status: REAL ? "real" : "placeholder", generated: new Date().toISOString(), fps: 30,
  note: REAL ? "Measured from the takes with ffprobe/ffmpeg and local whisper.cpp." : "PLACEHOLDER: storyboard timecodes and estimated word times. Re-run with --real once ../Demo Day VO/ has 02.wav … 17.wav, then re-render.",
  scenes: {} };
let at = 0;
const tmpRoot = REAL ? mkdtempSync(join(tmpdir(), "dd-vo-")) : null;
if (REAL && !MODEL) { console.error("Real mode needs a local whisper.cpp model: --model=/path/ggml-small.en.bin (or WHISPER_MODEL)."); process.exit(1); }
for (const s of SCENES) {
  let ms = s.ms, vo = null;
  if (s.vo) {
    const file = join(VO_DIR, `${s.n}.wav`);
    if (REAL) {
      if (!existsSync(file)) { console.error(`Missing take: ${file}`); process.exit(1); }
      const e = edges(file); const tmp = join(tmpRoot, s.n); mkdirSync(tmp);
      const ws = whisper(file, tmp).map((w) => ({ ...w, start: w.start - e.trimIn + s.voIn, end: w.end - e.trimIn + s.voIn }));
      const speech = e.trimOut - e.trimIn;
      ms = s.fixed ? Math.max(s.ms, s.voIn + speech + 1000) : s.voIn + speech + (s.hold ?? 1000);
      ms = Math.round(ms / (1000 / 30)) * (1000 / 30); // whole frames
      vo = { file: `../Demo Day VO/${s.n}.wav`, in: s.voIn, trimIn: e.trimIn, trimOut: e.trimOut, takeMs: e.dur, text: s.vo, words: ws };
    } else vo = { file: `../Demo Day VO/${s.n}.wav`, in: s.voIn, trimIn: null, trimOut: null, takeMs: null, text: s.vo, words: placeholder(s) };
  }
  out.scenes[s.id] = { n: s.n, start: Math.round(at), duration: Math.round(ms), vo, ...(s.note ? { note: s.note } : {}) };
  at += ms;
}
out.total = Math.round(at);
mkdirSync(join(root, "film-out/demo-day"), { recursive: true });
writeFileSync(OUT, JSON.stringify(out, null, 2) + "\n");
console.log(`${out.status} timings → ${OUT}\ntotal ${(at / 1000).toFixed(2)} s (${Math.floor(at / 60000)}:${String(Math.round((at % 60000) / 1000)).padStart(2, "0")})`);
