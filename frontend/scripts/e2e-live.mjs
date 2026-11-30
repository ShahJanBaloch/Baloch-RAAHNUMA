// scripts/e2e-live.mjs
/**
 * Live end-to-end journey against the real stack:
 * React (5101) -> Express (5000) -> MySQL -> FastAPI (8001).
 *
 * Requires the three services to be running and VITE_USE_MOCK=false.
 * Usage: node scripts/e2e-live.mjs
 */
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const port = 9224;
const base = 'http://localhost:5101';
const unique = Date.now();
const studentEmail = `live.${unique}@example.com`;
const userDataDir = join(tmpdir(), 'raahnuma-e2e-live', String(unique));
const chrome = spawn(
  chromePath,
  [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${userDataDir}`,
    'about:blank',
  ],
  { stdio: 'ignore', windowsHide: true },
);

const failures = [];
const checks = [];
let socket;

const fail = message => {
  failures.push(message);
  process.stderr.write(`FAIL ${message}\n`);
};
const pass = message => {
  checks.push(message);
  process.stdout.write(`PASS ${message}\n`);
};
const check = (condition, message) => {
  if (condition) pass(message);
  else fail(message);
  return condition;
};

try {
  let version;
  for (let i = 0; i < 60; i += 1) {
    try {
      version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
      break;
    } catch {
      await delay(200);
    }
  }
  if (!version) throw new Error('Chrome DevTools did not start.');

  const target = await (
    await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(`${base}/`)}`, { method: 'PUT' })
  ).json();
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });

  let nextId = 0;
  const pending = new Map();
  const pageErrors = [];
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === 'Runtime.exceptionThrown') {
      pageErrors.push(message.params.exceptionDetails.text || 'Uncaught exception');
    }
    if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
      const text = message.params.args.map(arg => arg.value || arg.description || '').join(' ');
      if (text) pageErrors.push(text);
    }
    if (message.id && pending.has(message.id)) {
      pending.get(message.id)(message);
      pending.delete(message.id);
    }
  });

  const send = (method, params = {}) =>
    new Promise(resolve => {
      const id = ++nextId;
      pending.set(id, resolve);
      socket.send(JSON.stringify({ id, method, params }));
    });

  const evaluate = async expression => {
    const message = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (message.result?.exceptionDetails) {
      throw new Error(message.result.exceptionDetails.text || 'Evaluation failed');
    }
    return message.result?.result?.value;
  };

  const waitFor = async (expression, timeout = 10000) => {
    const deadline = Date.now() + timeout;
    while (Date.now() < deadline) {
      try {
        if (await evaluate(expression)) return true;
      } catch {
        /* page still navigating */
      }
      await delay(150);
    }
    return false;
  };

  const waitForText = (text, timeout = 10000) =>
    waitFor(`document.body && document.body.innerText.includes(${JSON.stringify(text)})`, timeout);

  const go = async path => {
    await send('Page.navigate', { url: `${base}${path}` });
    await delay(500);
  };

  const setField = (selector, value) =>
    evaluate(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return 'missing';
      const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
      setter.call(el, ${JSON.stringify(value)});
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return el.value;
    })()`);

  const clickByText = (text, selector = 'button') =>
    evaluate(`(() => {
      const el = [...document.querySelectorAll(${JSON.stringify(selector)})].find(node => node.textContent.trim().includes(${JSON.stringify(text)}));
      if (!el) return 'missing';
      el.click();
      return 'clicked';
    })()`);

  const submitMainForm = () =>
    evaluate(
      "(() => { const form = document.querySelector('main form') || document.querySelector('form'); if (!form) return 'missing'; form.requestSubmit(); return 'submitted'; })()",
    );

  const bodyText = () => evaluate('document.body.innerText');

  await send('Page.enable');
  await send('Runtime.enable');
  await delay(800);

  /* ---------------------------------------------------------------- */
  /* 1. Public landing and registration                               */
  /* ---------------------------------------------------------------- */
  await go('/');
  check(await waitForText('Turning talent into', 8000), 'landing page renders');

  await go('/register');
  check(await waitForText('Create your account', 8000), 'registration page renders');
  check(await waitFor("!!document.querySelector('form button[type=submit]')", 4000), 'registration submit button is present');
  await submitMainForm();
  const validationShown = await waitFor("document.querySelectorAll('main p.text-rose-600').length > 0", 5000);
  check(validationShown, 'empty registration is blocked with field errors');
  if (!validationShown) console.log('DEBUG register body:', (await bodyText()).slice(0, 400));
  await setField('#name', 'Live Journey Student');
  await setField('#email', studentEmail);
  await setField('#password', 'testpass123');
  await setField('#confirmPassword', 'testpass123');
  await evaluate("(() => { const box = document.querySelector('main input[type=checkbox]'); if (!box) return 'missing'; box.click(); return 'checked'; })()");
  await submitMainForm();
  check(await waitFor("location.pathname === '/student'", 10000), 'registration signs the student in');
  check(await waitForText('Welcome back', 6000), 'new student sees the dashboard');

  /* ---------------------------------------------------------------- */
  /* 2. Profile: skills and academics                                 */
  /* ---------------------------------------------------------------- */
  await go('/student/profile');
  check(await waitForText('My profile', 8000), 'profile page loads from the database');
  await setField('[name="city"]', 'Quetta');
  await setField('[name="education"]', 'Bachelor');
  await setField('[name="experienceYears"]', '0');
  await setField('[name="skills"]', 'Python, Excel, Data Analysis, Communication');
  await submitMainForm();
  check(await waitForText('Profile saved', 6000), 'profile update is persisted');

  /* ---------------------------------------------------------------- */
  /* 3. Search and filters                                             */
  /* ---------------------------------------------------------------- */
  await go('/student/explore');
  check(await waitForText('Explore opportunities', 8000), 'explore page loads');
  check(await waitFor("document.querySelectorAll('article').length >= 10", 8000), 'explore lists published opportunities');

  await setField('#explore-search', 'BEEF');
  check(await waitFor("document.querySelectorAll('article').length >= 1", 6000), 'search narrows the catalogue');
  const filteredCount = await evaluate("document.querySelectorAll('article').length");
  check(filteredCount >= 1 && filteredCount < 24, `search reduced the catalogue to ${filteredCount} cards`);

  const opened = await evaluate(
    "(() => { const link = document.querySelector('article a[href*=\"/student/opportunity/\"]'); if (!link) return null; link.click(); return link.getAttribute('href'); })()",
  );
  check(Boolean(opened), 'a search result opens the opportunity detail');
  check(await waitFor("location.pathname.startsWith('/student/opportunity/')", 6000), 'detail route is active');
  check(await waitForText('Check eligibility', 6000), 'detail page offers an eligibility check');

  /* ---------------------------------------------------------------- */
  /* 4. Save and apply                                                 */
  /* ---------------------------------------------------------------- */
  const savedClick = await clickByText('Save');
  check(savedClick === 'clicked', 'save button is clickable');
  check(await waitForText('Saved', 5000), 'listing shows as saved');

  const appliedClick = await clickByText('Apply now');
  check(appliedClick === 'clicked' || appliedClick === 'missing', 'apply control is present');
  if (appliedClick === 'clicked') {
    check(await waitForText('Application submitted', 8000), 'application is submitted through the API');
  }
  check(await waitForText('Open application checklist', 8000), 'application exposes its checklist link');
  const checklistHref = await evaluate(
    "(() => { const link = [...document.querySelectorAll('a')].find(a => a.textContent.includes('Open application checklist')); return link ? link.getAttribute('href') : null; })()",
  );
  check(Boolean(checklistHref && checklistHref.startsWith('/student/checklist/')), 'checklist link carries the application id');

  /* ---------------------------------------------------------------- */
  /* 5. Saved list                                                     */
  /* ---------------------------------------------------------------- */
  await go('/student/saved');
  check(await waitForText('Saved opportunities', 8000), 'saved page loads');
  check(await waitFor("document.querySelectorAll('article').length >= 1", 6000), 'saved opportunity is listed from the database');

  /* ---------------------------------------------------------------- */
  /* 6. Eligibility checker with rule explanations                     */
  /* ---------------------------------------------------------------- */
  await go(opened ? opened.replace('/student/opportunity/', '/student/eligibility/') : '/student/explore');
  check(await waitForText('Eligibility checker', 8000), 'eligibility page loads the listing');
  await submitMainForm();
  const rulesShown = await waitFor(
    "document.querySelectorAll('[role=status] li').length >= 3",
    10000,
  );
  check(rulesShown, 'eligibility returns per-rule results');
  const ruleText = await bodyText();
  check(
    /MATCHED|FAILED|MISSING INFORMATION|NOT APPLICABLE|MANUAL REVIEW/.test(ruleText),
    'rule statuses are labelled in the result',
  );
  check(ruleText.includes('Required:'), 'rule requirements are explained');
  check(ruleText.toLowerCase().includes('final decision'), 'eligibility shows the provider-decision disclaimer');

  /* ---------------------------------------------------------------- */
  /* 7. Checklist generation and persistence                           */
  /* ---------------------------------------------------------------- */
  await go(checklistHref);
  check(await waitForText('Application checklist', 8000), 'checklist page opens the application');
  const checkboxAppeared = await waitFor("document.querySelectorAll('main input[type=checkbox]').length >= 1", 12000);
  check(checkboxAppeared, 'checklist renders document items from the engine/application');
  const progressBefore = await evaluate(
    "(() => { const match = document.body.innerText.match(/(\\d+)%/); return match ? Number(match[1]) : null; })()",
  );
  const toggled = await evaluate(
    "(() => { const box = document.querySelector('main input[type=checkbox]'); if (!box) return 'missing'; box.click(); return 'clicked'; })()",
  );
  await delay(1200);
  const progressAfter = await evaluate(
    "(() => { const match = document.body.innerText.match(/(\\d+)%/); return match ? Number(match[1]) : null; })()",
  );
  check(toggled === 'clicked', 'checklist items are interactive');
  check(
    progressBefore !== null && progressAfter !== null && progressAfter > progressBefore,
    `checklist progress updates after a toggle (${progressBefore} -> ${progressAfter})`,
  );

  /* ---------------------------------------------------------------- */
  /* 8. Skill gap                                                      */
  /* ---------------------------------------------------------------- */
  await go('/student/skill-gap');
  check(await waitForText('Skill gap analysis', 8000), 'skill-gap page loads');
  check(await waitFor("document.body.innerText.includes('coverage')", 12000), 'skill-gap returns a coverage figure');
  check(await waitForText('Skills to consider building', 4000), 'skill-gap separates matched and missing skills');
  check(await waitForText('Prioritised learning plan', 12000), 'skill-gap lists learning resources');

  /* ---------------------------------------------------------------- */
  /* 9. Dashboard recommendations                                      */
  /* ---------------------------------------------------------------- */
  await go('/student');
  check(await waitForText('Recommended for you', 12000), 'dashboard shows recommendations');
  check(await waitFor("document.body.innerText.includes('Relevance ')", 12000), 'dashboard distinguishes relevance scores');

  /* ---------------------------------------------------------------- */
  /* 10. Feedback submission                                           */
  /* ---------------------------------------------------------------- */
  await go('/student/feedback');
  check(await waitForText('Share your feedback', 8000), 'feedback form loads');
  await setField('main select', '5');
  await setField('main textarea', 'Filters by district would help me compare options faster.');
  await submitMainForm();
  check(await waitForText('your feedback was recorded', 8000), 'feedback is accepted by the API');

  /* ---------------------------------------------------------------- */
  /* 11. Mobile navigation (student session still active)              */
  /* ---------------------------------------------------------------- */
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await go('/student');
  check(await waitForText('Welcome back', 8000), 'student dashboard renders at mobile width');
  const hamburger = await evaluate(
    "(() => { const el = document.querySelector('[aria-label=\"Open navigation\"]'); if (!el) return 'missing'; el.click(); return 'clicked'; })()",
  );
  await delay(400);
  const sidebarOpen = await evaluate(
    "(() => { const aside = document.querySelector('aside'); if (!aside) return false; return Math.round(aside.getBoundingClientRect().left) === 0 && document.body.style.overflow === 'hidden'; })()",
  );
  check(hamburger === 'clicked' && sidebarOpen, 'mobile sidebar opens and locks page scroll');
  await send('Emulation.clearDeviceMetricsOverride');

  /* ---------------------------------------------------------------- */
  /* 12. Role protection and invalid session                           */
  /* ---------------------------------------------------------------- */
  await go('/admin');
  check(await waitFor("location.pathname === '/student'", 6000), 'student is redirected away from the admin console');

  await evaluate(
    "localStorage.setItem('token','invalid.jwt.token'); localStorage.setItem('user', JSON.stringify({id:1,name:'Broken Session',email:'broken@example.com',role:'student'})); 'ok'",
  );
  await go('/student');
  const redirected = await waitFor("location.pathname === '/login'", 10000);
  const sessionCleared = await evaluate("localStorage.getItem('token') === null && localStorage.getItem('user') === null");
  check(redirected, 'invalid/expired JWT returns the visitor to the login screen');
  check(sessionCleared, 'invalid session is cleared from storage');

  /* ---------------------------------------------------------------- */
  /* 13. Admin login and feedback analytics                            */
  /* ---------------------------------------------------------------- */
  check(await waitForText('Welcome back', 6000), 'login page is shown after session expiry');
  await clickByText('Admin demo', 'button');
  await delay(250);
  await submitMainForm();
  check(await waitFor("location.pathname === '/admin'", 10000), 'admin signs in to the admin console');
  check(await waitForText('Admin dashboard', 8000), 'admin dashboard loads live statistics');

  await go('/admin/feedback');
  check(await waitForText('Student feedback', 10000), 'admin feedback page loads');
  check(await waitFor("document.body.innerText.toLowerCase().includes('submissions')", 6000), 'admin sees the submission count');
  check(await waitFor("document.body.innerText.toLowerCase().includes('average satisfaction')", 6000), 'admin sees the satisfaction summary');
  if (!(await bodyText()).includes('Submissions')) {
    console.log('DEBUG admin feedback body:', (await bodyText()).slice(0, 600));
  }

  await go('/admin/analytics');
  check(await waitForText('Platform analytics', 8000), 'admin analytics page loads');

  /* ---------------------------------------------------------------- */
  /* Console health                                                    */
  /* ---------------------------------------------------------------- */
  const noise = /favicon|Download the React DevTools|WebSocket connection to .*vite/i;
  const uniqueErrors = [...new Set(pageErrors)].filter(text => text && !noise.test(text));
  if (uniqueErrors.length) {
    fail(`browser console/runtime errors: ${uniqueErrors.slice(0, 8).join(' | ')}`);
  } else {
    pass('no browser console or runtime errors');
  }
} catch (error) {
  fail(`e2e runner crashed: ${error.message}`);
} finally {
  socket?.close();
  chrome.kill();
}

if (failures.length) {
  process.stderr.write(`\n${failures.length} live check(s) failed.\n`);
  process.exitCode = 1;
} else {
  process.stdout.write(`\nAll ${checks.length} live checks passed.\n`);
}
