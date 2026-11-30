// node tests/perf/report.mjs before [after]  -> markdown tables
import { readFileSync } from "node:fs";
const load = (l) => JSON.parse(readFileSync(new URL(`./results/${l}.json`, import.meta.url)));
const [a, b] = process.argv.slice(2); const A = load(a), B = b ? load(b) : null; const r = (x) => (x == null ? "-" : Math.round(x)); const pair = (x, y) => (B ? `${r(x)} → **${r(y)}**` : r(x));
for (const [role, v] of Object.entries(A.roles)) { const w = B?.roles[role];
  console.log(`\n### ${role[0].toUpperCase() + role.slice(1)}\n\nLogin to dashboard: ${pair(v.loginMs, w?.loginMs)} ms\n\n| Route | TTFB ms | LCP ms | CLS | Transition to content ms | Skeleton ms | INP ms | Requests | Waterfall depth |\n|---|---|---|---|---|---|---|---|---|`);
  for (const [k, x] of Object.entries(v.routes)) { const y = w?.routes[k] ?? {}; console.log(`| \`${k}\` | ${pair(x.ttfb, y.ttfb)} | ${pair(x.lcp, y.lcp)} | ${B ? `${x.cls} → **${y.cls}**` : x.cls} | ${pair(x.tr, y.tr)} | ${pair(x.sk, y.sk)} | ${pair(x.inp, y.inp)} | ${pair(x.q, y.q)} | ${pair(x.depth, y.depth)} |`); } }
