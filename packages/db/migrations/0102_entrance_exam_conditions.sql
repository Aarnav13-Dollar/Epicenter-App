-- Stage 17, Phase 2: when each verified entrance exam applies, as its official
-- page states it (Agent C's required_for text and evidence, 0101). Without these
-- conditions the engine treated every listed exam as required for every student,
-- so an IB student with 38+ was wrongly told ETH needs an entrance exam.
--   applies_if: { curriculum[], ib_below, citizenships[], citizenships_not[] };
--   every condition must hold; an unknown answer counts as "applies".
-- Not modelled: ETH's required HL/SL subjects (stated in required_for).
-- (0102: after Agent C's 0101, which it depends on; outside every reserved range.)

update public.university_profiles p set entrance_exams = (
  select coalesce(jsonb_agg(
    case
      when u.name = 'ETH Zurich' and e->>'exam' = 'ETH Zurich Reduced Entrance Examination'
        then e || '{"applies_if": {"curriculum": ["IB"], "ib_below": 38}}'::jsonb
      when u.name = 'ETH Zurich' and e->>'exam' = 'ETH Zurich Reduced or Comprehensive Entrance Examination'
        then e || '{"applies_if": {"curriculum": ["Indian board"]}}'::jsonb
      when u.name = 'National Law School of India University' and e->>'exam' = 'CLAT (Common Law Admission Test)'
        then e || '{"applies_if": {"citizenships": ["India"]}}'::jsonb
      when u.name = 'National Law School of India University' and e->>'exam' = 'NLSAT-International'
        then e || '{"applies_if": {"citizenships_not": ["India"]}}'::jsonb
      else e
    end order by ord), '[]'::jsonb)
  from jsonb_array_elements(p.entrance_exams) with ordinality as x(e, ord)
)
from public.universities u
where u.id = p.university_id and u.name in ('ETH Zurich', 'National Law School of India University');
