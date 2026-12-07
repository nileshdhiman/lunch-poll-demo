import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp, loadOptionsFile } from './server.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const serverFile = join(here, 'server.mjs');
const labels = ['Option 1', 'Option 2', 'Option 3'];

async function start(opts = {}) {
  const server = createApp({ options: labels, ...opts });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    base,
    close: () => new Promise((resolve) => { server.close(resolve); server.closeAllConnections(); }),
  };
}

async function withServer(opts, fn) {
  const s = await start(opts);
  try { return await fn(s.base); } finally { await s.close(); }
}

const post = (base, path, body, headers = { 'content-type': 'application/json' }) =>
  fetch(base + path, { method: 'POST', headers, body });
const vote = (base, optionId) => post(base, '/api/votes', JSON.stringify({ optionId }));
const poll = async (base) => (await fetch(base + '/api/poll')).json();

// fetch() normalises paths such as /../x, so use http.request to send the path exactly as written.
function raw(base, path, method = 'GET') {
  return new Promise((resolve, reject) => {
    const u = new URL(base);
    const req = http.request({ host: u.hostname, port: u.port, path, method }, (res) => {
      let body = '';
      res.on('data', (d) => { body += d; });
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on('error', reject);
    req.end();
  });
}

async function captureOutput(fn) {
  const lines = [];
  const orig = { log: console.log, error: console.error, warn: console.warn, info: console.info };
  for (const k of Object.keys(orig)) console[k] = (...a) => lines.push(a.join(' '));
  try { await fn(); } finally { Object.assign(console, orig); }
  return lines.join('\n');
}

function assertErrorShape(body, label = '') {
  assert.equal(typeof body.error?.code, 'string', `${label} error.code`);
  assert.equal(typeof body.error?.message, 'string', `${label} error.message`);
  assert.equal(typeof body.correlationId, 'string', `${label} correlationId`);
}

// R1
test('GET / serves the page', async () => {
  await withServer({}, async (base) => {
    const res = await fetch(base + '/');
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /^text\/html/);
    assert.match(await res.text(), /<html/i);
    for (const asset of ['/app.js', '/style.css']) {
      assert.equal((await fetch(base + asset)).status, 200, asset);
    }
  });
});

// R10, R16
test('the page has the reset confirmation copy, the three states and a visible way to retry', async () => {
  await withServer({}, async (base) => {
    const html = await (await fetch(base + '/')).text();
    assert.match(html, /<button[^>]*>Reset poll<\/button>/);
    assert.match(html, /<dialog[^>]*id="reset-dialog"/);
    assert.match(html, /Reset all votes\?/);
    assert.match(html, /This clears every count and can't be undone\./);
    assert.match(html, /<button[^>]*value="confirm"[^>]*>Reset votes<\/button>/);
    assert.match(html, /<button[^>]*value="cancel"[^>]*>Keep votes<\/button>/);
    assert.match(html, /Loading the options/);
    assert.match(html, /No lunch options yet/);
    assert.match(html, /We couldn't reach the poll/);
    assert.match(html, /<button[^>]*>Try again<\/button>/);
  });
});

// R4
test('GET /api/poll returns options, counts and total', async () => {
  await withServer({}, async (base) => {
    const res = await fetch(base + '/api/poll');
    assert.equal(res.status, 200);
    assert.match(res.headers.get('content-type'), /^application\/json/);
    assert.deepEqual(await res.json(), {
      options: labels.map((label, i) => ({ id: `opt-${i + 1}`, label, votes: 0 })),
      total: 0,
    });
  });
});

// R2
test('POST /api/votes returns updated results', async () => {
  await withServer({}, async (base) => {
    const res = await vote(base, 'opt-2');
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(body.options.map((o) => o.votes), [0, 1, 0]);
    assert.equal(body.total, 1);
    assert.deepEqual(await poll(base), body);
  });
});

test('repeat votes all count', async () => {
  await withServer({}, async (base) => {
    for (let i = 0; i < 3; i += 1) assert.equal((await vote(base, 'opt-1')).status, 200);
    const body = await poll(base);
    assert.equal(body.options[0].votes, 3);
    assert.equal(body.total, 3);
  });
});

// R5, R6
test('invalid votes are rejected with JSON errors and change no counts', async () => {
  await withServer({}, async (base) => {
    const json = { 'content-type': 'application/json' };
    const cases = [
      ['unknown option', JSON.stringify({ optionId: 'opt-99' }), json, 400],
      ['prototype key', JSON.stringify({ optionId: '__proto__' }), json, 400],
      ['extra field', JSON.stringify({ optionId: 'opt-1', extra: 1 }), json, 400],
      ['missing optionId', JSON.stringify({}), json, 400],
      ['optionId not text', JSON.stringify({ optionId: 1 }), json, 400],
      ['array body', JSON.stringify(['opt-1']), json, 400],
      ['null body', 'null', json, 400],
      ['bad JSON', '{"optionId":', json, 400],
      ['empty body', '', json, 400],
      ['wrong content type', JSON.stringify({ optionId: 'opt-1' }), { 'content-type': 'text/plain' }, 415],
      ['no content type', JSON.stringify({ optionId: 'opt-1' }), {}, 415],
      ['over 1 KiB', JSON.stringify({ optionId: 'x'.repeat(2000) }), json, 413],
    ];
    for (const [name, body, headers, status] of cases) {
      const res = await post(base, '/api/votes', body, headers);
      assert.equal(res.status, status, name);
      assert.match(res.headers.get('content-type'), /^application\/json/, name);
      assertErrorShape(await res.json(), name);
    }
    assert.equal((await poll(base)).total, 0);
  });
});

test('a chunked body that grows past 1 KiB is rejected with 413', async () => {
  await withServer({}, async (base) => {
    const u = new URL(base);
    const status = await new Promise((resolve, reject) => {
      const req = http.request(
        { host: u.hostname, port: u.port, path: '/api/votes', method: 'POST', headers: { 'content-type': 'application/json' } },
        (res) => { res.resume(); res.on('end', () => resolve(res.statusCode)); },
      );
      req.on('error', reject);
      req.write('{"optionId":"');
      req.write('x'.repeat(3000));
      req.end('"}');
    });
    assert.equal(status, 413);
    assert.equal((await poll(base)).total, 0);
  });
});

// R5
test('unknown routes return 404 and wrong methods return 405, as JSON, with no CORS headers', async () => {
  await withServer({}, async (base) => {
    const cases = [
      ['GET', '/nope', 404],
      ['GET', '/api', 404],
      ['GET', '/api/votes', 405],
      ['PUT', '/api/votes', 405],
      ['DELETE', '/api/votes', 405],
      ['OPTIONS', '/api/votes', 405],
      ['POST', '/api/poll', 405],
      ['GET', '/api/poll/reset', 405],
      ['POST', '/', 405],
      ['POST', '/app.js', 405],
    ];
    for (const [method, path, status] of cases) {
      const res = await fetch(base + path, { method });
      assert.equal(res.status, status, `${method} ${path}`);
      assertErrorShape(await res.json(), `${method} ${path}`);
      assert.equal(res.headers.get('access-control-allow-origin'), null, `${method} ${path} CORS`);
    }
    const ok = await fetch(base + '/api/poll');
    assert.equal(ok.headers.get('access-control-allow-origin'), null);
  });
});

// R6
test('errors are JSON with a correlation id and no stack, path or internals', async () => {
  await withServer({}, async (base) => {
    const responses = [
      await fetch(base + '/nope'),
      await post(base, '/api/votes', '{"optionId":'),
      await post(base, '/api/votes', JSON.stringify({ optionId: 'x' }), { 'content-type': 'text/plain' }),
    ];
    for (const res of responses) {
      const text = await res.text();
      assertErrorShape(JSON.parse(text));
      assert.ok(res.headers.get('x-correlation-id'));
      assert.doesNotMatch(text, /\bat\s+\S+\s*\(|node_modules|node:internal|\.mjs|\.js:\d|SyntaxError|Unexpected token|[A-Z]:\\|\/Users\//);
    }
  });
});

// R14
test('there is no route to add, edit or remove an option', async () => {
  await withServer({}, async (base) => {
    for (const path of ['/api/options', '/api/poll/options', '/api/options/opt-1']) {
      for (const method of ['POST', 'PUT', 'PATCH', 'DELETE']) {
        const res = await fetch(base + path, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ label: 'Hacked' }) });
        assert.ok([404, 405].includes(res.status), `${method} ${path} -> ${res.status}`);
      }
    }
    assert.deepEqual((await poll(base)).options.map((o) => o.label), labels);
  });
});

// R11
test('static files come from a fixed allow-list', async () => {
  await withServer({}, async (base) => {
    for (const path of [
      '/../CLAUDE.md', '/../../CLAUDE.md', '/%2e%2e/CLAUDE.md', '/..%2fCLAUDE.md', '/src/server.mjs', '/server.mjs',
      '/options.json', '/poll.mjs', '/public/app.js', '/public/index.html', '/index.html', '/app.js/', '//app.js',
      '/app.js%00.css', '/.git/config',
    ]) {
      const res = await raw(base, path);
      assert.equal(res.status, 404, path);
      assert.doesNotMatch(res.body, /Lunch Poll|import \{|"options"/, path);
    }
  });
});

// R11 (plan departure): browsers always ask for /favicon.ico. Answer with an empty 204 so there is no 404 in the
// console. This serves no file, so the fixed allow-list still holds.
test('GET /favicon.ico answers 204 with no body, and other methods get 405', async () => {
  await withServer({}, async (base) => {
    const res = await fetch(base + '/favicon.ico');
    assert.equal(res.status, 204);
    assert.equal(await res.text(), '');
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal((await fetch(base + '/favicon.ico', { method: 'POST' })).status, 405);
  });
});

// R12
test('security headers are on every response', async () => {
  await withServer({ rateLimit: { max: 1, windowMs: 60_000 } }, async (base) => {
    const responses = [
      await fetch(base + '/'),
      await fetch(base + '/app.js'),
      await fetch(base + '/style.css'),
      await fetch(base + '/api/poll'),
      await vote(base, 'opt-1'),
      await vote(base, 'opt-1'), // 429
      await fetch(base + '/nope'),
      await fetch(base + '/api/votes'),
      await post(base, '/api/votes', 'x', { 'content-type': 'text/plain' }),
    ];
    assert.ok(responses.some((r) => r.status === 429), 'the set includes a 429');
    for (const res of responses) {
      assert.equal(res.headers.get('x-content-type-options'), 'nosniff', String(res.status));
      assert.equal(res.headers.get('content-security-policy'), "default-src 'self'", String(res.status));
      assert.ok(res.headers.get('content-type'), String(res.status));
    }
  });
});

test('the page has no inline script, inline style or inline event handlers', async () => {
  await withServer({}, async (base) => {
    const html = await (await fetch(base + '/')).text();
    assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/i, 'inline <script>');
    assert.doesNotMatch(html, /<style[\s>]/i, '<style> element');
    assert.doesNotMatch(html, /\sstyle\s*=/i, 'style attribute');
    assert.doesNotMatch(html, /\son[a-z]+\s*=/i, 'inline event handler');
    assert.match(html, /<script[^>]*\bsrc="\/app\.js"/i);
    assert.match(html, /<link[^>]*href="\/style\.css"/i);
  });
});

// R13
test('429 after the rate limit, with a JSON error and no change to counts', async () => {
  await withServer({ rateLimit: { max: 3, windowMs: 60_000 } }, async (base) => {
    assert.equal((await vote(base, 'opt-1')).status, 200);
    assert.equal((await vote(base, 'opt-1')).status, 200);
    assert.equal((await post(base, '/api/poll/reset', '')).status, 200); // reset counts toward the limit
    const limited = await vote(base, 'opt-1');
    assert.equal(limited.status, 429);
    assertErrorShape(await limited.json());
    assert.ok(limited.headers.get('retry-after'));
    const reset = await post(base, '/api/poll/reset', '');
    assert.equal(reset.status, 429);
    // Reads are not limited and show the state from before the limit was hit.
    for (let i = 0; i < 5; i += 1) assert.equal((await fetch(base + '/api/poll')).status, 200);
    assert.equal((await poll(base)).total, 0);
  });
});

test('the rate limit window expires', async () => {
  let now = 1_000_000;
  await withServer({ rateLimit: { max: 1, windowMs: 1000 }, now: () => now }, async (base) => {
    assert.equal((await vote(base, 'opt-1')).status, 200);
    assert.equal((await vote(base, 'opt-1')).status, 429);
    now += 1001;
    assert.equal((await vote(base, 'opt-1')).status, 200);
  });
});

// R8
test('a vote is not logged: no option, no address, only method, route, status and correlation id', async () => {
  await withServer({}, async (base) => {
    const output = await captureOutput(async () => {
      await vote(base, 'opt-2');
      await post(base, '/api/votes', JSON.stringify({ optionId: 'opt-9' }));
      await fetch(base + '/some/path?email=a@b.c&token=secret');
    });
    assert.match(output, /POST \/api\/votes 200 \S+/);
    assert.match(output, /POST \/api\/votes 400 \S+/);
    assert.doesNotMatch(output, /Option|opt-\d|127\.0\.0\.1|::1|localhost|a@b\.c|secret|some\/path/);
  });
});

// R15
test('reset works with no credentials, zeroes counts and logs the event without a voter', async () => {
  await withServer({}, async (base) => {
    await vote(base, 'opt-1');
    await vote(base, 'opt-3');
    let res;
    const output = await captureOutput(async () => { res = await post(base, '/api/poll/reset', '', {}); });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.total, 0);
    assert.deepEqual(body.options.map((o) => o.votes), [0, 0, 0]);
    assert.match(output, /poll-reset/);
    assert.doesNotMatch(output, /Option|opt-\d|127\.0\.0\.1|::1/);
    assert.deepEqual(await poll(base), body);
  });
});

test('reset rejects a request body and the wrong method', async () => {
  await withServer({}, async (base) => {
    await vote(base, 'opt-1');
    const withBody = await post(base, '/api/poll/reset', JSON.stringify({ hello: 1 }));
    assert.equal(withBody.status, 400);
    assertErrorShape(await withBody.json());
    const tooBig = await post(base, '/api/poll/reset', 'x'.repeat(2000));
    assert.equal(tooBig.status, 413);
    assert.equal((await fetch(base + '/api/poll/reset')).status, 405);
    assert.equal((await poll(base)).total, 1);
  });
});

// R7
test('voting and resetting write nothing to disk', async () => {
  const snapshot = (dir) => readdirSync(dir, { recursive: true }).map(String).sort();
  const repoRoot = join(here, '..');
  const dirs = [here, repoRoot, tmpdir()].filter((d, i, a) => a.indexOf(d) === i);
  const ignore = (name) => /(^|[\\/])(\.git|node_modules)([\\/]|$)/.test(name);
  const before = dirs.map((d) => snapshot(d).filter((n) => !ignore(n)).length);
  await withServer({}, async (base) => {
    await vote(base, 'opt-1');
    await post(base, '/api/poll/reset', '');
    await vote(base, 'opt-2');
  });
  const after = dirs.map((d) => snapshot(d).filter((n) => !ignore(n)).length);
  assert.deepEqual(after.slice(0, 2), before.slice(0, 2));
});

// C1, AC12
test('the poll endpoints are intentionally unauthenticated', async () => {
  await withServer({}, async (base) => {
    assert.equal((await fetch(base + '/api/poll')).status, 200);
    assert.equal((await vote(base, 'opt-1')).status, 200);
    assert.equal((await post(base, '/api/poll/reset', '')).status, 200);
  });
});

// R14: options file loading
test('loadOptionsFile reads a valid file and rejects missing or invalid files', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lunch-poll-'));
  try {
    const good = join(dir, 'good.json');
    writeFileSync(good, JSON.stringify({ options: ['A place', 'B place'] }));
    assert.deepEqual(loadOptionsFile(good), ['A place', 'B place']);
    assert.throws(() => loadOptionsFile(join(dir, 'missing.json')), /options file/i);
    const notJson = join(dir, 'broken.json');
    writeFileSync(notJson, '{ nope');
    assert.throws(() => loadOptionsFile(notJson), /options file/i);
    const wrong = join(dir, 'wrong.json');
    writeFileSync(wrong, JSON.stringify({ options: ['only one'] }));
    assert.throws(() => loadOptionsFile(wrong), /between/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

function run(env) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [serverFile], { env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    child.stdout.on('data', (d) => { out += d; });
    child.stderr.on('data', (d) => { err += d; });
    child.on('close', (code) => resolve({ code, out, err }));
    child.stop = () => child.kill();
    run.last = child;
    setTimeout(() => child.kill(), 4000).unref();
  });
}

test('the server refuses to start with a broken options file, with a clear message and no stack trace', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'lunch-poll-'));
  try {
    const bad = join(dir, 'bad.json');
    writeFileSync(bad, JSON.stringify({ options: ['only one'] }));
    const { code, err, out } = await run({ OPTIONS_FILE: bad, PORT: '0' });
    assert.notEqual(code, 0);
    assert.match(err, /Cannot start/);
    assert.doesNotMatch(err + out, /\bat\s+\S+\s*\(|node:internal/);
    assert.doesNotMatch(out, /listening/i);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('by default the server listens on 127.0.0.1 only', async () => {
  const child = spawn(process.execPath, [serverFile], { env: { ...process.env, PORT: '0', HOST: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    const line = await new Promise((resolve, reject) => {
      let out = '';
      const timer = setTimeout(() => reject(new Error('no listening line: ' + out)), 4000);
      child.stdout.on('data', (d) => {
        out += d;
        const m = out.match(/listening on (http:\/\/\S+)/i);
        if (m) { clearTimeout(timer); resolve(m[1]); }
      });
      child.on('close', () => reject(new Error('server exited: ' + out)));
    });
    assert.match(line, /^http:\/\/127\.0\.0\.1:\d+$/);
    const res = await fetch(line + '/api/poll');
    assert.equal(res.status, 200);
    assert.equal((await res.json()).options.length, 4);
  } finally {
    child.kill();
  }
});
