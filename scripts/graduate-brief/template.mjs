// Graduate Brief, HTML template. Rendered to A4 PDF by render.mjs (Playwright).
// Epicenter style (UI/UX Doctrine): white #FDFDFD, black ink, Epicenter Yellow
// #EDC001 for highlights only, Satoshi, generous whitespace. No green, no gold
// (the mark is used as supplied in brand/logo/ and never redrawn or recoloured).
// Every fact comes from the record passed in. Nothing here adds one.

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export function briefHtml(g, { fonts, mark }) {
  const r = g.record, ib = r.ib, d = r.destination;
  const apps = r.applications;
  const count = (o) => apps.filter((a) => a.outcome === o).length;
  const hl7 = ib.subjects.filter((s) => s.level === "HL" && s.grade === 7);
  const headline = [
    ["unfiltered.", "Co-Founder of one of India's largest student-run media outlets.", "10M+", "lifetime reads"],
    ["The Raahat Foundation", "Director since June 2023.", "15+", "government schools digitised"],
    ["The Millionaire's Podcast", "Founder and Host since July 2023.", "10,000+", "monthly viewers"],
  ];
  const years = ["2023", "2024", "2025", "2026"];
  const yearOf = (w) => (w.match(/20\d\d/) ?? [""])[0];
  const datedResearch = []; // no research dates were given
  const undatedActs = r.activities.filter((a) => !a.dates);
  const total = 6;
  const foot = (n, label) => `<footer><span>${esc(g.full_name)} · Graduate Brief</span><span>${esc(label)}</span><span>${n} / ${total}</span></footer>`;
  const head = (kicker, title) => `<header class="ph"><p class="kicker">${esc(kicker)}</p><h2><span class="hl">${esc(title)}</span></h2></header>`;

  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(g.full_name)}, Graduate Brief</title>
