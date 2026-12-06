// Fixed demo data for 08-alumni: the first six cards of the real Alumni Network directory and
// Aarnav's profile (film-out/reference/student-alumni-desktop.png, student-alumni-aarnav-desktop.png).
import type { AlumniProfile } from "@/lib/alumni";

const p = (id: string, full_name: string, university_name: string, course: string, class_year: number, indus: number, topics: string[], open: boolean, demo = true, linkedin = false): AlumniProfile => ({
  id, full_name, university_name, course, class_year, indus_graduation_year: indus, country: "", current_position: null, linkedin_url: linkedin ? "https://linkedin.com" : null,
  bio: null, open_to_mentoring: open, help_topics: topics, is_demo: demo, is_published: true, university_id: null, avatar_url: null,
});
export const AARNAV = p("aarnav", "Aarnav Agrawal", "UCL", "Political Science", 2029, 2026, ["UK applications / UCAS", "Personal statement", "Political Science"], true, false, true);
export const GRID: AlumniProfile[] = [
  AARNAV,
  p("aditi", "Aditi Kulshreshtha", "The University of Warwick", "Economics", 2027, 2024, ["UK applications / UCAS", "Economics"], true),
  p("aman", "Aman Dhillon", "University of Toronto", "Commerce", 2026, 2022, ["Canadian applications", "Commerce"], true),
  p("ananya", "Ananya Chatterjee", "London School of Economics and Political Science", "International Relations", 2024, 2021, ["UK applications / UCAS", "International Relations"], true),
  p("arjun", "Arjun Thekkedath", "Imperial College London", "Materials Science and Engineering", 2022, 2019, ["UK applications / UCAS", "Materials Science and Engineering"], true),
  p("dev", "Dev Malhotra", "National University of Singapore", "Computing", 2029, 2025, ["Studying in Singapore", "Computing"], false),
];
export const PROFILE = { line: "UCL · Political Science · Class of '29", school: "Indus International School, Class of 2026", country: "United Kingdom", bio: "Indus Class of 2026, now studying Political Science at UCL." };
// The request dialog (components/alumni/request-mentoring.tsx); the message is illustrative demo text.
export const REQUEST = { topic: "UK applications / UCAS", why: "I want to study Political Science and Economics in the UK." };
