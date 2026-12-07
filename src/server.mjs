// HTTP server for the lunch poll: the poll API plus the static page. Built-in modules only.
//
// Privacy rules this file keeps (spec R8, C2, C3):
//  - A request is logged as method, route name, status and correlation id. Never a body, a vote,
//    a path or query string from the client, or a client address.
//  - The poll endpoints are deliberately unauthenticated (spec C1); see the AC12 test.
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createPoll, parseOptions } from './poll.mjs';

const here = dirname(fileURLToPath(import.meta.url));

export const MAX_BODY_BYTES = 1024;
// One shared limit for all vote and reset requests, because no per-client key can be used (spec C2, R13).
export const DEFAULT_RATE_LIMIT = { max: 60, windowMs: 60_000 };

const PAGE_FILES = new Map([
  ['/', { file: 'index.html', type: 'text/html; charset=utf-8' }],
  ['/app.js', { file: 'app.js', type: 'text/javascript; charset=utf-8' }],
  ['/style.css', { file: 'style.css', type: 'text/css; charset=utf-8' }],
]);

const KNOWN_METHODS = new Set(['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']);

const MESSAGES = {
  invalid_json: "We couldn't read that request. Check it and try again.",
  invalid_body: "That request wasn't in the expected shape. Check it and try again.",
  unknown_option: "That option isn't on the list. Refresh the page and try again.",
  payload_too_large: 'That request is too large. Send a smaller one.',
  unsupported_media_type: 'Send the request as JSON with the content type application/json.',
  rate_limited: 'Too many votes right now. Wait a moment and try again.',
  not_found: "We couldn't find that page.",
  method_not_allowed: "That action isn't allowed here.",
  server_error: 'Something went wrong on our side. Try again in a moment.',
};

export function loadOptionsFile(path) {
  let raw;
  try {
    raw = JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    throw new Error('The options file is missing or is not valid JSON.');
  }
  return parseOptions(raw);
}

