// Stage 16 Agent E: the verified-source importers. No network: pages are mocked.
import { describe, expect, it, vi } from "vitest";
import { parseCsv, makeFetcher, norm, numberOnPage, dateInText } from "../../../packages/db/seed/lib/source-check.mjs";
import { groupRows, verifyAll, buildSql, buildReport, verifyFact } from "../../../packages/db/seed/universities/lib.mjs";
import { verifySchoolCsv, buildOpportunitySql, fromChecked, PILOT_SCHOOL_ID } from "../../../packages/db/seed/opportunities/school-lib.mjs";

const PAGES: Record<string, { status: number; html: string }> = {
  "https://www.example.ac.uk/": { status: 200, html: "<html><body><h1>Example University</h1></body></html>" },
  "https://www.example.ac.uk/about": { status: 200, html: "<p>Example was <b>founded in 1900</b> and today has more than 28,500&nbsp;students in Exampleton.</p>" },
  "https://www.example.ac.uk/economics": { status: 200, html: "<div>Entry: 38 points overall, with 6 in HL Mathematics.</div><ul><li>Economics BSc</li><li>Philosophy BA</li></ul>" },
  "https://www.example.ac.uk/gone": { status: 404, html: "Not found" },
  "https://club.example.org/contest": { status: 200, html: "<p>Entries close on 14 January 2027. Open to schools in India.</p>" },
};
const fakeFetch = () => vi.fn(async (input: RequestInfo | URL) => {
  const p = PAGES[String(input)] ?? { status: 0, html: "" };
  if (!p.status) throw new TypeError("fetch failed");
  return { status: p.status, headers: { get: () => "text/html" }, text: async () => p.html } as unknown as Response;
});
const pages = () => makeFetcher({ fetchImpl: fakeFetch(), delayMs: 0 });

const UNI_CSV = `university,country,field,value,source_url,evidence,year,note
Example University,United Kingdom,,,,,,
Example University,United Kingdom,website,https://www.example.ac.uk/,,,2026,
Example University,United Kingdom,founded_year,1900,https://www.example.ac.uk/about,founded in 1900,2026,
Example University,United Kingdom,enrolment,28500,https://www.example.ac.uk/about,"more than 28,500 students",2025,
Example University,United Kingdom,city,Exampleton,https://www.example.ac.uk/about,students in Exampleton,2026,
Example University,United Kingdom,typical_ib_points,38,https://www.example.ac.uk/economics,38 points overall,2027,Economics BSc
Example University,United Kingdom,courses,Economics BSc;Philosophy BA,https://www.example.ac.uk/economics,,2027,
Example University,United Kingdom,acceptance_rate,12,https://www.example.ac.uk/gone,12% of applicants,2025,
Example University,United Kingdom,international_pct,40,https://www.example.ac.uk/about,40% international,2025,
Other College,India,,,,,,
`;

async function runUniversities(csv: string) {
  const { universities } = groupRows(parseCsv(csv));
  const results = await verifyAll(universities, pages());
  return { sql: buildSql(results), report: buildReport(results) };
}

describe("source checks", () => {
  it("parses quoted CSV and skips comment lines", () => {
    const rows = parseCsv('a,b\n# note, with comma\n"x, y","he said ""hi"""\n');
    expect(rows).toEqual([{ _line: 2, a: "x, y", b: 'he said "hi"' }]);
  });
  it("normalises tags, entities and quotes", () => expect(norm("<p>King&rsquo;s&nbsp;College</p><script>x()</script>")).toBe("king's college"));
  it("finds figures written with thousands separators", () => {
    expect(numberOnPage(28500, "more than 28,500 students")).toBe(true);
    expect(numberOnPage(2850, "more than 28,500 students")).toBe(false);
    expect(numberOnPage(4.6, "an admit rate of 4.6%")).toBe(true);
  });
  it("finds dates in the ways pages write them", () => {
    expect(dateInText("2027-01-14", "Entries close on 14 January 2027")).toBe(true);
    expect(dateInText("2027-01-14", "January 14, 2027 deadline")).toBe(true);
    expect(dateInText("2027-01-15", "Entries close on 14 January 2027")).toBe(false);
  });
  it("fetches each URL once, with an honest User-Agent", async () => {
    const f = fakeFetch(); const get = makeFetcher({ fetchImpl: f, delayMs: 0 });
    await get("https://www.example.ac.uk/"); await get("https://www.example.ac.uk/");
    expect(f).toHaveBeenCalledTimes(1);
    const ua = (f.mock.calls[0] as unknown as [string, RequestInit])[1].headers as Record<string, string>;
    expect(ua["user-agent"]).toMatch(/EpicenterEducation-SourceCheck/);
  });
});

