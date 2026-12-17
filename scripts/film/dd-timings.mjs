// Demo Day Pitch Video, Step 1: voiceover timings → film-out/demo-day/vo-timings.json.
//
//   node scripts/film/dd-timings.mjs                 placeholder timings from the storyboard timecodes
//   node scripts/film/dd-timings.mjs --real [--vo=<dir>] [--model=<ggml model>]
//        takes from ../VO updated/ (or ../VO Demo Day/): "N.m4a" / "N.0.m4a", N = 1…16,
//        take N → storyboard scene N+1 (take 1 = 02, take 16 = 17; 18 has no voice).
//        Model: --model or $WHISPER_MODEL (a local whisper.cpp ggml model).
//
// Every dd-* scene reads its duration and word times from that JSON (components/film/dd/vo.ts), so
// re-timing is: run this, then re-render. No scene code changes.
//
// Real mode is all local (audio never leaves the machine):
//   - ffprobe: each take's length. ffmpeg silencedetect: the speech's first and last sample. Only the
//     silence at the edges is trimmed (the assembly trims to exactly trimIn/trimOut, nothing else).
//   - whisper.cpp (`whisper-cli`, token timestamps, a vocabulary prompt) for word starts and ends.
//   Word times in the JSON are scene time (ms): take time − trimIn + the scene's voIn.
//   The words are the SPOKEN words, the source of truth for on-screen text. `script` keeps the
//   storyboard line for the diff. A few known mishearings are corrected (FIX) and listed in the JSON.
//
// Durations (PO, 7 Dec 2026): 01 untouched (8 s, the v1 film's first 8 s). 02, 03, 16 = take + 0.8 s.
// 17 = take + 2 s hold. 04–07 = take + 0.6 s. 08 = take + 1.5 s of silence. 09–15 keep their lengths
// (lengthened only if a take doesn't fit). 18 = 7 s. All lengths are whole frames.
// Product section rework (same day): 09–15 are take-driven, voIn 0.1 s, length = last word + 0.3 s + 0.6 s overlap.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const OUT = join(root, "film-out/demo-day/vo-timings.json");
const args = process.argv.slice(2);
const val = (n) => args.find((a) => a.startsWith(`--${n}=`))?.split("=").slice(1).join("=");
const REAL = args.includes("--real");
// Films, voice takes and music live in the company OS since the Dec 2026 move: ../os/assets/films.
const FILMS = join(root, "../os/assets/films");
const VO_DIR = val("vo") ?? [join(FILMS, "VO updated"), join(FILMS, "VO Demo Day"), join(FILMS, "Demo Day VO")].find((d) => existsSync(d));
const MODEL = val("model") ?? process.env.WHISPER_MODEL;
const FRAME = 1000 / 30;
const SECTION_OVERLAP = 600; // ms the product scenes overlap in dd-product-section
const PROMPT = "Counsellors from Indus. Epicenter. UCL. Indus alumnus. caseload. roadmap. ticks a task. family context. psychometric tests. alumni network.";

