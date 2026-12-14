// Module 5A end-to-end verification against live services (Express 5000, FastAPI 8001, MySQL).
const BASE = (process.env.E2E_BASE || 'http://localhost:5000/api');
const ORIGIN = 'http://localhost:5102';
const stamp = Date.now().toString(36);
const email = `module5a.${stamp}@example.com`;
const password = 'Module5A!2026';

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
}

async function req(method, path, { token, body, origin = ORIGIN } = {}) {
  const headers = {};
  if (origin) headers.Origin = origin;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(BASE + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let json = null;
  const text = await res.text();
  try { json = text ? JSON.parse(text) : null; } catch { json = { raw: text }; }
  return { status: res.status, headers: res.headers, json };
}

const pickToken = json => json?.data?.token || json?.token || null;

(async () => {
  // 1. Health
  const health = await req('GET', '/health');
  check('health endpoint', health.status === 200 && health.json?.data?.database?.status === 'up', `db=${health.json?.data?.database?.status}`);

  // 2. Register
  const reg = await req('POST', '/auth/register', { body: { name: 'Module 5A Tester', email, password, role: 'student' } });
  check('register student', reg.status === 201 && Boolean(pickToken(reg.json)), `status=${reg.status}`);
  const token = pickToken(reg.json);

  // 3. Duplicate registration rejected
  const dup = await req('POST', '/auth/register', { body: { name: 'Module 5A Tester', email, password, role: 'student' } });
  check('duplicate email rejected', dup.status === 409, `status=${dup.status} code=${dup.json?.error?.code}`);

  // 4. Validation error surfaced
  const badEmail = await req('POST', '/auth/register', { body: { name: 'X', email: 'not-an-email', password: 'short' } });
  check('invalid register payload -> 422', [400, 422].includes(badEmail.status) && badEmail.json?.error?.code === 'VALIDATION_ERROR', `status=${badEmail.status} code=${badEmail.json?.error?.code}`);

  // 5. Wrong password rejected
  const wrong = await req('POST', '/auth/login', { body: { email, password: 'WrongPass!1' } });
  check('wrong password -> 401', wrong.status === 401, `status=${wrong.status}`);

  // 6. Login
  const login = await req('POST', '/auth/login', { body: { email, password } });
  const studentToken = pickToken(login.json) || token;
  check('login student', login.status === 200 && Boolean(studentToken), `status=${login.status}`);

  // 7. /auth/me
  const me = await req('GET', '/auth/me', { token: studentToken });
  check('GET /auth/me', me.status === 200 && me.json?.data?.role === 'student', `role=${me.json?.data?.role}`);

  // 8. Protected route without token
  const noTok = await req('GET', '/student/profile');
  check('student API without token -> 401', noTok.status === 401, `status=${noTok.status}`);

  // 9. Invalid token
  const badTok = await req('GET', '/student/profile', { token: 'garbage.token.value' });
  check('invalid token -> 401', badTok.status === 401, `status=${badTok.status}`);

  // 10. Profile read
  const profile0 = await req('GET', '/student/profile', { token: studentToken });
  check('GET /student/profile', profile0.status === 200 && profile0.json?.data?.email === email, `status=${profile0.status}`);

  // 11. Profile update
  const profUpdate = await req('PUT', '/student/profile', {
    token: studentToken,
    body: {
      education: 'Bachelor',
      fieldOfStudy: 'Computer Science',
      city: 'Quetta',
      district: 'Quetta',
      experienceYears: 1,
      skills: ['JavaScript', 'React', 'SQL'],
      interests: ['Software Engineering', 'Data'],
    },
  });
  const profile = profUpdate.json?.data;
  check('PUT /student/profile', profUpdate.status === 200 && profile?.education === 'Bachelor' && profile?.skills?.length === 3, `skills=${profile?.skills?.join(',')}`);

  // 12. Opportunities list + search + filter
  const list = await req('GET', '/opportunities?sort=newest&limit=100');
  const items = list.json?.data || [];
  check('GET /opportunities', list.status === 200 && Array.isArray(items) && items.length > 0 && Boolean(list.headers.get('x-total-count')), `count=${items.length} total=${list.headers.get('x-total-count')}`);

  const search = await req('GET', '/opportunities?search=internship');
  const searchItems = search.json?.data || [];
  check('search filter', search.status === 200 && Array.isArray(searchItems), `matches=${searchItems.length}`);

  const cat = await req('GET', '/opportunities?category=Internship');
  const catItems = cat.json?.data || [];
  check('category filter', cat.status === 200 && catItems.length > 0 && catItems.every(o => o.category === 'Internship'), `n=${catItems.length}`);

  // The checklist flow needs a listing that actually publishes document requirements.
  let docsTarget = null;
  for (const candidate of [...catItems, ...(items.filter(o => o.category === 'Scholarship'))].slice(0, 20)) {
    const candidateDetail = await req('GET', `/opportunities/${candidate.id}`);
    if ((candidateDetail.json?.data?.documents || []).length > 0) {
      docsTarget = candidateDetail.json.data;
      break;
    }
  }
  check('found listing with published documents', Boolean(docsTarget), `id=${docsTarget?.id} docs=${docsTarget?.documents?.length}`);

  // 13. Detail with source/verification fields
  const target = items.find(o => (o.requiredSkills || []).length > 0 && o.category === 'Internship')
    || items.find(o => (o.requiredSkills || []).length > 0)
    || items[0];
  const detail = await req('GET', `/opportunities/${target.id}`);
  const opp = detail.json?.data;
  const hasSourceFields = opp && 'sourceUrl' in opp && 'verificationStatus' in opp && 'sourceCheckedOn' in opp;
  check('GET /opportunities/:id with source/verification fields', detail.status === 200 && hasSourceFields, `id=${target.id} verified=${opp?.sourceVerified}`);

  const student = {
    educationLevel: 'Bachelor',
    fieldOfStudy: 'Computer Science',
    district: 'Quetta',
    province: 'Balochistan',
    experienceYears: 1,
    skills: ['JavaScript', 'React', 'SQL'],
    interests: ['Software Engineering'],
  };

  // 14. Eligibility via Express -> Python
  const elig = await req('POST', '/intelligence/eligibility/check', { token: studentToken, body: { student, opportunityId: target.id } });
  const er = elig.json?.data;
  const ruleOk = Array.isArray(er?.results) && er.results.length > 0 && er.results.every(r => r.rule && r.status && r.reason);
  check('eligibility check (Express -> FastAPI)', elig.status === 200 && Boolean(er?.status) && ruleOk, `status=${er?.status} rules=${er?.results?.length}`);

  // 15. Matching
  const match = await req('POST', '/intelligence/matching/recommend', { token: studentToken, body: { student, loadFromBackend: true, limit: 5 } });
  const mr = match.json?.data;
  const recs = mr?.recommendations || [];
  const recOk = recs.length > 0 && recs.every(r => typeof r.relevance_score === 'number' && r.eligibility_status && r.recommendation_explanation);
  check('matching recommendations with scores/explanations', match.status === 200 && recOk, `n=${recs.length} top=${recs[0]?.relevance_score}`);

  // 16. Checklist generation
  const chk = await req('POST', '/intelligence/checklist/generate', { token: studentToken, body: { student, opportunityId: docsTarget.id } });
  const cr = chk.json?.data;
  check('checklist generation (Express -> FastAPI)', chk.status === 200 && Boolean(cr?.completion) && Array.isArray(cr?.required_documents) && Array.isArray(cr?.tasks), `requiredDocs=${cr?.required_documents?.length} tasks=${cr?.tasks?.length}`);

  // 17. Application tracking (duplicate-safe)
  const appCreate = await req('POST', '/student/applications', { token: studentToken, body: { opportunityId: docsTarget.id } });
  const application = appCreate.json?.data;
  check('create application', appCreate.status === 201 && Boolean(application?.id), `id=${application?.id}`);
  const appDup = await req('POST', '/student/applications', { token: studentToken, body: { opportunityId: docsTarget.id } });
  check('duplicate application prevented', appDup.status === 200 && appDup.json?.data?.alreadyApplied === true, `status=${appDup.status}`);

  // 18. Generate checklist persisted through Express
  const persisted = await req('POST', '/intelligence/checklist/generate', {
    token: studentToken,
    body: { student, opportunityId: docsTarget.id, persistApplicationId: application.id },
  });
  const pr = persisted.json?.data?.persistence;
  check('checklist persisted via Express', persisted.status === 200 && pr?.saved === true, `http=${persisted.status} persistence=${JSON.stringify(pr)}`);

  // 19. Read checklist records
  const chkRead = await req('GET', `/student/applications/${application.id}/checklist`, { token: studentToken });
  const chkData = chkRead.json?.data;
  const savedItems = Array.isArray(chkData)
    ? chkData
    : Array.isArray(chkData?.items)
      ? chkData.items
      : Object.entries(chkData || {}).map(([documentType, completed]) => ({ documentType, completed: Boolean(completed) }));
  check('read checklist from MySQL', chkRead.status === 200 && savedItems.length > 0, `items=${savedItems.length} ${savedItems.map(i => i.documentType).join(';')}`);

  // 20. Update checklist completion
  const docName = savedItems[0]?.documentType || savedItems[0]?.name || 'Resume';
  const saveChk = await req('POST', `/student/applications/${application.id}/checklist`, {
    token: studentToken,
    body: { items: savedItems.map((item, index) => ({
      documentType: item.documentType || item.name,
      required: item.required !== false,
      completed: index === 0,
    })) },
  });
  const afterSave = saveChk.json?.data;
  const progressList = afterSave?.documents
    || Object.entries(afterSave?.checklist || {}).map(([documentType, completed]) => ({ documentType, completed }));
  check('update checklist completion + progress', saveChk.status === 200 && progressList.some(i => i.completed === true), `done=${progressList.filter(i => i.completed).length}/${progressList.length} ${docName}`);

  // 21. Skill gap analysis
  const gap = await req('POST', '/intelligence/skills/analyze', {
    token: studentToken,
    body: { studentSkills: ['JavaScript', 'React'], requiredSkills: ['JavaScript', 'Python', 'SQL', 'Docker'], preferredCareerField: 'Software Engineering' },
  });
  const gr = gap.json?.data;
  const gapOk = Array.isArray(gr?.missing_skills) && gr.missing_skills.length >= 3 && (gr?.recommendations || []).length > 0;
  check('skill-gap analysis with learning recommendations', gap.status === 200 && gapOk, `missing=${gr?.missing_skills?.join(',')}`);

  // 22. Server-side skill gap endpoint
  const gapApi = await req('GET', '/student/skill-gap', { token: studentToken });
  check('GET /student/skill-gap', gapApi.status === 200, `status=${gapApi.status}`);

  // 23. Student dashboard from DB counts
  const dash = await req('GET', '/student/dashboard', { token: studentToken });
  const dd = dash.json?.data;
  const counts = dd?.stats || dd?.counts || dd;
  check('student dashboard', dash.status === 200 && counts && Number(counts.applications ?? counts.totalApplications ?? -1) >= 1, `keys=${Object.keys(dd || {}).join(',')}`);

  // 24. Role enforcement
  const studentToAdmin = await req('GET', '/admin/dashboard', { token: studentToken });
  check('student blocked from admin API', studentToAdmin.status === 403, `status=${studentToAdmin.status}`);

  const adminLogin = await req('POST', '/auth/login', { body: { email: 'admin@raahnumah.pk', password: 'admin123' } });
  const adminToken = pickToken(adminLogin.json);
  check('admin login', adminLogin.status === 200 && Boolean(adminToken), `status=${adminLogin.status}`);

  const adminToStudent = await req('GET', '/student/profile', { token: adminToken });
  check('admin blocked from student API', adminToStudent.status === 403, `status=${adminToStudent.status}`);

  const adminDash = await req('GET', '/admin/dashboard', { token: adminToken });
  const ad = adminDash.json?.data;
  check('admin dashboard from DB counts', adminDash.status === 200 && Boolean(ad), `keys=${Object.keys(ad || {}).join(',')}`);

  // 25. Admin CRUD lifecycle
  const title = `Module 5A QA ${stamp}`;
  const created = await req('POST', '/opportunities', {
    token: adminToken,
    body: {
      title,
      organization: 'Raah-E-Youth Portal QA',
      description: 'Temporary listing created by the Module 5A integration test. It is removed at the end of the run.',
      category: 'Internship',
      location: 'Quetta, Balochistan',
      status: 'draft',
      sourceUrl: 'https://www.njp.gov.pk/',
      deadline: '2027-01-31',
      requiredSkills: ['JavaScript', 'SQL'],
      education: 'Bachelor',
    },
  });
  const newId = created.json?.data?.id;
  check('admin create opportunity', created.status === 201 && Boolean(newId), `id=${newId}`);

  const publicDraft = await req('GET', `/opportunities/${newId}`);
  check('draft hidden from students', publicDraft.status === 404, `status=${publicDraft.status}`);

  const publish = await req('PATCH', `/opportunities/${newId}/status`, { token: adminToken, body: { status: 'published' } });
  check('admin publish opportunity', publish.status === 200 && publish.json?.data?.status === 'published', `status=${publish.json?.data?.status}`);

  const publicLive = await req('GET', `/opportunities/${newId}`);
  check('published visible to students', publicLive.status === 200 && publicLive.json?.data?.title === title, `status=${publicLive.status}`);

  const updated = await req('PUT', `/opportunities/${newId}`, { token: adminToken, body: { title: `${title} (updated)` } });
  check('admin update opportunity', updated.status === 200 && updated.json?.data?.title === `${title} (updated)`, `title=${updated.json?.data?.title}`);

  const del = await req('DELETE', `/opportunities/${newId}`, { token: adminToken });
  check('admin delete opportunity', del.status === 200 || del.status === 204, `status=${del.status}`);
  const gone = await req('GET', `/opportunities/${newId}`);
  check('deleted opportunity gone', gone.status === 404, `status=${gone.status}`);

  const failed = results.filter(r => !r.ok);
  console.log(`\n==== ${results.length - failed.length}/${results.length} checks passed ====`);
  if (failed.length) {
    console.log('FAILED:', failed.map(f => f.name).join(' | '));
    process.exitCode = 1;
  }
})().catch(error => {
  console.error('E2E crashed:', error);
  process.exitCode = 2;
});
