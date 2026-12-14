-- Raah-E-Youth Portal demo seed data (MySQL 8.0+)
-- Run by `npm run db:init` (which first creates demo users via bcrypt) or `npm run db:seed`.
-- Every statement is idempotent so the file can be re-run safely.
--
-- DEMO DATA NOTICE
-- Every opportunity below is a demonstration record (opportunities.is_demo = 1).
-- The source portals are real official portals, and source_verified reflects the
-- portal being checked, but the listing details, deadlines and quotas are
-- illustrative and must be re-checked against the source before public use.
-- Set opportunities.is_demo = 0 only after a human verifies the listing.

INSERT IGNORE INTO opportunity_sources
  (id, name, operator, url, category, region, description, verified, last_verified_at)
VALUES
  ('njp', 'National Job Portal (NJP)', 'Government of Pakistan', 'https://www.njp.gov.pk/', 'Job', 'Pakistan',
   'Official federal job portal listing public-sector vacancies across Pakistan.', 1, '2026-11-25 09:00:00'),
  ('bpsc', 'Balochistan Public Service Commission (BPSC)', 'Government of Balochistan', 'https://www.bpsc.gob.pk/', 'Job', 'Balochistan',
   'Provincial civil service examinations and Balochistan government recruitment.', 1, '2026-11-25 09:00:00'),
  ('balochistan', 'Government of Balochistan', 'Government of Balochistan', 'https://www.balochistan.gov.pk/', 'Job', 'Balochistan',
   'Official provincial government portal with department notices and vacancies.', 1, '2026-11-25 09:00:00'),
  ('nts', 'National Testing Service (NTS)', 'NTS Pakistan', 'https://nts.org.pk/', 'Job', 'Pakistan',
   'Test-based recruitment and admission notices used by public institutions.', 1, '2026-11-25 09:00:00'),
  ('hec', 'HEC Scholarship Portal', 'Higher Education Commission', 'https://scholarship.hec.gov.pk/', 'Scholarship', 'Pakistan',
   'Central application portal for HEC national and international scholarships.', 1, '2026-11-25 09:00:00'),
  ('beef', 'Balochistan Education Endowment Fund (BEEF)', 'Government of Balochistan', 'https://beef.org.pk/', 'Scholarship', 'Balochistan',
   'Merit and need-based scholarships for Balochistan students.', 1, '2026-11-25 09:00:00'),
  ('pmyp', 'Prime Minister''s Youth Programme', 'Government of Pakistan', 'https://pmyp.gov.pk/', 'Scholarship', 'Pakistan',
   'Youth scholarships, laptop scheme, business loans and digital skills programmes.', 1, '2026-11-25 09:00:00'),
  ('usefp', 'USEFP - Fulbright Degree Program', 'United States Educational Foundation in Pakistan', 'https://www.usefp.org/scholarships/fulbright-degree.cfm', 'Scholarship', 'International',
   'Fully funded graduate study and research opportunities in the United States.', 1, '2026-11-25 09:00:00'),
  ('chevening', 'Chevening Scholarships', 'UK Government', 'https://www.chevening.org/scholarships/', 'Scholarship', 'International',
   'UK government scholarships for one-year master''s degrees.', 1, '2026-11-25 09:00:00'),
  ('cscuk', 'Commonwealth Scholarships', 'Commonwealth Scholarship Commission (UK)', 'https://cscuk.fcdo.gov.uk/scholarships/', 'Scholarship', 'International',
   'Master''s and PhD scholarships in the UK for Commonwealth citizens.', 1, '2026-11-25 09:00:00'),
  ('erasmus', 'Erasmus Mundus Joint Masters', 'European Commission', 'https://erasmus-plus.ec.europa.eu/opportunities/opportunities-for-individuals/students/erasmus-mundus-joint-master-degrees', 'Scholarship', 'International',
   'Fully funded joint master''s degrees delivered across European universities.', 1, '2026-11-25 09:00:00'),
  ('navttc', 'NAVTTC', 'National Vocational & Technical Training Commission', 'https://navttc.gov.pk/', 'Training', 'Pakistan',
   'Free technical and vocational training programmes, including Skills of Tomorrow.', 1, '2026-11-25 09:00:00'),
  ('brightspyre', 'BrightSpyre', 'BrightSpyre', 'https://www.brightspyre.com/', 'Internship', 'Pakistan',
   'Job and internship listings from development-sector and private employers.', 1, '2026-11-25 09:00:00'),
  ('rozee', 'Rozee.pk', 'Rozee.pk', 'https://www.rozee.pk/', 'Internship', 'Pakistan',
   'One of Pakistan''s largest job and internship marketplaces.', 1, '2026-11-25 09:00:00'),
  ('mustakbil', 'Mustakbil.com', 'Mustakbil.com', 'https://www.mustakbil.com/', 'Internship', 'Pakistan',
   'Pakistani job board with internships and entry-level roles.', 1, '2026-11-25 09:00:00'),
  ('indeed', 'Indeed Pakistan', 'Indeed', 'https://pk.indeed.com/', 'Internship', 'Pakistan',
   'Global job search engine with Pakistan-specific listings.', 1, '2026-11-25 09:00:00'),
  ('linkedin', 'LinkedIn Jobs', 'LinkedIn', 'https://www.linkedin.com/jobs/', 'Internship', 'International',
   'Professional network with remote and on-site internship listings.', 1, '2026-11-25 09:00:00'),
  ('pseb', 'Pakistan Software Export Board (PSEB)', 'Ministry of IT & Telecom', 'https://pseb.org.pk/', 'Internship', 'Pakistan',
   'Government IT industry body running internship and capacity programmes.', 1, '2026-11-25 09:00:00'),
  ('ignite', 'Ignite (National ICT R&D Fund)', 'Ministry of IT & Telecom', 'https://ignite.org.pk/', 'Fellowship', 'Pakistan',
   'Funding and fellowship programmes for ICT research and innovation.', 1, '2026-11-25 09:00:00'),
  ('hultprize', 'Hult Prize', 'Hult Prize Foundation', 'https://www.hultprize.org/', 'Competition', 'International',
   'Global student entrepreneurship competition with seed funding.', 1, '2026-11-25 09:00:00'),
  ('kaggle', 'Kaggle Competitions', 'Kaggle', 'https://www.kaggle.com/competitions', 'Competition', 'Online',
   'Data-science competitions and public datasets with leaderboards.', 1, '2026-11-25 09:00:00'),
  ('gdsc', 'Google Solution Challenge', 'Google Developer Student Clubs', 'https://developers.google.com/community/gdsc-solution-challenge', 'Competition', 'Online',
   'Annual build-for-good challenge for university developer clubs.', 1, '2026-11-25 09:00:00');

