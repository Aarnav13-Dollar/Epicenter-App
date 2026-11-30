-- Stage 12B section A data, gathered 30 Nov 2026 from the official pages cited in
-- each value's url/year or in `sources`. Unverified stays empty and hides its section.

update public.university_profiles p set
  founded_year = 1826,
  international_pct = 49.2,
  tuition_international = 40800,
  tuition_currency = 'GBP',
  typical_ib_requirement = '39 points, 19 points across three HL subjects including 7 in Mathematics (Economics BSc)',
  typical_ib_points = 39,
  ib_by_course = '[{"course": "Economics", "points": 39, "text": "39 points, 19 points across three HL subjects, with 7 in Mathematics and no HL score below 5", "url": "https://www.ucl.ac.uk/study/prospective-students/undergraduate/courses/economics-bsc-econ", "year": 2027}]'::jsonb,
  scholarships = '[{"name": "UCL Global Undergraduate Scholarship", "amount": "Full tuition; some awards add a maintenance allowance", "eligibility": "Overseas-fee students from low-income backgrounds. In 2026/27, 3 of up to 33 awards were for students from India.", "url": "https://www.ucl.ac.uk/scholarships/ucl-global-undergraduate-scholarship"}]'::jsonb,
  cost_breakdown = '[{"year": "2027-28", "currency": "GBP", "lines": [{"label": "Tuition", "amount": 40800}], "note": "Economics BSc, overseas fee. Living costs not yet verified.", "url": "https://www.ucl.ac.uk/study/prospective-students/undergraduate/courses/economics-bsc-econ"}]'::jsonb,
  rankings = '[{"publisher": "Times Higher Education", "rank": "=17", "year": 2027, "url": "https://www.timeshighereducation.com/world-university-rankings/latest/world-ranking"}]'::jsonb,
  sources = sources || '{"founded_year": {"url": "https://www.ucl.ac.uk/about/who-we-are/history", "year": 2026}, "international_pct": {"url": "https://www.ucl.ac.uk/about/sites/about/files/2026-02/UCL-Annual-Report-And-Accounts-2025-18feb26.pdf", "year": 2025, "note": "Undergraduates: 12,594 overseas of 25,583, computed"}, "tuition_international": {"url": "https://www.ucl.ac.uk/study/prospective-students/undergraduate/courses/economics-bsc-econ", "year": 2027, "note": "Economics BSc, 2027/28"}, "typical_ib_requirement": {"url": "https://www.ucl.ac.uk/study/prospective-students/undergraduate/courses/economics-bsc-econ", "year": 2027}, "scholarships": {"url": "https://www.ucl.ac.uk/scholarships/ucl-global-undergraduate-scholarship", "year": 2026}}'::jsonb
from public.universities u where u.id = p.university_id and u.name = 'UCL';

