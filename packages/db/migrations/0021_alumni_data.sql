-- Stage 12 item 3 seed: 1 real profile (is_demo = false, exactly as supplied by
-- the PO) and 30 fictional ones (is_demo = true, no LinkedIn, generic roles).
insert into public.alumni_profiles (full_name, indus_graduation_year, university_id, university_name, course, class_year, country, current_position, linkedin_url, bio, open_to_mentoring, help_topics, is_demo)
select v.n, v.g, u.id, v.uni, v.c, v.cy, v.country, v.job, v.li, v.bio, v.m, v.t, v.demo
from (values
('Aarnav Agrawal',2026,'UCL','Political Science',2029,'United Kingdom',null,'https://www.linkedin.com/in/aarnav-agrawal-1b5116270/','Indus Class of 2026, now studying Political Science at UCL.',true,array['UK applications / UCAS','Personal statement','Political Science'],false),
('Ishita Raghunathan',2024,'UCL','Economics',2027,'United Kingdom',null,null,'Indus Class of 2024, now studying Economics.',true,array['UK applications / UCAS','Economics'],true),
('Rohan Deshmukh',2020,'UCL','Economics',2023,'United Kingdom','Analyst, consulting',null,'Indus Class of 2020, studied Economics.',true,array['UK applications / UCAS','Economics'],true),
('Meher Bajwa',2025,'UCL','Psychology',2028,'United Kingdom',null,null,'Indus Class of 2025, now studying Psychology.',true,array['UK applications / UCAS','Psychology'],true),
('Zoya Merchant',2019,'UCL','Architecture',2022,'United Kingdom','Junior architect, design practice',null,'Indus Class of 2019, studied Architecture.',false,array['UK applications / UCAS','Architecture'],true),
('Kartik Subbaraman',2025,'London School of Economics and Political Science','Economics',2028,'United Kingdom',null,null,'Indus Class of 2025, now studying Economics.',true,array['UK applications / UCAS','Economics'],true),
('Ananya Chatterjee',2021,'London School of Economics and Political Science','International Relations',2024,'United Kingdom','Policy researcher, non-profit',null,'Indus Class of 2021, studied International Relations.',true,array['UK applications / UCAS','International Relations'],true),
('Vihaan Shekhawat',2024,'London School of Economics and Political Science','Law',2027,'United Kingdom',null,null,'Indus Class of 2024, now studying Law.',false,array['UK applications / UCAS','Law'],true),
('Nandini Gowda',2025,'Imperial College London','Computing',2028,'United Kingdom',null,null,'Indus Class of 2025, now studying Computing.',true,array['UK applications / UCAS','Computing'],true),
('Arjun Thekkedath',2019,'Imperial College London','Materials Science and Engineering',2022,'United Kingdom','Process engineer, clean energy',null,'Indus Class of 2019, studied Materials Science and Engineering.',true,array['UK applications / UCAS','Materials Science and Engineering'],true),
('Rhea Kapadia',2024,'University of Oxford','Mathematics',2027,'United Kingdom',null,null,'Indus Class of 2024, now studying Mathematics.',false,array['UK applications / UCAS','Mathematics'],true),
('Siddharth Menon',2023,'University of Cambridge','Natural Sciences',2026,'United Kingdom',null,null,'Indus Class of 2023, studied Natural Sciences.',true,array['UK applications / UCAS','Natural Sciences'],true),
('Tara Lakhani',2025,'King''s College London','Biochemistry',2028,'United Kingdom',null,null,'Indus Class of 2025, now studying Biochemistry.',true,array['UK applications / UCAS','Biochemistry'],true),
('Pranav Hegde',2023,'University of Edinburgh','Computer Science',2027,'United Kingdom',null,null,'Indus Class of 2023, now studying Computer Science.',true,array['UK applications / UCAS','Computer Science'],true),
('Diya Sanyal',2018,'University of Edinburgh','English Literature',2022,'United Kingdom','Editor, publishing',null,'Indus Class of 2018, studied English Literature.',false,array['UK applications / UCAS','English Literature'],true),
('Aditi Kulshreshtha',2024,'The University of Warwick','Economics',2027,'United Kingdom',null,null,'Indus Class of 2024, now studying Economics.',true,array['UK applications / UCAS','Economics'],true),
('Yash Rathore',2022,'The University of Manchester','Mechanical Engineering',2025,'United Kingdom','Graduate engineer, manufacturing',null,'Indus Class of 2022, studied Mechanical Engineering.',true,array['UK applications / UCAS','Mechanical Engineering'],true),
('Keerthana Iyer',2024,'University of St Andrews','International Relations',2028,'United Kingdom',null,null,'Indus Class of 2024, now studying International Relations.',true,array['UK applications / UCAS','International Relations'],true),
('Neel Parikh',2025,'Massachusetts Institute of Technology','Physics',2029,'United States',null,null,'Indus Class of 2025, now studying Physics.',false,array['Common App essays','Physics'],true),
('Sanaya Contractor',2021,'University of Pennsylvania','Economics',2025,'United States','Associate, financial services',null,'Indus Class of 2021, studied Economics.',true,array['Common App essays','Economics'],true),
('Harsh Vardhan Singh',2023,'New York University','Film and Television',2027,'United States',null,null,'Indus Class of 2023, now studying Film and Television.',true,array['Common App essays','Film and Television'],true),
('Lavanya Nair',2020,'University of California, Berkeley','Computer Science',2024,'United States','Software engineer, fintech startup',null,'Indus Class of 2020, studied Computer Science.',true,array['Common App essays','Computer Science'],true),
('Ritvik Banerjee',2024,'Carnegie Mellon University','Computer Science',2028,'United States',null,null,'Indus Class of 2024, now studying Computer Science.',true,array['Common App essays','Computer Science'],true),
('Mahika Reddy',2025,'University of California, Los Angeles','Biology',2029,'United States',null,null,'Indus Class of 2025, now studying Biology.',false,array['Common App essays','Biology'],true),
('Aman Dhillon',2022,'University of Toronto','Commerce',2026,'Canada','Analyst, consulting',null,'Indus Class of 2022, studied Commerce.',true,array['Canadian applications','Commerce'],true),
('Pooja Shetty',2024,'University of British Columbia','Computer Science',2028,'Canada',null,null,'Indus Class of 2024, now studying Computer Science.',true,array['Canadian applications','Computer Science'],true),
('Dev Malhotra',2025,'National University of Singapore','Computing',2029,'Singapore',null,null,'Indus Class of 2025, now studying Computing.',false,array['Studying in Singapore','Computing'],true),
('Shruti Bhattacharya',2021,'University of Melbourne','Commerce',2024,'Australia','Marketing associate, consumer goods',null,'Indus Class of 2021, studied Commerce.',true,array['Studying in Australia','Commerce'],true),
('Omkar Joshi',2023,'The University of Hong Kong','Business Administration',2027,'Hong Kong',null,null,'Indus Class of 2023, now studying Business Administration.',false,array['Studying in Hong Kong','Business Administration'],true),
('Tanvi Phadke',2025,'The University of Amsterdam','Economics and Business Economics',2028,'Netherlands',null,null,'Indus Class of 2025, now studying Economics and Business Economics.',true,array['Studying in the Netherlands','Economics and Business Economics'],true),
('Farhan Qureshi',2022,'Ashoka University','Political Science',2026,'India','Research assistant, think tank',null,'Indus Class of 2022, studied Political Science.',false,array['Indian liberal arts applications','Political Science'],true)
) v(n, g, uni, c, cy, country, job, li, bio, m, t, demo)
left join public.universities u on u.name = v.uni and u.country = v.country
where not exists (select 1 from public.alumni_profiles a where a.full_name = v.n and a.indus_graduation_year = v.g);