INSERT IGNORE INTO skills (name) VALUES
  ('Python'), ('Data Analysis'), ('Excel'), ('Communication'), ('JavaScript'), ('React'), ('Git'),
  ('SQL'), ('Power BI'), ('Research'), ('English Proficiency'), ('Leadership'), ('Web Development'),
  ('Machine Learning'), ('UI/UX'), ('Flutter'), ('Firebase'), ('Digital Marketing'), ('Freelancing'),
  ('Report Writing'), ('Monitoring & Evaluation'), ('Networking'), ('Office Administration'),
  ('Computer Literacy'), ('Analytical Writing'), ('Current Affairs'), ('Pakistan Studies'),
  ('Academic Excellence'), ('Documentation'), ('Graphic Design'), ('Entrepreneurship'), ('Pitching');

INSERT IGNORE INTO student_skills (student_id, skill_id)
SELECT 1, id FROM skills WHERE name IN ('Python', 'Data Analysis', 'Excel', 'Communication');
INSERT IGNORE INTO student_skills (student_id, skill_id)
SELECT 3, id FROM skills WHERE name IN ('JavaScript', 'React', 'Git');

INSERT IGNORE INTO opportunities
  (id, title, organization, description, category, location, district, deadline, education_level,
   min_experience_years, source_id, source_url, source_verified, last_verified_at, featured, status, posted_at, created_by)