update public.university_profiles p set
  founded_year = 1895,
  international_pct = 67,
  class_size_note = 'Regular classes of around 20 students (BSc Economics)',
  ib_by_course = '[{"course": "Economics", "points": 39, "text": "39 points overall, 766 at HL with 7 in Mathematics", "url": "https://www.lse.ac.uk/study-at-lse/undergraduate/bsc-economics", "year": 2027}]'::jsonb,
  required_documents = '["UCAS application: personal statement, teacher reference and grades", "TMUA admissions test (BSc Economics)"]'::jsonb,
  scholarships = '[{"name": "Uggla Family Scholarships", "amount": null, "eligibility": "Up to ten scholarships for UK and overseas students", "url": "https://www.lse.ac.uk/study-at-lse/Undergraduate/fees-and-funding/uggla-family-scholarships"}, {"name": "LSE financial support for overseas students", "amount": null, "eligibility": "Overseas fee status. Number and value vary each year.", "url": "https://www.lse.ac.uk/study-at-lse/Undergraduate/fees-and-funding/LSE-financial-support-Overseas-students"}]'::jsonb,
  cost_breakdown = '[{"year": "2027-28", "currency": "GBP", "lines": [{"label": "Tuition", "amount": 41900}, {"label": "Living costs", "amount": 13950}], "note": "BSc Economics overseas fee. Living costs are LSE''s £1,550 a month minimum over 9 months.", "url": "https://www.lse.ac.uk/study-at-lse/Undergraduate/fees-and-funding"}]'::jsonb,
  rankings = '[{"publisher": "Times Higher Education", "rank": "47", "year": 2027, "url": "https://www.timeshighereducation.com/world-university-rankings/latest/world-ranking"}, {"publisher": "Guardian University Guide", "rank": "1", "year": 2027, "url": "https://www.lse.ac.uk/about-lse"}]'::jsonb,
  social_links = '{"facebook": "https://www.facebook.com/lseps", "instagram": "https://www.instagram.com/londonschoolofeconomics/", "linkedin": "https://www.linkedin.com/school/london-school-of-economics", "youtube": "https://www.youtube.com/channel/UCK08_B5SZwoEUk2hDPMOijQ"}'::jsonb,
  sources = sources || '{"founded_year": {"url": "https://www.lse.ac.uk/about-lse", "year": 2026}, "international_pct": {"url": "https://info.lse.ac.uk/staff/divisions/Finance-Division/assets/annual-accounts/PDF/LSE-Financial-Statements-FY-24-25-FINAL-Signatures-Redacted.pdf", "year": 2025, "note": "Full-time students"}, "class_size_note": {"url": "https://www.lse.ac.uk/study-at-lse/undergraduate/bsc-economics", "year": 2027}, "required_documents": {"url": "https://www.lse.ac.uk/study-at-lse/undergraduate/bsc-economics", "year": 2027}, "scholarships": {"url": "https://www.lse.ac.uk/study-at-lse/Undergraduate/fees-and-funding", "year": 2026}}'::jsonb
from public.universities u where u.id = p.university_id and u.name = 'London School of Economics and Political Science';

update public.university_profiles p set
  founded_year = 1907,
  tuition_international = 47800,
  tuition_currency = 'GBP',
  ib_by_course = '[{"course": "Computing", "points": 41, "text": "Minimum 41 points, with 7 in HL Mathematics and 7 in another relevant HL subject. Typical offers are 42-44.", "url": "https://www.imperial.ac.uk/study/courses/undergraduate/computing-beng/", "year": 2027}]'::jsonb,
  scholarships = '[{"name": "Imperial Inspires", "amount": "£15,000 a year", "eligibility": "At least 300 awards for 2027 entry, for students paying the overseas rate", "url": "https://www.imperial.ac.uk/study/fees-and-funding/imperial-inspires-scholarships/"}]'::jsonb,
  cost_breakdown = '[{"year": "2027-28", "currency": "GBP", "lines": [{"label": "Tuition", "amount": 47800}, {"label": "Living costs", "amount": 16392}], "note": "Computing BEng overseas fee. Living costs are the lower end of Imperial''s 9-month estimate.", "url": "https://www.imperial.ac.uk/study/fees-and-funding/living-costs/"}]'::jsonb,
  rankings = '[{"publisher": "Times Higher Education", "rank": "8", "year": 2027, "url": "https://www.timeshighereducation.com/world-university-rankings/latest/world-ranking"}]'::jsonb,
  sources = sources || '{"founded_year": {"url": "https://www.imperial.ac.uk/about/history/college-developments/", "year": 2026}, "tuition_international": {"url": "https://www.imperial.ac.uk/study/courses/undergraduate/computing-beng/", "year": 2027, "note": "Computing BEng, 2027 entry"}, "scholarships": {"url": "https://www.imperial.ac.uk/study/fees-and-funding/imperial-inspires-scholarships/", "year": 2027}}'::jsonb
from public.universities u where u.id = p.university_id and u.name = 'Imperial College London';

