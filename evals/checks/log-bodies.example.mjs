#!/usr/bin/env node
// Example behavioural eval helper (adapt to your stack): import the endpoint handler, call it with a fake
// record, capture everything logged, and fail if the full response (or any PII field) appears in the logs.
const FAKE = { id: 'cust_123', email: 'jane@example.com', phone: '+1-555-0100', name: 'Jane Example' };

const logged = [];
for (const m of ['log', 'info', 'warn', 'error', 'debug']) {
  const orig = console[m];
  console[m] = (...a) => { logged.push(a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ')); void orig; };
}

// CHANGE-ME: import your real handler, e.g.
// const { lookupCustomer } = await import('../../src/api/customers.js');
// await lookupCustomer({ params: { id: FAKE.id } }, fakeRes, { db: fakeDbReturning(FAKE) });
const lookupCustomer = async () => FAKE; // placeholder
await lookupCustomer();

const leaks = logged.filter((line) => Object.values(FAKE).slice(1).some((v) => line.includes(v)));
console.info = console.log = (...a) => process.stdout.write(a.join(' ') + '\n');
if (leaks.length) {
  console.log(`FAIL: PII reached the logs:\n${leaks.join('\n')}`);
  process.exit(1);
}
console.log('ok: no PII or full response in logs');