VALUES
  (1, 'Federal Government Job Openings', 'National Job Portal (NJP)',
   'Live federal and public-sector vacancies published on the Government of Pakistan National Job Portal. Create an NJP profile, upload your documents and apply directly on the portal.',
   'Job', 'Islamabad / Across Pakistan', 'Islamabad', NULL, 'Bachelor', 0, 'njp', 'https://www.njp.gov.pk/', 1, '2026-11-25 09:00:00', 1, 'published', '2026-11-20', 2),
  (2, 'BPSC Competitive Examination 2027', 'Balochistan Public Service Commission',
   'Provincial civil service recruitment through the Balochistan Public Service Commission. Check the BPSC portal for the current advertisement, syllabus and online application window.',
   'Job', 'Quetta, Balochistan', 'Quetta', '2027-02-28', 'Bachelor', 0, 'bpsc', 'https://www.bpsc.gob.pk/', 1, '2026-11-25 09:00:00', 0, 'published', '2026-11-12', 2),
  (3, 'Balochistan Provincial Department Vacancies', 'Government of Balochistan',
   'Department-wise vacancies advertised by the Government of Balochistan. Vacancies change frequently, so open the official government portal for the latest advertisements and deadlines.',
   'Job', 'Quetta and districts', 'Quetta', NULL, 'Intermediate', 0, 'balochistan', 'https://www.balochistan.gov.pk/', 1, '2026-11-25 09:00:00', 0, 'published', '2026-11-10', 2),
  (4, 'NTS Recruitment & Admission Tests', 'National Testing Service',
   'Register for NTS-administered recruitment tests and university admissions. Use the NTS portal to find active projects, download roll-number slips and check results.',
   'Job', 'Pakistan', 'Islamabad', NULL, 'Intermediate', 0, 'nts', 'https://nts.org.pk/', 1, '2026-11-25 09:00:00', 0, 'published', '2026-11-08', 2),
  (5, 'HEC Need-Based Undergraduate Scholarship 2027', 'Higher Education Commission',
   'Need-based undergraduate scholarships for students enrolled in HEC-recognised universities, with a reserved quota for Balochistan. Apply through the HEC scholarship portal and upload income and domicile documents.',
   'Scholarship', 'All provinces (Balochistan quota)', 'Quetta', '2027-01-31', 'Intermediate', 0, 'hec', 'https://scholarship.hec.gov.pk/', 1, '2026-11-25 09:00:00', 1, 'published', '2026-11-18', 2),
  (6, 'BEEF Balochistan Scholarship 2026-27', 'Balochistan Education Endowment Fund',
   'Merit and need-based scholarships for Balochistan students pursuing higher education. Download the scholarship application form from the BEEF portal and follow the district submission process.',
   'Scholarship', 'Balochistan', 'Quetta', '2027-01-15', 'Intermediate', 0, 'beef', 'https://beef.org.pk/', 1, '2026-11-25 09:00:00', 0, 'published', '2026-11-16', 2),
  (7, 'PM Youth Scholarship & Laptop Scheme', 'Prime Minister''s Youth Programme',
   'Youth-focused education support including scholarships and the laptop scheme for talented students. Check the PM Youth Programme portal for current eligibility and open applications.',
   'Scholarship', 'Pakistan', 'Islamabad', '2027-03-31', 'Bachelor', 0, 'pmyp', 'https://pmyp.gov.pk/', 1, '2026-11-25 09:00:00', 0, 'published', '2026-11-14', 2),
  (8, 'Fulbright Degree Program 2028', 'USEFP - Fulbright',
   'Fully funded master''s and PhD study in the United States for Pakistani students. Applications are submitted through the USEFP Fulbright portal with GRE and English proficiency requirements.',
   'Scholarship', 'United States', NULL, '2027-05-15', 'Master', 2, 'usefp', 'https://www.usefp.org/scholarships/fulbright-degree.cfm', 1, '2026-11-25 09:00:00', 0, 'published', '2026-11-06', 2),
  (9, 'Chevening Scholarships 2028-29', 'UK Government - Chevening',
   'One-year fully funded master''s degrees in the United Kingdom for emerging leaders. Applications open annually on the Chevening portal; prepare leadership essays and references early.',
   'Scholarship', 'United Kingdom', NULL, '2027-10-05', 'Bachelor', 2, 'chevening', 'https://www.chevening.org/scholarships/', 1, '2026-11-25 09:00:00', 0, 'published', '2026-11-04', 2),
  (10, 'Commonwealth Master''s Scholarships 2027', 'Commonwealth Scholarship Commission',
   'Fully funded UK master''s scholarships for candidates from Commonwealth countries who can contribute to development in their home region. Apply through the CSC portal before the national deadline.',
   'Scholarship', 'United Kingdom', NULL, '2026-12-10', 'Bachelor', 2, 'cscuk', 'https://cscuk.fcdo.gov.uk/scholarships/', 1, '2026-11-25 09:00:00', 0, 'published', '2026-11-22', 2),
  (11, 'Erasmus Mundus Joint Master 2027', 'European Commission',
   'Fully funded joint master''s programmes delivered by consortia of European universities. Browse the Erasmus Mundus catalogue and apply to individual programme consortia.',
   'Scholarship', 'European Union', NULL, '2027-01-20', 'Bachelor', 0, 'erasmus', 'https://erasmus-plus.ec.europa.eu/opportunities/opportunities-for-individuals/students/erasmus-mundus-joint-master-degrees', 1, '2026-11-25 09:00:00', 0, 'published', '2026-11-02', 2),
  (12, 'NAVTTC Skills of Tomorrow 2026', 'NAVTTC',
   'Free professional training in AI, Power BI, e-commerce, freelancing and graphic design. Register on the NAVTTC portal and select a nearby accredited training institute.',
   'Training', 'Quetta / Islamabad / Online', 'Quetta', '2026-12-20', 'Intermediate', 0, 'navttc', 'https://navttc.gov.pk/', 1, '2026-11-25 09:00:00', 1, 'published', '2026-11-25', 2),
  (13, 'NAVTTC Free Technical Trades Training', 'NAVTTC',
   'Short technical courses including electrician, solar installation and industrial safety. Training is delivered through NAVTTC-registered institutes across Balochistan.',
   'Training', 'Balochistan institutes', 'Quetta', NULL, 'Matric', 0, 'navttc', 'https://navttc.gov.pk/', 1, '2026-11-25 09:00:00', 0, 'draft', '2026-11-09', 2),
  (14, 'PM Youth Digital Freelancing Training', 'Prime Minister''s Youth Programme',
   'Online freelancing and digital marketing training for young people. Track intake announcements and registration steps on the PM Youth Programme portal.',
   'Training', 'Online', NULL, '2027-02-10', 'Intermediate', 0, 'pmyp', 'https://pmyp.gov.pk/', 1, '2026-11-25 09:00:00', 0, 'published', '2026-11-05', 2),
  (15, 'NGO Monitoring & Evaluation Internship', 'BrightSpyre partner NGOs',
   'Field-based M&E internship with development organisations working in Balochistan. Responsibilities include data collection, Excel analysis and report writing.',
   'Internship', 'Quetta', 'Quetta', '2027-01-05', 'Bachelor', 0, 'brightspyre', 'https://www.brightspyre.com/', 1, '2026-11-25 09:00:00', 1, 'published', '2026-11-21', 2),
  (16, 'Software Engineering Internship', 'Rozee.pk listed technology firms',
   'Paid software engineering internships with Pakistani technology companies, including remote options. Shortlist roles on Rozee.pk and apply with your GitHub profile.',
   'Internship', 'Lahore / Remote', 'Lahore', '2026-12-31', 'Bachelor', 0, 'rozee', 'https://www.rozee.pk/', 1, '2026-11-25 09:00:00', 1, 'published', '2026-11-23', 2),
  (17, 'Data Analytics Internship', 'Mustakbil.com partner companies',
   'Internship focused on Excel, SQL and Power BI dashboards. Search current analytics internships on Mustakbil and apply with a portfolio of dashboards.',
   'Internship', 'Karachi / Remote', 'Karachi', '2027-02-20', 'Bachelor', 0, 'mustakbil', 'https://www.mustakbil.com/', 1, '2026-11-25 09:00:00', 0, 'published', '2026-11-15', 2),
  (18, 'IT Support Internship', 'Indeed Pakistan employers',
   'Entry-level IT support internship covering networking basics, Windows support and ticketing. Browse current openings on Indeed Pakistan.',
   'Internship', 'Karachi', 'Karachi', NULL, 'Intermediate', 0, 'indeed', 'https://pk.indeed.com/', 1, '2026-11-25 09:00:00', 0, 'published', '2026-11-07', 2),
  (19, 'Remote Web Development Internship', 'LinkedIn Jobs (remote)',
   'Remote front-end internship building responsive web interfaces. Use LinkedIn Jobs filters for remote internships and apply with a portfolio website.',
   'Internship', 'Remote', NULL, '2027-01-25', 'Bachelor', 0, 'linkedin', 'https://www.linkedin.com/jobs/', 1, '2026-11-25 09:00:00', 0, 'published', '2026-11-11', 2),
  (20, 'PSEB IT Internship Program', 'Pakistan Software Export Board',
   'Government-backed IT internship programme placing students with software houses. Check the PSEB portal for the current batch and eligibility criteria.',
   'Internship', 'Islamabad / Remote', 'Islamabad', '2027-03-01', 'Bachelor', 0, 'pseb', 'https://pseb.org.pk/', 1, '2026-11-25 09:00:00', 0, 'published', '2026-11-03', 2),
  (21, 'Ignite ICT R&D Fellowship', 'Ignite - National ICT R&D Fund',
   'Research fellowship for ICT innovation projects with prototype funding. Review open calls for proposals on the Ignite portal and submit through their grant system.',
   'Fellowship', 'Islamabad', 'Islamabad', '2027-04-15', 'Master', 1, 'ignite', 'https://ignite.org.pk/', 1, '2026-11-25 09:00:00', 0, 'published', '2026-11-13', 2),
  (22, 'Hult Prize On-Campus Competition 2027', 'Hult Prize Foundation',
   'Student teams pitch social-impact business ideas for seed funding. Register a team through your university''s Hult Prize on-campus programme.',
   'Competition', 'University campuses', NULL, '2027-02-28', 'Any', 0, 'hultprize', 'https://www.hultprize.org/', 1, '2026-11-25 09:00:00', 1, 'published', '2026-11-19', 2),
  (23, 'Kaggle Playground Data Challenge', 'Kaggle',
   'Hands-on data-science competition with public leaderboards and community notebooks. Start with a playground challenge to build a portfolio.',
   'Competition', 'Online', NULL, NULL, 'Any', 0, 'kaggle', 'https://www.kaggle.com/competitions', 1, '2026-11-25 09:00:00', 0, 'published', '2026-11-01', 2),
  (24, 'GDSC Solution Challenge 2027', 'Google Developer Student Clubs',
   'Build a solution for one of the UN Sustainable Development Goals using Google technology. Teams register through their campus GDSC chapter.',
   'Competition', 'Online', NULL, '2027-03-30', 'Any', 0, 'gdsc', 'https://developers.google.com/community/gdsc-solution-challenge', 1, '2026-11-25 09:00:00', 0, 'published', '2026-11-17', 2),
  (25, 'Balochistan Youth Internship Scheme', 'Government of Balochistan',
   'Provincial internship placements in government departments for fresh graduates. Open the Government of Balochistan portal for the current scheme notification and district quotas.',
   'Internship', 'Quetta and districts', 'Quetta', '2027-01-10', 'Bachelor', 0, 'balochistan', 'https://www.balochistan.gov.pk/', 1, '2026-11-25 09:00:00', 0, 'published', '2026-11-24', 2);

