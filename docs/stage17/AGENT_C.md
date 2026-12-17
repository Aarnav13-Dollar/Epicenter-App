# Stage 17 Agent C: verified data

Checked 17 Dec 2026. Every fact below comes from an official page fetched this session (curl or WebFetch; web search was used only to find URLs). Nothing came from memory or Gemini. If an official page didn't state something, it is null. Evidence quotes are stored with each fact in the database.

**No existing university names were changed on dev.** "UCL", "The University of Warwick", "London School of Economics and Political Science" and "The University of Nottingham" keep their names; the migrations match on them. Two universities rows were added: **Amherst College** and **Bowdoin College**, needed for the aid-policy foreign key.

## Migrations

| # | File | Contents | Applied on dev |
|---|---|---|---|
| 0099 | `0099_emory_profile_low_tuition.sql` | Amherst/Bowdoin universities rows; Emory profile; international tuition for ETH, TU Delft, Leiden, Sciences Po | **Yes** |
| 0100 | `0100_university_aid_policy_data.sql` | `university_aid_policy` for 64 universities (58 eval candidates + Harvard, Princeton, MIT, Amherst, Dartmouth, Bowdoin) | **Yes** (64 rows) |
| 0101 | `0101_scholarships_entrance_exams_data.sql` | 29 scholarships; `entrance_exams` for IIT Bombay, NLSIU, ETH Zurich | See the status line at the end |

All three are idempotent. Universities are looked up by name, never by UUID. 0101 keys scholarships on (provider, name), because the table has no natural unique key.

## 1. Emory University profile (0099)

| Field | Value | Source |
|---|---|---|
| city | Atlanta | https://apply.emory.edu/why-emory/emory-at-a-glance |
| school_type | private | same |
| founded_year | 1836 (in Oxford, GA; moved to Atlanta in 1915) | same |
| enrolment | 16,511 total (8,347 undergraduates) | same |
| tuition_international | USD 70,300 (2026-27 undergraduate tuition, the same for all students) | https://news.emory.edu/stories/2026/03/emory-sets-undergraduate-tuition-2026-27-academic-year-affirms-commitment-expanding |
| application_system | Common App | https://apply.emory.edu/apply/faqs |
| website | https://www.emory.edu/ | https://www.emory.edu/ |

Left null: acceptance rate, international %, student-faculty ratio, IB requirement, deadlines, courses and QS rank. None of these were on the pages fetched. Emory was the only eval candidate on dev without a profile; all other candidates already had one.

## 2. Low-tuition universities: verified international tuition (0099)

| University | Tuition | Basis | Source |
|---|---|---|---|
| ETH Zurich | CHF 4,380/yr | Fee group 2 (threefold fee), CHF 2,190 per semester. Applies to foreign students who weren't resident in Switzerland when they got their entrance qualification. Semester fees are extra. | https://ethz.ch/students/en/studies/financial/tuition-fees.html |
| Delft University of Technology | EUR 20,563/yr | Institutional BSc rate, non-EU/EEA, 2027-28 (2026-27: EUR 19,906) | https://www.tudelft.nl/en/education/study-programme-orientation/practical-matters/tuition-fee-finances |
| Leiden University | EUR 14,700/yr | Non-EEA, 2027-28, most faculties. Science and Biomedical Sciences: EUR 19,200. | https://www.universiteitleiden.nl/en/education/admission-and-application/bachelors/tuition-fee |
| Sciences Po | EUR 14,900/yr | Undergraduate, parents' tax residence outside the EEA, 2026-27 | https://www.sciencespo.fr/en/admissions-and-financial-aid/tuition-fees/ |

## 3. Aid policies (0100)

