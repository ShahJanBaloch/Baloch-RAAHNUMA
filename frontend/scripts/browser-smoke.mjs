// scripts/browser-smoke.mjs
/**
 * Headless-Chrome smoke test for every Raah-E-Youth Portal route plus the main
 * interactive flows (filters, login, eligibility, checklist, admin form,
 * analytics pipeline and mobile navigation).
 *
 * Usage: node scripts/browser-smoke.mjs   (dev server must be on :5101)
 */
import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const port = 9223;
const base = 'http://localhost:5101';
const userDataDir = join(tmpdir(), 'raahnuma-browser-smoke', String(Date.now()));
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
const notes = [];
let socket;

const fail = message => {
  failures.push(message);
  process.stderr.write(`FAIL ${message}\n`);
};
const pass = message => process.stdout.write(`PASS ${message}\n`);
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

  const waitFor = async (expression, timeout = 7000) => {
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

  const waitForText = (text, timeout = 7000) =>
    waitFor(`document.body && document.body.innerText.includes(${JSON.stringify(text)})`, timeout);

  const navigate = async (path, expected, role = null, timeout = 8000) => {
    if (role === null) {
      await evaluate("localStorage.removeItem('user'); localStorage.removeItem('token'); 'cleared'");
    } else {
      const id = role === 'admin' ? 2 : 1;
      await evaluate(
        `localStorage.setItem('token','smoke-token'); localStorage.setItem('user', JSON.stringify({id:${id},name:'Smoke ${role}',email:'smoke@example.com',role:'${role}'})); 'ok'`,
      );
    }
    await send('Page.navigate', { url: `${base}${path}` });
    return waitForText(expected, timeout);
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

  const submitForm = () =>
    evaluate(
      "(() => { const form = document.querySelector('main form') || document.querySelector('form'); if (!form) return 'missing'; form.requestSubmit(); return 'submitted'; })()",
    );

  await send('Page.enable');
  await send('Runtime.enable');
  await delay(800);

  /* ---------------------------------------------------------------- */
  /* Route coverage                                                   */
  /* ---------------------------------------------------------------- */
  const routes = [
    ['/', 'Guiding Balochistan’s'],
    ['/about', 'Our mission'],
    ['/sources', 'Provider websites'],
    ['/opportunities', 'Explore opportunities'],
    ['/opportunity/1', 'Federal Government Job Openings'],
    ['/login', 'Welcome back'],
    ['/register', 'Create your Raah-E-Youth Portal account'],
    ['/student', 'Your opportunity hub', 'student'],
    ['/student/profile', 'My profile', 'student'],
    ['/student/explore', 'Explore opportunities', 'student'],
    ['/student/saved', 'Saved opportunities', 'student'],
    ['/student/opportunity/1', 'Federal Government Job Openings', 'student'],
    ['/student/eligibility/1', 'Eligibility checker', 'student'],
    ['/student/applications', 'My applications', 'student'],
    ['/student/checklist/5001', 'Application checklist', 'student'],
    ['/student/skill-gap', 'Skill gap analysis', 'student'],
    ['/student/notifications', 'Notifications', 'student'],
    ['/student/settings', 'Account settings', 'student'],
    ['/admin', 'Admin dashboard', 'admin'],
    ['/admin/opportunities', 'Manage opportunities', 'admin'],
    ['/admin/opportunities/add', 'Add opportunity', 'admin'],
    ['/admin/opportunities/edit/1', 'Edit opportunity', 'admin'],
    ['/admin/rules', 'Eligibility rules', 'admin'],
    ['/admin/verify-sources', 'Verify sources', 'admin'],
    ['/admin/students', 'Student management', 'admin'],
    ['/admin/analytics', 'Platform analytics', 'admin'],
    ['/does-not-exist', 'This route doesn’t exist'],
  ];

  for (const [route, expected, role = null] of routes) {
    const ok = await navigate(route, expected, role);
    if (ok) pass(`${route}`);
    else {
      const body = await evaluate('document.body.innerText.slice(0, 160).replaceAll("\\n", " ")');
      fail(`${route}: expected “${expected}”, got “${body}”`);
    }
  }

  await navigate('/sources', 'Provider websites');
  const sourcePage = await evaluate('document.body.innerText');
  check(
    sourcePage.includes('independent of these organizations') &&
      sourcePage.includes('does not guarantee') &&
      !/verified opportunity portals|verified source/i.test(sourcePage),
    'sources page clarifies independence and avoids verification claims',
  );
  await navigate('/opportunity/1', 'Federal Government Job Openings');
  const publicOpportunity = await evaluate('document.body.innerText');
  check(
    publicOpportunity.includes('Prepare application') && !publicOpportunity.includes('Apply now'),
    'public opportunity action prepares an application without claiming submission',
  );

  /* ---------------------------------------------------------------- */
  /* Public search + category filter                                  */
  /* ---------------------------------------------------------------- */
  await navigate('/opportunities', 'Explore opportunities');
  await delay(600);
  const initialCards = await evaluate("document.querySelectorAll('article').length");
  await setField('#category-filter', 'Scholarship');
  await delay(900);
  const filteredCards = await evaluate("document.querySelectorAll('article').length");
  const searchString = await evaluate('location.search');
  check(initialCards >= 10, `public listing grid loaded (${initialCards} cards)`);
  check(
    filteredCards > 0 && filteredCards < initialCards,
    `category filter narrowed results (${initialCards} → ${filteredCards})`,
  );
  check(searchString.includes('category=Scholarship'), 'category filter reflected in the URL');

  await setField('#opportunity-search', 'zzzz-no-match');
  const emptyShown = await waitForText('No matching opportunities', 4000);
  check(emptyShown, 'search shows the empty state for no matches');

  /* ---------------------------------------------------------------- */
  /* Register validation                                              */
  /* ---------------------------------------------------------------- */
  await navigate('/register', 'Create your Raah-E-Youth Portal account');
  await submitForm();
  const registerError = await waitForText('Enter your full name', 3000);
  check(registerError, 'registration form shows validation errors');

  /* ---------------------------------------------------------------- */
  /* Login with the seeded student                                    */
  /* ---------------------------------------------------------------- */
  await navigate('/login', 'Welcome back');
  const demoClicked = await clickByText('Student demo');
  check(demoClicked === 'clicked', 'demo-account shortcut is clickable');
  await delay(150);
  await submitForm();
  const loggedIn = await waitFor("location.pathname === '/student'", 6000);
  const welcome = loggedIn && (await waitForText('Your opportunity hub', 4000));
  check(welcome, 'student login redirects to the dashboard');
  const studentRole = await evaluate("JSON.parse(localStorage.getItem('user') || '{}').role");
  check(studentRole === 'student', 'session stores the student role');

  /* ---------------------------------------------------------------- */
  /* Eligibility checker                                              */
  /* ---------------------------------------------------------------- */
  await navigate('/student/eligibility/1', 'Eligibility checker', 'student');
  await delay(500);
  await submitForm();
  const eligibility = await waitForText('Match score', 5000);
  check(eligibility, 'eligibility checker returns a match score');
  check(await waitForText('Education requirement', 3000), 'eligibility result explains each requirement');

  /* ---------------------------------------------------------------- */
  /* Checklist persistence                                            */
  /* ---------------------------------------------------------------- */
  await navigate('/student/checklist/5001', 'Application checklist', 'student');
  await delay(500);
  const before = await evaluate(
    "JSON.stringify((JSON.parse(localStorage.getItem('raahnuma.applications'))||[]).find(a => String(a.id) === '5001')?.checklist || {})",
  );
  const checkboxCount = await evaluate("document.querySelectorAll('main input[type=checkbox]').length");
  if (checkboxCount > 0) await evaluate("document.querySelectorAll('main input[type=checkbox]')[0].click()");
  await delay(500);
  const after = await evaluate(
    "JSON.stringify((JSON.parse(localStorage.getItem('raahnuma.applications'))||[]).find(a => String(a.id) === '5001')?.checklist || {})",
  );
  check(checkboxCount > 0, `checklist renders ${checkboxCount} document checkboxes`);
  check(before !== after, 'checking a document persists to the application');

  /* ---------------------------------------------------------------- */
  /* Admin opportunity form: validation + create                      */
  /* ---------------------------------------------------------------- */
  await navigate('/admin/opportunities/add', 'Add opportunity', 'admin');
  await submitForm();
  const titleError = await waitForText('Title is required.', 3000);
  const orgError = titleError && (await waitForText('Organization is required.', 3000));
  check(orgError, 'admin form blocks an empty submission with field errors');

  await waitFor("!!document.querySelector('#sourceId option[value=\"njp\"]')", 4000);
  await setField('#title', 'Smoke Test Opportunity');
  await setField('#organization', 'Raah-E-Youth Portal QA');
  await setField('#location', 'Quetta');
  await setField('#description', 'Automated smoke-test listing used to verify the admin opportunity form and service layer.');
  await setField('#sourceId', 'njp');
  await delay(200);
  await submitForm();
  const created = await waitFor("location.pathname.startsWith('/admin/opportunities/edit/')", 7000);
  check(created, 'creating a listing navigates to its edit page');
  const createdFlash = created && (await waitForText('Opportunity created.', 4000));
  check(createdFlash, 'creation shows a confirmation message');
  const persisted = await evaluate(
    "JSON.parse(localStorage.getItem('raahnuma.opportunities') || '[]').some(o => o.title === 'Smoke Test Opportunity' && String(o.sourceUrl).includes('njp.gov.pk'))",
  );
  check(persisted, 'created listing is stored with its official source URL');

  /* ---------------------------------------------------------------- */
  /* Admin analytics: charts, exports, pipeline                       */
  /* ---------------------------------------------------------------- */
  await navigate('/admin/analytics', 'Platform analytics', 'admin');
  await delay(1200);
  const canvases = await evaluate("document.querySelectorAll('canvas').length");
  check(canvases >= 4, `analytics renders ${canvases} Chart.js canvases`);
  const csvButtons = await evaluate(
    "[...document.querySelectorAll('button')].filter(b => b.textContent.includes('CSV')).length",
  );
  check(csvButtons === 3, 'analytics exposes three CSV export buttons');

  const pipelineSelect = await evaluate(
    "(() => { const el = document.querySelector('table tbody select'); if (!el) return 'missing'; const target = el.value === 'Accepted' ? 'Under Review' : 'Accepted'; const setter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; setter.call(el, target); el.dispatchEvent(new Event('change', { bubbles: true })); return target; })()",
  );
  const statusUpdated = pipelineSelect !== 'missing' && (await waitForText('moved to', 4000));
  check(statusUpdated, 'admin can change an application status from the pipeline');

  /* ---------------------------------------------------------------- */
  /* Mobile navigation                                                */
  /* ---------------------------------------------------------------- */
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await navigate('/student', 'Your opportunity hub', 'student');
  const hamburger = await evaluate(
    "(() => { const el = document.querySelector('[aria-label=\"Open navigation\"]'); if (!el) return 'missing'; el.click(); return 'clicked'; })()",
  );
  await delay(400);
  const sidebarOpen = await evaluate(
    "(() => { const aside = document.querySelector('aside'); if (!aside) return false; return Math.round(aside.getBoundingClientRect().left) === 0 && document.body.style.overflow === 'hidden'; })()",
  );
  check(hamburger === 'clicked' && sidebarOpen, 'mobile sidebar opens with a locked page scroll');
  const closed = await evaluate(
    "(() => { const el = document.querySelector('[aria-label=\"Close navigation\"]'); if (!el) return 'missing'; el.click(); return 'clicked'; })()",
  );
  await delay(400);
  const sidebarClosed = await evaluate("document.body.style.overflow !== 'hidden'");
  check(closed === 'clicked' && sidebarClosed, 'mobile sidebar closes and restores scrolling');
  await send('Emulation.clearDeviceMetricsOverride');

  /* ---------------------------------------------------------------- */
  /* Console health                                                   */
  /* ---------------------------------------------------------------- */
  const noise = /favicon|Download the React DevTools|WebSocket connection to .*vite/i;
  const uniqueErrors = [...new Set(pageErrors)].filter(text => text && !noise.test(text));
  if (uniqueErrors.length) {
    fail(`browser console/runtime errors: ${uniqueErrors.slice(0, 8).join(' | ')}`);
  } else {
    pass('no browser console or runtime errors');
    notes.push(
      `Routes checked: ${routes.length}. Interactive flows: filters, register validation, login, eligibility, checklist, admin form, analytics pipeline, mobile nav.`,
    );
  }
} catch (error) {
  fail(`smoke runner crashed: ${error.message}`);
} finally {
  socket?.close();
  chrome.kill();
}

if (failures.length) {
  process.stderr.write(`\n${failures.length} failure(s).\n`);
  process.exitCode = 1;
} else {
  process.stdout.write(`\nAll checks passed. ${notes.join(' ')}\n`);
}