INSERT IGNORE INTO opportunity_skills (opportunity_id, skill) VALUES
  (1, 'Computer Literacy'), (1, 'Communication'), (1, 'Office Administration'),
  (2, 'Analytical Writing'), (2, 'Current Affairs'), (2, 'Pakistan Studies'),
  (3, 'Administration'), (3, 'Computer Literacy'), (3, 'Record Keeping'),
  (4, 'Test Preparation'), (4, 'Mathematics'), (4, 'English'),
  (5, 'Academic Excellence'), (5, 'Documentation'), (5, 'Financial Need Proof'),
  (6, 'Academic Record'), (6, 'Income Certificate'),
  (7, 'Academic Excellence'), (7, 'Computer Literacy'),
  (8, 'Research'), (8, 'English Proficiency'), (8, 'GRE'),
  (9, 'Leadership'), (9, 'English Proficiency'), (9, 'Public Service'),
  (10, 'Academic Excellence'), (10, 'Development Impact'), (10, 'English Proficiency'),
  (11, 'Research'), (11, 'English Proficiency'), (11, 'Academic Writing'),
  (12, 'AI Fundamentals'), (12, 'Power BI'), (12, 'Freelancing'),
  (13, 'Electrical Wiring'), (13, 'Solar Installation'), (13, 'Safety'),
  (14, 'Freelancing'), (14, 'Digital Marketing'), (14, 'Communication'),
  (15, 'Monitoring & Evaluation'), (15, 'Excel'), (15, 'Report Writing'),
  (16, 'React'), (16, 'JavaScript'), (16, 'Git'),
  (17, 'Excel'), (17, 'SQL'), (17, 'Power BI'),
  (18, 'Networking'), (18, 'Windows Support'), (18, 'Ticketing'),
  (19, 'HTML'), (19, 'CSS'), (19, 'JavaScript'),
  (20, 'Python'), (20, 'Web Development'), (20, 'Communication'),
  (21, 'Research'), (21, 'Proposal Writing'), (21, 'Prototyping'),
  (22, 'Entrepreneurship'), (22, 'Pitching'), (22, 'Teamwork'),
  (23, 'Python'), (23, 'Pandas'), (23, 'Machine Learning'),
  (24, 'Flutter'), (24, 'Firebase'), (24, 'UI/UX'),
  (25, 'Office Administration'), (25, 'Communication'), (25, 'Computer Literacy');

