// pnpm film:render [scene ...] [--stills] [--at=ms,ms] [--no-alpha] [--fps=30] [--blur=3] [--url=http://localhost:3200] [--port=3200] [--out=film-out]
//
// Renders launch-film scenes frame by frame. For each scene: open /film/<id>?render=1 in headless
// Chromium at the scene's size (1080×1920, device scale 1), drive window.__seek(ms) at --fps (default 30),
// screenshot every frame, then encode with ffmpeg:
//   film-out/<id>.mp4          H.264, CRF 16, 60fps, #FDFDFD background
//   film-out/<id>_alpha.mov    ProRes 4444 with alpha (UI only, transparent background)
//   film-out/stills/<id>.png   the scene's hero frame (registry `hero`)
// --stills renders only the hero still (plus --at=ms extras) and no video: what scene agents use.
// Without --url it starts its own dev server with NEXT_PUBLIC_FILM_MODE=1 on :3200 (own dist dir).
// Every request that is not to that server is aborted: scenes make no network or AI calls.
// Never run two renders at once.
import { execFileSync, spawn } from "node:child_process";
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const web = join(root, "apps/web");
// --out=<dir under the repo> sends renders elsewhere (Demo Day: --out=film-out/demo-day). Default unchanged.
const OUT = join(root, process.argv.slice(2).find((a) => a.startsWith("--out="))?.slice(6) ?? "film-out");
const args = process.argv.slice(2);
const flag = (n) => args.find((a) => a === `--${n}` || a.startsWith(`--${n}=`));
const val = (n) => flag(n)?.split("=")[1];
const STILLS_ONLY = Boolean(flag("stills"));
const ALPHA = !flag("no-alpha");
const AT = (val("at") ?? "").split(",").filter(Boolean).map(Number);
const FPS = Number(val("fps") ?? 30); // the edit's frame rate
// Motion blur: each output frame averages --blur sub-frames spread over a 180° shutter (half a frame),
// centred on the frame time. Still frames are unchanged; fast moves get a true, deterministic blur.
const SUB = Math.max(1, Number(val("blur") ?? 3));
const SHUTTER = 0.5;
const subTimes = (i, duration) => Array.from({ length: SUB }, (_, j) => Math.min(duration, Math.max(0, ((i + (SUB > 1 ? (j / (SUB - 1) - 0.5) * SHUTTER : 0)) * 1000) / FPS)));

const registry = readFileSync(join(web, "components/film/registry.ts"), "utf8");
const all = [...registry.matchAll(/\{ id: "([^"]+)"[^}]*?(?:size: \[(\d+), (\d+)\][^}]*?)?hero: (\d+) \}/g)].map((m) => ({ id: m[1], w: Number(m[2] ?? 1080), h: Number(m[3] ?? 1920), hero: Number(m[4]) }));
const wanted = args.filter((a) => !a.startsWith("--"));
const scenes = wanted.length ? all.filter((s) => wanted.includes(s.id)) : all;
if (wanted.length && scenes.length !== wanted.length) { console.error(`Unknown scene. Known: ${all.map((s) => s.id).join(", ")}`); process.exit(1); }

function findFfmpeg() {
  if (process.env.FFMPEG && existsSync(process.env.FFMPEG)) return process.env.FFMPEG;
  try { return execFileSync("which", ["ffmpeg"], { encoding: "utf8" }).trim() || null; } catch { return null; }
}
const ffmpeg = STILLS_ONLY ? null : findFfmpeg();
if (!STILLS_ONLY && !ffmpeg) console.warn("\nffmpeg is not installed, so frames will be rendered but not encoded.\nInstall it with:  brew install ffmpeg\nthen run pnpm film:render again (it re-encodes from scratch).\n");
// Review fallback only: Playwright ships a minimal ffmpeg (MJPEG in, VP8 out). Without a real
// ffmpeg, a film-out/preview/<id>.webm is made with it so motion can be reviewed. Not a deliverable.
function playwrightFfmpeg() {
  const cache = join(homedir(), "Library/Caches/ms-playwright");
  if (!existsSync(cache)) return null;
  for (const d of readdirSync(cache).filter((x) => x.startsWith("ffmpeg-")).sort().reverse()) { const f = readdirSync(join(cache, d)).find((x) => x.startsWith("ffmpeg")); if (f) return join(cache, d, f); }
  return null;
}
const previewFfmpeg = !STILLS_ONLY && !ffmpeg ? playwrightFfmpeg() : null;

// One render at a time across every checkout and worktree: a machine-wide lock directory.
// A stale lock (its process gone) is taken over.
const LOCK = join(tmpdir(), "epicenter-film-render.lock");
for (let waited = 0; ; waited++) {
  try { mkdirSync(LOCK); writeFileSync(join(LOCK, "pid"), String(process.pid)); break; }
  catch {
    let alive = false; try { process.kill(Number(readFileSync(join(LOCK, "pid"), "utf8")), 0); alive = true; } catch {}
    if (!alive) { rmSync(LOCK, { recursive: true, force: true }); continue; }
    if (waited % 30 === 0) console.log("Another render is running; waiting for it to finish…");
    await new Promise((r) => setTimeout(r, 2000));
  }
}
const unlock = () => { try { if (readFileSync(join(LOCK, "pid"), "utf8") === String(process.pid)) rmSync(LOCK, { recursive: true, force: true }); } catch {} };
process.on("exit", unlock); for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => process.exit(130));