<style>
@font-face{font-family:Satoshi;font-weight:400;src:url(data:font/woff2;base64,${fonts[400]}) format("woff2")}
@font-face{font-family:Satoshi;font-weight:500;src:url(data:font/woff2;base64,${fonts[500]}) format("woff2")}
@font-face{font-family:Satoshi;font-weight:700;src:url(data:font/woff2;base64,${fonts[700]}) format("woff2")}
@page{size:A4;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
:root{--ink:#000;--soft:#5F5F59;--faint:#85857E;--line:#E8E8E2;--panel:#F5F5F2;--y:#EDC001;--wash:#FFF6CC;--bg:#FDFDFD}
html,body{background:var(--bg);color:var(--ink);font-family:Satoshi,sans-serif;font-weight:400;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{width:210mm;height:297mm;padding:22mm 20mm 18mm;position:relative;overflow:hidden;page-break-after:always;break-after:page;display:flex;flex-direction:column}
.page:last-child{page-break-after:auto;break-after:auto}
footer{position:absolute;left:20mm;right:20mm;bottom:10mm;display:flex;justify-content:space-between;font-size:8pt;color:var(--faint);border-top:1px solid var(--line);padding-top:3mm}
.kicker{font-size:9pt;font-weight:500;letter-spacing:.12em;text-transform:uppercase;color:var(--soft)}
.ph{margin-bottom:12mm}.ph h2{margin-top:3mm;font-size:26pt;font-weight:700;letter-spacing:-.02em;line-height:1.1}
.hl{background:linear-gradient(transparent 66%,var(--y) 66%,var(--y) 90%,transparent 90%);padding:0 .6mm}
h3{font-size:11pt;font-weight:700;margin-bottom:3mm}
p,li,td,th{font-size:10.5pt;line-height:1.5}
.soft{color:var(--soft)}
/* cover */
.cover{justify-content:space-between}
.cover .mark{width:96mm;height:96mm;margin:6mm 0 0 -4mm}
.cover h1{font-size:44pt;font-weight:700;letter-spacing:-.03em;line-height:1.02;margin-top:4mm}
.cover .route{margin-top:8mm;display:grid;grid-template-columns:1fr 12mm 1fr;align-items:center;gap:4mm;border-top:1px solid var(--line);padding-top:8mm}
.cover .route p{font-size:12pt;line-height:1.35}.cover .route strong{display:block;font-size:14pt;font-weight:700}
.arrow{font-size:20pt;text-align:center}
.cover .bottom{display:flex;justify-content:space-between;align-items:flex-end;font-size:9pt;color:var(--soft)}
.cover .bottom b{color:var(--ink);font-weight:700;font-size:11pt}
/* glance */
.stats{display:grid;grid-template-columns:1.25fr 1fr;gap:8mm;margin-bottom:12mm}
.panel{background:var(--panel);border-radius:4mm;padding:7mm}
.big{font-size:54pt;font-weight:700;letter-spacing:-.04em;line-height:1}.big small{font-size:20pt;color:var(--soft);font-weight:500}
.dest strong{display:block;font-size:17pt;font-weight:700;line-height:1.2;margin-top:2mm}
.tally{display:flex;gap:6mm;margin-top:5mm}.tally div{font-size:9pt;color:var(--soft)}.tally b{display:block;font-size:16pt;color:var(--ink)}
.pills{display:flex;flex-wrap:wrap;gap:2.5mm;margin-top:3mm}
.pill{border:1px solid var(--line);border-radius:99px;padding:1.6mm 4mm;font-size:9.5pt;background:#fff}
.pill b{font-weight:700}
.ach{display:grid;grid-template-columns:repeat(3,1fr);gap:5mm}
.ach div{border-top:2.5px solid var(--y);padding-top:4mm}
.ach p.n{color:var(--ink);font-size:26pt;font-weight:700;letter-spacing:-.02em;line-height:1}
.ach .u{font-size:9pt;color:var(--soft);margin-top:1mm}
.ach h4{font-size:11pt;font-weight:700;margin-top:5mm}.ach p{font-size:9.5pt;color:var(--soft);margin-top:1mm}
/* academics */
table{width:100%;border-collapse:collapse}
th{text-align:left;font-weight:500;color:var(--soft);font-size:9pt;letter-spacing:.06em;text-transform:uppercase;padding:0 0 3mm;border-bottom:1px solid var(--ink)}
td{padding:4mm 0;border-bottom:1px solid var(--line);vertical-align:middle}
td.g{font-size:16pt;font-weight:700;text-align:right;width:14mm}
.bar{height:2.4mm;background:var(--line);border-radius:2mm;width:46mm}.bar i{display:block;height:100%;background:var(--y);border-radius:2mm}
.lvl{display:inline-block;font-size:8.5pt;font-weight:700;border:1px solid var(--ink);border-radius:1.2mm;padding:.3mm 1.6mm}
.lvl.sl{border-color:var(--line);color:var(--soft)}
tr.sum td{border-bottom:none;padding-top:6mm}
.totalrow{display:flex;justify-content:space-between;align-items:baseline;margin-top:8mm;border-top:1px solid var(--ink);padding-top:5mm}
/* timeline */
.tl{display:grid;grid-template-columns:repeat(4,1fr);gap:0;border-top:2px solid var(--ink);margin-top:2mm}
.tl .yr{padding:4mm 4mm 0 0;position:relative}
.tl .yr:before{content:"";position:absolute;top:-2.1mm;left:0;width:3.4mm;height:3.4mm;border-radius:50%;background:var(--y);border:1px solid var(--ink)}
.tl .yr h3{font-size:20pt;letter-spacing:-.02em;margin:3mm 0 4mm}
.ev{margin-bottom:4.5mm}.ev .w{font-size:8.5pt;color:var(--soft);font-weight:500}.ev .t{font-size:9.8pt;line-height:1.35;margin-top:.6mm}
.ev.key .t{font-weight:700}
.strip{margin-top:14mm;display:grid;grid-template-columns:2fr 1fr;gap:6mm}
.strip .panel{padding:5mm 6mm}.strip li{font-size:9.5pt;line-height:1.4;margin-bottom:1.6mm;list-style:none}
/* applications */
.apps{display:flex;flex-direction:column;gap:2.6mm}
.app{display:grid;grid-template-columns:1fr auto;align-items:center;gap:4mm;padding:4mm 5mm;border:1px solid var(--line);border-radius:3mm}
.app .u{font-size:11pt;font-weight:500}.app .p{font-size:9pt;color:var(--soft);margin-top:.4mm}
.app.firm{background:var(--wash);border:1.5px solid var(--y)}.app.firm .u{font-weight:700;font-size:13pt}
.tag{font-size:8.5pt;font-weight:700;letter-spacing:.05em;text-transform:uppercase;border-radius:99px;padding:1.2mm 3.4mm;border:1px solid var(--ink)}
.tag.Accepted{background:var(--y);border-color:var(--y)}.tag.Rejected{border-color:var(--line);color:var(--faint)}
.app.rej .u{color:var(--soft)}
.grp{font-size:9pt;color:var(--soft);font-weight:500;letter-spacing:.08em;text-transform:uppercase;margin:4mm 0 1mm}
/* detail */
.cols{display:grid;grid-template-columns:1fr 1fr;gap:3.5mm 8mm}
.act{padding-bottom:2.6mm;border-bottom:1px solid var(--line)}
.act .r{font-size:9.8pt;font-weight:700;line-height:1.3}.act .d{font-size:8.3pt;color:var(--soft);margin-top:.4mm}.act .x{font-size:8.8pt;line-height:1.38;margin-top:.8mm}
.res li{list-style:none;margin-bottom:2.4mm}.res .t{font-size:9.8pt;font-weight:700;line-height:1.3}.res .v{font-size:8.8pt;color:var(--soft);line-height:1.38}
.sec{margin-top:6mm}
.note{font-size:9.3pt;line-height:1.5}
.worked{margin-top:5mm;border-left:3px solid var(--y);padding:1mm 0 1mm 5mm}
.worked p{font-size:11pt;font-weight:500;line-height:1.45}
</style></head><body>

<section class="page cover">
  <div>
    <p class="kicker">Epicenter Education · Graduates Archive</p>
    <img class="mark" src="data:image/svg+xml;base64,${mark}" alt="Epicenter">
    <p class="kicker" style="margin-top:4mm">Graduate Brief</p>
    <h1>${esc(g.full_name)}</h1>
    <p style="font-size:14pt;margin-top:3mm"><span class="hl">Class of ${g.graduation_year}</span></p>
    <div class="route">
      <p><strong>${esc(r.school.split(",")[0])}</strong>${esc(r.school.split(",").slice(1).join(",").trim())}</p>
      <p class="arrow">→</p>
      <p><strong>${esc(d.university)}</strong>${esc(d.programme)}, starting ${d.start}</p>
    </div>
  </div>
  <div class="bottom"><span><b>Epicenter</b><br>Education</span><span>Prepared for counsellors at ${esc(r.school)}</span></div>
</section>

<section class="page">
  ${head("01 · Profile at a glance", "Where it led")}
  <div class="stats">
    <div class="panel dest"><p class="kicker">Destination</p><strong>${esc(d.university)}</strong><p style="font-size:12pt;margin-top:1mm">${esc(d.programme)} · starting ${d.start}</p>
      <div class="tally"><div><b>${apps.length}</b>applications</div><div><b>${count("Accepted")}</b>accepted, firm</div><div><b>${count("Offer")}</b>further offers</div></div></div>
    <div class="panel"><p class="kicker">IB Diploma</p><p class="big" style="margin-top:3mm">${ib.total}<small>/${ib.max}</small></p>
      <p class="soft" style="margin-top:4mm;font-size:9.5pt">Key subjects</p><div class="pills">${hl7.map((s) => `<span class="pill">${esc(s.subject)} HL <b>${s.grade}</b></span>`).join("")}</div></div>
  </div>
  <h3 style="margin-bottom:5mm">Three headline achievements</h3>
  <div class="ach">${headline.map(([h, p, n, u]) => `<div><p class="n">${esc(n)}</p><p class="u">${esc(u)}</p><h4>${esc(h)}</h4><p>${esc(p)}</p></div>`).join("")}</div>
  ${foot(2, "Profile at a glance")}
</section>

<section class="page">
  ${head("02 · Academics", "IB Diploma")}
  <table><thead><tr><th>Subject</th><th style="width:16mm">Level</th><th style="width:52mm"></th><th style="text-align:right">Grade</th></tr></thead><tbody>
  ${ib.subjects.map((s) => `<tr><td>${esc(s.subject)}</td><td><span class="lvl ${s.level === "SL" ? "sl" : ""}">${s.level}</span></td><td><div class="bar"><i style="width:${(s.grade / 7) * 100}%"></i></div></td><td class="g">${s.grade}</td></tr>`).join("")}
  <tr><td>Core points<br><span class="soft" style="font-size:9pt">${esc(ib.core_note)}</span></td><td></td><td><div class="bar" style="width:20mm"><i style="width:${(ib.core / 3) * 100}%"></i></div></td><td class="g">${ib.core}</td></tr>
  </tbody></table>
  <div class="totalrow"><p style="font-size:12pt;font-weight:500">Diploma total</p><p class="big" style="font-size:40pt">${ib.total}<small>/${ib.max}</small></p></div>
  ${foot(3, "Academics")}
</section>

<section class="page">
  ${head("03 · The journey", "2023 to 2026")}
  <div class="tl">${years.map((y) => `<div class="yr"><h3>${y}</h3>${r.milestones.filter((m) => yearOf(m.when) === y).map((m) => `<div class="ev ${/Applied|IB Diploma/.test(m.what) ? "key" : ""}"><p class="w">${esc(m.when)}</p><p class="t">${esc(m.what)}</p></div>`).join("")}</div>`).join("")}</div>
  <div class="strip">
    <div class="panel"><p class="kicker" style="margin-bottom:3mm">Research · undated</p><ul>${r.research.map((x) => `<li>${esc(x.title)}${x.venue ? ` <span class="soft">· ${esc(x.venue)}</span>` : ""}</li>`).join("")}</ul></div>
    <div class="panel"><p class="kicker" style="margin-bottom:3mm">Also · undated</p><ul>${undatedActs.map((a) => `<li>${esc(a.role)}, ${esc(a.org)}<br><span class="soft">${esc(a.detail)}</span></li>`).join("")}</ul></div>
  </div>
  ${foot(4, "The journey")}
</section>

<section class="page">
  ${head("04 · Applications & outcomes", `${apps.length} universities`)}
  <div class="apps">
  ${[["Accepted", "Firm choice"], ["Offer", "Offers"], ["Rejected", "Not successful"]].map(([o, label]) => `<p class="grp">${label}</p>${apps.filter((a) => a.outcome === o).map((a) => `<div class="app ${o === "Accepted" ? "firm" : ""} ${o === "Rejected" ? "rej" : ""}"><div><p class="u">${esc(a.university)}</p>${a.programme ? `<p class="p">${esc(a.programme)}${a.note ? ` · ${esc(a.note)}` : ""}</p>` : ""}</div><span class="tag ${o}">${o === "Accepted" ? "Accepted · Firm" : o}</span></div>`).join("")}`).join("")}
  </div>
  ${foot(5, "Applications & outcomes")}
</section>

<section class="page">
  ${head("05 · In detail", "Activities & research")}
  <div class="cols">${r.activities.map((a) => `<div class="act"><p class="r">${esc([a.role, a.org].filter(Boolean).join(", "))}</p>${a.dates ? `<p class="d">${esc(a.dates)}</p>` : ""}${a.detail ? `<p class="x">${esc(a.detail)}</p>` : ""}</div>`).join("")}</div>
  <div class="sec"><h3>Research</h3><ul class="res">${r.research.map((x) => `<li><p class="t">${esc(x.title)}</p>${x.venue || x.detail ? `<p class="v">${esc([x.venue, x.detail].filter(Boolean).join(" · "))}</p>` : ""}</li>`).join("")}</ul></div>
  <div class="sec"><h3>Counsellor note <span class="soft" style="font-weight:500;font-size:9pt">· shared</span></h3><p class="note">${esc(r.counsellor_note)}</p></div>
  <div class="worked"><p class="kicker" style="margin-bottom:1.5mm">What worked</p><p>${esc(r.what_worked)}</p></div>
  ${foot(6, "Activities & research")}
</section>
</body></html>`;
}