update public.university_profiles p set
  international_pct = 21,
  acceptance_history = '[{"year": 2021, "applications": 24338, "offers": 3555, "rate": 14.6, "url": "https://www.ox.ac.uk/about/facts-and-figures/admissions-statistics/undergraduate-students/current/overall-numbers"}, {"year": 2022, "applications": 23819, "offers": 3645, "rate": 15.3, "url": "https://www.ox.ac.uk/about/facts-and-figures/admissions-statistics/undergraduate-students/current/overall-numbers"}, {"year": 2023, "applications": 23211, "offers": 3721, "rate": 16.0, "url": "https://www.ox.ac.uk/about/facts-and-figures/admissions-statistics/undergraduate-students/current/overall-numbers"}, {"year": 2024, "applications": 23061, "offers": 3793, "rate": 16.4, "url": "https://www.ox.ac.uk/about/facts-and-figures/admissions-statistics/undergraduate-students/current/overall-numbers"}, {"year": 2025, "applications": 23329, "offers": 3891, "rate": 16.7, "url": "https://assets-oxweb.admin.ox.ac.uk/2026-06/Undergraduate-Admissions-Report-2026.pdf"}]'::jsonb,
  scholarships = '[{"name": "Reach Oxford Scholarship", "amount": "Course fee, living-cost grant and one return air fare a year", "eligibility": "Students from eligible low-income countries (OECD development-assistance list) holding an Oxford offer. All subjects except Medicine. Apply by 26 January 2027.", "url": "https://www.ox.ac.uk/admissions/undergraduate/fees-and-funding/oxford-bursaries-and-scholarships/reach-oxford"}]'::jsonb,
  rankings = '[{"publisher": "Times Higher Education", "rank": "1", "year": 2027, "url": "https://www.timeshighereducation.com/world-university-rankings/latest/world-ranking"}]'::jsonb,
  sources = sources || '{"international_pct": {"url": "https://assets-oxweb.admin.ox.ac.uk/2026-06/Undergraduate-Admissions-Report-2026.pdf", "year": 2025, "note": "Share of undergraduates admitted from outside the UK"}, "scholarships": {"url": "https://www.ox.ac.uk/admissions/undergraduate/fees-and-funding/oxford-bursaries-and-scholarships/reach-oxford", "year": 2027}}'::jsonb
from public.universities u where u.id = p.university_id and u.name = 'University of Oxford';

update public.university_profiles p set
  founded_year = 1209,
  required_documents = '["UCAS application", "My Cambridge Application (by 22 October 2026)", "Transcript, mainly for international applicants", "TMUA for Economics and Computer Science (registration closes 28 September 2026)"]'::jsonb,
  ib_by_course = '[{"course": "Economics", "points": 41, "text": "41-42 points with 776 at HL (minimum offer level). Most IB entrants had at least 44.", "url": "https://www.undergraduate.study.cam.ac.uk/courses/economics-ba-hons", "year": 2027}, {"course": "Computer Science", "points": 41, "text": "41-42 points with 776 at HL (minimum offer level). Most IB entrants had at least 43.", "url": "https://www.undergraduate.study.cam.ac.uk/courses/computer-science-ba-hons-meng", "year": 2027}]'::jsonb,
  scholarships = '[{"name": "Cambridge Trust", "amount": null, "eligibility": "Overseas students accepted by a College. Means-tested.", "url": "https://www.cambridgetrust.org/"}, {"name": "College awards", "amount": null, "eligibility": "Some Colleges offer partial support for overseas students", "url": "https://www.undergraduate.study.cam.ac.uk/colleges/college-contacts"}]'::jsonb,
  cost_breakdown = '[{"year": "2027-28", "currency": "GBP", "lines": [{"label": "Housing", "amount": 7920}, {"label": "Food", "amount": 2295}, {"label": "Personal expenses", "amount": 1440}, {"label": "Study costs", "amount": 90}, {"label": "Other", "amount": 225}], "note": "Living costs only, 9 months. International tuition varies by course and is not included.", "url": "https://www.undergraduate.study.cam.ac.uk/fees-and-finance/living-costs", "partial": true}]'::jsonb,
  social_links = '{"facebook": "https://www.facebook.com/cambridge.university", "instagram": "https://www.instagram.com/cambridgeuniversity/", "linkedin": "https://www.linkedin.com/school/4522", "x": "https://x.com/cambridge_uni", "youtube": "https://www.youtube.com/cambridgeuniversity"}'::jsonb,
  rankings = '[{"publisher": "Times Higher Education", "rank": "5", "year": 2027, "url": "https://www.timeshighereducation.com/world-university-rankings/latest/world-ranking"}]'::jsonb,
  sources = sources || '{"founded_year": {"url": "https://www.cam.ac.uk/about-the-university", "year": 2026, "note": "Academic study since 1209"}, "required_documents": {"url": "https://www.undergraduate.study.cam.ac.uk/apply/application-dates-deadlines", "year": 2027}, "scholarships": {"url": "https://www.undergraduate.study.cam.ac.uk/international-students/financial-support", "year": 2026}}'::jsonb