// The storyboard (canvas "Demo Day Pitch Video: Storyboard", 7 Dec 2026). `ms` = its length; `voIn` =
// when the trimmed take starts inside the scene; `rule` = how the real take sets the length.
export const SCENES = [
  { id: "dd-01-intro", n: "01", ms: 8000, vo: null, note: "The v1 film's first 8 s, frames and audio unchanged" },
  { id: "dd-02-ucl", n: "02", ms: 8000, voIn: 700, rule: "take+800", vo: "Today I'm at UCL, and I'm a proud Indus alumnus." },
  { id: "dd-03-turn-heard", n: "03", ms: 8000, voIn: 500, rule: "take+800", vo: "I've spoken to counsellors at Indus and beyond. This is what I heard." },
  { id: "dd-04-ticker", n: "04", ms: 8000, voIn: 400, rule: "take+600", vo: "Counsellors from Indus told us they each guide two to three hundred students, with notes on paper. So students repeat their story, every single meeting." },
  { id: "dd-05-scatter", n: "05", ms: 8000, voIn: 400, rule: "take+600", vo: "Their work is spread across Google Forms, email, Drive and Outlook, and most meetings are never recorded at all." },
  { id: "dd-06-split", n: "06", ms: 10000, voIn: 400, rule: "take+600", vo: "Psychometric tests only measure interest. They miss your grades. Your goals. Your family context. And careers that actually fit Indians." },
  { id: "dd-07-thread", n: "07", ms: 7000, voIn: 400, rule: "take+600", vo: "And parents? Their updates get lost in long emails and Excel sheets." },
  { id: "dd-08-turn-solves", n: "08", ms: 6000, voIn: 400, rule: "take+1500", vo: "Epicenter solves all of this." },
  { id: "dd-09-dashboard", n: "09", ms: 11000, voIn: 100, rule: "flow", vo: "Every counsellor gets one home: their whole caseload, today's meetings, and what needs review, all in one place." },
  { id: "dd-10-profile-notes", n: "10", ms: 12000, voIn: 100, rule: "flow", vo: "Every student has one living profile. AI tidies the meeting notes, but only the counsellor can save them. No one repeats their story again." },
  { id: "dd-11-roadmap", n: "11", ms: 12000, voIn: 100, rule: "flow", vo: "The roadmap replaces the forms and email chains. A student ticks a task, the counsellor confirms it, and only then is it done." },
  { id: "dd-12-universities", n: "12", ms: 12000, voIn: 100, rule: "flow", vo: "Recommendations read the whole profile: grades, interests, goals and context. They aren't built on one interest test, and they're made for Indian students applying anywhere." },
  { id: "dd-13-alumni", n: "13", ms: 11000, voIn: 100, rule: "flow", vo: "Every student gets access to a whole alumni network: Indus graduates at universities around the world, ready to help." },
  { id: "dd-14-archive", n: "14", ms: 11000, voIn: 100, rule: "flow", vo: "And when a class graduates, nothing is lost. The graduates archive keeps every journey, so each new class learns from the last." },
  { id: "dd-15-parent", n: "15", ms: 11000, voIn: 100, rule: "flow", vo: "Parents get a simple view, just the four things that matter. No more lost emails." },
  { id: "dd-16-one-platform", n: "16", ms: 7000, voIn: 400, rule: "take+800", vo: "One platform, for every student, every counsellor, and every parent." },
  { id: "dd-17-turn-epicenter", n: "17", ms: 5000, voIn: 400, rule: "take+2000", vo: "This is Epicenter." },
  { id: "dd-18-end-card", n: "18", ms: 7000, vo: null, note: "No VO. Music resolves to silence." },
];

// Known mishearings in these takes (checked against the script and the vocabulary-prompted pass):
// [take, wrong, right]. Each one is reported in the JSON's `corrections`.
const FIX = [
  [1, "alumnu", "alumnus"],
  [10, "takes", "ticks"],
  [10, "in", "and", "forms"], // "messy forms in the mail chains" → "messy forms and email chains"
  [10, "the", "", "and"],
  [10, "mail", "email"],
];