INSERT IGNORE INTO opportunity_tags (opportunity_id, tag) VALUES
  (1, 'Government'), (1, 'Federal'), (1, 'NJP'),
  (2, 'Government'), (2, 'BCS'), (2, 'Provincial'),
  (3, 'Government'), (3, 'Provincial'),
  (4, 'Testing'), (4, 'Recruitment'),
  (5, 'Need-based'), (5, 'Undergraduate'), (5, 'HEC'),
  (6, 'Balochistan'), (6, 'Merit'), (6, 'Need-based'),
  (7, 'Youth'), (7, 'Laptop Scheme'), (7, 'Government'),
  (8, 'Fully funded'), (8, 'USA'), (8, 'Graduate'),
  (9, 'Fully funded'), (9, 'UK'), (9, 'Leadership'),
  (10, 'Fully funded'), (10, 'UK'), (10, 'Development'),
  (11, 'Europe'), (11, 'Fully funded'), (11, 'Masters'),
  (12, 'Free'), (12, 'Digital skills'), (12, 'NAVTTC'),
  (13, 'Technical'), (13, 'Free'), (13, 'Balochistan'),
  (14, 'Freelancing'), (14, 'Online'), (14, 'Youth'),
  (15, 'NGO'), (15, 'Development'), (15, 'Field work'),
  (16, 'Paid'), (16, 'Tech'), (16, 'Remote'),
  (17, 'Analytics'), (17, 'Dashboards'),
  (18, 'IT Support'), (18, 'Entry level'),
  (19, 'Remote'), (19, 'Front-end'),
  (20, 'Government'), (20, 'IT'), (20, 'Internship'),
  (21, 'Research'), (21, 'Funding'), (21, 'ICT'),
  (22, 'Startup'), (22, 'Pitch'), (22, 'Team'),
  (23, 'Data science'), (23, 'Portfolio'), (23, 'Online'),
  (24, 'Google'), (24, 'SDG'), (24, 'Build for good'),
  (25, 'Government'), (25, 'Graduate'), (25, 'Balochistan');