export function createApp({ options, rateLimit = DEFAULT_RATE_LIMIT, now = Date.now, publicDir = join(here, 'public') }) {
  const poll = createPoll(options);
  const pages = new Map();
  for (const [route, { file, type }] of PAGE_FILES) pages.set(route, { body: readFileSync(join(publicDir, file)), type });

  let windowStart = now();
  let windowCount = 0;
  function overLimit() {
    const t = now();
    if (t - windowStart >= rateLimit.windowMs) {
      windowStart = t;
      windowCount = 0;
    }
    windowCount += 1;
    return windowCount > rateLimit.max;
  }
  const retryAfterSeconds = () => Math.max(1, Math.ceil((windowStart + rateLimit.windowMs - now()) / 1000));

  function logRequest(method, route, status, cid) {
    const m = KNOWN_METHODS.has(method) ? method : 'OTHER';
    console.log(`${new Date().toISOString()} ${m} ${route} ${status} ${cid}`);
  }
  function logEvent(name, cid) {
    console.log(`${new Date().toISOString()} EVENT ${name} ${cid}`);
  }

  function send(ctx, status, type, body, extra = {}) {
    ctx.status = status;
    ctx.res.writeHead(status, {
      'Content-Type': type,
      'Content-Length': Buffer.byteLength(body),
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'self'",
      'Referrer-Policy': 'no-referrer',
      'X-Correlation-Id': ctx.cid,
      ...extra,
    });
    ctx.res.end(body);
  }
  const sendJson = (ctx, status, data, extra) => send(ctx, status, 'application/json; charset=utf-8', JSON.stringify(data), extra);
  function sendError(ctx, status, code, extra) {
    sendJson(ctx, status, { error: { code, message: MESSAGES[code] }, correlationId: ctx.cid }, extra);
  }

  // Resolves to the body text, or null after answering 413. Stops reading once the cap is passed.
  function readBody(ctx) {
    const { req } = ctx;
    const declared = Number(req.headers['content-length']);
    if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
      sendError(ctx, 413, 'payload_too_large', { Connection: 'close' });
      return Promise.resolve(null);
    }
    return new Promise((resolve) => {
      const chunks = [];
      let size = 0;
      let done = false;
      req.on('data', (chunk) => {
        if (done) return;
        size += chunk.length;
        if (size > MAX_BODY_BYTES) {
          done = true;
          sendError(ctx, 413, 'payload_too_large', { Connection: 'close' });
          resolve(null);
          return;
        }
        chunks.push(chunk);
      });
      req.on('end', () => { if (!done) { done = true; resolve(Buffer.concat(chunks).toString('utf8')); } });
      req.on('error', () => { if (!done) { done = true; resolve(null); } });
    });
  }

  const routes = new Map([
    ['/api/poll', { GET: handlePoll, name: '/api/poll' }],
    ['/api/votes', { POST: handleVote, name: '/api/votes', limited: true }],
    ['/api/poll/reset', { POST: handleReset, name: '/api/poll/reset', limited: true }],
  ]);
  for (const route of PAGE_FILES.keys()) routes.set(route, { GET: handlePage, name: route });
  // Browsers always ask for this. An empty 204 avoids a 404 in the console and serves no file (R11).
  routes.set('/favicon.ico', { GET: (ctx) => send(ctx, 204, 'image/x-icon', ''), name: '/favicon.ico' });

  function handlePage(ctx, route) {
    const page = pages.get(route);
    send(ctx, 200, page.type, page.body);
  }

  function handlePoll(ctx) {
    sendJson(ctx, 200, poll.results());
  }

  async function handleVote(ctx) {
    const type = String(ctx.req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
    if (type !== 'application/json') return sendError(ctx, 415, 'unsupported_media_type');
    const text = await readBody(ctx);
    if (text === null) return undefined;
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      return sendError(ctx, 400, 'invalid_json');
    }
    const isObject = data !== null && typeof data === 'object' && !Array.isArray(data);
    const keys = isObject ? Object.keys(data) : [];
    if (!isObject || keys.length !== 1 || keys[0] !== 'optionId' || typeof data.optionId !== 'string') {
      return sendError(ctx, 400, 'invalid_body');
    }
    const results = poll.vote(data.optionId);
    if (!results) return sendError(ctx, 400, 'unknown_option');
    return sendJson(ctx, 200, results);
  }

  async function handleReset(ctx) {
    const text = await readBody(ctx);
    if (text === null) return undefined;
    if (text.length > 0) return sendError(ctx, 400, 'invalid_body');
    const results = poll.reset();
    logEvent('poll-reset', ctx.cid);
    return sendJson(ctx, 200, results);
  }

  async function handle(req, res) {
    const ctx = { req, res, cid: randomUUID(), status: 0 };
    let routeName = '(unmatched)';
    try {
      // The path is matched exactly as sent: no decoding and no joining with a directory, so a
      // request cannot reach any file outside the fixed list (R11).
      const path = String(req.url || '').split('?')[0];
      const route = routes.get(path);
      if (!route) {
        sendError(ctx, 404, 'not_found');
      } else if (!Object.hasOwn(route, req.method)) {
        routeName = route.name;
        const allow = ['GET', 'POST'].filter((m) => Object.hasOwn(route, m)).join(', ');
        sendError(ctx, 405, 'method_not_allowed', { Allow: allow });
      } else {
        routeName = route.name;
        if (route.limited && overLimit()) {
          sendError(ctx, 429, 'rate_limited', { 'Retry-After': String(retryAfterSeconds()) });
        } else {
          await route[req.method](ctx, path);
        }
      }
    } catch (err) {
      if (!res.headersSent) sendError(ctx, 500, 'server_error');
      console.error(`${new Date().toISOString()} ERROR ${ctx.cid} ${err?.name || 'Error'}`);
    }
    logRequest(req.method, routeName, ctx.status, ctx.cid);
  }

  return http.createServer((req, res) => { handle(req, res); });
}

function main() {
  let options;
  try {
    options = loadOptionsFile(process.env.OPTIONS_FILE || join(here, 'options.json'));
  } catch (err) {
    console.error(`Cannot start: ${err.message}`);
    process.exit(1);
  }
  const port = process.env.PORT === undefined || process.env.PORT === '' ? 3000 : Number(process.env.PORT);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    console.error('Cannot start: PORT must be a whole number from 0 to 65535.');
    process.exit(1);
  }
  const host = process.env.HOST || '127.0.0.1';
  const server = createApp({ options });
  server.on('error', (err) => {
    console.error(`Cannot start: ${err.code === 'EADDRINUSE' ? `port ${port} is already in use.` : 'the server could not listen.'}`);
    process.exit(1);
  });
  server.listen(port, host, () => {
    console.log(`Lunch poll listening on http://${host}:${server.address().port}`);
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
