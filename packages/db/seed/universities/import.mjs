#!/usr/bin/env node
// University importer. Reads a CSV (see README.md and template.csv), fetches each
// official page, keeps a fact only when its evidence text is on that page, and
// writes idempotent SQL upserts plus a JSON report of verified vs null per field.
//
//   node import.mjs <input.csv> [--sql out.sql] [--report out.json]
//
// Apply the SQL with the Supabase MCP `execute_sql` (or psql). No service-role
// key is needed or used: the script itself never writes to the database.
import { readFileSync, writeFileSync } from "node:fs";
import { parseCsv, makeFetcher } from "../lib/source-check.mjs";
import { groupRows, verifyAll, buildSql, buildReport } from "./lib.mjs";

const args = process.argv.slice(2);
const opt = (name, dflt) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : dflt; };
const input = args.find((a, i) => !a.startsWith("--") && !(i > 0 && args[i - 1].startsWith("--")));
if (!input) { console.error("usage: node import.mjs <input.csv> [--sql out.sql] [--report out.json]"); process.exit(2); }
const sqlOut = opt("--sql", input.replace(/\.csv$/, "") + ".sql");
const reportOut = opt("--report", input.replace(/\.csv$/, "") + ".report.json");

const { universities, errors } = groupRows(parseCsv(readFileSync(input, "utf8")));
for (const e of errors) console.error(`line ${e.line}: ${e.reason}`);
const fetchPage = makeFetcher({ log: (l) => process.stderr.write(l + "\n") });
const results = await verifyAll(universities, fetchPage);
const sql = buildSql(results);
const report = buildReport(results);
writeFileSync(sqlOut, sql);
writeFileSync(reportOut, JSON.stringify(report, null, 1) + "\n");
console.log(`${report.universities} universities, ${report.withProfile} with a profile, ${report.factsVerified} facts verified, ${report.factsRejected} rejected`);
console.log(`SQL: ${sqlOut}\nReport: ${reportOut}`);