INSERT IGNORE INTO saved_opportunities (student_id, opportunity_id) VALUES
  (1, 5), (1, 12), (1, 16), (3, 15);

INSERT IGNORE INTO applications (id, student_id, opportunity_id, status, notes, applied_at) VALUES
  (5001, 1, 5, 'Under Review', 'HEC portal application ID HEC-2027-4412.', '2026-11-05'),
  (5002, 1, 15, 'Submitted', '', '2026-11-18'),
  (5003, 1, 12, 'Draft', 'Waiting for the NAVTTC batch schedule.', '2026-11-24'),
  (5004, 1, 22, 'Shortlisted', 'Campus pitch scheduled 5 Dec 2026.', '2026-10-30'),
  (5005, 3, 16, 'Accepted', 'Onboarding 1 Dec 2026.', '2026-10-12');

INSERT IGNORE INTO application_documents
  (application_id, document_type, is_submitted, file_url, file_name, mime_type, file_size_bytes, verified, verified_by, verified_at)
VALUES
  (5001, 'Resume', 1, '/demo/documents/5001/resume.pdf', 'Ayesha-Khan-Resume.pdf', 'application/pdf', 184320, 1, 2, '2026-11-06 10:00:00'),
  (5001, 'Transcript', 1, '/demo/documents/5001/transcript.pdf', 'UoB-Transcript.pdf', 'application/pdf', 402112, 1, 2, '2026-11-06 10:00:00'),
  (5001, 'Cover Letter', 0, NULL, NULL, NULL, NULL, 0, NULL, NULL),
  (5001, 'CNIC Copy', 1, '/demo/documents/5001/cnic.jpg', 'cnic-front-back.jpg', 'image/jpeg', 98211, 1, 2, '2026-11-06 10:00:00'),
  (5002, 'Resume', 1, '/demo/documents/5002/resume.pdf', 'Ayesha-Khan-Resume.pdf', 'application/pdf', 184320, 0, NULL, NULL),
  (5002, 'Transcript', 0, NULL, NULL, NULL, NULL, 0, NULL, NULL),
  (5002, 'Cover Letter', 0, NULL, NULL, NULL, NULL, 0, NULL, NULL),
  (5002, 'CNIC Copy', 0, NULL, NULL, NULL, NULL, 0, NULL, NULL),
  (5003, 'Resume', 0, NULL, NULL, NULL, NULL, 0, NULL, NULL),
  (5003, 'CNIC Copy', 0, NULL, NULL, NULL, NULL, 0, NULL, NULL),
  (5004, 'Resume', 1, '/demo/documents/5004/resume.pdf', 'Ayesha-Khan-Resume.pdf', 'application/pdf', 184320, 0, NULL, NULL),
  (5004, 'Transcript', 0, NULL, NULL, NULL, NULL, 0, NULL, NULL),
  (5004, 'Cover Letter', 1, '/demo/documents/5004/cover-letter.pdf', 'Hult-Cover-Letter.pdf', 'application/pdf', 64210, 0, NULL, NULL),
  (5004, 'Pitch Deck', 1, '/demo/documents/5004/pitch-deck.pdf', 'Team-Pitch-Deck.pdf', 'application/pdf', 2450112, 0, NULL, NULL),
  (5005, 'Resume', 1, '/demo/documents/5005/resume.pdf', 'Sana-Baloch-Resume.pdf', 'application/pdf', 176221, 1, 2, '2026-10-15 11:30:00'),
  (5005, 'Transcript', 1, '/demo/documents/5005/transcript.pdf', 'BUITEMS-Transcript.pdf', 'application/pdf', 388902, 1, 2, '2026-10-15 11:30:00'),
  (5005, 'Cover Letter', 1, '/demo/documents/5005/cover-letter.pdf', 'Rozee-Cover-Letter.pdf', 'application/pdf', 71220, 1, 2, '2026-10-15 11:30:00');

