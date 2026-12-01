import { join } from "node:path";
import PDFDocument from "pdfkit";
import { PARTS } from "../../../packages/ai/src/portrait";
import { fmtDate } from "@/lib/opportunity-view";
import type { PlanPdfData } from "@/lib/plan-pdf-data";

// TTF, not WOFF2: pdfkit embeds WOFF2 outlines corrupted and says nothing. The
// files in fonts/pdf are lossless decompressions of the ones the app serves.
// Rendered in this process from local fonts: no browser, no outside service.
const INK = "#000000", SOFT = "#5F5F59", FAINT = "#85857E", YELLOW = "#EDC001", WASH = "#FFF0A8", LINE = "#E8E8E2", PANEL = "#FAFAF7";
const L = 56, R = 56, W = 595.28, H = 841.89, CW = W - L - R, BOTTOM = H - 72;
const HORIZON = { now: ["Now", "This month"], next: ["Next", "This term"], later: ["Later", "Before applying"] } as const;

export function renderPlanPdf(d: PlanPdfData, meta: { preview: boolean; approvedAt?: string; approver?: string | null }): Promise<Buffer> {
  const doc = new PDFDocument({ size: "A4", margins: { top: 64, bottom: 0, left: L, right: R }, bufferPages: true, info: { Title: `Profile Plan: ${d.name}`, Author: "Epicenter" } });
  const chunks: Buffer[] = []; doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((ok, no) => { doc.on("end", () => ok(Buffer.concat(chunks))); doc.on("error", no); });
  const dir = join(process.cwd(), "app/fonts/pdf");
  for (const [n, f] of [["r", "400"], ["m", "500"], ["b", "700"]]) doc.registerFont(n!, join(dir, `Satoshi-${f}.ttf`));
  const room = (h: number) => { if (doc.y + h > BOTTOM) { doc.addPage(); doc.y = 64; } };
  const text = (s: string, font: "r" | "m" | "b", size: number, color: string, o: PDFKit.Mixins.TextOptions = {}, x = L) => doc.font(font).fontSize(size).fillColor(color).text(s, x, doc.y, { width: CW, ...o });
  const highlight = (s: string, size: number) => {
    doc.font("b").fontSize(size); const w = Math.min(doc.widthOfString(s), CW);
    doc.rect(L - 3, doc.y + size * 0.62, w + 6, size * 0.5).fill(YELLOW); text(s, "b", size, INK);
  };
  const section = (title: string, need = 110) => { room(need); doc.y += 22; highlight(title, 17); doc.y += 10; };
  const row = (k: string, v: string) => { const h = Math.max(16, doc.font("r").fontSize(10.5).heightOfString(v, { width: CW - 130 })); room(h + 6); const y = doc.y; doc.font("r").fontSize(10.5).fillColor(SOFT).text(k, L, y, { width: 120 }); doc.font("m").fillColor(INK).text(v, L + 130, y, { width: CW - 130 }); doc.y = y + h + 6; };

  // Cover band
  doc.font("b").fontSize(11).fillColor(INK).text("Epicenter", L, 56); doc.font("r").fontSize(10).fillColor(SOFT).text(d.term, L, 57, { width: CW, align: "right" });
  doc.y = 128; text("Profile Plan", "m", 15, SOFT); doc.y += 4; highlight(d.name, 40); doc.y += 6;
  text([d.grade ? `Grade ${d.grade}` : null, d.major ? `Aiming for ${d.major}` : null].filter(Boolean).join("  ·  "), "r", 13, INK); doc.y += 4;
  text(meta.preview ? "Preview. Not yet approved by the counsellor, so not for sharing." : `Approved ${fmtDate(meta.approvedAt!)}${meta.approver ? ` by ${meta.approver}` : ""}`, "r", 10, meta.preview ? "#8A413B" : SOFT);

  section("Profile overview");
  row("Stage", d.stage); if (d.career) row("Career interest", d.career); if (d.countries.length) row("Countries", d.countries.join(", ")); if (d.hobbies.length) row("Interests", d.hobbies.join(", "));

  if (d.portrait.length) {
    section("Who you are", 160);
    for (const [parts, name] of PARTS) {
      const xs = parts.flatMap((p) => d.portrait.filter((s) => s.part === p)); if (!xs.length) continue;
      room(60); text(name, "b", 10.5, SOFT); doc.y += 4;
      for (const s of xs) {
        doc.font("r").fontSize(11.5); const h = doc.heightOfString(s.text, { width: CW - 14, lineGap: 3 }); room(h + 8); const y = doc.y;
        // What was said is marked; what was measured is not.
        if (s.kind === "told") doc.rect(L, y, 3.5, h - 2).fill(YELLOW);
        doc.font("r").fontSize(11.5).fillColor(INK).text(s.text, L + 14, y, { width: CW - 14, lineGap: 3 }); doc.y = y + h + 5;
      }
      doc.y += 6;
    }
    text("Marked lines are what was said directly. The rest is what the answers suggest.", "r", 9, FAINT);
  }

  section("Grades and predictions");
  if (d.ibTotal) { const y = doc.y; doc.font("b").fontSize(28).fillColor(INK).text(String(d.ibTotal), L, y, { lineBreak: false }); doc.font("r").fontSize(11).fillColor(SOFT).text("predicted out of 45", L + 44, y + 15, { lineBreak: false }); doc.y = y + 48; }
  if (!d.subjects.length) text("No subjects recorded yet.", "r", 10.5, SOFT);
  for (const s of d.subjects) { room(22); const y = doc.y; doc.font("r").fontSize(10.5).fillColor(INK).text(s.name, L, y, { width: CW - 60 }); doc.font("b").fillColor(s.predicted ? INK : FAINT).text(s.predicted ? String(s.predicted) : "Not set", L, y, { width: CW, align: "right" }); doc.moveTo(L, y + 17).lineTo(W - R, y + 17).lineWidth(0.5).stroke(LINE); doc.y = y + 22; }
  if (d.scores.length) { doc.y += 4; row("Test scores", d.scores.map(([k, v]) => `${k} ${v}`).join(", ")); }

  section("Activities and achievements");
  if (!d.activities.length && !d.achievements.length) text("Nothing recorded yet.", "r", 10.5, SOFT);
  for (const a of d.activities) { room(36); text(a.activity, "m", 11, INK); const sub = [a.role, a.duration].filter(Boolean).join("  ·  "); if (sub) text(sub, "r", 10, SOFT); doc.y += 6; }
  for (const a of d.achievements) { room(40); text(a.title, "m", 11, INK); text([a.level[0]!.toUpperCase() + a.level.slice(1), a.date ? fmtDate(a.date) : null, a.description].filter(Boolean).join("  ·  "), "r", 10, SOFT); doc.y += 6; }

  section("The plan", 150);
  for (const h of ["now", "next", "later"] as const) {
    const items = d.plan.filter((i) => i.horizon === h); if (!items.length) continue;
    room(90); const y = doc.y; doc.font("b").fontSize(13).fillColor(INK).text(HORIZON[h][0], L, y, { continued: true }).font("r").fontSize(10).fillColor(SOFT).text(`   ${HORIZON[h][1]}`); doc.y += 6;
    for (const i of items) {
      const when = !i.date ? "Date not published" : i.dateKind === "deadline" ? `Closes ${fmtDate(i.date)}` : i.dateKind === "expected" ? "Expected, date not confirmed" : `Aim to finish by ${fmtDate(i.date)}`; const why = i.reasons.slice(0, 4).join(". ");
      const th = doc.font("m").fontSize(11).heightOfString(i.title, { width: CW - 28 }); const wh = why ? doc.font("r").fontSize(9.5).heightOfString(`${why}.`, { width: CW - 28, lineGap: 1.5 }) : 0; const total = th + wh + 36;
      room(total + 8); const top = doc.y; doc.roundedRect(L, top, CW, total, 8).fillAndStroke(PANEL, LINE);
      doc.font("m").fontSize(11).fillColor(INK).text(i.title, L + 14, top + 10, { width: CW - 28 }); doc.font("b").fontSize(9.5).fillColor(INK).text(`${when}  ·  about ${i.hours} hours`, L + 14, doc.y + 2, { width: CW - 28 });
      if (why) doc.font("r").fontSize(9.5).fillColor(SOFT).text(`${why}.`, L + 14, doc.y + 2, { width: CW - 28, lineGap: 1.5 }); doc.y = top + total + 8;
    }
    doc.y += 6;
  }

  section("The path forward");
  row("Target course", d.major ?? "Not decided yet"); row("Countries", d.countries.join(", ") || "Not decided yet");
  if (d.universities.length) { doc.y += 4; for (const u of d.universities) { room(34); text(u.name, "m", 11, INK); text([u.course, u.category ? u.category[0]!.toUpperCase() + u.category.slice(1) : null].filter(Boolean).join("  ·  ") || " ", "r", 10, SOFT); doc.y += 5; } } else row("Universities", "No approved universities yet");
  doc.y += 8; room(30); text("Dates marked as closing come from official pages. Others are expectations or suggestions. Fit and plans are guidance, never a prediction of admission.", "r", 8.5, FAINT);

  const { count } = doc.bufferedPageRange();
  for (let i = 0; i < count; i++) {
    doc.switchToPage(i);
    if (meta.preview) { doc.save().rotate(-35, { origin: [W / 2, H / 2] }).font("b").fontSize(86).fillOpacity(0.06).fillColor(INK).text("PREVIEW", 0, H / 2 - 50, { width: W, align: "center", lineBreak: false }).restore(); }
    doc.rect(L, H - 46, 18, 3).fill(YELLOW);
    doc.font("r").fontSize(8.5).fillColor(FAINT).text(`${d.name}  ·  ${d.term}`, L + 28, H - 50, { lineBreak: false }); doc.text(`${i + 1} of ${count}`, W - R - 60, H - 50, { width: 60, align: "right", lineBreak: false });
  }
  doc.end();
  return done;
}
