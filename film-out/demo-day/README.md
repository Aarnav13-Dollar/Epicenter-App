# Demo Day Pitch Video (16:9)

`Demo Day Pitch Video v2.mp4` (current, on the real voiceover) and `Demo Day Pitch Video.mp4` (v1, placeholder timings): 1920×1080, 30 fps, H.264 CRF 16, AAC 48 kHz. Also copied to the outer project folder.

| Path | What |
|---|---|
| `vo-timings.json` | Scene order, lengths and VO word times. `status` says placeholder or real. |
| `reference/` | Step 0 captures of the real workflows (1920×1080 @2x) and per-flow `.webm` recordings. |
| `dd-*.mp4` | Each scene, rendered by `pnpm film:render <id> --out=film-out/demo-day --no-alpha`. |
| `stills/` | Hero stills, plus `final-<id>.png` hold frames taken from the final file. |
| `work/` | Scene 01 panel, concat list, the mix. Regenerable. |

## Re-time on the real takes

1. Takes go in `../VO updated/` or `../VO Demo Day/` as `1.m4a` … `16.m4a` (take N = scene N+1), plus an optional `music.*`.
2. `node scripts/film/dd-timings.mjs --real --model=/path/to/ggml-small.en.bin` (local whisper.cpp; audio never leaves the machine).
3. `pnpm film:render $(grep -o 'id: "dd-[^"]*"' apps/web/components/film/registry.ts | cut -d'"' -f2) --out=film-out/demo-day --no-alpha`
4. `python3 scripts/film/dd-assemble.py`

The voice is used as delivered, with only the silent edges trimmed; the music is lowered under it per scene. See `scripts/film/dd-assemble.py`.