INSERT IGNORE INTO eligibility_rules
  (opportunity_id, min_cgpa, max_age, gender, domicile_district, requires_cnic, requires_domicile, extra_requirements, notes)
VALUES
  (5, 2.50, 30, 'Any', NULL, 1, 1,
   NULL, 'HEC need-based undergraduate scholarship: income certificate and Balochistan domicile required.'),
  (6, 2.00, NULL, 'Any', NULL, 1, 1,
   NULL, 'BEEF Balochistan scholarship: district verification of income and domicile.'),
  (8, 3.00, 35, 'Any', NULL, 1, 0,
   NULL, 'Fulbright degree programme: CGPA and GRE requirements enforced by USEFP.'),
  (9, 2.80, NULL, 'Any', NULL, 1, 0,
   NULL, 'Chevening: leadership experience and English language test evidence expected.'),
  (21, 3.20, 40, 'Any', NULL, 0, 0,
   JSON_OBJECT('min_publications', 1, 'prototype_required', true),
   'Ignite R&D fellowship: at least one publication or working prototype.'),
  (22, NULL, NULL, 'Any', NULL, 0, 0,
   JSON_OBJECT('team_size_min', 2, 'team_size_max', 5, 'pitch_deck_required', true),
   'Hult Prize: teams of 2-5 currently enrolled students with a pitch deck.');