describe("university importer", () => {
  it("keeps only facts whose evidence is on a live official page", async () => {
    const { report } = await runUniversities(UNI_CSV);
    const ex = (report.detail as { name: string; verified: Record<string, { value: unknown; url: string; year: number }>; null: Record<string, string> }[])[0]!;
    expect(Object.keys(ex.verified).sort()).toEqual(["city", "courses", "enrolment", "founded_year", "typical_ib_points", "website"]);
    expect(ex.verified.founded_year).toMatchObject({ value: 1900, url: "https://www.example.ac.uk/about", year: 2026 });
    expect(ex.null.acceptance_rate).toBe("HTTP 404"); // dead link rejected
    expect(ex.null.international_pct).toMatch(/evidence not found/); // missing evidence rejected
    expect(ex.null.school_type).toBe("not supplied");
  });
  it("rejects a figure that is not in its own evidence, and a fact with no year", async () => {
    const get = pages();
    expect(await verifyFact({ field: "enrolment", value: "29500", source_url: "https://www.example.ac.uk/about", evidence: "more than 28,500 students", year: "2025" }, get)).toMatchObject({ ok: false, reason: expect.stringMatching(/not in its evidence/) });
    expect(await verifyFact({ field: "founded_year", value: "1900", source_url: "https://www.example.ac.uk/about", evidence: "founded in 1900", year: "" }, get)).toMatchObject({ ok: false, reason: "a year is required" });
    expect(await verifyFact({ field: "rank", value: "1", source_url: "https://www.example.ac.uk/about", evidence: "x", year: "2026" }, get)).toMatchObject({ ok: false });
    expect(await verifyFact({ field: "city", value: "Exampleton", source_url: "https://nowhere.invalid/", evidence: "students in Exampleton", year: "2026" }, get)).toMatchObject({ ok: false, reason: expect.stringMatching(/fetch failed/) });
  });
  it("is idempotent: the same CSV gives byte-identical SQL, with natural-key upserts that skip unchanged rows", async () => {
    const a = await runUniversities(UNI_CSV); const b = await runUniversities(UNI_CSV);
    expect(a.sql).toBe(b.sql);
    expect(JSON.stringify(a.report)).toBe(JSON.stringify(b.report));
    expect(a.sql).toContain("on conflict ((lower(name))) do nothing");
    expect(a.sql).toContain("on conflict (university_id) do update");
    expect(a.sql).toMatch(/is distinct from[\s\S]*or not public\.university_profiles\.sources @> excluded\.sources/);
    expect(a.sql).toContain("coalesce(excluded.enrolment, public.university_profiles.enrolment)"); // unverified columns keep what is there
    expect(a.sql).not.toMatch(/"acceptance_rate"|"international_pct"|12% of applicants/); // rejected facts never reach SQL
    expect(a.sql).not.toMatch(/now\(\)|current_date/);
  });
  it("adds a university with no verified fact as a name only, without a profile", async () => {
    const { sql } = await runUniversities(UNI_CSV);
    const [names, profiles] = sql.split("\n\n").slice(1);
    expect(names).toContain("('Other College', 'India', null, null)");
    expect(profiles).toContain("'Example University'");
    expect(profiles).not.toContain("Other College");
  });
  it("escapes quotes in names", async () => {
    const { sql } = await runUniversities("university,country\nKing's College London,United Kingdom\n");
    expect(sql).toContain("'King''s College London'");
  });
});

