// Fixed demo data for dd-14-archive: the counsellor's real Graduates Archive (one graduate today) and his
// record, read off film-out/demo-day/reference/14-1-archive.png and 14-2-record.png (7 Dec 2026).
// RE-SCOPED with the PO (7 Dec): the app has no class filter and no applications/outcomes view, so the
// film shows only what exists. The record really says "No Graduate Brief yet" and the film shows it.
// The 2024 / 2025 / 2026 file tabs in the title are a title graphic, never an app filter.
import { COUNSELLOR } from "@/components/film/dd/cast";

export const EMAIL = COUNSELLOR.email; // film-only counsellor (dd/cast.ts), never the seed name
export const GRAD = { name: "Aarnav Agrawal", year: 2026, course: "Political Science", university: "UCL", consentOn: "6 Dec 2026" };
export const TABS = ["Class of 2024", "Class of 2025", "Class of 2026"] as const;