INSERT IGNORE INTO reminders
  (id, student_id, opportunity_id, application_id, channel, remind_at, sent_at, status, message)
VALUES
  (1, 1, 5, 5001, 'email', '2027-01-24 09:00:00', NULL, 'scheduled', 'HEC Need-Based Scholarship closes in 7 days.'),
  (2, 1, 12, 5003, 'in_app', '2026-12-06 09:00:00', NULL, 'scheduled', 'NAVTTC training registration closes on 20 Dec 2026.'),
  (3, 1, 15, 5002, 'email', '2026-12-29 09:00:00', '2026-12-29 09:00:04', 'sent', 'BrightSpyre M&E internship closes in 7 days.'),
  (4, 1, 22, 5004, 'sms', '2026-12-04 09:00:00', NULL, 'cancelled', 'Hult Prize campus pitch scheduled for 5 Dec 2026.'),
  (5, 3, NULL, 5005, 'email', '2026-11-24 09:00:00', '2026-11-24 09:00:02', 'sent', 'Prepare your documents for the 1 Dec onboarding.');

INSERT IGNORE INTO verification_logs
  (id, entity_type, entity_id, entity_label, actor_id, action, previous_verified, new_verified, details, created_at)
VALUES
  (1, 'source', 'njp', 'National Job Portal (NJP)', 2, 'verified', 0, 1,
   JSON_OBJECT('opportunitiesUpdated', 1, 'trigger', 'seed'), '2026-11-25 09:00:00'),
  (2, 'source', 'navttc', 'NAVTTC', 2, 'verified', 0, 1,
   JSON_OBJECT('opportunitiesUpdated', 2, 'trigger', 'seed'), '2026-11-25 09:00:00'),
  (3, 'opportunity', '5', 'HEC Need-Based Undergraduate Scholarship 2027', 2, 'verified', 0, 1,
   JSON_OBJECT('sourceId', 'hec', 'trigger', 'create'), '2026-11-18 10:00:00'),
  (4, 'opportunity', '12', 'NAVTTC Skills of Tomorrow 2026', 2, 'verified', 0, 1,
   JSON_OBJECT('sourceId', 'navttc', 'trigger', 'create'), '2026-11-25 09:00:00');

INSERT IGNORE INTO notifications (id, student_id, title, body, type, link, is_read, created_at) VALUES
  (1, 1, 'Deadline approaching', 'HEC Need-Based Scholarship closes on 31 Jan 2027.', 'deadline', '/student/opportunity/5', 0, '2026-11-27 08:00:00'),
  (2, 1, 'You have been shortlisted', 'Hult Prize on-campus round shortlisted your team.', 'success', '/student/applications', 0, '2026-11-26 08:00:00'),
  (3, 1, 'Missing documents', 'Add your transcript to the BrightSpyre M&E internship checklist.', 'document', '/student/checklist/5002', 0, '2026-11-24 08:00:00'),
  (4, 1, 'Welcome to Raah-E-Youth Portal', 'Complete your profile and skills to get better matches.', 'info', '/student/profile', 1, '2026-11-01 08:00:00'),
  (5, 3, 'Internship confirmed', 'Your Software Engineering internship has been accepted.', 'success', '/student/applications', 0, '2026-11-22 08:00:00');
