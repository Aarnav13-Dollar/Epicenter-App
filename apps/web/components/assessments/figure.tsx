import type { Cell, Figure } from "@/lib/assessments";

const FILL = ["none", "#D7D7CF", "#000000"];
function Shape({ shape, fill, rot, x, y, r }: { shape: string; fill: number; rot: number; x: number; y: number; r: number }) {
  const p = { fill: FILL[fill], stroke: "#000", strokeWidth: 2, strokeLinejoin: "round" as const };
  const body = shape === "circle" ? <circle r={r} {...p} /> : shape === "square" ? <rect x={-r} y={-r} width={2 * r} height={2 * r} {...p} />
    : shape === "triangle" ? <path d={`M0 ${-r}L${r} ${r * 0.85}L${-r} ${r * 0.85}Z`} {...p} />
    : <path d={`M${-r * 0.35} ${r}V${-r * 0.1}H${-r}L0 ${-r}L${r} ${-r * 0.1}H${r * 0.35}V${r}Z`} {...p} fill="#000" />;
  return <g transform={`translate(${x} ${y}) rotate(${rot})`}>{body}</g>;
}
function CellG({ c, x, y }: { c: Cell; x: number; y: number }) {
  const r = c.n === 1 ? 18 : 10;
  return <g>{Array.from({ length: c.n }, (_, i) => <Shape key={i} {...c} r={r} x={x + 40 + (i - (c.n - 1) / 2) * 25} y={y + 40} />)}</g>;
}
// Isometric cubes, drawn back to front. Geometry must match definitions.mjs.
function Cubes({ cubes }: { cubes: [number, number, number][] }) {
  const u = 22; const P = (x: number, y: number, z: number) => [(x - y) * u * 0.866, (x + y) * u * 0.5 - z * u] as const;
  const faces = [...cubes].sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]).flatMap(([x, y, z]) => [
    { f: "#FFFFFF", v: [P(x, y, z + 1), P(x + 1, y, z + 1), P(x + 1, y + 1, z + 1), P(x, y + 1, z + 1)] },
    { f: "#E8E8E2", v: [P(x + 1, y, z), P(x + 1, y + 1, z), P(x + 1, y + 1, z + 1), P(x + 1, y, z + 1)] },
    { f: "#BDBDB4", v: [P(x, y + 1, z), P(x + 1, y + 1, z), P(x + 1, y + 1, z + 1), P(x, y + 1, z + 1)] },
  ]);
  const xs = faces.flatMap((f) => f.v.map((p) => p[0])); const ys = faces.flatMap((f) => f.v.map((p) => p[1]));
  const [x0, y0] = [Math.min(...xs) - 4, Math.min(...ys) - 4];
  return (
    <svg viewBox={`${x0} ${y0} ${Math.max(...xs) - x0 + 4} ${Math.max(...ys) - y0 + 4}`} className="h-28 w-full" aria-hidden>
      {faces.map((f, i) => <polygon key={i} points={f.v.map((p) => p.join(",")).join(" ")} fill={f.f} stroke="#000" strokeWidth="1.5" strokeLinejoin="round" />)}
    </svg>
  );
}
export function FigureView({ figure }: { figure: Figure }) {
  if (figure.type === "cubes") return <Cubes cubes={figure.cubes} />;
  if (figure.type === "cell") return <svg viewBox="0 0 80 80" className="mx-auto size-20" aria-hidden><CellG c={figure.cell} x={0} y={0} /></svg>;
  return (
    <svg viewBox="-2 -2 244 244" className="mx-auto size-60" role="img" aria-label="A three by three pattern with the last square missing">
      {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => {
        const x = (i % 3) * 80; const y = Math.floor(i / 3) * 80;
        return <g key={i}><rect x={x} y={y} width={80} height={80} fill={i === 8 ? "#FFF8D2" : "#fff"} stroke="#D7D7CF" />
          {figure.cells[i] ? <CellG c={figure.cells[i]} x={x} y={y} /> : <text x={x + 40} y={y + 50} textAnchor="middle" fontSize="28" fontWeight="700">?</text>}</g>;
      })}
    </svg>
  );
}
