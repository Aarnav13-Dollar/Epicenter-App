// Graduates Archive demo data. One source for the SQL seed (build-sql.mjs) and
// the Graduate Brief PDF (apps/web/scripts/graduate-brief).
//
// AARNAV is real and supplied by the Product Owner: use these facts as given,
// never add to them. Programmes are left null where none was given. Where no
// date was given there is no date (research, Epicenter Studios).
// FICTIONAL is made up for the demo (is_demo = true): no real people, no
// contact details, no briefs.

export const SCHOOL = "Indus International School, Bangalore";

const ib = (subjects, core) => ({ total: subjects.reduce((n, s) => n + s.grade, 0) + core, max: 45, subjects, core });
const s = (subject, level, grade) => ({ subject, level, grade });
const app = (university, outcome, programme = null, note = null) => ({ university, programme, outcome, ...(note ? { note } : {}) });
const act = (role, org, dates, detail) => ({ role, org, dates, detail });

export const AARNAV = {
  full_name: "Aarnav Agrawal", graduation_year: 2026,
  university: "University College London (UCL)", course: "BSc Political Science",
  intended_path: "BSc Political Science at UCL, starting 2026",
  record: {
    school: SCHOOL,
    destination: { university: "University College London (UCL)", short: "UCL", programme: "BSc Political Science", start: 2026, country: "United Kingdom" },
    ib: { ...ib([s("Economics", "HL", 7), s("Business Management", "HL", 7), s("Design Technology", "HL", 7), s("English A: Language and Literature", "SL", 6), s("Mathematics: Analysis and Approaches", "SL", 6), s("Spanish Ab Initio", "SL", 5)], 2), core_note: "Extended Essay and Theory of Knowledge" },
    applications: [
      app("University College London (UCL)", "Accepted", "BSc Political Science", "Firm choice"),
      app("University of Warwick", "Offer"), app("New York University (NYU)", "Offer"), app("University of St Andrews", "Offer"), app("King's College London", "Offer"), app("Northeastern University", "Offer"),
      app("London School of Economics (LSE)", "Rejected"), app("University of Chicago", "Rejected"), app("University of Southern California (USC)", "Rejected"),
    ],
    activities: [
      act("Co-Founder", "unfiltered.", "July 2024 – present", "One of India's largest student-run media outlets, 10M+ lifetime reads."),
      act("Founder's Associate", "Edmo, AI ed-tech", "May 2025 – present", "UI/UX testing, analytics, product strategy and investor relations; supported a pre-seed round."),
      act("Founder", "Epicenter Education", "July 2026 – present", "AI-native college counselling platform for Indus."),
      act("Founder", "Epicenter Studios", null, "AI-automated design agency."),
      act("Director", "The Raahat Foundation", "June 2023 – present", "Digitised 15+ government schools."),
      act("Founder and Host", "The Millionaire's Podcast", "July 2023 – present", "10,000+ monthly viewers."),
      act("Business Strategy Intern", "Tresa Motors", "June – August 2024", null),
      act("ISSO football", null, "2024 – 2025", null),
    ],
    research: [
      { title: "The Welfare State in Practice", venue: "Research Archive of Rising Scholars", detail: null },
      { title: "Game theory and ride-hailing pricing: Uber and Ola", venue: "IJFMR", detail: null },
      { title: "Short-run price elasticity at the Taj Mahal after the 2019 fee increase", venue: null, detail: "Difference-in-differences. Estimated elasticity: domestic −0.29, international −0.15." },
    ],
    milestones: [
      { when: "June 2023", what: "Became Director of The Raahat Foundation" },
      { when: "July 2023", what: "Launched The Millionaire's Podcast" },
      { when: "June – August 2024", what: "Business Strategy Intern at Tresa Motors" },
      { when: "July 2024", what: "Co-founded unfiltered." },
      { when: "2024 – 2025", what: "ISSO football" },
      { when: "May 2025", what: "Joined Edmo as Founder's Associate" },
      { when: "2025–26 cycle", what: "Applied to nine universities for 2026 entry: UCL accepted (firm), five offers" },
      { when: "July 2026", what: "Founded Epicenter Education" },
      { when: "2026", what: "IB Diploma, 40/45. Starts BSc Political Science at UCL" },
    ],
    counsellor_note: "Aarnav completed the IB Diploma with 40/45, including 7s in Economics HL, Business Management HL and Design Technology HL. In the 2025–26 cycle Aarnav applied to nine universities: UCL accepted (firm choice, BSc Political Science), offers from Warwick, NYU, St Andrews, King's College London and Northeastern, and rejections from LSE, the University of Chicago and USC. Alongside the Diploma: co-founder of unfiltered., Founder's Associate at Edmo, founder of Epicenter Education and Epicenter Studios, Director of The Raahat Foundation, host of The Millionaire's Podcast, a Tresa Motors internship and ISSO football, plus three research papers.",
    what_worked: "Sustained, self-started projects across media, ed-tech and research, alongside HL Economics and Business Management.",
  },
  consent: null, // keep the consent already on record (6 Dec 2026, in person)
};