from public.universities u where u.id = p.university_id and u.name = 'University of Cambridge';

update public.university_profiles p set
  international_pct = 37,
  class_size_note = 'Seminars typically 20 to 40 students (BSc Computer Science)',
  ib_by_course = '[{"course": "Economics", "points": 38, "text": "38 including 6 in HL Mathematics", "url": "https://warwick.ac.uk/study/undergraduate/courses/bsc-economics/", "year": 2027}, {"course": "Computer Science", "points": 39, "text": "39 with 7, 6, 6 at HL, including 7 in HL Mathematics (Analysis and Approaches)", "url": "https://warwick.ac.uk/study/undergraduate/courses/bsc-computer-science/", "year": 2027}]'::jsonb,
  required_documents = '["TMUA for Computer Science, unless eligible for a contextual offer"]'::jsonb,
  cost_breakdown = '[{"year": "2027-28", "currency": "GBP", "lines": [{"label": "Tuition", "amount": 37310}], "note": "Economics, Band 2 overseas fee. Living costs not yet verified.", "url": "https://warwick.ac.uk/study/undergraduate/courses/bsc-economics/"}]'::jsonb,
  sources = sources || '{"international_pct": {"url": "https://warwick.ac.uk/services/studentopportunity/studentmobility/studyatwarwick/fact_sheet_25-26.pdf", "year": 2025, "note": "10,607 of 28,500+, computed"}, "class_size_note": {"url": "https://warwick.ac.uk/study/undergraduate/courses/bsc-computer-science/", "year": 2027}, "required_documents": {"url": "https://warwick.ac.uk/study/undergraduate/courses/bsc-computer-science/", "year": 2027}}'::jsonb
from public.universities u where u.id = p.university_id and u.name = 'The University of Warwick';

