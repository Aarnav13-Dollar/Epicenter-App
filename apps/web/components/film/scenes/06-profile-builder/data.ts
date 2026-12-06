// Fixed demo data for 06-profile-builder, from film-out/reference/student-builder-search-phone.png
// (Aniruddh's real results for "economics research") and student-roadmap-phone.png (his roadmap's
// Profile Builder milestone, which already holds the Viksit Bharat essay competition).
import type { Opportunity } from "@/lib/opportunity-view";

export const QUERY = "economics research";
export const ECONOMETRICS: Opportunity = {
  id: "film-econometrics", title: "Econometrics (14.32)", organiser: "MIT OpenCourseWare", type: "course", subjects: ["economics"], vertical: "super_curricular", grades: [11, 12],
  india_eligible: true, eligibility_notes: null, cost_type: "free", cost_note: null, pay_to_play: false, effort_hours: 60, format: "online", location: null,
  deadline: null, last_deadline: null, event_date: null, recurring: false, self_paced: true, registration_url: "https://ocw.mit.edu", source_url: "https://ocw.mit.edu",
  evidence: [], grounding_urls: [], ib_links: [], value_note: "For strong HL mathematicians only. Opens up data-based research. Online and self-paced.",
  status: "approved", scope: "global", school_id: null, discovered: false, verified_at: "2026-11-30",
};
// The milestone it lands in. The app places an item by season and area (placeItem); his roadmap's
// Profile Builder milestone is where Profile Builder items sit today.
export const MILESTONE = "Profile Builder";
export const EXISTING = { title: "Viksit Bharat essay competition", due: "Due 31 Dec" };
