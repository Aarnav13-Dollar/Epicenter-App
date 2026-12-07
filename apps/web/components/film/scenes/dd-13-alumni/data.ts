// Fixed demo data for dd-13-alumni: the real Alumni Network directory as the demo student sees it (31 people;
// the first fifteen cards, in the app's order) and Ishita Raghunathan's profile (a made-up "Demo" alumna).
// Read off film-out/demo-day/reference/13-*.png and a read-only look at /student/alumni (7 Dec 2026).
// LinkedIn: every linkedin_url is null in the film, so no LinkedIn glyph, link or URL is drawn
// (Aarnav's in the app is real; the demo ones would be fabricated). The request text is illustrative.
import type { AlumniProfile } from "@/lib/alumni";

const p = (id: string, full_name: string, university_name: string, course: string, class_year: number, indus: number, topics: string[], open: boolean, demo = true): AlumniProfile => ({
  id, full_name, university_name, course, class_year, indus_graduation_year: indus, country: "", current_position: null, linkedin_url: null,
  bio: null, open_to_mentoring: open, help_topics: topics, is_demo: demo, is_published: true, university_id: null, avatar_url: null,
});
const UK = "UK applications / UCAS";
export const GRID: AlumniProfile[] = [
  p("aarnav", "Aarnav Agrawal", "UCL", "Political Science", 2029, 2026, [UK, "Personal statement", "Political Science"], true, false),
  p("aditi", "Aditi Kulshreshtha", "The University of Warwick", "Economics", 2027, 2024, [UK, "Economics"], true),
  p("aman", "Aman Dhillon", "University of Toronto", "Commerce", 2026, 2022, ["Canadian applications", "Commerce"], true),
  p("ananya", "Ananya Chatterjee", "London School of Economics and Political Science", "International Relations", 2024, 2021, [UK, "International Relations"], true),
  p("arjun", "Arjun Thekkedath", "Imperial College London", "Materials Science and Engineering", 2022, 2019, [UK, "Materials Science and Engineering"], true),
  p("dev", "Dev Malhotra", "National University of Singapore", "Computing", 2029, 2025, ["Studying in Singapore", "Computing"], false),
  p("diya", "Diya Sanyal", "University of Edinburgh", "English Literature", 2022, 2018, [UK, "English Literature"], false),
  p("farhan", "Farhan Qureshi", "Ashoka University", "Political Science", 2026, 2022, ["Indian liberal arts applications", "Political Science"], false),
  p("harsh", "Harsh Vardhan Singh", "New York University", "Film and Television", 2027, 2023, ["Common App essays", "Film and Television"], true),
  p("ishita", "Ishita Raghunathan", "UCL", "Economics", 2027, 2024, [UK, "Economics"], true),
  p("kartik", "Kartik Subbaraman", "London School of Economics and Political Science", "Economics", 2028, 2025, [UK, "Economics"], true),
  p("keerthana", "Keerthana Iyer", "University of St Andrews", "International Relations", 2028, 2024, [UK, "International Relations"], true),
  p("lavanya", "Lavanya Nair", "University of California, Berkeley", "Computer Science", 2024, 2020, ["Common App essays", "Computer Science"], true),
  p("mahika", "Mahika Reddy", "University of California, Los Angeles", "Biology", 2029, 2025, ["Common App essays", "Biology"], false),
  p("meher", "Meher Bajwa", "UCL", "Psychology", 2028, 2025, [UK, "Psychology"], true),
];
export const ISHITA_INDEX = 9;
export const TOTAL = 31;
export const FILTERS: [string, string][] = [["University", "All universities"], ["Country", "All countries"], ["Course", "Any course"], ["Indus graduation year", "Any year"]];

export const ISHITA = {
  name: "Ishita Raghunathan", first: "Ishita",
  line: "UCL · Economics · Class of '27",
  school: "Indus International School, Class of 2024",
  country: "United Kingdom",
  bio: "Indus Class of 2024, now studying Economics.",
  topics: [UK, "Economics"],
  education: [["Indus International School", "Graduated 2024"], ["UCL", "Economics. Graduating 2027"]] as [string, string][],
  glance: [["University", "UCL"], ["Course", "Economics"], ["Class year", "'27"], ["Indus graduation", "2024"], ["Country", "United Kingdom"], ["Open to mentoring", "Yes"]] as [string, string][],
};
export const EMAIL = "aniruddh.kulkarni@indusdemo.test";
// RequestMentoring's dialog: topic from her own "Ask me about" list; the reason is illustrative demo text.
export const REQUEST = { topic: UK, why: "Studying Economics at UCL." };
