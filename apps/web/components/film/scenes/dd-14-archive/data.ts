// Fixed demo data for dd-14-archive (Demo Day v2).
// FILM-ONLY, INVENTED CONTENT (PO, 7 Dec 2026): Aarnav's real archive record is empty, which must never
// appear in the film. Per the PO this record is built only here, never written to the database, never
// added to the seed, and the app is unchanged. Deliberately absent: IB score, EE/TOK grades, mentor
// name, subject list, and any empty "no information" state.
// The archive list row (name, year, course, university, consent) is the real one from
// film-out/demo-day/reference/14-1-archive.png, with the PO's destination wording (UCL, Politics).
import type { ApplicationStatus, Decision } from "@/lib/status-display";
import { COUNSELLOR } from "@/components/film/dd/cast";

export const EMAIL = COUNSELLOR.email; // film-only counsellor (dd/cast.ts), never the seed name
export const GRAD = {
  name: "Aarnav Agrawal", year: 2026, school: "Indus International School Bangalore",
  destination: { university: "UCL", course: "Politics", city: "London, United Kingdom" },
  consentOn: "6 Dec 2026",
};
export const TABS = ["Class of 2024", "Class of 2025", "Class of 2026"] as const;

export type App = { university: string; meta: string; status: ApplicationStatus; decision?: Decision; accepted?: boolean };
/** Invented outcomes (PO list). Exactly one accepted: UCL. Pills are the app's ApplicationStatusPill. */
export const APPS: App[] = [
  { university: "UCL", meta: "Politics · United Kingdom", status: "offer_received", decision: "accepted", accepted: true },
  { university: "King's College London", meta: "Politics · United Kingdom", status: "offer_received" },
  { university: "University of Warwick", meta: "Politics and International Studies · United Kingdom", status: "offer_received" },
  { university: "University of Edinburgh", meta: "Politics · United Kingdom", status: "offer_received" },
  { university: "Sciences Po", meta: "Politics and Government · France", status: "interview_requested" },
  { university: "London School of Economics and Political Science", meta: "Politics · United Kingdom", status: "rejected" },
];
/** Invented, completed. */
export const MILESTONES = ["Personal statement drafted", "Predicted grades confirmed", "References submitted", "UCAS application sent"] as const;
/** Invented, neutral, no names. Marked Shared, as the app marks a shared note. */
export const NOTE = { date: "14 May 2026", text: "Accepted UCL for Politics and confirmed his place. Offers from King's, Warwick and Edinburgh kept on file for next year's class." };