// Server
let server = null; let BASE = val("url"); const PORT = val("port") ?? "3200";
if (!BASE) {
  BASE = `http://localhost:${PORT}`;
  const up = await fetch(`${BASE}/film`).then((r) => r.ok, () => false);
  if (!up) {
    console.log(`Starting the film dev server on :${PORT} (NEXT_PUBLIC_FILM_MODE=1)…`);
    server = spawn(process.execPath, [join(web, "node_modules/next/dist/bin/next"), "dev", "-p", PORT], { cwd: web, env: { ...process.env, NEXT_PUBLIC_FILM_MODE: "1", NEXT_DIST_DIR: `.next-film-${PORT}`, NEXT_TELEMETRY_DISABLED: "1", NEXT_PUBLIC_SENTRY_DSN: "" }, stdio: ["ignore", "ignore", "pipe"] });
    server.stderr.on("data", (d) => { const s = String(d); if (/error/i.test(s) && !/ExperimentalWarning/.test(s)) process.stderr.write(s); });
    process.on("exit", () => server?.kill());
    for (let i = 0; ; i++) { if (await fetch(`${BASE}/film`).then((r) => r.ok, () => false)) break; if (i > 240) { console.error("The film server did not start."); process.exit(1); } await new Promise((r) => setTimeout(r, 500)); }
  }
}

const { chromium } = createRequire(join(root, "tests/e2e/package.json"))("@playwright/test");
const browser = await chromium.launch();
const origin = new URL(BASE).origin;

async function open(scene, alpha) {
  const ctx = await browser.newContext({ viewport: { width: scene.w, height: scene.h }, deviceScaleFactor: 1, reducedMotion: "no-preference" });
  await ctx.route("**/*", (r) => { const u = r.request().url(); return u.startsWith(origin) && !u.includes("/monitoring") ? r.continue() : r.abort(); });
  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(e.message));
  const res = await page.goto(`${BASE}/film/${scene.id}?render=1${alpha ? "&alpha=1" : ""}`, { waitUntil: "load", timeout: 120000 });
  if (!res?.ok()) throw new Error(`/film/${scene.id} answered ${res?.status()} (is NEXT_PUBLIC_FILM_MODE=1 set on that server?)`);
  await page.waitForFunction(() => window.__film?.ready === true, null, { timeout: 60000 });
  await page.evaluate(() => window.__seek(0)); await page.waitForTimeout(250);
  if (errors.length) throw new Error(errors.join("\n"));
  const duration = await page.evaluate(() => window.__film.duration);
  return { ctx, page, duration };
}
const seek = (page, ms) => page.evaluate((m) => window.__seek(m), ms);