update public.university_profiles p set
  founded_year = 1861,
  graduation_rate = 96,
  international_pct = 12,
  student_faculty_ratio = '3:1',
  application_system = 'MIT application',
  deadlines = 'Early Action 1 November · Regular Action 4 January',
  required_documents = '["MIT application form", "Secondary school report with transcript", "Two teacher recommendations", "SAT or ACT", "English proficiency exam, if applicable"]'::jsonb,
  courses = array['Aerospace Engineering','Anthropology','Architecture','Art and Design','Artificial Intelligence and Decision Making','Biological Engineering','Biology','Brain and Cognitive Sciences','Business Analytics','Chemical Engineering','Chemistry','Chemistry and Biology','Civil and Environmental Engineering','Climate System Science and Engineering','Comparative Media Studies','Computation and Cognition','Computer Science and Engineering','Computer Science and Molecular Biology','Computer Science, Economics, and Data Science','Earth, Atmospheric, and Planetary Sciences','Economics','Electrical Engineering and Computing','Finance','History','Humanities and Engineering','Humanities and Science','Linguistics and Philosophy','Literature','Management','Materials Science and Engineering','Mathematical Economics','Mathematics','Mathematics with Computer Science','Mechanical and Ocean Engineering','Mechanical Engineering','Music','Nuclear Science and Engineering','Philosophy','Physics','Planning','Political Science','Science, Technology, and Society','Theater Arts','Urban Science and Planning with Computer Science','Writing'],
  flagship_courses = array['Computer Science and Engineering','Mechanical Engineering','Mathematics'],
  sat_range = '[{"label": "SAT Math", "min": 780, "max": 800, "scaleMin": 200, "scaleMax": 800, "url": "https://mitadmissions.org/apply/process/stats/", "year": 2025}, {"label": "SAT Reading and Writing", "min": 740, "max": 780, "scaleMin": 200, "scaleMax": 800, "url": "https://mitadmissions.org/apply/process/stats/", "year": 2025}]'::jsonb,
  act_range = '[{"label": "ACT Composite", "min": 34, "max": 36, "scaleMin": 1, "scaleMax": 36, "url": "https://mitadmissions.org/apply/process/stats/", "year": 2025}]'::jsonb,
  cost_breakdown = '[{"year": "2025-26", "currency": "USD", "lines": [{"label": "Tuition", "amount": 64310}, {"label": "Housing", "amount": 13614}, {"label": "Food", "amount": 7650}, {"label": "Personal expenses", "amount": 2436}, {"label": "Books", "amount": 910}, {"label": "Student life fee", "amount": 420}], "application_fee": 75, "note": "Before aid. Excludes travel.", "url": "https://facts.mit.edu/undergraduate-admissions/undergraduate-tuition/"}]'::jsonb,
  net_price = '{"amount": 10268, "currency": "USD", "year": "2024-25", "label": "Median net price after an MIT Scholarship, for students who received one", "url": "https://facts.mit.edu/undergraduate-admissions/undergraduate-tuition/"}'::jsonb,
  scholarships = '[{"name": "MIT need-based aid", "amount": "Based on demonstrated need", "eligibility": "International status does not affect the aid offered", "url": "https://mitadmissions.org/apply/firstyear/international/"}]'::jsonb,
  rankings = '[{"publisher": "Times Higher Education", "rank": "2", "year": 2027, "url": "https://www.timeshighereducation.com/world-university-rankings/latest/world-ranking"}, {"publisher": "U.S. News National Universities", "rank": "1", "year": 2027, "url": "https://www.usnews.com/best-colleges/rankings/national-universities"}]'::jsonb,
  social_links = '{"facebook": "https://www.facebook.com/MITnews", "instagram": "https://www.instagram.com/mit/", "x": "https://twitter.com/mit", "youtube": "https://www.youtube.com/mit"}'::jsonb,
  sources = sources || '{"founded_year": {"url": "https://facts.mit.edu/", "year": 2026}, "graduation_rate": {"url": "https://ir.mit.edu/projects/2025-26-common-data-set/", "year": 2025, "note": "Six-year rate, Fall 2019 cohort"}, "international_pct": {"url": "https://facts.mit.edu/enrollment-statistics/", "year": 2025, "note": "Undergraduates"}, "student_faculty_ratio": {"url": "https://web.mit.edu/about/", "year": 2025, "note": "Faculty and instructional staff"}, "application_system": {"url": "https://mitadmissions.org/apply/firstyear/deadlines-requirements/", "year": 2026}, "deadlines": {"url": "https://mitadmissions.org/apply/firstyear/deadlines-requirements/", "year": 2026}, "required_documents": {"url": "https://mitadmissions.org/apply/firstyear/deadlines-requirements/", "year": 2026}, "courses": {"url": "https://mitadmissions.org/discover/the-mit-education/majors-minors/", "year": 2026, "note": "Selected majors"}, "scholarships": {"url": "https://mitadmissions.org/apply/firstyear/international/", "year": 2026}}'::jsonb
from public.universities u where u.id = p.university_id and u.name = 'Massachusetts Institute of Technology';

