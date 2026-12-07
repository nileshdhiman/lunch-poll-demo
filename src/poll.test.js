import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPoll, parseOptions } from './poll.mjs';

const labels = ['Option 1', 'Option 2', 'Option 3'];

test('new poll starts at zero', () => {
  const poll = createPoll(labels);
  const r = poll.results();
  assert.equal(r.total, 0);
  assert.deepEqual(r.options.map((o) => o.votes), [0, 0, 0]);
  assert.deepEqual(r.options.map((o) => o.id), ['opt-1', 'opt-2', 'opt-3']);
  assert.deepEqual(r.options.map((o) => o.label), labels);
});

test('vote increments exactly one option', () => {
  const poll = createPoll(labels);
  const r = poll.vote('opt-2');
  assert.deepEqual(r.options.map((o) => o.votes), [0, 1, 0]);
  assert.equal(r.total, 1);
});

test('repeat votes all count', () => {
  const poll = createPoll(labels);
  poll.vote('opt-1');
  poll.vote('opt-1');
  const r = poll.vote('opt-3');
  assert.deepEqual(r.options.map((o) => o.votes), [2, 0, 1]);
  assert.equal(r.total, 3);
});

test('vote for an unknown option changes nothing and returns null', () => {
  const poll = createPoll(labels);
  for (const bad of ['opt-9', '', '__proto__', 'constructor', 'toString', 7, null, undefined, {}, ['opt-1']]) {
    assert.equal(poll.vote(bad), null, `should reject ${String(bad)}`);
  }
  assert.equal(poll.results().total, 0);
});

test('reset zeroes counts', () => {
  const poll = createPoll(labels);
  poll.vote('opt-1');
  poll.vote('opt-2');
  const r = poll.reset();
  assert.equal(r.total, 0);
  assert.deepEqual(r.options.map((o) => o.votes), [0, 0, 0]);
});

test('results are a copy, so callers cannot change poll state', () => {
  const poll = createPoll(labels);
  const r = poll.results();
  r.options[0].votes = 99;
  assert.equal(poll.results().options[0].votes, 0);
});

test('parseOptions accepts a valid file and trims labels', () => {
  assert.deepEqual(parseOptions({ options: [' Thai Palace ', 'Pizza'] }), ['Thai Palace', 'Pizza']);
});

test('parseOptions rejects bad input', () => {
  const tooLong = 'x'.repeat(61);
  const bad = [
    undefined,
    null,
    'text',
    [],
    {},
    { options: 'a,b' },
    { options: [] },
    { options: ['only one'] },
    { options: Array.from({ length: 11 }, (_, i) => `Place ${i}`) },
    { options: ['A', ''] },
    { options: ['A', '   '] },
    { options: ['A', 5] },
    { options: ['A', tooLong] },
    { options: ['Same', 'same'] },
  ];
  for (const raw of bad) {
    assert.throws(() => parseOptions(raw), Error, `should reject ${JSON.stringify(raw)}`);
  }
});
