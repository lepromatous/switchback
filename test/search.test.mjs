// Everyday searches must find something sensible. The word lists live in site/find.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { search, tagsOf, GROUPS } from '../public/find.js';
const job = (title, cat, o = {}) => ({
  id: title,
  title,
  emp: 'Acme',
  town: 'Denver',
  loc: 'Denver',
  sum: '',
  cat,
  shifts: [],
  ...o,
});
const JOBS = [
  job('Machine Learning Engineer (II-III)', 'tech'),
  job('Computer Vision Engineer', 'tech'),
  job('Senior Platform Engineer, AI', 'tech'),
  job('Senior Data Scientist', 'tech'),
  job('Custodian I', 'cleaning', { shifts: ['night'], entry: true }),
  job('Housekeeping Room Attendant', 'cleaning'),
  job('In-Home Physician Full Time', 'physician'),
  job('Certified Nursing Assistant', 'nursing'),
  job('Personal Care Aide (Caregiver)', 'care'),
  job('Electrician I', 'trades'),
  job('Building Maintenance Technician - HVAC', 'trades'),
  job('Line Cook', 'food', { hours: 'part' }),
  job('Restaurant Server', 'food'),
  job('Guest Advocate (Cashier)', 'retail'),
  job('CDL Driver', 'driving'),
  job('Maintenance Supervisor', 'trades', { tags: ['welder'] }),
  job('Email Campaign Aide', 'office'),
  job('Registered Nurse', 'nursing', { emp: 'Denver Health', shifts: ['night'] }),
  job('Account Manager', 'office', { town: 'US-wide or remote', loc: 'Remote, US' }),
];
const ids = q => {
  const r = search(JOBS, q, { names: ['denver health', 'denver', 'acme'] });
  return {
    hit: r.list.sort((a, b) => b.s - a.s).map(x => x.j.title),
    close: r.close.map(x => x.j.title),
    fixed: r.fixed,
  };
};
test('"artificial intelligence" and "AI" mean the same thing, and "AI" inside other words does not count', () => {
  for (const q of [
    'artificial intelligence',
    'AI',
    'ai jobs',
    'Artificial Intelligence jobs in Denver',
    'machine learning',
    'inteligencia artificial',
  ]) {
    const { hit } = ids(q);
    assert.deepEqual(new Set(hit), new Set(JOBS.slice(0, 4).map(j => j.title)), q);
  }
});
test('plain words reach the titles employers use', () => {
  for (const [q, want] of [
    ['janitor', 'Custodian I'],
    ['limpieza', 'Custodian I'],
    ['doctor', 'In-Home Physician Full Time'],
    ['cna', 'Certified Nursing Assistant'],
    ['nurses aide', 'Certified Nursing Assistant'],
    ['home health aide', 'Personal Care Aide (Caregiver)'],
    ['waitress', 'Restaurant Server'],
    ['truck driver', 'CDL Driver'],
    ['cashier', 'Guest Advocate (Cashier)'],
    ['heating and cooling', 'Building Maintenance Technician - HVAC'],
  ])
    assert.ok(ids(q).hit.includes(want), q);
});
test('words combine, and shifts, hours and home work are understood', () => {
  assert.deepEqual(ids('denver health nurse').hit, ['Registered Nurse']);
  assert.deepEqual(ids('janitor nights').hit, ['Custodian I']);
  assert.deepEqual(ids('part time cook').hit, ['Line Cook']);
  assert.deepEqual(ids('work from home').hit, ['Account Manager']);
  assert.deepEqual(ids('no experience').hit, ['Custodian I']);
});
test('typos are fixed and said out loud', () => {
  const a = ids('artifical inteligence');
  assert.equal(a.fixed, 'artificial intelligence');
  assert.equal(a.hit.length, 4);
  assert.equal(ids('electrican').fixed, 'electrician');
  assert.equal(ids('janitor').fixed, null);
});
test('no such job: the nearest kind of work, not a bare zero; a posting that mentions it comes last', () => {
  const b = ids('bartender');
  assert.deepEqual(b.hit, []);
  assert.ok(b.close.includes('Restaurant Server'));
  assert.deepEqual(ids('welder').hit, ['Maintenance Supervisor']);
  assert.deepEqual(ids('zzzzqq'), { hit: [], close: [], fixed: null });
});
test('small print about how applications are sorted is not a skill', () => {
  assert.deepEqual(
    tagsOf(
      'Sweep floors.\nWe may use AI tools in the hiring process. AI does not decide.\nApplicants may ask how AI is used.',
    ),
    [],
  );
  assert.ok(tagsOf('Build AI agents.\nDeploy machine learning models in Python.').includes('ai'));
  assert.ok(tagsOf('Forklift certification is a plus').includes('forklift'));
});
test('every kind named in the word lists exists', () => {
  const K = new Set([
    'cleaning',
    'food',
    'warehouse',
    'driving',
    'trades',
    'retail',
    'care',
    'nursing',
    'physician',
    'childcare',
    'social',
    'safety',
    'parks',
    'office',
    'money',
    'legal',
    'tech',
    'science',
    'engineering',
    'other',
  ]);
  for (const g of Object.values(GROUPS)) {
    assert.ok(g.say.length, g.id);
    for (const k of [...g.same, ...g.close]) assert.ok(K.has(k), `${g.id}: ${k}`);
  }
});