// Fixed ids keep the seed idempotent.
const id = (n) => `9a000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`;
const g = (n, full_name, graduation_year, university, course, intended_path, consent_on, record) => ({ id: id(n), full_name, graduation_year, university, course, intended_path, consent_on, record: { school: SCHOOL, ...record } });

export const FICTIONAL = [
  g(1, "Ira Venkatesh", 2026, "TU Delft", "BSc Aerospace Engineering", "Aerospace engineering, aiming at propulsion research", "2026-08-21", {
    ib: ib([s("Physics", "HL", 7), s("Mathematics: Analysis and Approaches", "HL", 7), s("Chemistry", "HL", 6), s("English A: Literature", "SL", 6), s("French B", "SL", 6), s("Visual Arts", "SL", 7)], 2),
    applications: [app("TU Delft", "Accepted", "BSc Aerospace Engineering", "Firm choice"), app("University of Bristol", "Offer", "MEng Aerospace Engineering"), app("University of Toronto", "Offer", "Engineering Science"), app("Imperial College London", "Rejected", "MEng Aeronautical Engineering"), app("Purdue University", "Waitlist", "Aeronautical and Astronautical Engineering")],
    activities: [act("Team lead", "School rocketry club", "2024 – 2026", "Led a six-person team building and launching model rockets."), act("Volunteer tutor", "Weekend maths tutoring", "2025 – 2026", "Tutored Grade 8 students in algebra."), act("Artist", "Visual Arts exhibition", "2026", "Exhibited technical drawing studies.")],
    milestones: [{ when: "2024", what: "Started the rocketry club" }, { when: "January 2026", what: "Passed the TU Delft numerus fixus selection" }, { when: "April 2026", what: "Accepted to TU Delft" }, { when: "July 2026", what: "IB Diploma, 41/45" }],
    counsellor_note: "Ira knew the subject early and kept the list focused on aerospace programmes. The Delft selection test was prepared for from November onwards.",
    what_worked: "Check each country's selection process early: Delft's numerus fixus test had its own deadline, months before the UK and US ones.",
  }),
  g(2, "Advait Iyengar", 2026, "National University of Singapore (NUS)", "Bachelor of Business Administration", "Business, with an interest in fintech", "2026-08-25", {
    ib: ib([s("Economics", "HL", 7), s("Business Management", "HL", 6), s("Mathematics: Applications and Interpretation", "HL", 6), s("English A: Language and Literature", "SL", 6), s("Hindi B", "SL", 6), s("Environmental Systems and Societies", "SL", 5)], 2),
    applications: [app("National University of Singapore (NUS)", "Accepted", "Bachelor of Business Administration", "Firm choice"), app("Singapore Management University", "Offer", "Bachelor of Business Management"), app("Nanyang Technological University", "Offer", "Business"), app("University of Melbourne", "Offer", "Bachelor of Commerce"), app("Bocconi University", "Interview", "BSc Economics and Management", "Withdrew after the interview"), app("University of Warwick", "Rejected", "BSc Management")],
    activities: [act("President", "School Investment Club", "2025 – 2026", "Ran a paper-trading league for 40 students."), act("Intern", "A Bangalore payments start-up", "Summer 2025", "Four weeks on customer research."), act("Captain", "School basketball team", "2024 – 2026", null)],
    milestones: [{ when: "Summer 2025", what: "Payments start-up internship" }, { when: "December 2025", what: "NUS application submitted" }, { when: "March 2026", what: "Bocconi interview" }, { when: "May 2026", what: "Accepted to NUS" }],
    counsellor_note: "Advait compared Singapore, Australia and Europe on cost and work rights before choosing. The NUS business essays drew directly on the internship.",
    what_worked: "Use one real piece of work experience as the spine of every essay, rather than listing many small ones.",
  }),
  g(3, "Mira Dasgupta", 2026, "University of British Columbia", "BSc Psychology", "Clinical psychology", "2026-09-02", {
    ib: ib([s("Psychology", "HL", 6), s("Biology", "HL", 6), s("English A: Literature", "HL", 6), s("Mathematics: Analysis and Approaches", "SL", 5), s("Spanish B", "SL", 6), s("Chemistry", "SL", 5)], 2),
    applications: [app("University of British Columbia", "Accepted", "BSc Psychology", "Firm choice"), app("McGill University", "Offer", "BA Psychology"), app("Queen's University", "Offer", "BSc Life Sciences"), app("University of Toronto", "Waitlist", "Life Sciences"), app("University of Edinburgh", "Rejected", "MA Psychology")],
    activities: [act("Peer listener", "School wellbeing programme", "2024 – 2026", "Trained peer listener for younger students."), act("Volunteer", "An animal shelter in Bangalore", "2023 – 2026", "Weekend volunteer."), act("Extended Essay", "Psychology", "2025", "Sleep and memory in teenagers.")],
    milestones: [{ when: "2024", what: "Trained as a peer listener" }, { when: "January 2026", what: "UBC personal profile submitted" }, { when: "March 2026", what: "Accepted to UBC" }, { when: "July 2026", what: "IB Diploma, 36/45" }],
    counsellor_note: "Mira chose Canada for the co-op and research options. The UBC personal profile answers were short and specific, built from the peer-listening work.",
    what_worked: "Short, concrete answers to each prompt beat a long polished essay for profile-based applications like UBC's.",
  }),
  g(4, "Aryan Bhagat", 2025, "Ashoka University", "BA (Hons) Economics and Finance", "Economics, then public policy", "2025-07-30", {
    ib: ib([s("Economics", "HL", 6), s("History", "HL", 6), s("English A: Language and Literature", "HL", 5), s("Mathematics: Analysis and Approaches", "SL", 6), s("Hindi B", "SL", 6), s("Environmental Systems and Societies", "SL", 5)], 1),
    applications: [app("Ashoka University", "Accepted", "BA (Hons) Economics and Finance", "Firm choice, after interview"), app("FLAME University", "Offer", "BA Economics"), app("Krea University", "Offer", "Economics"), app("University of Manchester", "Offer", "BA Economics"), app("King's College London", "Rejected", "BSc Economics")],
    activities: [act("Debater", "School debating society", "2022 – 2025", "Reached the national schools semi-finals."), act("Volunteer", "Local ration-card help desk", "2024", "Helped families with applications."), act("Writer", "School newspaper", "2023 – 2025", "Economics column.")],
    milestones: [{ when: "2024", what: "Ration-card help desk volunteering" }, { when: "January 2025", what: "Ashoka interview" }, { when: "February 2025", what: "Accepted to Ashoka" }, { when: "July 2025", what: "IB Diploma, 35/45" }],
    counsellor_note: "Aryan weighed Ashoka against Manchester on cost and chose to stay in India. The interview went well because the help-desk work gave real examples.",
    what_worked: "Apply to Indian and UK universities side by side: it kept a strong, affordable option open until the last decision.",
  }),
  g(5, "Nitya Sundaresan", 2025, "University of Cambridge", "Natural Sciences", "Biochemistry research", "2025-08-12", {
    ib: ib([s("Chemistry", "HL", 7), s("Biology", "HL", 7), s("Mathematics: Analysis and Approaches", "HL", 7), s("English A: Literature", "SL", 7), s("French B", "SL", 7), s("Physics", "SL", 6)], 2),
    applications: [app("University of Cambridge", "Accepted", "Natural Sciences", "Firm choice, after interview"), app("Imperial College London", "Offer", "Biochemistry"), app("University College London (UCL)", "Offer", "Biochemistry"), app("University of Edinburgh", "Offer", "Biological Sciences"), app("Johns Hopkins University", "Rejected", "Molecular and Cellular Biology"), app("Stanford University", "Rejected", "Biology")],
    activities: [act("Summer researcher", "A university lab in Bangalore", "Summer 2024", "Six weeks on enzyme assays."), act("Founder", "School Chemistry Olympiad group", "2023 – 2025", "Weekly problem sessions."), act("Pianist", "Grade 8 piano", "2016 – 2024", null)],
    milestones: [{ when: "Summer 2024", what: "Lab placement" }, { when: "October 2024", what: "UCAS sent, Cambridge deadline" }, { when: "December 2024", what: "Cambridge interviews" }, { when: "January 2025", what: "Cambridge offer" }],
    counsellor_note: "Nitya prepared for interviews by explaining lab work aloud and working past papers with a teacher. The US applications were a deliberate stretch alongside the UK list.",
    what_worked: "Practise thinking aloud on unseen problems: the interview tested reasoning, not recall.",
  }),
  g(6, "Varun Thakkar", 2025, "University of Waterloo", "Bachelor of Computer Science", "Software engineering with co-op", "2025-07-18", {
    ib: ib([s("Computer Science", "HL", 7), s("Mathematics: Analysis and Approaches", "HL", 6), s("Physics", "HL", 6), s("English A: Language and Literature", "SL", 6), s("German Ab Initio", "SL", 6), s("Economics", "SL", 6)], 2),
    applications: [app("University of Waterloo", "Accepted", "Bachelor of Computer Science", "Firm choice"), app("University of Toronto", "Offer", "Computer Science"), app("University of Illinois Urbana-Champaign", "Offer", "Computer Science"), app("Georgia Institute of Technology", "Waitlist", "Computer Science"), app("Carnegie Mellon University", "Rejected", "Computer Science")],
    activities: [act("Developer", "A school timetable app", "2024 – 2025", "Built and maintained an app used by Grade 11."), act("Competitor", "Regional programming contests", "2023 – 2025", null), act("Mentor", "Coding club", "2024 – 2025", "Ran beginner Python sessions.")],
    milestones: [{ when: "2024", what: "Released the timetable app" }, { when: "January 2025", what: "Waterloo AIF submitted" }, { when: "March 2025", what: "Accepted to Waterloo" }, { when: "July 2025", what: "IB Diploma, 39/45" }],
    counsellor_note: "Varun picked Waterloo for co-op. The Admission Information Form described the timetable app in detail, with usage numbers from the school.",
    what_worked: "Show one thing you built that people actually use, with evidence, rather than a list of courses.",
  }),
  g(7, "Anika Joseph", 2025, "University of Amsterdam", "BSc Communication Science", "Media and communication", "2025-08-04", {
    ib: ib([s("English A: Language and Literature", "HL", 6), s("Psychology", "HL", 5), s("Visual Arts", "HL", 6), s("Mathematics: Applications and Interpretation", "SL", 5), s("French B", "SL", 6), s("Biology", "SL", 4)], 2),
    applications: [app("University of Amsterdam", "Accepted", "BSc Communication Science", "Firm choice"), app("Erasmus University Rotterdam", "Offer", "International Bachelor Communication and Media"), app("Leiden University", "Offer", "International Studies"), app("University of Leeds", "Offer", "Communication and Media"), app("Goldsmiths, University of London", "Waitlist", "Media and Communications")],
    activities: [act("Editor", "School magazine", "2023 – 2025", "Ran a team of eight."), act("Photographer", "School events", "2022 – 2025", null), act("Volunteer", "A literacy NGO", "2024", "Designed reading posters.")],
    milestones: [{ when: "2024", what: "Became magazine editor" }, { when: "January 2025", what: "Dutch applications through Studielink" }, { when: "April 2025", what: "Accepted to Amsterdam" }, { when: "July 2025", what: "IB Diploma, 34/45" }],
    counsellor_note: "Anika chose the Netherlands for cost and the English-taught programmes. The magazine portfolio supported every application.",
    what_worked: "Keep a portfolio from Grade 10: it was reused across five applications with little change.",
  }),
  g(8, "Rishabh Kamath", 2024, "University of Michigan", "BSE Mechanical Engineering", "Mechanical engineering, electric vehicles", "2024-08-09", {
    ib: ib([s("Physics", "HL", 7), s("Mathematics: Analysis and Approaches", "HL", 7), s("Chemistry", "HL", 6), s("English A: Literature", "SL", 6), s("Spanish B", "SL", 6), s("Economics", "SL", 6)], 2),
    applications: [app("University of Michigan", "Accepted", "BSE Mechanical Engineering", "Firm choice"), app("Purdue University", "Offer", "Engineering"), app("University of California, San Diego", "Offer", "Mechanical Engineering"), app("Georgia Institute of Technology", "Waitlist", "Mechanical Engineering"), app("Cornell University", "Rejected", "Engineering")],
    activities: [act("Lead", "School Formula Student-style kart project", "2022 – 2024", "Designed the chassis."), act("Intern", "An engineering workshop", "Summer 2023", null), act("Swimmer", "School swim team", "2020 – 2024", null)],
    milestones: [{ when: "2023", what: "Kart project first run" }, { when: "November 2023", what: "Early Action applications" }, { when: "January 2024", what: "Accepted to Michigan" }, { when: "July 2024", what: "IB Diploma, 40/45" }],
    counsellor_note: "Rishabh applied Early Action to most of the list, which settled the decision by January.",
    what_worked: "Applying Early Action where possible meant a confirmed offer before the IB mocks.",
  }),
  g(9, "Sneha Pillai", 2024, "King's College London", "LLB Law", "Law, then a training contract", "2024-08-16", {
    ib: ib([s("History", "HL", 7), s("English A: Literature", "HL", 6), s("Economics", "HL", 6), s("Mathematics: Applications and Interpretation", "SL", 5), s("French B", "SL", 6), s("Biology", "SL", 5)], 2),
    applications: [app("King's College London", "Accepted", "LLB Law", "Firm choice"), app("Durham University", "Offer", "LLB Law"), app("University of Bristol", "Offer", "LLB Law"), app("O.P. Jindal Global University", "Offer", "BA LLB"), app("London School of Economics (LSE)", "Rejected", "LLB Laws"), app("University College London (UCL)", "Rejected", "LLB Law")],
    activities: [act("Mooter", "Inter-school moot court", "2023", "Reached the final."), act("Model UN", "School MUN", "2021 – 2024", "Chaired two committees."), act("Volunteer", "A legal-aid clinic", "Summer 2023", "Filing and translation.")],
    milestones: [{ when: "Summer 2023", what: "Legal-aid clinic placement" }, { when: "September 2023", what: "LNAT taken" }, { when: "February 2024", what: "Offer from King's" }, { when: "July 2024", what: "IB Diploma, 37/45" }],
    counsellor_note: "Sneha took the LNAT early, which left the autumn for the personal statement. King's was the first choice from the start.",
    what_worked: "Sit the LNAT early in September so it never competes with the personal statement.",
  }),
  g(10, "Tanay Bhandari", 2024, "Nanyang Technological University", "BEng Computer Engineering", "Computer engineering", "2024-07-26", {
    ib: ib([s("Mathematics: Analysis and Approaches", "HL", 6), s("Physics", "HL", 5), s("Computer Science", "HL", 6), s("English A: Language and Literature", "SL", 5), s("Hindi B", "SL", 6), s("Economics", "SL", 4)], 1),
    applications: [app("Nanyang Technological University", "Accepted", "BEng Computer Engineering", "Firm choice"), app("University of Sheffield", "Offer", "MEng Computer Systems Engineering"), app("Manipal Institute of Technology", "Offer", "BTech Computer Science"), app("Purdue University", "Waitlist", "Computer Engineering"), app("National University of Singapore (NUS)", "Rejected", "Computer Engineering")],
    activities: [act("Builder", "Home-automation projects", "2022 – 2024", "Arduino and Raspberry Pi projects."), act("Volunteer", "School IT help desk", "2023 – 2024", null), act("Cricketer", "School cricket team", "2020 – 2024", null)],
    milestones: [{ when: "2023", what: "Started the IT help desk" }, { when: "February 2024", what: "NTU application" }, { when: "May 2024", what: "Accepted to NTU" }, { when: "July 2024", what: "IB Diploma, 33/45" }],
    counsellor_note: "Tanay kept a balanced list across Singapore, the UK and India, which gave good options despite a lower predicted score.",
    what_worked: "A balanced list across three countries meant a strong offer even with a modest predicted score.",
  }),
];
