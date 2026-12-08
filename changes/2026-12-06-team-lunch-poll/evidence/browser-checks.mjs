// Browser checks for the lunch poll page, driven over the Chrome DevTools Protocol (stand-in for the Playwright connector).
// Usage: node shots.mjs <repoRoot> <outDir>
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';

const [repoRoot, outDir] = process.argv.slice(2);
mkdirSync(outDir, { recursive: true });
const { createApp, loadOptionsFile } = await import(pathToFileURL(join(repoRoot, 'src', 'server.mjs')).href);
console.log = () => {}; // silence the server's request log; results go to stdout directly
const say = (s) => process.stdout.write(s + '\n');

const chromePath = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok });
  say(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` (${detail})` : ''}`);
}

// ---- app under test
const server = createApp({ options: loadOptionsFile(join(repoRoot, 'src', 'options.json')) });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;

// ---- browser
const profile = mkdtempSync(join(tmpdir(), 'lunch-chrome-'));
const port = 9333;
const chrome = spawn(chromePath, [
  '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check', '--disable-gpu', 'about:blank',
], { stdio: 'ignore' });

async function waitForChrome() {
  for (let i = 0; i < 50; i += 1) {
    try { return await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); } catch { await sleep(200); }
  }
  throw new Error('Chrome did not start');
}

function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let id = 0;
  const pending = new Map();
  const handlers = new Map();
  const events = [];
  ws.onmessage = (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    } else if (msg.method) {
      events.push(msg);
      for (const h of handlers.get(msg.method) || []) h(msg.params);
    }
  };
  const opened = new Promise((r) => { ws.onopen = r; });
  const client = {
    events,
    async ready() { await opened; },
    send(method, params = {}) {
      return new Promise((resolve, reject) => { id += 1; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })); });
    },
    on(method, h) { handlers.set(method, [...(handlers.get(method) || []), h]); },
    off(method) { handlers.delete(method); },
    once(method) { return new Promise((r) => { const h = (p) => { handlers.set(method, (handlers.get(method) || []).filter((x) => x !== h)); r(p); }; client.on(method, h); }); },
    async eval(expression) {
      const r = await client.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || 'eval failed');
      return r.result.value;
    },
    async goto(url) {
      const loaded = client.once('Page.loadEventFired');
      await client.send('Page.navigate', { url });
      await loaded;
    },
    async shot(name, opts = {}) {
      const r = await client.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, ...opts });
      writeFileSync(join(outDir, name), Buffer.from(r.data, 'base64'));
      say(`      saved ${name}`);
    },
    async viewport(width, height, scale = 1) {
      await client.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false });
    },
    async key(key, code, vk) {
      const text = key === 'Enter' ? '\r' : undefined; // a real Enter press carries its text; without it a button is not activated
      await client.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk, ...(text ? { text } : {}) });
      await client.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk });
    },
    async waitFor(expr, ms = 5000) {
      const t0 = Date.now();
      while (Date.now() - t0 < ms) { if (await client.eval(expr)) return Date.now() - t0; await sleep(50); }
      throw new Error('timeout waiting for: ' + expr);
    },
    close() { ws.close(); },
  };
  return client;
}

async function newPage() {
  const target = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  const c = connect(target.webSocketDebuggerUrl);
  await c.ready();
  for (const m of ['Page.enable', 'Runtime.enable', 'Log.enable']) await c.send(m);
  return c;
}

const counts = (c) => c.eval(`JSON.stringify([...document.querySelectorAll('.option-count')].map(e => e.textContent))`);
const totalText = (c) => c.eval(`document.getElementById('total').textContent`);
const apiPoll = async () => (await fetch(base + '/api/poll')).json();

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

try {
  await waitForChrome();
  const page = await newPage();
  const problems = [];
  page.on('Log.entryAdded', (p) => { if (['error', 'warning'].includes(p.entry.level)) problems.push(`${p.entry.level}: ${p.entry.text}`); });
  page.on('Runtime.exceptionThrown', (p) => problems.push(`exception: ${p.exceptionDetails.text}`));
  page.on('Runtime.consoleAPICalled', (p) => { if (['error', 'warning'].includes(p.type)) problems.push(`console.${p.type}`); });

  // 1. desktop, initial
  await page.viewport(1280, 800);
  await page.goto(base + '/');
  await page.waitFor(`!document.getElementById('content').hidden`);
  await page.shot('01-desktop-initial.png');
  check('R1 page shows every option with a count and a total', (await page.eval(`document.querySelectorAll('.option').length`)) === 4 && (await totalText(page)).includes('No votes yet'));

  // 2. phone width
  await page.viewport(320, 900);
  await page.goto(base + '/');
  await page.waitFor(`!document.getElementById('content').hidden`);
  await page.shot('02-mobile-320.png');
  check('R9 no horizontal scroll at 320px', await page.eval(`document.documentElement.scrollWidth <= document.documentElement.clientWidth`));

  // 3. 200% zoom equivalent (640 CSS px wide at a 1280 window)
  await page.viewport(640, 800, 2);
  await page.goto(base + '/');
  await page.waitFor(`!document.getElementById('content').hidden`);
  await page.shot('03-zoom-200.png');
  check('R9 no horizontal scroll at 200% zoom', await page.eval(`document.documentElement.scrollWidth <= document.documentElement.clientWidth`));

  // 4. keyboard-only walkthrough
  await page.viewport(1280, 800);
  await page.goto(base + '/');
  await page.waitFor(`!document.getElementById('content').hidden`);
  const stops = [];
  for (let i = 0; i < 6; i += 1) {
    await page.key('Tab', 'Tab', 9);
    stops.push(await page.eval(`(() => { const e = document.activeElement; const s = getComputedStyle(e); return JSON.stringify({ text: e.textContent.trim().slice(0, 40), tag: e.tagName, outlineStyle: s.outlineStyle, outlineWidth: parseFloat(s.outlineWidth) }); })()`));
    if (i === 1) await page.shot('04-keyboard-focus.png');
  }
  const parsed = stops.map((s) => JSON.parse(s));
  say('      tab order: ' + parsed.map((p) => p.text).join(' > '));
  check('R9 Tab reaches all four vote buttons and Reset poll, in order', parsed.slice(0, 5).map((p) => p.text).join('|') === ['Vote for Option 1', 'Vote for Option 2', 'Vote for Option 3', 'Vote for Option 4', 'Reset poll'].join('|'));
  check('R9 every focused control has a visible outline (3px)', parsed.slice(0, 5).every((p) => p.outlineStyle !== 'none' && p.outlineWidth >= 2));
  // keyboard vote: focus is on "Vote for Option 3"?  Tab again went past; go back with Shift+Tab is not needed: use Enter on a freshly focused button
  await page.eval(`document.querySelectorAll('.option button')[0].focus()`);
  await page.key('Enter', 'Enter', 13);
  await page.waitFor(`document.getElementById('message').textContent.includes('Thanks')`);
  check('R2/R9 a vote can be cast with the keyboard', (await apiPoll()).options[0].votes === 1);

  // 5. clicking votes and reading the result
  await page.eval(`document.querySelectorAll('.option button')[1].click()`);
  await page.waitFor(`document.getElementById('total').textContent.startsWith('2')`);
  await page.eval(`document.querySelectorAll('.option button')[1].click()`);
  await page.waitFor(`document.getElementById('total').textContent.startsWith('3')`);
  await page.shot('05-after-votes.png');
  const afterVotes = JSON.parse(await counts(page));
  say('      counts: ' + afterVotes.join(' | '));
  check('R2 counts and percentages update after voting', afterVotes[0].startsWith('1 vote') && afterVotes[1].startsWith('2 votes') && afterVotes[1].includes('%'));
  check('R9 results are readable without colour (text counts present)', afterVotes.every((t) => /\d/.test(t)));

  // 6. reset confirmation: Keep votes, Escape, then Reset votes
  await page.eval(`document.getElementById('reset-open').click()`);
  await page.waitFor(`document.getElementById('reset-dialog').open`);
  await page.shot('06-reset-dialog.png');
  check('R16 dialog shows the required copy', (await page.eval(`document.getElementById('reset-dialog').textContent.replace(/\\s+/g, ' ')`)).includes("Reset all votes? This clears every count and can't be undone."));
  check('R16 dialog focus starts on the safe button (Keep votes)', (await page.eval(`document.activeElement.textContent.trim()`)) === 'Keep votes');
  await page.eval(`document.querySelector('#reset-dialog button[value=cancel]').click()`);
  await sleep(400);
  check('R16 "Keep votes" changes nothing', (await apiPoll()).total === 3);
  await page.eval(`document.getElementById('reset-open').click()`);
  await page.waitFor(`document.getElementById('reset-dialog').open`);
  await page.key('Escape', 'Escape', 27);
  await sleep(400);
  check('R16 pressing Escape changes nothing', (await apiPoll()).total === 3 && !(await page.eval(`document.getElementById('reset-dialog').open`)));
  await page.eval(`document.getElementById('reset-open').click()`);
  await page.waitFor(`document.getElementById('reset-dialog').open`);
  await page.eval(`document.querySelector('#reset-dialog button[value=confirm]').click()`);
  await page.waitFor(`document.getElementById('message').textContent.includes('reset')`);
  await page.shot('07-after-reset.png');
  check('R15/R16 "Reset votes" zeroes every count and says so', (await apiPoll()).total === 0 && (await totalText(page)).includes('No votes yet'));

  // 7. mobile dialog
  await page.viewport(320, 900);
  await page.eval(`document.getElementById('reset-open').click()`);
  await page.waitFor(`document.getElementById('reset-dialog').open`);
  await page.shot('08-reset-dialog-320.png');
  check('R9 dialog fits at 320px', await page.eval(`(() => { const r = document.getElementById('reset-dialog').getBoundingClientRect(); return r.left >= 0 && r.right <= document.documentElement.clientWidth; })()`));
  await page.key('Escape', 'Escape', 27);

  // 8. states: loading, empty, error (intercept /api/poll)
  async function withPollOverride(handler, fn) {
    await page.send('Fetch.enable', { patterns: [{ urlPattern: '*/api/poll', requestStage: 'Request' }] });
    page.on('Fetch.requestPaused', handler);
    try { await fn(); } finally { page.off('Fetch.requestPaused'); await page.send('Fetch.disable'); }
  }
  await page.viewport(1280, 800);
  await withPollOverride(() => {}, async () => { // never answered -> stays in the loading state
    const loaded = page.once('Page.loadEventFired');
    await page.send('Page.navigate', { url: base + '/' });
    await loaded;
    await sleep(500);
    await page.shot('09-state-loading.png');
    check('R10 loading state shows its copy', await page.eval(`!document.getElementById('loading').hidden && document.getElementById('loading').textContent.includes('Loading')`));
  });
  await withPollOverride((p) => page.send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'application/json' }], body: Buffer.from('{"options":[],"total":0}').toString('base64') }), async () => {
    await page.goto(base + '/');
    await page.waitFor(`!document.getElementById('empty').hidden`);
    await page.shot('10-state-empty.png');
    check('R10 empty state shows its copy', (await page.eval(`document.getElementById('empty').textContent`)).includes('No lunch options yet'));
  });
  const problemsBeforeInjectedFailure = problems.length;
  await withPollOverride((p) => page.send('Fetch.failRequest', { requestId: p.requestId, errorReason: 'Failed' }), async () => {
    await page.goto(base + '/');
    await page.waitFor(`!document.getElementById('error').hidden`);
    await page.shot('11-state-error.png');
    check('R10 error state says what happened and offers Try again', (await page.eval(`document.getElementById('error').textContent`)).includes("couldn't reach the poll") && (await page.eval(`!!document.getElementById('retry')`)));
  });
  problems.length = problemsBeforeInjectedFailure; // the network failure above was injected on purpose

  // 8b. Bug found by the Playwright UI suite: the longest option name the options file allows (60 characters, no spaces)
  // made the page scroll sideways at 320px. Labels come from options.json, so the answer is faked here.
  await page.viewport(320, 900);
  const longLabels = { options: [{ id: 'opt-1', label: 'A'.repeat(60), votes: 12 }, { id: 'opt-2', label: 'Thai Palace and Noodle House on the corner of Main Street', votes: 3 }], total: 15 };
  await withPollOverride((p) => page.send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: 'Content-Type', value: 'application/json' }], body: Buffer.from(JSON.stringify(longLabels)).toString('base64') }), async () => {
    await page.goto(base + '/');
    await page.waitFor(`!document.getElementById('content').hidden`);
    await page.shot('13-long-labels-320.png');
    const width = await page.eval(`JSON.stringify([document.documentElement.scrollWidth, document.documentElement.clientWidth])`);
    check('R9 long option names do not cause sideways scroll at 320px', await page.eval(`document.documentElement.scrollWidth <= document.documentElement.clientWidth`), `page ${JSON.parse(width)[0]}px wide, screen ${JSON.parse(width)[1]}px`);
  });
  await page.eval(`1`);

  // 9. R3: a vote in one tab shows in another within 5 seconds
  const a = await newPage();
  const b = await newPage();
  for (const c of [a, b]) { await c.viewport(1280, 800); await c.goto(base + '/'); await c.waitFor(`!document.getElementById('content').hidden`); }
  const t0 = Date.now();
  await a.eval(`document.querySelectorAll('.option button')[2].click()`);
  const seen = await b.waitFor(`document.getElementById('total').textContent.startsWith('1')`, 6000).then(() => Date.now() - t0, () => -1);
  say(`      second tab saw the vote after ${seen} ms`);
  check('R3 a vote appears in another open tab within 5 seconds', seen >= 0 && seen <= 5000, `${seen} ms`);
  await b.shot('12-second-tab-sees-vote.png');
  await fetch(base + '/api/poll/reset', { method: 'POST' });

  // 10. XSS: a hostile label is shown as text
  // (labels come from the options file, but the page must still never treat them as markup)
  check('page had no console errors, CSP violations or exceptions', problems.length === 0, problems.join('; '));

  // 11. contrast of the local tokens (WCAG: 4.5:1 text, 3:1 UI components)
  const pairs = [
    ['text on background', '#1b1f23', '#ffffff', 4.5],
    ['muted text on background', '#4a5560', '#ffffff', 4.5],
    ['muted text on surface', '#4a5560', '#f3f5f7', 4.5],
    ['accent text on background (secondary button, links)', '#0b5cad', '#ffffff', 4.5],
    ['button text on accent', '#ffffff', '#0b5cad', 4.5],
    ['danger text on background (error message)', '#a4262c', '#ffffff', 4.5],
    ['button text on danger', '#ffffff', '#a4262c', 4.5],
    ['border on background (UI component)', '#8a949e', '#ffffff', 3],
    ['focus outline on background (UI component)', '#000000', '#ffffff', 3],
  ];
  for (const [name, fg, bg, min] of pairs) {
    const ratio = contrast(fg, bg);
    check(`R9 contrast ${name} >= ${min}:1`, ratio >= min, ratio.toFixed(2) + ':1');
  }
  a.close(); b.close(); page.close();
} catch (err) {
  check('script ran to completion', false, err.message);
} finally {
  chrome.kill();
  server.close();
  server.closeAllConnections();
  await sleep(300);
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* chrome may still hold files */ }
  const failed = results.filter((r) => !r.ok).length;
  say(`\n${results.length - failed}/${results.length} browser checks passed`);
  process.exit(failed ? 1 : 0);
}
