// tests/api.smoke.mjs
// End-to-end API test. Requires a MySQL database configured through env vars
// (DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME, JWT_SECRET) that has been
// initialised with `npm run db:init`.
//
// Run with: npm run test:api
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const backendRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.TEST_PORT || 5099);
const BASE = `http://127.0.0.1:${PORT}`;

const failures = [];
const state = {
  studentToken: null,
  adminToken: null,
  registeredEmail: `smoke.${Date.now()}@example.com`,
  registeredToken: null,
  newApplicationId: null,
  createdOpportunityId: null,
  createdOpportunityTitle: `Smoke Test Listing ${Date.now()}`,
};

async function api(method, path, { token, body, rawBody } = {}) {
  const headers = {};
  if (body !== undefined || rawBody !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: rawBody !== undefined ? rawBody : body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  // Successful responses use the { success, message, data } envelope; tests
  // assert against the payload itself, just like the frontend service does.
  if (data && typeof data === 'object' && data.success === true && 'data' in data) {
    data = data.data;
  }
  return { status: response.status, data, headers: response.headers };
}

async function test(name, fn) {
  try {
    await fn();
    console.log(`PASS ${name}`);
  } catch (error) {
    failures.push(`${name}: ${error.message}`);
    console.error(`FAIL ${name} -> ${error.message}`);
  }
}

const check = (condition, message) => {
  if (!condition) throw new Error(message);
};

function expectStatus(result, status, label) {
  assert.equal(
    result.status,
    status,
    `${label}: expected HTTP ${status}, received ${result.status} ${JSON.stringify(result.data).slice(0, 300)}`,
  );
}

function startServer(port, extraEnv = {}) {
  const child = spawn(process.execPath, ['src/server.js'], {
    cwd: backendRoot,
    env: {
      ...process.env,
      NODE_ENV: 'test',
      PORT: String(port),
      AUTH_RATE_LIMIT_MAX: '500',
      BCRYPT_ROUNDS: '10',
      ...extraEnv,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });

  let output = '';
  child.stdout.on('data', chunk => { output += chunk.toString(); });
  child.stderr.on('data', chunk => { output += chunk.toString(); });

  return {
    child,
    output: () => output.slice(-3000),
  };
}

async function waitForServer(port, server, timeoutMs = 25000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (server.child.exitCode !== null) {
      throw new Error(`Server exited with code ${server.child.exitCode}. Output:\n${server.output()}`);
    }
    try {
      const response = await fetch(`http://127.0.0.1:${port}/api/health`);
      if (response.ok) return;
    } catch {
      // not ready yet
    }
    await delay(400);
  }
  throw new Error(`Server did not become healthy. Output:\n${server.output()}`);
}

async function stopServer(server) {
  if (!server) return;
  server.child.kill('SIGTERM');
  await Promise.race([
    new Promise(resolvePromise => server.child.once('exit', resolvePromise)),
    delay(5000),
  ]);
}

const main = startServer(PORT);

try {
  await waitForServer(PORT, main);

  const pythonReady = await fetch('http://127.0.0.1:8001/health', { signal: AbortSignal.timeout(1500) })
    .then(response => response.ok)
    .catch(() => false);

  /* ---------------------------------------------------------------- */
  /* Public API                                                        */
  /* ---------------------------------------------------------------- */

  await test('GET /api/health responds ok', async () => {
    const result = await api('GET', '/api/health');
    expectStatus(result, 200, 'health');
    assert.equal(result.data.status, 'ok');
  });

  await test('GET /api/opportunities lists only published opportunities', async () => {
    const result = await api('GET', '/api/opportunities');
    expectStatus(result, 200, 'list');
    check(Array.isArray(result.data), 'Expected an array of opportunities.');
    check(result.data.length >= 24, `Expected at least 24 seeded published listings, got ${result.data.length}.`);
    check(result.data.every(item => item.status === 'published'), 'Public listing leaked an unpublished item.');
    check(Number(result.headers.get('x-total-count')) >= 24, 'Missing X-Total-Count header.');
  });

  await test('GET /api/opportunities supports search and filters', async () => {
    const search = await api('GET', '/api/opportunities?search=NAVTTC');
    expectStatus(search, 200, 'search');
    check(search.data.length >= 1, 'Search returned no NAVTTC results.');
    check(search.data.every(item => JSON.stringify(item).toLowerCase().includes('navttc')), 'Search returned an unrelated item.');

    const category = await api('GET', '/api/opportunities?category=Internship');
    expectStatus(category, 200, 'category filter');
    check(category.data.length >= 1 && category.data.every(item => item.category === 'Internship'), 'Category filter failed.');

    const district = await api('GET', '/api/opportunities?district=Quetta');
    expectStatus(district, 200, 'district filter');
    check(district.data.every(item => item.district === 'Quetta'), 'District filter failed.');

    const education = await api('GET', '/api/opportunities?education=Master');
    expectStatus(education, 200, 'education filter');
    check(education.data.every(item => item.education === 'Master'), 'Education filter failed.');

    const deadline = await api('GET', '/api/opportunities?deadline=upcoming&sort=deadline');
    expectStatus(deadline, 200, 'deadline filter');
    check(deadline.data.every(item => item.deadline && item.deadline >= new Date().toISOString().slice(0, 10)), 'Deadline filter returned a past deadline.');

    const featured = await api('GET', '/api/opportunities?featured=true');
    expectStatus(featured, 200, 'featured filter');
    check(featured.data.every(item => item.featured === true), 'Featured filter failed.');

    const sorted = await api('GET', '/api/opportunities?sort=title');
    expectStatus(sorted, 200, 'sort by title');
    check(sorted.data.length >= 24, 'Title sort returned too few listings.');

    const newest = await api('GET', '/api/opportunities?sort=newest');
    expectStatus(newest, 200, 'sort by newest');
    const dates = newest.data.map(item => item.postedAt);
    check(dates.every((date, index) => index === 0 || dates[index - 1] >= date), 'Newest sort failed.');
  });

  await test('GET /api/opportunities/:id returns a published listing', async () => {
    const result = await api('GET', '/api/opportunities/1');
    expectStatus(result, 200, 'detail');
    assert.equal(result.data.id, 1);
    check(Array.isArray(result.data.requiredSkills), 'Detail is missing requiredSkills.');
    check(typeof result.data.sourceVerified === 'boolean', 'Detail is missing source verification state.');
  });

  await test('Draft opportunities are hidden from anonymous users', async () => {
    const result = await api('GET', '/api/opportunities/13');
    expectStatus(result, 404, 'draft detail');
    assert.equal(result.data.error.code, 'OPPORTUNITY_NOT_FOUND');
  });

  await test('GET /api/sources lists verified portals', async () => {
    const result = await api('GET', '/api/sources');
    expectStatus(result, 200, 'sources');
    check(result.data.length >= 20, 'Expected at least 20 source portals.');
    check(result.data.some(source => source.id === 'njp' && source.url === 'https://www.njp.gov.pk/'), 'NJP source missing.');
  });

  /* ---------------------------------------------------------------- */
  /* Authentication                                                    */
  /* ---------------------------------------------------------------- */

  await test('POST /api/auth/register creates a student account', async () => {
    const result = await api('POST', '/api/auth/register', {
      body: { name: 'Smoke Student', email: state.registeredEmail, password: 'StudentPass123!', role: 'student' },
    });
    expectStatus(result, 201, 'register');
    assert.equal(result.data.user.role, 'student');
    check(typeof result.data.token === 'string' && result.data.token.length > 20, 'Registration did not return a token.');
    state.registeredToken = result.data.token;
  });

  await test('Duplicate registration is rejected', async () => {
    const result = await api('POST', '/api/auth/register', {
      body: { name: 'Smoke Student', email: state.registeredEmail, password: 'StudentPass123!' },
    });
    expectStatus(result, 409, 'duplicate register');
    assert.equal(result.data.error.code, 'EMAIL_IN_USE');
  });

  await test('Registration rejects an admin role from the client', async () => {
    const result = await api('POST', '/api/auth/register', {
      body: { name: 'Sneaky Admin', email: `sneaky.${Date.now()}@example.com`, password: 'StudentPass123!', role: 'admin' },
    });
    expectStatus(result, 422, 'role escalation');
    assert.equal(result.data.error.code, 'VALIDATION_ERROR');
  });

  await test('Registration validates the request body', async () => {
    const result = await api('POST', '/api/auth/register', {
      body: { name: 'A', email: 'not-an-email', password: 'short' },
    });
    expectStatus(result, 422, 'invalid register');
    check(Array.isArray(result.data.error.details) && result.data.error.details.length >= 2, 'Expected validation details.');
  });

  await test('POST /api/auth/login returns a token for valid credentials', async () => {
    const result = await api('POST', '/api/auth/login', {
      body: { email: 'student@raahnumah.pk', password: 'student123' },
    });
    expectStatus(result, 200, 'student login');
    assert.equal(result.data.user.role, 'student');
    state.studentToken = result.data.token;
  });

  await test('Login rejects a wrong password without leaking details', async () => {
    const result = await api('POST', '/api/auth/login', {
      body: { email: 'student@raahnumah.pk', password: 'wrong-password' },
    });
    expectStatus(result, 401, 'bad login');
    assert.equal(result.data.error.message, 'Email or password is incorrect.');
  });

  await test('GET /api/auth/me returns the database user', async () => {
    const result = await api('GET', '/api/auth/me', { token: state.studentToken });
    expectStatus(result, 200, 'me');
    assert.equal(result.data.email, 'student@raahnumah.pk');
    assert.equal(result.data.role, 'student');
  });

  await test('Password change validates the current password and can be reversed', async () => {
    const wrong = await api('POST', '/api/auth/change-password', {
      token: state.studentToken,
      body: { currentPassword: 'not-the-password', newPassword: 'TempPass123!' },
    });
    expectStatus(wrong, 400, 'wrong current password');
    assert.equal(wrong.data.error.code, 'INVALID_PASSWORD');

    const changed = await api('POST', '/api/auth/change-password', {
      token: state.studentToken,
      body: { currentPassword: 'student123', newPassword: 'TempPass123!' },
    });
    expectStatus(changed, 200, 'change password');

    const relogin = await api('POST', '/api/auth/login', {
      body: { email: 'student@raahnumah.pk', password: 'TempPass123!' },
    });
    expectStatus(relogin, 200, 'login with new password');

    const restored = await api('POST', '/api/auth/change-password', {
      token: state.studentToken,
      body: { currentPassword: 'TempPass123!', newPassword: 'student123' },
    });
    expectStatus(restored, 200, 'restore password');
  });

  await test('Protected routes reject missing and invalid tokens', async () => {
    const missing = await api('GET', '/api/student/profile');
    expectStatus(missing, 401, 'missing token');

    const invalid = await api('GET', '/api/student/profile', { token: 'not-a-real-token' });
    expectStatus(invalid, 401, 'invalid token');
  });

  await test('Students cannot call admin APIs', async () => {
    const result = await api('GET', '/api/admin/dashboard', { token: state.studentToken });
    expectStatus(result, 403, 'student on admin route');
    assert.equal(result.data.error.code, 'FORBIDDEN_ROLE');
  });

  /* ---------------------------------------------------------------- */
  /* Student profile and preferences                                   */
  /* ---------------------------------------------------------------- */

  await test('GET /api/student/profile returns academic details and skills', async () => {
    const result = await api('GET', '/api/student/profile', { token: state.studentToken });
    expectStatus(result, 200, 'profile');
    assert.equal(result.data.email, 'student@raahnumah.pk');
    assert.equal(result.data.education, 'Bachelor');
    check(Array.isArray(result.data.skills), 'Skills must be an array.');
  });

  await test('PUT /api/student/profile updates academics and skills', async () => {
    const result = await api('PUT', '/api/student/profile', {
      token: state.studentToken,
      body: {
        name: 'Ayesha Khan',
        email: 'student@raahnumah.pk',
        city: 'Quetta',
        education: 'Bachelor',
        experienceYears: 1,
        bio: 'Updated bio from the API smoke test.',
        skills: ['Python', 'SQL', 'Power BI'],
      },
    });
    expectStatus(result, 200, 'update profile');
    assert.equal(result.data.experienceYears, 1);
    assert.equal(result.data.bio, 'Updated bio from the API smoke test.');
    check(result.data.skills.includes('SQL'), 'Updated skills were not saved.');
  });

  await test('PATCH /api/student/skills updates skills and interests', async () => {
    const result = await api('PATCH', '/api/student/skills', {
      token: state.studentToken,
      body: { skills: ['Python', 'SQL', 'Power BI'], interests: ['Scholarships', 'Internships'] },
    });
    expectStatus(result, 200, 'update skills');
    check(result.data.skills.includes('Power BI'), 'Skills were not updated.');
    check(result.data.interests.includes('Internships'), 'Interests were not updated.');
  });

  await test('GET /api/student/dashboard returns statistics', async () => {
    const result = await api('GET', '/api/student/dashboard', { token: state.studentToken });
    expectStatus(result, 200, 'student dashboard');
    for (const key of ['matchedOpportunities', 'savedOpportunities', 'applications', 'upcomingDeadlines']) {
      check(key in result.data, `Student dashboard is missing ${key}.`);
    }
    check(Array.isArray(result.data.upcomingDeadlines), 'upcomingDeadlines must be an array.');
  });

  await test('GET /api/student/settings and PUT /api/student/settings round-trip', async () => {
    const current = await api('GET', '/api/student/settings', { token: state.studentToken });
    expectStatus(current, 200, 'get settings');

    const updated = await api('PUT', '/api/student/settings', {
      token: state.studentToken,
      body: { weeklyDigest: true },
    });
    expectStatus(updated, 200, 'save settings');
    assert.equal(updated.data.weeklyDigest, true);
  });

  /* ---------------------------------------------------------------- */
  /* Applications and checklists                                       */
  /* ---------------------------------------------------------------- */

  await test('GET /api/student/applications returns personal applications', async () => {
    const result = await api('GET', '/api/student/applications', { token: state.studentToken });
    expectStatus(result, 200, 'applications');
    check(Array.isArray(result.data) && result.data.length >= 4, 'Expected at least four seeded applications.');
    check(result.data.every(application => application.studentId === 1), 'Applications leaked another student.');
    check(typeof result.data[0].checklist === 'object', 'Applications are missing checklist state.');
  });

  await test('POST /api/student/applications creates a tracking record once', async () => {
    const first = await api('POST', '/api/student/applications', {
      token: state.studentToken,
      body: { opportunityId: 16 },
    });
    check([200, 201].includes(first.status), `Apply failed with HTTP ${first.status}: ${JSON.stringify(first.data)}`);

    const duplicate = await api('POST', '/api/student/applications', {
      token: state.studentToken,
      body: { opportunityId: 16 },
    });
    expectStatus(duplicate, 200, 'duplicate apply');
    assert.equal(duplicate.data.alreadyApplied, true);
    state.newApplicationId = duplicate.data.id;
  });

  await test('GET /api/student/applications/:id/checklist returns document items', async () => {
    const result = await api('GET', `/api/student/applications/${state.newApplicationId}/checklist`, {
      token: state.studentToken,
    });
    expectStatus(result, 200, 'checklist');
    check('Resume' in result.data, 'Default checklist is missing Resume.');
  });

  await test('PATCH /api/student/applications/:id updates checklist and notes', async () => {
    const checklist = await api('PATCH', `/api/student/applications/${state.newApplicationId}`, {
      token: state.studentToken,
      body: { checklist: { Resume: true, 'CNIC Copy': true } },
    });
    expectStatus(checklist, 200, 'update checklist');
    assert.equal(checklist.data.checklist.Resume, true);

    const notes = await api('PATCH', `/api/student/applications/${state.newApplicationId}`, {
      token: state.studentToken,
      body: { notes: 'Smoke test note.' },
    });
    expectStatus(notes, 200, 'update notes');
    assert.equal(notes.data.notes, 'Smoke test note.');
  });

  await test('Students cannot set final application statuses', async () => {
    const result = await api('PATCH', `/api/student/applications/${state.newApplicationId}`, {
      token: state.studentToken,
      body: { status: 'Accepted' },
    });
    expectStatus(result, 422, 'student status escalation');
    assert.equal(result.data.error.code, 'VALIDATION_ERROR');
  });

  await test('Submitting an already submitted application is rejected', async () => {
    const result = await api('PATCH', `/api/student/applications/${state.newApplicationId}`, {
      token: state.studentToken,
      body: { status: 'Submitted' },
    });
    expectStatus(result, 422, 'resubmit');
    assert.equal(result.data.error.code, 'INVALID_STATUS_TRANSITION');
  });

  await test('Students cannot modify another student’s application', async () => {
    const result = await api('PATCH', '/api/student/applications/5005', {
      token: state.studentToken,
      body: { notes: 'hijack attempt' },
    });
    expectStatus(result, 404, 'cross-student update');
    assert.equal(result.data.error.code, 'APPLICATION_NOT_FOUND');
  });

  await test('Saved opportunities toggle and clear', async () => {
    const start = await api('GET', '/api/student/saved', { token: state.studentToken });
    expectStatus(start, 200, 'get saved');
    check(Array.isArray(start.data), 'Saved ids must be an array.');
    const wasSaved = start.data.includes(7);

    const toggled = await api('POST', '/api/student/saved/7/toggle', { token: state.studentToken });
    expectStatus(toggled, 200, 'toggle saved');
    assert.equal(toggled.data.includes(7), !wasSaved);

    await api('POST', '/api/student/saved/7/toggle', { token: state.studentToken });

    const cleared = await api('DELETE', '/api/student/saved', { token: state.studentToken });
    expectStatus(cleared, 200, 'clear saved');
    assert.deepEqual(cleared.data, []);
  });

  await test('Notifications can be listed and marked read', async () => {
    const list = await api('GET', '/api/student/notifications', { token: state.studentToken });
    expectStatus(list, 200, 'notifications');
    check(list.data.length >= 1, 'Expected seeded notifications.');

    const id = list.data[0].id;
    const read = await api('PATCH', `/api/student/notifications/${id}`, {
      token: state.studentToken,
      body: { read: true },
    });
    expectStatus(read, 200, 'mark read');
    check(read.data.find(item => item.id === id).read === true, 'Notification was not marked read.');

    const all = await api('POST', '/api/student/notifications/read-all', { token: state.studentToken });
    expectStatus(all, 200, 'read all');
    check(all.data.every(item => item.read), 'Not all notifications were marked read.');
  });

  /* ---------------------------------------------------------------- */
  /* Eligibility and skill gap                                         */
  /* ---------------------------------------------------------------- */

  await test('Eligibility checker explains missing requirements', async () => {
    const result = await api('POST', '/api/student/eligibility', {
      token: state.studentToken,
      body: {
        opportunityId: 21,
        answers: { education: 'Bachelor', experienceYears: 0, skills: [] },
      },
    });
    expectStatus(result, 200, 'eligibility');
    assert.equal(result.data.eligible, false);
    assert.equal(result.data.educationOk, false);
    assert.equal(result.data.experienceOk, false);
    check(result.data.missingSkills.length === 3, 'Expected three missing skills.');
    check(result.data.reasons.length >= 3, 'Expected explanation reasons.');
  });

  await test('Eligibility returns a score for partially matching skills', async () => {
    const result = await api('POST', '/api/student/eligibility', {
      token: state.studentToken,
      body: {
        opportunityId: 1,
        answers: { education: 'Bachelor', experienceYears: 0, skills: ['Computer Literacy'] },
      },
    });
    expectStatus(result, 200, 'partial eligibility');
    assert.equal(result.data.educationOk, true);
    assert.equal(result.data.experienceOk, true);
    assert.equal(result.data.missingSkills.length, 2);
    assert.equal(result.data.score, 60);
  });

  await test('GET /api/student/skill-gap returns matched and missing skills', async () => {
    const result = await api('GET', '/api/student/skill-gap', { token: state.studentToken });
    expectStatus(result, 200, 'skill gap');
    for (const key of ['matched', 'gaps', 'topSkills', 'requiredCount', 'opportunityCount']) {
      check(key in result.data, `Skill gap is missing ${key}.`);
    }
  });

  /* ---------------------------------------------------------------- */
  /* Admin                                                             */
  /* ---------------------------------------------------------------- */

  await test('Admin login succeeds', async () => {
    const result = await api('POST', '/api/auth/login', {
      body: { email: 'admin@raahnumah.pk', password: 'admin123' },
    });
    expectStatus(result, 200, 'admin login');
    assert.equal(result.data.user.role, 'admin');
    state.adminToken = result.data.token;
  });

  await test('GET /api/admin/dashboard returns platform statistics', async () => {
    const result = await api('GET', '/api/admin/dashboard', { token: state.adminToken });
    expectStatus(result, 200, 'admin dashboard');
    for (const key of [
      'totalUsers', 'totalStudents', 'publishedOpportunities', 'pendingVerification',
      'applicationsSubmitted', 'statusBreakdown', 'categoryBreakdown', 'applicationsOverTime',
    ]) {
      check(key in result.data, `Admin dashboard is missing ${key}.`);
    }
    check(result.data.publishedOpportunities >= 24, 'Expected at least 24 published opportunities.');
    check(result.data.totalStudents >= 3, 'Registered student count did not increase.');
  });

  await test('GET /api/admin/students lists students with activity', async () => {
    const result = await api('GET', '/api/admin/students', { token: state.adminToken });
    expectStatus(result, 200, 'admin students');
    const created = result.data.find(student => student.email === state.registeredEmail);
    check(created, 'Newly registered student is missing from admin list.');
    check(typeof created.completeness === 'number', 'Student completeness is missing.');
    check(Array.isArray(created.skills), 'Student skills must be an array.');
  });

  await test('GET /api/admin/applications includes nested student and opportunity', async () => {
    const result = await api('GET', '/api/admin/applications', { token: state.adminToken });
    expectStatus(result, 200, 'admin applications');
    check(result.data.length >= 5, 'Expected at least five applications.');
    const sample = result.data[0];
    check(sample.student && sample.student.name, 'Application is missing nested student.');
    check(sample.opportunity && sample.opportunity.title, 'Application is missing nested opportunity.');
  });

  await test('PATCH /api/admin/applications/:id updates application progress', async () => {
    const result = await api('PATCH', '/api/admin/applications/5002', {
      token: state.adminToken,
      body: { status: 'Under Review' },
    });
    expectStatus(result, 200, 'admin update application');
    assert.equal(result.data.status, 'Under Review');
  });

  await test('Admin sees draft opportunities in the shared listing endpoint', async () => {
    const result = await api('GET', '/api/opportunities', { token: state.adminToken });
    expectStatus(result, 200, 'admin list');
    check(result.data.some(item => item.id === 13 && item.status === 'draft'), 'Draft listing is invisible to admins.');
  });

  await test('Admin can create, publish, update and delete an opportunity', async () => {
    const created = await api('POST', '/api/opportunities', {
      token: state.adminToken,
      body: {
        title: state.createdOpportunityTitle,
        organization: 'Raah-E-Youth Portal Test Office',
        description: 'A listing created by the automated API smoke test to verify admin CRUD.',
        category: 'Training',
        location: 'Quetta',
        district: 'Quetta',
        deadline: '2027-06-30',
        education: 'Intermediate',
        minExperienceYears: 0,
        sourceId: 'njp',
        requiredSkills: ['Excel', 'Communication'],
        tags: ['Smoke test'],
        featured: false,
      },
    });
    expectStatus(created, 201, 'create opportunity');
    assert.equal(created.data.status, 'draft');
    assert.equal(created.data.sourceVerified, true);
    state.createdOpportunityId = created.data.id;

    const hidden = await api('GET', `/api/opportunities/${state.createdOpportunityId}`);
    expectStatus(hidden, 404, 'draft is hidden from public');

    const published = await api('PATCH', `/api/opportunities/${state.createdOpportunityId}/status`, {
      token: state.adminToken,
      body: { status: 'published' },
    });
    expectStatus(published, 200, 'publish');
    assert.equal(published.data.status, 'published');

    const visible = await api('GET', `/api/opportunities/${state.createdOpportunityId}`);
    expectStatus(visible, 200, 'published detail');

    const updated = await api('PUT', `/api/opportunities/${state.createdOpportunityId}`, {
      token: state.adminToken,
      body: { title: `${state.createdOpportunityTitle} (updated)`, featured: true },
    });
    expectStatus(updated, 200, 'update opportunity');
    assert.equal(updated.data.featured, true);
    check(updated.data.title.endsWith('(updated)'), 'Title update failed.');

    const search = await api('GET', `/api/opportunities?search=${encodeURIComponent('Smoke Test Listing')}`);
    expectStatus(search, 200, 'search new listing');
    check(search.data.some(item => item.id === state.createdOpportunityId), 'New listing not searchable.');

    const removed = await api('DELETE', `/api/opportunities/${state.createdOpportunityId}`, {
      token: state.adminToken,
    });
    expectStatus(removed, 200, 'delete opportunity');

    const gone = await api('GET', `/api/opportunities/${state.createdOpportunityId}`);
    expectStatus(gone, 404, 'deleted opportunity');
  });

  await test('Admin opportunity validation rejects incomplete bodies', async () => {
    const result = await api('POST', '/api/opportunities', {
      token: state.adminToken,
      body: { organization: 'No title', category: 'Job' },
    });
    expectStatus(result, 422, 'invalid opportunity');
    assert.equal(result.data.error.code, 'VALIDATION_ERROR');
    check(result.data.error.details.some(detail => detail.field === 'title'), 'Missing title error detail.');
  });

  await test('Students cannot change opportunity status', async () => {
    const result = await api('PATCH', '/api/opportunities/1/status', {
      token: state.studentToken,
      body: { status: 'archived' },
    });
    expectStatus(result, 403, 'student publish');
  });

  await test('Source verification updates linked opportunities', async () => {
    const off = await api('PATCH', '/api/sources/njp', {
      token: state.adminToken,
      body: { verified: false },
    });
    expectStatus(off, 200, 'unverify source');
    assert.equal(off.data.verified, false);
    assert.equal(off.data.lastVerifiedAt, null);

    const listing = await api('GET', '/api/opportunities/1');
    expectStatus(listing, 200, 'listing after unverify');
    assert.equal(listing.data.sourceVerified, false);

    const on = await api('PATCH', '/api/sources/njp', {
      token: state.adminToken,
      body: { verified: true },
    });
    expectStatus(on, 200, 'verify source');
    assert.equal(on.data.verified, true);
    check(Boolean(on.data.lastVerifiedAt), 'Verification date was not stored.');

    const restored = await api('GET', '/api/opportunities/1');
    assert.equal(restored.data.sourceVerified, true);
  });

  await test('Public listing exposes verification metadata', async () => {
    const result = await api('GET', '/api/opportunities/27');
    expectStatus(result, 200, 'verified detail');
    assert.equal(result.data.verificationStatus, 'verified');
    assert.equal(result.data.isDemo, false);
    assert.equal(result.data.sourceCheckedOn, '2026-11-28');
    check(Array.isArray(result.data.requiredDocuments), 'requiredDocuments must be an array.');
    check(result.data.requiredDocuments.length >= 1, 'Verified record should expose required documents.');
    check(typeof result.data.isExpired === 'boolean', 'isExpired flag missing.');
    check(typeof result.data.geographicScope === 'string', 'geographicScope missing.');
  });

  await test('Verification queue can be filtered by status', async () => {
    const verified = await api('GET', '/api/opportunities?verificationStatus=verified', { token: state.adminToken });
    expectStatus(verified, 200, 'verified filter');
    check(verified.data.length >= 7, 'Expected the imported verified records.');
    check(verified.data.every(item => item.verificationStatus === 'verified'), 'Verified filter leaked another status.');

    const pending = await api('GET', '/api/opportunities?verificationStatus=pending_review', { token: state.adminToken });
    expectStatus(pending, 200, 'pending filter');
    check(Array.isArray(pending.data), 'Pending filter must return an array.');
  });

  await test('Verification requires the original source and check date', async () => {
    const created = await api('POST', '/api/opportunities', {
      token: state.adminToken,
      body: {
        title: `Verification Workflow ${Date.now()}`,
        organization: 'Raah-E-Youth Portal Test Office',
        description: 'A listing used to exercise the admin verification workflow end to end.',
        category: 'Scholarship',
        location: 'Quetta',
        district: 'Quetta',
        deadline: '2027-05-31',
        education: 'Bachelor',
      },
    });
    expectStatus(created, 201, 'create for verification');
    state.verificationOpportunityId = created.data.id;
    assert.equal(created.data.verificationStatus, 'unverified');

    const missing = await api('PATCH', `/api/opportunities/${state.verificationOpportunityId}/verification`, {
      token: state.adminToken,
      body: { status: 'verified' },
    });
    expectStatus(missing, 422, 'verify without evidence');
    assert.equal(missing.data.error.code, 'VERIFICATION_REQUIRES_EVIDENCE');
    check(missing.data.error.details.length >= 2, 'Expected both sourceUrl and sourceCheckedOn problems.');

    const future = await api('PATCH', `/api/opportunities/${state.verificationOpportunityId}/verification`, {
      token: state.adminToken,
      body: { status: 'verified', sourceUrl: 'https://example.edu.pk/scholarship', sourceCheckedOn: '2999-01-01' },
    });
    expectStatus(future, 422, 'verify with future date');
    assert.equal(future.data.error.code, 'VERIFICATION_DATE_IN_FUTURE');

    const done = await api('PATCH', `/api/opportunities/${state.verificationOpportunityId}/verification`, {
      token: state.adminToken,
      body: { status: 'verified', sourceUrl: 'https://example.edu.pk/scholarship', sourceCheckedOn: '2026-11-20' },
    });
    expectStatus(done, 200, 'verify with evidence');
    assert.equal(done.data.verificationStatus, 'verified');
    assert.equal(done.data.sourceCheckedOn, '2026-11-20');
    assert.equal(done.data.sourceVerified, true);

    const expired = await api('PATCH', `/api/opportunities/${state.verificationOpportunityId}/verification`, {
      token: state.adminToken,
      body: { status: 'expired', note: 'Deadline passed.' },
    });
    expectStatus(expired, 200, 'mark expired');
    assert.equal(expired.data.verificationStatus, 'expired');
    assert.equal(expired.data.sourceVerified, false);
    assert.equal(expired.data.lastVerifiedAt, done.data.lastVerifiedAt, 'Expiring must not erase the last verification time.');
  });

  await test('Students cannot change verification status', async () => {
    const result = await api('PATCH', '/api/opportunities/27/verification', {
      token: state.studentToken,
      body: { status: 'rejected' },
    });
    expectStatus(result, 403, 'student verification');
  });

  await test('Verification status validation rejects unknown values', async () => {
    const result = await api('PATCH', '/api/opportunities/27/verification', {
      token: state.adminToken,
      body: { status: 'trusted' },
    });
    expectStatus(result, 422, 'bad verification status');
    assert.equal(result.data.error.code, 'VALIDATION_ERROR');
  });

  await test('Verification workflow listing can be cleaned up', async () => {
    const removed = await api('DELETE', `/api/opportunities/${state.verificationOpportunityId}`, {
      token: state.adminToken,
    });
    expectStatus(removed, 200, 'delete verification listing');
  });

  /* ---------------------------------------------------------------- */
  /* Feedback (Module 7A)                                              */
  /* ---------------------------------------------------------------- */

  await test('Anonymous feedback is accepted without storing identity', async () => {
    const result = await api('POST', '/api/feedback', {
      body: {
        overallRating: 5,
        findingEase: 4,
        eligibilityClarity: 4,
        checklistUsefulness: 3,
        mostUsefulFeature: 'Eligibility checker',
        mainDifficulty: 'Hard to compare deadlines across listings',
        suggestions: 'Add a saved search for districts',
      },
    });
    expectStatus(result, 201, 'anonymous feedback');
    assert.equal(result.data.overallRating, 5);
    check(!('studentId' in result.data), 'Feedback response leaked the student id.');
    check(!('email' in result.data), 'Feedback response leaked an email address.');
    check(!('student_id' in result.data), 'Feedback response leaked the student id.');
  });

  await test('Feedback validation rejects ratings outside 1 to 5', async () => {
    const result = await api('POST', '/api/feedback', {
      body: {
        overallRating: 0,
        findingEase: 4,
        eligibilityClarity: 4,
        checklistUsefulness: 3,
        mostUsefulFeature: 'Matching',
      },
    });
    expectStatus(result, 422, 'invalid rating');
    assert.equal(result.data.error.code, 'VALIDATION_ERROR');
  });

  await test('Signed-in students can list the feedback they submitted', async () => {
    const created = await api('POST', '/api/feedback', {
      token: state.studentToken,
      body: {
        overallRating: 4,
        findingEase: 5,
        eligibilityClarity: 3,
        checklistUsefulness: 5,
        mostUsefulFeature: 'Application checklist',
        mainDifficulty: 'Eligibility wording',
        suggestions: 'Explain domicile requirements more clearly',
      },
    });
    expectStatus(created, 201, 'student feedback');
    const mine = await api('GET', '/api/feedback/my', { token: state.studentToken });
    expectStatus(mine, 200, 'own feedback');
    check(Array.isArray(mine.data), 'Expected an array of own feedback.');
    check(mine.data.some(item => item.id === created.data.id), 'Submitted feedback missing from own list.');
  });

  await test('Feedback history requires a student session', async () => {
    const result = await api('GET', '/api/feedback/my');
    expectStatus(result, 401, 'anonymous feedback history');
  });

  await test('Only admins can read feedback analytics', async () => {
    const asStudent = await api('GET', '/api/admin/feedback', { token: state.studentToken });
    expectStatus(asStudent, 403, 'student feedback analytics');
    const anonymous = await api('GET', '/api/admin/feedback');
    expectStatus(anonymous, 401, 'anonymous feedback analytics');

    const asAdmin = await api('GET', '/api/admin/feedback', { token: state.adminToken });
    expectStatus(asAdmin, 200, 'admin feedback analytics');
    check(asAdmin.data.total >= 2, 'Analytics did not count the submitted feedback.');
    check(typeof asAdmin.data.averageSatisfaction === 'number', 'Missing average satisfaction.');
    check(typeof asAdmin.data.analysisReady === 'boolean', 'Missing analysisReady flag.');
    check(!JSON.stringify(asAdmin.data).includes('@'), 'Analytics leaked an email address.');
  });

  if (pythonReady) {
    await test('Admin feedback analysis uses the intelligence service', async () => {
      const result = await api('GET', '/api/admin/feedback/analysis', { token: state.adminToken });
      expectStatus(result, 200, 'feedback analysis');
      check(result.data.sample_size >= 2, 'Analysis did not receive the submissions.');
      check(['insufficient_sample', 'descriptive_only'].includes(result.data.reliability), 'Unexpected reliability label.');
      check(result.data.disclaimer.toLowerCase().includes('not a statistically significant'), 'Missing significance disclaimer.');
      check(Array.isArray(result.data.original_suggestions), 'Missing original suggestions.');
    });
  } else {
    console.log('SKIP Admin feedback analysis uses the intelligence service -> Python service not running');
  }

  /* ---------------------------------------------------------------- */
  /* Intelligence proxy (Module 5A)                                    */
  /* ---------------------------------------------------------------- */

  const engineStudent = {
    educationLevel: 'Bachelor',
    fieldOfStudy: 'Computer Science',
    district: 'Quetta',
    province: 'Balochistan',
    experienceYears: 0,
    skills: ['Python'],
    interests: ['technology'],
  };

  if (pythonReady) {
    await test('Eligibility proxy returns rule-by-rule explanations', async () => {
      const result = await api('POST', '/api/intelligence/eligibility/check', {
        token: state.studentToken,
        body: { student: engineStudent, opportunityId: 21 },
      });
      expectStatus(result, 200, 'eligibility proxy');
      check(['ELIGIBLE', 'POTENTIALLY_ELIGIBLE', 'NOT_ELIGIBLE', 'NEEDS_MORE_INFORMATION'].includes(result.data.status), 'Unexpected eligibility status.');
      check(Array.isArray(result.data.results) && result.data.results.length >= 3, 'Expected per-rule results.');
      check(result.data.results.every(rule => rule.rule && rule.reason), 'A rule is missing its explanation.');
      check(typeof result.data.counts?.FAILED === 'number', 'Missing rule status counts.');
    });

    await test('Matching proxy loads published opportunities from MySQL', async () => {
      const result = await api('POST', '/api/intelligence/matching/recommend', {
        token: state.studentToken,
        body: { student: engineStudent, limit: 4, loadFromBackend: true },
      });
      expectStatus(result, 200, 'matching proxy');
      check(result.data.evaluated_count >= 20, 'Matching did not evaluate the published listings.');
      check(Array.isArray(result.data.recommendations) && result.data.recommendations.length >= 1, 'No recommendations returned.');
      /* eslint-disable no-restricted-syntax */
      for (const item of result.data.recommendations) {
        check(item.opportunity_id && typeof item.relevance_score === 'number', 'Recommendation missing id or score.');
        check(item.relevance_score >= 0 && item.relevance_score <= 100, 'Relevance score outside 0-100.');
        check(Boolean(item.eligibility_status), 'Recommendation missing eligibility status.');
        check(Boolean(item.recommendation_explanation), 'Recommendation missing explanation.');
      }
    });

    await test('Skill-gap proxy returns missing skills and resources', async () => {
      const result = await api('POST', '/api/intelligence/skills/analyze', {
        token: state.studentToken,
        body: { studentSkills: ['Python', 'Excel'], requiredSkills: ['Python', 'Java', 'SQL'] },
      });
      expectStatus(result, 200, 'skill-gap proxy');
      check(result.data.missing_skills.includes('Java') && result.data.missing_skills.includes('SQL'), 'Missing skills not reported.');
      check(result.data.coverage_percentage > 0 && result.data.coverage_percentage < 100, 'Coverage percentage looks wrong.');
      check(result.data.recommendations.length === 2, 'Expected one recommendation per missing skill.');
      check(result.data.recommendations[0].resources.length >= 1, 'Missing learning resources.');
    });

    await test('Checklist proxy generates document tasks and guidance', async () => {
      const result = await api('POST', '/api/intelligence/checklist/generate', {
        token: state.studentToken,
        body: { student: { educationLevel: 'Bachelor' }, opportunityId: 27 },
      });
      expectStatus(result, 200, 'checklist proxy');
      check(Array.isArray(result.data.tasks) && result.data.tasks.length >= 3, 'Expected ordered preparation tasks.');
      check(Array.isArray(result.data.required_documents) && result.data.required_documents.length >= 3, 'Expected required documents from the listing.');
      check(result.data.required_documents.every(document => document.name), 'A required document is missing its name.');
      check(Array.isArray(result.data.preparation_guidance), 'Missing preparation guidance.');
      check(Boolean(result.data.completion?.status), 'Missing completion status.');
    });
  } else {
    console.log('SKIP Intelligence proxy tests -> Python service not running');
  }

  await test('Intelligence endpoints reject anonymous callers', async () => {
    const result = await api('POST', '/api/intelligence/eligibility/check', {
      body: { student: engineStudent, opportunityId: 21 },
    });
    expectStatus(result, 401, 'anonymous intelligence');
  });

  await test('Intelligence endpoints reject admin accounts', async () => {
    const result = await api('POST', '/api/intelligence/eligibility/check', {
      token: state.adminToken,
      body: { student: engineStudent, opportunityId: 21 },
    });
    expectStatus(result, 403, 'admin intelligence');
  });

  await test('Intelligence outages return a controlled 503', async () => {
    const offlinePort = PORT + 2;
    const offline = startServer(offlinePort, { INTELLIGENCE_URL: 'http://127.0.0.1:9' });
    try {
      await waitForServer(offlinePort, offline);
      const response = await fetch(`http://127.0.0.1:${offlinePort}/api/intelligence/eligibility/check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${state.studentToken}` },
        body: JSON.stringify({ student: engineStudent, opportunityId: 21 }),
      });
      assert.equal(response.status, 503);
      const payload = await response.json();
      assert.equal(payload.error.code, 'INTELLIGENCE_UNAVAILABLE');
      assert.ok(!JSON.stringify(payload).includes('127.0.0.1:9'), 'Client response leaked the internal endpoint.');

      const listingsResponse = await fetch(`http://127.0.0.1:${offlinePort}/api/opportunities`, {
        headers: { Authorization: `Bearer ${state.studentToken}` },
      });
      assert.equal(listingsResponse.status, 200, 'A recommendation outage should not hide listings.');
      const listingsPayload = await listingsResponse.json();
      assert.ok(Array.isArray(listingsPayload.data) && listingsPayload.data.length > 0);
      assert.ok(
        listingsPayload.data.every(item => !Object.hasOwn(item, 'eligibilityLabel')),
        'Listings should omit personalized labels when the intelligence service is unavailable.',
      );
    } finally {
      await stopServer(offline);
    }
  });

  /* ---------------------------------------------------------------- */
  /* Security                                                          */
  /* ---------------------------------------------------------------- */

  await test('Search input is safe from SQL injection', async () => {
    const result = await api('GET', `/api/opportunities?search=${encodeURIComponent("' OR 1=1 --")}`);
    expectStatus(result, 200, 'injection search');
    check(Array.isArray(result.data) && result.data.length === 0, 'Injection payload returned listings.');
  });

  await test('Login rejects a SQL injection payload without leaking SQL', async () => {
    const result = await api('POST', '/api/auth/login', {
      body: { email: "' OR '1'='1' --", password: 'anything' },
    });
    expectStatus(result, 422, 'injection login');
    check(!JSON.stringify(result.data).toLowerCase().includes('sql'), 'Login response leaked SQL details.');
  });

  await test('CORS allows the configured origin and rejects others', async () => {
    const allowed = await fetch(`${BASE}/api/health`, { headers: { Origin: 'http://localhost:5101' } });
    assert.equal(allowed.status, 200);
    assert.equal(allowed.headers.get('access-control-allow-origin'), 'http://localhost:5101');

    const denied = await fetch(`${BASE}/api/health`, { headers: { Origin: 'http://evil.example' } });
    assert.notEqual(denied.headers.get('access-control-allow-origin'), 'http://evil.example');
    assert.equal(denied.status, 403);
    const payload = await denied.json();
    assert.equal(payload.error.code, 'CORS_ORIGIN_DENIED');
  });

  await test('Logout endpoint acknowledges the request', async () => {
    const result = await api('POST', '/api/auth/logout', { token: state.studentToken });
    expectStatus(result, 200, 'logout');
    assert.equal(result.data.ok, true);
  });
  /* ---------------------------------------------------------------- */
  /* Error handling                                                    */
  /* ---------------------------------------------------------------- */

  await test('Unknown routes return a structured 404', async () => {
    const result = await api('GET', '/api/does-not-exist');
    expectStatus(result, 404, 'unknown route');
    assert.equal(result.data.error.code, 'ROUTE_NOT_FOUND');
  });

  await test('Malformed JSON returns a controlled 400', async () => {
    const result = await api('POST', '/api/auth/login', { rawBody: '{' });
    expectStatus(result, 400, 'malformed JSON');
    assert.equal(result.data.error.code, 'INVALID_JSON');
  });

  await test('Database errors are not exposed to clients', async () => {
    const result = await api('PUT', '/api/student/profile', {
      token: state.registeredToken,
      body: { experienceYears: 999 },
    });
    expectStatus(result, 422, 'out of range value');
    check(!JSON.stringify(result.data).toLowerCase().includes('sql'), 'Response leaked SQL details.');
  });

  /* ---------------------------------------------------------------- */
  /* Rate limiting                                                     */
  /* ---------------------------------------------------------------- */

  await test('Authentication routes are rate limited', async () => {
    const limitedPort = PORT + 1;
    const limited = startServer(limitedPort, { AUTH_RATE_LIMIT_MAX: '2' });
    try {
      await waitForServer(limitedPort, limited);
      const url = `http://127.0.0.1:${limitedPort}/api/auth/login`;
      const attempt = () => fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'nobody@example.com', password: 'wrong-password' }),
      });

      const first = await attempt();
      const second = await attempt();
      const third = await attempt();
      assert.equal(first.status, 401);
      assert.equal(second.status, 401);
      assert.equal(third.status, 429);
      const payload = await third.json();
      assert.equal(payload.error.code, 'RATE_LIMITED');
    } finally {
      await stopServer(limited);
    }
  });
} finally {
  await stopServer(main);
}

if (failures.length) {
  console.error(`\n${failures.length} test(s) failed:`);
  failures.forEach(failure => console.error(` - ${failure}`));
  process.exitCode = 1;
} else {
  console.log('\nAll API smoke tests passed.');
}