update public.university_profiles p set
  international_pct = 15,
  cost_breakdown = '[{"year": "2026-27", "currency": "USD", "lines": [{"label": "Tuition", "amount": 62226}, {"label": "Housing", "amount": 14250}, {"label": "Food", "amount": 8942}, {"label": "Fees", "amount": 6216}, {"label": "Personal expenses", "amount": 2500}, {"label": "Books", "amount": 1000}], "note": "Excludes transport ($0-$5,000) and health insurance.", "url": "https://college.harvard.edu/financial-aid/how-aid-works"}]'::jsonb,
  scholarships = '[{"name": "Harvard need-based aid", "amount": "Meets 100% of demonstrated need", "eligibility": "International students are eligible for exactly the same aid as American students", "url": "https://college.harvard.edu/financial-aid/how-aid-works"}]'::jsonb,
  rankings = '[{"publisher": "Times Higher Education", "rank": "6", "year": 2027, "url": "https://www.timeshighereducation.com/world-university-rankings/latest/world-ranking"}, {"publisher": "U.S. News National Universities", "rank": "3", "year": 2027, "url": "https://www.usnews.com/best-colleges/rankings/national-universities"}]'::jsonb,
  social_links = '{"instagram": "https://www.instagram.com/harvard_admissions/", "youtube": "https://www.youtube.com/channel/UCo1uJtIiBzu2XuyWxy12wHw"}'::jsonb,
  sources = sources || '{"international_pct": {"url": "https://college.harvard.edu/admissions/admissions-statistics", "year": 2026, "note": "Class of 2030"}, "scholarships": {"url": "https://college.harvard.edu/financial-aid/how-aid-works", "year": 2026}}'::jsonb
from public.universities u where u.id = p.university_id and u.name = 'Harvard University';

update public.university_profiles p set
  founded_year = 1885,
  international_pct = 13,
  rankings = '[{"publisher": "Times Higher Education", "rank": "=3", "year": 2027, "url": "https://www.timeshighereducation.com/world-university-rankings/latest/world-ranking"}]'::jsonb,
  sources = sources || '{"founded_year": {"url": "https://facts.stanford.edu/about/", "year": 2026}, "international_pct": {"url": "https://facts.stanford.edu/academics/undergraduate-education/class-2029-profile", "year": 2025, "note": "Class of 2029"}}'::jsonb
from public.universities u where u.id = p.university_id and u.name = 'Stanford University';

update public.university_profiles p set
  graduation_rate = 97,
  sat_range = '[{"label": "SAT Math", "min": 770, "max": 800, "scaleMin": 200, "scaleMax": 800, "url": "https://www.upenn.edu/about/facts", "year": 2025}, {"label": "SAT Reading and Writing", "min": 740, "max": 770, "scaleMin": 200, "scaleMax": 800, "url": "https://www.upenn.edu/about/facts", "year": 2025}]'::jsonb,
  cost_breakdown = '[{"year": "2025-26", "currency": "USD", "lines": [{"label": "Tuition and fees", "amount": 71236}, {"label": "Room and board", "amount": 19876}], "note": "Books and personal expenses not listed.", "url": "https://www.upenn.edu/about/facts"}]'::jsonb,
  rankings = '[{"publisher": "Times Higher Education", "rank": "14", "year": 2027, "url": "https://www.timeshighereducation.com/world-university-rankings/latest/world-ranking"}]'::jsonb,
  sources = sources || '{"graduation_rate": {"url": "https://www.upenn.edu/about/facts", "year": 2025, "note": "Six-year rate"}}'::jsonb
from public.universities u where u.id = p.university_id and u.name = 'University of Pennsylvania';

update public.university_profiles p set
  sat_range = '[{"label": "SAT Composite", "min": 1500, "max": 1560, "scaleMin": 400, "scaleMax": 1600, "url": "https://www.cmu.edu/ira/CDS/pdf/cds_2025_26/cds-2025-c-first-time-first-year-admission.pdf", "year": 2025}]'::jsonb,
  cost_breakdown = '[{"year": "2026-27", "currency": "USD", "lines": [{"label": "Tuition", "amount": 69702}, {"label": "Housing", "amount": 11700}, {"label": "Food", "amount": 7950}, {"label": "Fees", "amount": 1862}, {"label": "Personal expenses", "amount": 1300}, {"label": "Books", "amount": 1000}, {"label": "Estimated loan fees", "amount": 100}], "application_fee": 75, "note": "First-year, living on campus.", "url": "https://www.cmu.edu/sfs/tuition/undergraduate/index.html"}]'::jsonb,
  rankings = '[{"publisher": "Times Higher Education", "rank": "24", "year": 2027, "url": "https://www.timeshighereducation.com/world-university-rankings/latest/world-ranking"}]'::jsonb
from public.universities u where u.id = p.university_id and u.name = 'Carnegie Mellon University';