const words = (line) => line.split(/\s+/).filter(Boolean);
const norm = (w) => w.toLowerCase().replace(/[^a-z0-9']/g, "");
const frames = (ms) => Math.round(ms / FRAME) * FRAME;

function placeholder(s) {
  const ws = words(s.vo); const end = s.ms - 1000 - (s.rule === "fixed" ? Math.max(0, s.ms - 9500) : 0);
  const weight = (w) => 1.6 + norm(w).length * 0.35;
  const pause = (w) => (/[.?!:]$/.test(w) ? 3.2 : /,$/.test(w) ? 1.4 : 0) * (s.n === "06" ? 1.8 : 1);
  const total = ws.reduce((a, w, i) => a + weight(w) + (i < ws.length - 1 ? pause(w) : 0), 0);
  const k = (end - s.voIn) / total; let t = s.voIn;
  return ws.map((w, i) => { const start = Math.round(t); t += weight(w) * k; const out = { w: w.replace(/[^\w'’-]/g, ""), start, end: Math.round(t) }; if (i < ws.length - 1) t += pause(w) * k; return out; });
}

function takeFile(take) {
  const f = readdirSync(VO_DIR).find((x) => new RegExp(`^${take}(\\.0)?\\.(m4a|wav|aif+|mp3)$`, "i").test(x));
  if (!f) { console.error(`Missing take ${take} in ${VO_DIR}`); process.exit(1); }
  return join(VO_DIR, f);
}
function edges(file) {
  const log = String(spawnSync("ffmpeg", ["-hide_banner", "-i", file, "-af", "silencedetect=noise=-45dB:d=0.2", "-f", "null", "-"], { encoding: "utf8" }).stderr ?? "");
  const dur = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8" }).trim()) * 1000;
  const sil = []; let open = null;
  for (const m of log.matchAll(/silence_(start|end): ([\d.]+)/g)) { if (m[1] === "start") open = Number(m[2]) * 1000; else { sil.push([open ?? 0, Number(m[2]) * 1000]); open = null; } }
  if (open !== null) sil.push([open, dur]);
  const lead = sil.find(([a]) => a < 30); const tail = sil.find(([, b]) => b >= dur - 30);
  return { dur: Math.round(dur), speechIn: lead ? lead[1] : 0, speechOut: tail && tail[0] > (lead?.[1] ?? 0) ? tail[0] : dur };
}
// Audible speech edges at −50 dB (the product section's gaps are measured at this level).
function audible(file) {
  const log = String(spawnSync("ffmpeg", ["-hide_banner", "-i", file, "-af", "silencedetect=noise=-50dB:d=0.15", "-f", "null", "-"], { encoding: "utf8" }).stderr ?? "");
  const dur = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8" }).trim()) * 1000;
  let st = [...log.matchAll(/silence_start: ([\d.]+)/g)].map((m) => Number(m[1]) * 1000), en = [...log.matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]) * 1000);
  // Merge silences that touch (silencedetect can split one silence in two, e.g. 7.51–8.35 + 8.35–9.45).
  for (let k = st.length - 1; k > 0; k--) if (en[k - 1] !== undefined && st[k] - en[k - 1] < 40) { en.splice(k - 1, 1); st.splice(k, 1); }
  const i = st[0] !== undefined && st[0] < 30 ? en[0] : 0; const last = st.at(-1);
  return { in: Math.round(i), out: Math.round(last !== undefined && last > i && (en.length < st.length || en.at(-1) >= dur - 30) ? last : dur) };
}
// whisper.cpp tokens → words. A token starting with a space starts a word; "-" between two numbers
// splits ("200-300" → "200", "300"); punctuation attaches to the word before it.
function whisper(file, tmp, nfa = false) {
  const wav = join(tmp, "in16k.wav");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", file, "-ar", "16000", "-ac", "1", wav]);
  const base = join(tmp, "out");
  execFileSync("whisper-cli", ["-m", MODEL, "-f", wav, "-l", "en", "-np", "-ojf", ...(nfa ? ["-nfa"] : []), "--prompt", PROMPT, "-of", base], { stdio: ["ignore", "ignore", "ignore"] });
  const j = JSON.parse(readFileSync(`${base}.json`, "utf8")); const out = []; let split = false;
  for (const seg of j.transcription ?? []) for (const tk of seg.tokens ?? []) {
    const txt = tk.text; if (/\[_|<\||endoftext/.test(txt)) continue;
    const { from, to } = tk.offsets; const prev = out.at(-1);
    if (txt === "-" && prev && /\d$/.test(prev.w)) { split = true; continue; } // "200-300": the next number is its own word
    if (/^\s/.test(txt) || !prev || (split && /^\d/.test(txt))) out.push({ w: txt.trim(), start: from, end: to });
    else { prev.w += txt; prev.end = to; }
    split = false;
  }
  return out.map((x) => ({ ...x, w: x.w.replace(/[^\w'’-]/g, "") })).filter((x) => x.w);
}

// Speech onsets from the take's own energy (10 ms RMS, dB): a frame that rises ≥ 8 dB above the
// minimum of the previous 60 ms and is above −42 dBFS. Whisper's token times drift ±150 ms; each word
// start snaps to the nearest onset within ±140 ms (the skill's "snap to the nearest speech onset").
function onsets(file) {
  const raw = execFileSync("ffmpeg", ["-v", "error", "-i", file, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], { maxBuffer: 1 << 28 });
  const x = new Float32Array(raw.buffer, raw.byteOffset, raw.length / 4); const hop = 160; const db = [];
  for (let i = 0; i + hop <= x.length; i += hop) { let e = 0; for (let j = i; j < i + hop; j++) e += x[j] * x[j]; db.push(10 * Math.log10(e / hop + 1e-12)); }
  const on = [];
  for (let i = 6; i < db.length; i++) { const lo = Math.min(...db.slice(i - 6, i)); if (db[i] > -42 && db[i] - lo >= 8 && (!on.length || i * 10 - on.at(-1) > 80)) on.push(i * 10 - 10); }
  return on;
}
function snap(ws, on) {
  return ws.map((w, i) => {
    const near = on.filter((t) => Math.abs(t - w.start) <= 140 && (i === 0 || t > ws[i - 1].start)).sort((a, b) => Math.abs(a - w.start) - Math.abs(b - w.start))[0];
    return near === undefined ? w : { ...w, start: near, end: Math.max(w.end, near + 60) };
  });
}

const out = { status: REAL ? "real" : "placeholder", generated: new Date().toISOString(), fps: 30, voDir: REAL ? VO_DIR : null,
  note: REAL ? "Spoken words from the takes (whisper.cpp, local) are the source of truth for on-screen text." : "PLACEHOLDER: storyboard timecodes and estimated word times. Re-run with --real once the takes exist, then re-render.",
  corrections: [], scenes: {} };
let at = 0;
const tmpRoot = REAL ? mkdtempSync(join(tmpdir(), "dd-vo-")) : null;
if (REAL && !MODEL) { console.error("Real mode needs a local whisper.cpp model: --model=/path/ggml-small.en.bin (or WHISPER_MODEL)."); process.exit(1); }
if (REAL && !VO_DIR) { console.error("No VO folder (../os/assets/films/VO updated, VO Demo Day or Demo Day VO)."); process.exit(1); }
const diff = [];
for (const s of SCENES) {
  let ms = s.ms, vo = null;
  if (s.vo) {
    const take = Number(s.n) - 1;
    if (REAL) {
      const file = takeFile(take); const e = edges(file); const tmp = join(tmpRoot, s.n); mkdirSync(tmp);
      // Product section (09–15): whisper without flash attention (-nfa) gives token offsets that match the
      // take's audible pauses (the default drifted up to 0.6 s), and the first word's start and the last
      // word's end are clamped to the audible speech (−50 dB). Other scenes keep the original alignment.
      const flow = s.rule === "flow";
      let ws = flow ? whisper(file, tmp, true) : snap(whisper(file, tmp), onsets(file));
      if (flow) {
        const a = audible(file);
        ws[0] = { ...ws[0], start: Math.max(ws[0].start, a.in) };
        const L = ws.length - 1; ws[L] = { ...ws[L], end: Math.min(ws[L].end, a.out) };
        e.speechIn = a.in; e.speechOut = a.out;
      }
      for (const [tk, wrong, right, after] of FIX) {
        if (tk !== take) continue;
        const i = ws.findIndex((x, k) => norm(x.w) === wrong && (!after || norm(ws[k - 1]?.w ?? "") === after));
        if (i < 0) continue;
        out.corrections.push({ scene: s.n, take, heard: ws[i].w, as: right || "(dropped)" });
        if (right) ws[i] = { ...ws[i], w: right }; else ws.splice(i, 1);
      }
      const trimIn = Math.max(0, Math.round((flow ? ws[0].start : Math.min(e.speechIn, ws[0]?.start ?? e.speechIn)) - 80));
      const trimOut = Math.min(e.dur, Math.round((flow ? ws.at(-1).end : Math.max(e.speechOut, ws.at(-1)?.end ?? 0)) + 150));
      const speech = trimOut - trimIn;
      const shift = (x) => Math.round(x - trimIn + s.voIn);
      ws = ws.map((w) => ({ w: w.w, start: shift(w.start), end: Math.min(shift(w.end), s.voIn + speech) }));
      const rule = s.rule;
      if (rule === "fixed") ms = Math.max(s.ms, s.voIn + speech + 1000);
      // Product section (PO, 7 Dec 2026): driven by the take. ~0.3 s of the feature after the last word,
      // then the 0.6 s depth-drift that overlaps the next scene (SECTION_OVERLAP), so the silence between
      // takes stays ≈0.4–0.5 s.
      else if (rule === "flow") ms = ws.at(-1).end + 300 + SECTION_OVERLAP; // from the last spoken word, not the room tone
      else ms = s.voIn + speech + Number(rule.split("+")[1]);
      ms = frames(ms);
      vo = { file: file.slice(FILMS.length + 1), take, in: s.voIn, trimIn, trimOut, takeMs: e.dur, speechStart: s.voIn, speechEnd: s.voIn + speech, script: s.vo, text: ws.map((w) => w.w).join(" "), words: ws };
      diff.push(`${s.n}  script: ${s.vo}\n    spoken: ${vo.text}${rule === "fixed" && ms > s.ms ? `\n    (scene lengthened ${s.ms} → ${Math.round(ms)} ms to fit the take)` : ""}`);
    } else vo = { file: null, take, in: s.voIn, trimIn: null, trimOut: null, takeMs: null, script: s.vo, text: s.vo, words: placeholder(s) };
  }
  out.scenes[s.id] = { n: s.n, start: Math.round(at), duration: Math.round(ms), vo, ...(s.note ? { note: s.note } : {}) };
  at += ms;
}
out.total = Math.round(at);
// The product section (09–15) plays as one overlapping sequence: each scene starts SECTION_OVERLAP ms
// before the previous one ends. Starts below are section time.
{ const ids = Object.keys(out.scenes).filter((k) => Number(out.scenes[k].n) >= 9 && Number(out.scenes[k].n) <= 15); let t = 0; const starts = {};
  for (const id of ids) { starts[id] = Math.round(t); t += out.scenes[id].duration - SECTION_OVERLAP; }
  out.section = { id: "dd-product-section", overlap: SECTION_OVERLAP, ids, starts, total: Math.round(t + SECTION_OVERLAP) }; }
mkdirSync(join(root, "film-out/demo-day"), { recursive: true });
writeFileSync(OUT, JSON.stringify(out, null, 2) + "\n");
if (diff.length) console.log("Script vs spoken:\n" + diff.join("\n") + (out.corrections.length ? `\nCorrected mishearings: ${out.corrections.map((c) => `${c.scene}: "${c.heard}" → "${c.as}"`).join(", ")}` : ""));
console.log(`\n${out.status} timings → ${OUT}\ntotal ${(at / 1000).toFixed(2)} s (${Math.floor(at / 60000)}:${String(Math.round((at % 60000) / 1000)).padStart(2, "0")})`);
for (const [id, s] of Object.entries(out.scenes)) console.log(`  ${id.padEnd(22)} ${(s.start / 1000).toFixed(2).padStart(7)} → ${((s.start + s.duration) / 1000).toFixed(2).padStart(7)}  (${(s.duration / 1000).toFixed(2)} s)`);
