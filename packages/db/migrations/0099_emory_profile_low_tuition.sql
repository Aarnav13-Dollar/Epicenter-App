-- Stage 17 Agent C: Emory University profile, universities rows needed by the aid
-- policy data (Amherst College, Bowdoin College), and verified international tuition
-- for the low-tuition European universities. Checked 17 Dec 2026 on official pages
-- only; everything else stays null. Same shape as 0077 (sources: { field: { url,
-- year, note } }). Needs 0075 (unique lower(name)). Idempotent.

insert into public.universities (name, country, domain, web_page) values
  ('Amherst College', 'United States', 'amherst.edu', 'https://www.amherst.edu/'),
  ('Bowdoin College', 'United States', 'bowdoin.edu', 'https://www.bowdoin.edu/')
on conflict ((lower(name))) do nothing;

-- Emory: the universities row exists since 0077 (no profile: the site failed then).
insert into public.university_profiles (university_id, city, school_type, founded_year, enrolment,
  tuition_international, tuition_currency, application_system, website, sources)
select u.id, 'Atlanta', 'private', 1836, 16511, 70300, 'USD', 'Common App', 'https://www.emory.edu/',
  '{"city":{"url":"https://apply.emory.edu/why-emory/emory-at-a-glance","year":2026},
    "school_type":{"url":"https://apply.emory.edu/why-emory/emory-at-a-glance","year":2026},
    "founded_year":{"note":"Founded in Oxford, Georgia; moved to Atlanta in 1915","url":"https://apply.emory.edu/why-emory/emory-at-a-glance","year":2026},
    "enrolment":{"note":"Total students; 8,347 undergraduates","url":"https://apply.emory.edu/why-emory/emory-at-a-glance","year":2026},
    "tuition_international":{"note":"Undergraduate tuition 2026-27, same for all undergraduates; tuition, fees, room and board $93,128","url":"https://news.emory.edu/stories/2026/03/emory-sets-undergraduate-tuition-2026-27-academic-year-affirms-commitment-expanding","year":2026},
    "tuition_currency":{"url":"https://news.emory.edu/stories/2026/03/emory-sets-undergraduate-tuition-2026-27-academic-year-affirms-commitment-expanding","year":2026},
    "application_system":{"url":"https://apply.emory.edu/apply/faqs","year":2026},
    "website":{"url":"https://www.emory.edu/","year":2026}}'::jsonb
from public.universities u
where lower(u.name) = lower('Emory University')
on conflict (university_id) do update set
  city = coalesce(excluded.city, public.university_profiles.city),
  school_type = coalesce(excluded.school_type, public.university_profiles.school_type),
  founded_year = coalesce(excluded.founded_year, public.university_profiles.founded_year),
  enrolment = coalesce(excluded.enrolment, public.university_profiles.enrolment),
  tuition_international = coalesce(excluded.tuition_international, public.university_profiles.tuition_international),
  tuition_currency = coalesce(excluded.tuition_currency, public.university_profiles.tuition_currency),
  application_system = coalesce(excluded.application_system, public.university_profiles.application_system),
  website = coalesce(excluded.website, public.university_profiles.website),
  sources = public.university_profiles.sources || excluded.sources;

-- Low-tuition public universities: verified international (non-EEA/foreign) tuition.
update public.university_profiles p set
  tuition_international = v.tuition,
  tuition_currency = v.currency,
  sources = p.sources || jsonb_build_object(
    'tuition_international', jsonb_build_object('url', v.url, 'year', v.year, 'note', v.note),
    'tuition_currency', jsonb_build_object('url', v.url, 'year', v.year))
from (values
  ('ETH Zurich', 4380::numeric, 'CHF', 'https://ethz.ch/students/en/studies/financial/tuition-fees.html', 2026,
   'Tuition fee group 2 (threefold fee) for foreign students whose entrance qualification was not obtained while resident in Switzerland: CHF 2,190 per semester, two semesters; semester fees extra'),
  ('Delft University of Technology', 20563::numeric, 'EUR', 'https://www.tudelft.nl/en/education/study-programme-orientation/practical-matters/tuition-fee-finances', 2027,
   'Institutional rate BSc, non-EU/EEA/Swiss/Surinamese nationality, 2027-28 (2026-27: EUR 19,906)'),
  ('Leiden University', 14700::numeric, 'EUR', 'https://www.universiteitleiden.nl/en/education/admission-and-application/bachelors/tuition-fee', 2027,
   'Institutional fee, non-EEA/Suriname/Swiss nationals, 2027-28, most faculties; Science and Biomedical Sciences EUR 19,200; LUC The Hague EUR 18,050 + EUR 3,070'),
  ('Institut d''Etudes Politiques de Paris (Sciences Po)', 14900::numeric, 'EUR', 'https://www.sciencespo.fr/en/admissions-and-financial-aid/tuition-fees/', 2026,
   'Undergraduate, parents'' tax residence outside the EEA, 2026-27 (EEA households pay EUR 0-14,900 by income)')
) v(name, tuition, currency, url, year, note)
join public.universities u on lower(u.name) = lower(v.name)
where p.university_id = u.id;