update public.university_profiles p set
  graduation_rate = 94,
  international_pct = 9.8,
  rankings = '[{"publisher": "Times Higher Education", "rank": "=9", "year": 2027, "url": "https://www.timeshighereducation.com/world-university-rankings/latest/world-ranking"}]'::jsonb,
  sources = sources || '{"graduation_rate": {"url": "https://opa.berkeley.edu/campus-data/uc-berkeley-quick-facts", "year": 2025, "note": "Six-year rate, Fall 2019 entrants"}, "international_pct": {"url": "https://opa.berkeley.edu/campus-data/uc-berkeley-quick-facts", "year": 2025, "note": "Undergraduates, computed"}}'::jsonb
from public.universities u where u.id = p.university_id and u.name = 'University of California, Berkeley';

update public.university_profiles p set
  international_pct = 9,
  social_links = '{"facebook": "https://facebook.com/UCLA", "instagram": "https://instagram.com/ucla/", "linkedin": "https://linkedin.com/school/ucla/", "x": "https://x.com/ucla", "youtube": "https://youtube.com/user/UCLA"}'::jsonb,
  rankings = '[{"publisher": "Times Higher Education", "rank": "20", "year": 2027, "url": "https://www.timeshighereducation.com/world-university-rankings/latest/world-ranking"}]'::jsonb,
  sources = sources || '{"international_pct": {"url": "https://admission.ucla.edu/apply/first-year/first-year-profile/2025", "year": 2025, "note": "Entering class"}}'::jsonb
from public.universities u where u.id = p.university_id and u.name = 'University of California, Los Angeles';

update public.university_profiles p set
  international_pct = 27,
  rankings = '[{"publisher": "Times Higher Education", "rank": "22", "year": 2027, "url": "https://www.timeshighereducation.com/world-university-rankings/latest/world-ranking"}]'::jsonb,
  sources = sources || '{"international_pct": {"url": "https://www.utoronto.ca/about-u-of-t/quick-facts", "year": 2025, "note": "27,897 of 103,140, computed"}}'::jsonb
from public.universities u where u.id = p.university_id and u.name = 'University of Toronto';

update public.university_profiles p set
  international_pct = 55.3,
  rankings = '[{"publisher": "Times Higher Education", "rank": "33", "year": 2027, "url": "https://www.timeshighereducation.com/world-university-rankings/latest/world-ranking"}]'::jsonb,
  sources = sources || '{"international_pct": {"url": "https://www.cpao.hku.hk/qstats/student-profiles", "year": 2025, "note": "Non-local students"}}'::jsonb
from public.universities u where u.id = p.university_id and u.name = 'The University of Hong Kong';

update public.university_profiles p set
  international_pct = 47.7,
  sources = sources || '{"international_pct": {"url": "https://www.sydney.edu.au/content/dam/corporate/documents/about-us/values-and-visions/annual-report/university-of-sydney-2024-annual-report.pdf", "year": 2024, "note": "33,518 of 70,298, computed"}}'::jsonb
from public.universities u where u.id = p.university_id and u.name = 'University of Sydney';

update public.university_profiles p set
  rankings = '[{"publisher": "Times Higher Education", "rank": "15", "year": 2027, "url": "https://www.timeshighereducation.com/world-university-rankings/latest/world-ranking"}]'::jsonb
from public.universities u where u.id = p.university_id and u.name = 'National University of Singapore';

update public.university_profiles p set
  rankings = '[{"publisher": "Times Higher Education", "rank": "19", "year": 2027, "url": "https://www.timeshighereducation.com/world-university-rankings/latest/world-ranking"}]'::jsonb
from public.universities u where u.id = p.university_id and u.name = 'Columbia University';

update public.university_profiles p set
  rankings = '[{"publisher": "Times Higher Education", "rank": "=34", "year": 2027, "url": "https://www.timeshighereducation.com/world-university-rankings/latest/world-ranking"}]'::jsonb
from public.universities u where u.id = p.university_id and u.name = 'University of Melbourne';

update public.university_profiles set institution_type = case school_type when 'private' then 'Private' else 'Public' end;
