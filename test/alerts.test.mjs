import test from 'node:test';
import a from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { keep } from '../server/alerts.js';

/** Cloudflare's database, as far as this needs it. */
const database = () => {
  const real = new DatabaseSync(':memory:');
  const prepare = sql => ({ sql, given: [], bind: (...given) => ({ sql, given }) });
  const batch = async list => list.forEach(({ sql, given }) => real.prepare(sql).run(...given));
  return { prepare, batch, all: () => real.prepare('SELECT * FROM alerts ORDER BY made').all() };
};
const email = (more = {}) => ({
  from: 'jobs@hospital.org',
  headers: new Headers({ subject: 'New jobs' }),
  raw: new Response('Subject: New jobs\n\nNurse').body,
  rawSize: 30,
  setReject(why) {
    this.refused = why;
  },
  forward: () => a.fail('an alert must never be forwarded'),
  ...more,
});

test('an alert is kept, not forwarded, and old ones are cleared', async () => {
  const db = database();
  await keep(email(), db, 1000);
  a.equal(db.all()[0].subject, 'New jobs');
  a.match(db.all()[0].raw, /Nurse/);
  await keep(email(), db, 1000 + 31 * 864e5);
  a.equal(db.all().length, 1);
});
test('no more than 200 are kept', async () => {
  const db = database();
  for (let i = 0; i < 205; i++) await keep(email(), db, 1000 + i);
  a.equal(db.all().length, 200);
  a.equal(db.all()[0].made, 1005);
});
test('a huge email is refused', async () => {
  const db = database();
  const big = email({ rawSize: 5e6 });
  await keep(big, db);
  a.match(big.refused, /too large/);
});