mkdirSync(join(OUT, "stills"), { recursive: true });
const results = [];
for (const scene of scenes) {
  const t0 = Date.now();
  process.stdout.write(`\n${scene.id} `);
  const { ctx, page, duration } = await open(scene, false);
  for (const [ms, name] of [[scene.hero, `${scene.id}.png`], ...AT.map((m) => [m, `${scene.id}@${m}.png`])]) { await seek(page, ms); await page.screenshot({ path: join(OUT, "stills", name) }); }
  if (STILLS_ONLY) { await ctx.close(); results.push(`${scene.id}: stills`); process.stdout.write("stills ✓"); continue; }

  const frames = Math.round((duration / 1000) * FPS);
  const passes = [{ alpha: false, page, ctx }];
  if (ALPHA) { const a = await open(scene, true); passes.push({ alpha: true, page: a.page, ctx: a.ctx }); }
  for (const pass of passes) {
    const dir = join(OUT, "frames", `${scene.id}${pass.alpha ? "_alpha" : ""}`);
    rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
    let preview = null;
    if (previewFfmpeg && !pass.alpha) {
      mkdirSync(join(OUT, "preview"), { recursive: true });
      preview = spawn(previewFfmpeg, ["-y", "-loglevel", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", String(FPS), "-i", "pipe:0", "-c:v", "libvpx", "-qmin", "0", "-qmax", "8", "-b:v", "30M", "-deadline", "good", "-cpu-used", "1", "-auto-alt-ref", "0", "-r", String(FPS), join(OUT, "preview", `${scene.id}.webm`)], { stdio: ["pipe", "inherit", "inherit"] });
    }
    for (let i = 0; i < frames; i++) {
      const ts = subTimes(i, duration);
      for (let j = 0; j < SUB; j++) {
        await seek(pass.page, ts[j]);
        const shot = () => pass.page.screenshot({ path: join(dir, `${String(i * SUB + j).padStart(6, "0")}.png`), omitBackground: pass.alpha });
        try { await shot(); } catch { await seek(pass.page, ts[j]); await shot(); } // one retry: long renders occasionally stall a capture
      }
      if (preview) { const jpg = await pass.page.screenshot({ type: "jpeg", quality: 95 }); if (!preview.stdin.write(jpg)) await new Promise((r) => preview.stdin.once("drain", r)); }
      if (i % FPS === 0) process.stdout.write(pass.alpha ? "a" : ".");
    }
    if (preview) { preview.stdin.end(); await new Promise((r) => preview.on("close", r)); }
    await pass.ctx.close();
    if (!ffmpeg) continue;
    // Known issue: an alpha clip that goes from transparent to fully opaque mid-clip drops frames with
    // --blur>1 (Chromium writes opaque frames as RGB PNGs; the filtergraph re-inits and select's counter
    // resets). Render those at --fps=90 --blur=1 and average sub-frames downstream (assemble-final.py).
    const input = ["-y", "-loglevel", "error", "-framerate", String(FPS * SUB), "-i", join(dir, "%06d.png"), ...(SUB > 1 ? ["-vf", `tmix=frames=${SUB},select='eq(mod(n+1,${SUB}),0)',setpts=N/(${FPS}*TB)`] : [])];
    if (pass.alpha) execFileSync(ffmpeg, [...input, "-c:v", "prores_ks", "-profile:v", "4444", "-pix_fmt", "yuva444p10le", "-vendor", "apl0", "-r", String(FPS), join(OUT, `${scene.id}_alpha.mov`)], { stdio: "inherit" });
    else execFileSync(ffmpeg, [...input, "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-movflags", "+faststart", "-r", String(FPS), join(OUT, `${scene.id}.mp4`)], { stdio: "inherit" });
    rmSync(dir, { recursive: true, force: true });
  }
  results.push(`${scene.id}: ${(frames / FPS).toFixed(2)}s, ${frames} frames${ffmpeg ? "" : ` (frames kept in film-out/frames, not encoded${previewFfmpeg ? "; review copy in film-out/preview" : ""})`} [${((Date.now() - t0) / 1000).toFixed(0)}s]`);
}
await browser.close(); server?.kill();
console.log(`\n\n${results.join("\n")}`);
process.exit(0);
