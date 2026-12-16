-- Stage 16 Agent E: school clubs. Indus's own clubs, CAS options and
-- competitions are school-scoped opportunities (scope = 'school'); a club is
-- none of the existing types. Postgres cannot widen a CHECK in place, so it is
-- dropped and recreated with every existing value still valid. No row changes.
alter table public.opportunities drop constraint opportunities_type_check;
alter table public.opportunities add constraint opportunities_type_check check (type in (
  'competition', 'olympiad', 'research', 'summer_school', 'essay_contest', 'course', 'internship',
  'community_project', 'publication', 'event', 'paper', 'independent_project', 'reading_list', 'club'));