const SCHOOL_CSV = `title,organiser,type,subjects,vertical,grades,effort_hours,format,location,cas,cost_type,cost_note,description,source_url,evidence,deadline,event_date
Model United Nations Club,,club,political_science_sociology,,9;10;11;12,40,,Indus campus,y,,,Weekly MUN practice.,,,,
Inter-school Contest,Example Club,competition,engineering,,11;12,10,,,,,,A contest.,https://club.example.org/contest,Entries close on 14 January 2027,2027-01-14,
Dead Link Contest,Example Club,competition,engineering,,,,,,,,,x,https://www.example.ac.uk/gone,anything,,
No Evidence Contest,Example Club,competition,engineering,,,,,,,,,x,https://club.example.org/contest,Entries close on 1 March 2027,,
Invented Date Club,,club,business,,,,,,,,,x,,,2027-03-01,
Wrong Date Contest,Example Club,competition,engineering,,,,,,,,,x,https://club.example.org/contest,Entries close on 14 January 2027,2027-01-21,
Bad Subject Club,,club,history,,,,,,,,,x,,,,
`;

describe("school activities importer", () => {
  it("accepts school entries without a page and rejects dead links, missing evidence and invented dates", async () => {
    const { ok, rejected } = await verifySchoolCsv(parseCsv(SCHOOL_CSV), pages());
    expect(ok.map((o: { title: string }) => o.title)).toEqual(["Model United Nations Club", "Inter-school Contest"]);
    const why = Object.fromEntries(rejected.map((r: { title: string; reason?: string }) => [r.title, r.reason ?? ""]));
    expect(why["Dead Link Contest"]).toBe("HTTP 404");
    expect(why["No Evidence Contest"]).toMatch(/evidence not found/);
    expect(why["Invented Date Club"]).toMatch(/never stored without/);
    expect(why["Wrong Date Contest"]).toMatch(/not in the evidence/);
    expect(why["Bad Subject Club"]).toMatch(/unknown subject/);
    const mun = ok[0];
    expect(mun).toMatchObject({ scope: "school", school_id: PILOT_SCHOOL_ID, source_url: null, deadline: null, event_date: null, ib_links: ["CAS"], organiser: "Indus International School", vertical: "co_curricular" });
    expect(ok[1]).toMatchObject({ deadline: "2027-01-14" });
  });
  it("is idempotent: same CSV, same SQL, upserting on the dedupe key and skipping unchanged rows", async () => {
    const run = async () => buildOpportunitySql((await verifySchoolCsv(parseCsv(SCHOOL_CSV), pages())).ok, "test");
    const a = await run(); const b = await run();
    expect(a).toBe(b);
    expect(a).toContain("on conflict ((lower(regexp_replace(title, '[^a-zA-Z0-9]+', '', 'g'))), (coalesce(school_id, '00000000-0000-0000-0000-000000000000'::uuid)), organiser)");
    expect(a).toMatch(/do update set [\s\S]*\nwhere \([\s\S]*\) is distinct from \(/);
    expect(a.match(/insert into/g)).toHaveLength(1);
    expect(a).not.toContain("Dead Link Contest");
  });
  it("maps rows verified by check.mjs the way load.mjs does", () => {
    const o = fromChecked({ subject: "economics", subjects: ["business"], title: "T", organiser: "O", type: "competition", vertical: "academic", india: "y", hours: 5, dl: "E:2026-05-31", url: "https://x.org/", ev: ["a"], value: "v", grades: [11, 12], cost: "free", costNote: null, p2p: false, format: "online", ib: [], indiaNote: null, event: null });
    expect(o).toMatchObject({ subjects: ["economics", "business"], india_eligible: true, deadline: null, last_deadline: "2026-05-31", self_paced: false, scope: "global", school_id: null });
  });
});