All 64 rows exist, and `checked_on` is 2026-12-17 on every row. A filled boolean always has a source URL and an evidence quote (Agent B's CHECK constraints enforce this). Below is every non-null fact:

| University | Need-blind intl | Full need intl | Full need domestic | Sources |
|---|---|---|---|---|
| Harvard University | true | true | true | https://college.harvard.edu/financial-aid/how-aid-works |
| Princeton University | true | true | true | https://admission.princeton.edu/apply/international-students |
| Massachusetts Institute of Technology | true | true | true | https://mitadmissions.org/afford/cost-aid-basics/access-affordability/<br>https://sfs.mit.edu/undergraduate-students/apply-for-aid/international/ |
| Amherst College | true | true | true | https://www.amherst.edu/admission/apply/international<br>https://www.amherst.edu/offices/financialaid |
| Dartmouth College | true | true | true | https://admissions.dartmouth.edu/ |
| Bowdoin College | true | true | true | https://www.bowdoin.edu/student-aid/ |
| Yale University | true | true | true | https://admissions.yale.edu/affordability<br>https://admissions.yale.edu/international |
| Brown University | true | true | true | https://admission.brown.edu/financial-aid<br>https://admission.brown.edu/international/financial-aid |
| Cornell University | false | true | true | https://finaid.cornell.edu/first-year-and-transfer-students-international<br>https://finaid.cornell.edu/first-year-and-transfer-students-us<br>https://finaid.cornell.edu/frequently-asked-questions-about-international-financial-aid |
| Duke University | false | true | true | https://admissions.duke.edu/apply/<br>https://financialaid.duke.edu/forms-resources/awarding-policy/ |
| Georgetown University | null | false | true | https://uadmissions.georgetown.edu/faq/faq-financial-aid/ |
| Northwestern University | false | true | true | https://undergradaid.northwestern.edu/<br>https://undergradaid.northwestern.edu/help-support/international-students/ |
| Rice University | false | true | true | https://financialaid.rice.edu/apply-aid/international-students<br>https://financialaid.rice.edu/rice-investment |
| Tufts University | null | true | true | https://admissions.tufts.edu/tuition-and-aid/applying-for-aid/international-student-aid/ |
| Boston University | null | false | true | https://www.bu.edu/admissions/tuition-aid/scholarships-financial-aid/ |
| Northeastern University | false | null | true | https://admissions.northeastern.edu/application-information/frequently-asked-admissions-questions/<br>https://studentfinance.northeastern.edu/applying-for-aid/international-students/ |
| Emory University | null | null | true | https://apply.emory.edu/apply/faqs |
| Purdue University | null | false | null | https://www.purdue.edu/dfa/students/international/ |
| University of Washington | null | false | null | https://admit.washington.edu/costs/aid/ |

**Counts:** 13 need-blind-for-internationals facts, 17 full-need-international facts and 17 full-need-domestic facts are verified. That makes 47 of 192 cells non-null; the other 145 are null.

**Left null, and why:**
- **Non-US universities** (UK, Canada, Europe, Asia, India: 42 rows) are all null. Need-blind and full-need policies don't apply to them, and no official page stated either. Their funding routes are in the scholarships table instead.
- **Need-blind for internationals is null for Emory, Tufts, Georgetown, Boston University, Georgia Tech, Purdue, UCSD, UW and UW-Madison.** Their pages don't state need-blind or need-aware for internationals. Emory's page only says aid goes to "a select group of international students"; that implies need-aware but doesn't say it, so it was not inferred.
- **Full need for internationals is null for Emory, Northeastern, Georgia Tech, UCSD and UW-Madison.** Georgia Tech's and UCSD's pages only rule out federal and state aid, not institutional aid. UW-Madison has King-Morgridge (need-based), but no stated full-need policy.
- **Full need for domestic students is null for the US public universities** (Georgia Tech, Purdue, UCSD, UW, UW-Madison). No page was checked for these, because domestic policy matters little for Indus students.
- Facts that hurt fit were recorded as stated: Cornell, Duke, Northwestern, Rice and Northeastern are **need-aware** for internationals (false), and Georgetown, Boston University, Purdue and UW **don't meet full need** for internationals (false).

## 4. Scholarships (0101): 29 schemes

Every row holds the full eligibility as the page states it (citizenships allowed/excluded, residency, income cap, minimum grade, subject, region), plus the amount, deadline, source URL, an evidence quote under ~40 words and `checked_on` 2026-12-17. External schemes have `university_id` null and set `destination_countries` (the NL Scholarship → Netherlands).

| University / scheme | Scholarship | Kind | Amount | Deadline | Source |
|---|---|---|---|---|---|
| University of Wisconsin - Madison | King-Morgridge Scholars Program | need_and_merit | Full four-year/eight-semester scholarship: tuition and fees, room and board, health insurance, airfare and a stipend | Apply Early Action by 1 November; separate scholarship application due 15 November | https://admissions.wisc.edu/international-scholarships/ |
| London School of Economics and Political Science | LSE Undergraduate Support Scheme | need | Usually £15,000 to £25,000 per year, renewed each year subject to satisfactory progress | null | https://www.lse.ac.uk/study-at-lse/Undergraduate/fees-and-funding/undergraduate-support-scheme |
| University of Bristol | Think Big Undergraduate Scholarships | merit | £6,500 or £13,000, for up to four years of study | 19 March 2027 | https://www.bristol.ac.uk/international/fees-finance/scholarships/ |
| University of Exeter | Exeter Excellence Scholarships 2027/28 - Undergraduate (Round 1) | merit | £15,000 tuition fee reduction for each eligible year of study (150 awards) | Round 1 closes Thursday 4 March 2027 (11:59 GMT) | https://www.exeter.ac.uk/study/funding/award/?id=5910 |
| University of Leeds | Undergraduate International Regional Scholarships 2027 | merit | £5,000 reduction on first-year tuition fee (automatic) | Automatic; offer for September 2027 entry (including Clearing) | https://www.leeds.ac.uk/scholarship/13/undergraduate-international-regional-scholarships |
| University of Leeds | Undergraduate International Excellence Scholarships 2027 | merit | First-year tuition discount of £3,000, £6,000 or £16,000, or a three-year discount of up to £8,000 per year | 11 April 2027 | https://www.leeds.ac.uk/scholarship/15/undergraduate-international-excellence-scholarships-2027 |
| Emory University | Emory merit scholarships for international students (Emory Scholars programs) | merit | null (not stated) | null | https://studentaid.emory.edu/undergraduate/apply/new-students/international.html |
| University of Glasgow | World Changers Global Excellence Scholarship (2027 entry) | merit | Annual tuition fee discount by college: £10,000/yr (Medical, Veterinary & Life Sciences; up to £40,000 over four years) or £7,000/yr (Arts; £28,000 over four years); other colleges per page | No application; offer holders assessed automatically | https://www.gla.ac.uk/scholarships/worldchangersglobalexcellencescholarship/ |
| The University of Nottingham | International Undergraduate Excellence Scholarship | merit | £5,000 deducted from first-year tuition fees | No application; applied automatically once grades are confirmed | https://www.nottingham.ac.uk/studywithus/international-applicants/scholarships-funding-finance/international-undergraduate-excellence-scholarship.aspx |
| University of Southampton | 75th Anniversary Undergraduate Excellence Scholarships | merit | £3,000 off tuition fees each year for up to 4 years (up to £12,000) | No scholarship deadline; apply for the programme before its application deadline; awarded automatically | https://www.southampton.ac.uk/study/fees-funding/scholarships/undergraduate-global-excellence |
| University of Bath | Bath International Excellence Scholarship (2027 entry) | merit | £8,000 tuition fee discount per full-time year, up to three years (£24,000); up to 300 awards | Round 1 closes 14 February 2027; Round 2 closes 31 March 2027 | https://www.bath.ac.uk/guides/bath-international-excellence-scholarship/ |
| University of York | York International Undergraduate Scholarship (2027/28) | merit | £5,000 for each year of full-time study (automatic) | Automatic; offer and overseas fee assessment by 1 July 2027 | https://www.york.ac.uk/study/undergraduate/fees-funding/international/scholarships/york-international-ug-scholarship/ |
| Loughborough University | International Excellence Scholarships (September 2027) | merit | £3,000 towards tuition fees for each year of study (up to £9,000) | No separate application; considered automatically from the UCAS application | https://www.lboro.ac.uk/study/undergraduate/fees-funding/scholarships/excellence-scholarships/ |
| Duke University | Karsh International Scholars Program | need_and_merit | Tuition, room and board, mandatory fees, demonstrated need beyond those costs, and three summers of funding | No separate application: apply to Duke and request financial aid | https://ousf.duke.edu/merit-scholarships/karsh-international-scholars-program/ |
| University of Toronto | Lester B. Pearson International Scholarship | merit | Tuition, books, incidental fees and full residence support for four years | 2027 entry: school nomination by 9 Oct 2026, U of T application by 16 Oct 2026, scholarship application by 6 Nov 2026 (all passed); next cycle dates not yet published | https://future.utoronto.ca/pearson-scholarships |
| Institut d'Etudes Politiques de Paris (Sciences Po) | Émile Boutmy Scholarship (Bachelor) | merit | Total tuition exemption or a €9,500 tuition exemption | Undergraduate application deadline for applicants from foreign secondary schools: 13 January 2027 | https://www.sciencespo.fr/students/en/fees-funding/bursaries-financial-aid/emile-boutmy-scholarship/ |
| University of Waterloo | International Student Entrance Scholarship | merit | CAD 10,000 for first-year studies (two CAD 5,000 instalments); automatic | No application; automatic on admission | https://uwaterloo.ca/future-students/financing/international-scholarships |
| McMaster University | McMaster University Award of Excellence | merit | Up to CAD 200,000 over four years (amount set by Faculty, by course load); renewable Levels 2-4 | Applications open 15 November 2026; deadline 19 February 2027, 11:59 p.m. ET (via AwardSpring) | https://future.mcmaster.ca/internationalawards/ |
| Nuffic (Study in NL) with participating Dutch institutions | NL Scholarship (formerly Holland Scholarship) | merit | EUR 5,000 in the first year of study (not full tuition) | 2027-2028 application period open; closing dates set by each participating institution | https://www.studyinnl.org/finances/nl-scholarship |
| The Hong Kong University of Science and Technology | University Admissions Scholarship for Other Qualifications Holders | merit | One-off or renewable; up to full tuition fee plus HKD 65,000 allowance per year for the normative study period | No separate application; decision normally sent with the admission offer | https://join.hkust.edu.hk/university-admissions-scholarship-for-other-qualifications-holders |
| The Chinese University of Hong Kong | CUHK Admission Scholarships (non-local students) | merit | HK$5,000 up to full tuition; some include an allowance of up to HK$66,000 per year; many renewable | No application; the University identifies and notifies qualified new students | https://admission.cuhk.edu.hk/fees-financing-your-studies/scholarships/admission-scholarships-for-undergraduates-only/ |
| The Chinese University of Hong Kong | HKSAR Government Scholarship (non-local) | merit | HK$80,000 per year for non-local students | No application; CUHK nominates first-year undergraduates to the Education Bureau | https://admission.cuhk.edu.hk/fees-financing-your-studies/scholarships/admission-scholarships-for-undergraduates-only/ |
| Ashoka University | Ashoka need-based scholarship | need | From a 20% tuition waiver to a full waiver on the total fee; fixed at admission for the programme | null | https://www.ashoka.edu.in/admissions/scholarships/ |
| Ashoka University | Achievers' Merit Scholarships | merit | Up to 100% tuition fee waiver | null | https://www.ashoka.edu.in/admissions/scholarships/ |
| Plaksha University | Plaksha BTech need-based financial aid | need | 25% to 100% of tuition and living expenses, by demonstrated need | null | https://plaksha.edu.in/scholarships/btech-financial-aid |
| Plaksha University | Plaksha BTech merit scholarship | merit | 25% to 75% tuition waiver; up to 100% for JEE percentile 98.5+ and board score 99%+ (first year; renewable on performance) | No separate application; all admitted applicants considered | https://plaksha.edu.in/scholarships/btech-financial-aid |
| Northeastern University | International Scholars Award | merit | Up to USD 28,000 a year; does not cover the total cost of attendance | No separate application; first-year international applicants considered automatically | https://studentfinance.northeastern.edu/applying-for-aid/international-students/ |
| Krea University | SIAS undergraduate financial assistance | need | null (not stated) | null | https://krea.edu.in/sias/admissions/ba-bsc/honours/financial-aid |
| FLAME University | Merit scholarships at the time of admission | merit | Partial to full fee waiver, stated in the admission offer letter | No separate application; based on final internal admission scores | https://www.flame.edu.in/admissions/scholarships |

**Eligibility encoding choices (these protect the "no false funding route" rule):**
- **Glasgow:** the IB threshold varies by programme (34 to 40). `min_ib` stores the strictest value (40), so the engine never shows the route to an ineligible student. The notes list each programme's threshold. This undercounts eligibility for some students; Phase 2 may want per-programme rows.
- **York:** the page says students "from" listed countries, and domicile decides between two eligible nationalities. This is stored as `citizenships_allowed` (the stricter reading).
- **Southampton:** the page requires permanent residence in a listed country, so this is `residency_required`, not citizenship.
- **Leeds Regional:** eligibility is by passport (domicile alone doesn't count), so this is `citizenships_allowed`. It is automatic, not merit-assessed, but the `kind` CHECK only allows need, merit or need_and_merit, so it is stored as `merit` and the notes explain.
- **Emory, Duke Karsh, Sciences Po Boutmy, Pearson and the NL Scholarship** use `citizenships_excluded` (US / US green card; US; EU, Swiss and Norwegian; Canada; EEA respectively).
- **Nottingham and Loughborough** state AAA at A level "or equivalent" but give no IB equivalent, so `min_ib` is null and the requirement is in the notes. Exeter's "AAB equivalent" is handled the same way.
- **Several deadlines for 2027 entry have already passed** but are recorded as facts: King-Morgridge (15 Nov 2026) and Pearson (6 Nov 2026).

**Blocked or not recorded:**
- **UCL Global Undergraduate Scholarship:** blocked. ucl.ac.uk returned HTTP 403 to both curl and WebFetch, and this was not worked around.
- **Warwick Global Excellence Scholarship:** not published yet. Warwick's page says the 2027 scheme is "being reviewed and refined… details to be announced".
- **King's College London:** no 2027 undergraduate scholarship open to Indian students was found on kcl.ac.uk; the India awards listed are postgraduate.
- **Birmingham:** the India High Fliers page is for 2026 entry (closed 30 June 2026), and the 2027 undergraduate details weren't found. Not recorded.
- **Leiden (NL Scholarship for incoming students):** Leiden says it is unavailable for 2026-27 and 2027-28. No Leiden row was added; the national NL Scholarship row tells students to check each institution.
- **Bocconi, ETH, TU Delft and NUS:** no current bachelor-level scholarship open to Indian students was found on a page that was actually fetched. ETH's and Delft's well-known scholarships are master's-only.
- **Not covered for time:** Lancaster, Sussex, Royal Holloway, Queen's (Canada), SMU, UNSW, Georgetown, Rice, Tufts, Cornell (these US schools have no merit aid; aid is via the aid-policy table), and Indian universities other than Ashoka, Plaksha, Krea and FLAME. These are good next candidates.

## 5. Entrance exams (0101)

| University | Exam | Required for | Source |
|---|---|---|---|
| Indian Institute of Technology, Bombay | JEE (Advanced) | B.Tech. admission (seats allocated through JoSAA) | https://www.civil.iitb.ac.in/join-us |
| Indian Institute of Technology, Bombay | JEE (Main) and JEE (Advanced) | Electrical Engineering bachelor's and dual degree | https://www.ee.iitb.ac.in/admissions/undergraduation/ |
| National Law School of India University | CLAT | 5-year B.A., LL.B. (Hons.), Indian nationals | https://www.nls.ac.in/programme/ba-llb-hons/ |
| National Law School of India University | NLSAT-International | Same programme, international category (citizens of a country other than India; up to 15 places) | same |
| ETH Zurich | Reduced Entrance Examination | IB holders without 38/42 (excluding bonus points) and the required HL/SL subjects. Those who meet them are admitted without an exam. | ETH admission requirements PDF, academic year 2026/27 |
| ETH Zurich | Reduced or Comprehensive Entrance Examination | Indian upper-secondary certificates: Reduced exam if the student also holds university admission in the subject from a recognised Indian university, otherwise Comprehensive | same PDF |

**Caveats:**
- **ETH:** the PDF is labelled academic year 2026/27, and ETH's site points 2028 applicants to separate information. Re-check this before the autumn 2027 cycle. The PDF's full IB Higher Level subject list couldn't be extracted cleanly (font encoding), so the evidence quote elides it.
- **IIT Bombay:** the institute's own admissions page (iitb.ac.in/newacadhome/entrance.jsp) returned 404, so department pages were used.
