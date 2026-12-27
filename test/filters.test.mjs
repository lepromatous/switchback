import test from 'node:test';
import assert from 'node:assert/strict';
import { narrow, order, inUse } from '../public/filters.js';
import { HOME } from '../public/places.js';

const TODAY = '2026-12-25';
const job = (id, more = {}) => ({
  id,
  title: id,
  emp: 'Acme',
  cat: 'nursing',
  town: 'Denver',
  loc: 'Denver',
  shifts: [],
  hours: null,
  edu: null,
  entry: false,
  pay: null,
  posted: null,
  closes: null,
  field: null,
  ...more,
});
const hour = (min, max = min) => ({ min, max, per: 'hour' });
const JOBS = [
  job('a', { pay: hour(20), hours: 'full', shifts: ['night'], posted: '2026-12-24', edu: 'hs' }),
  job('b', {
    pay: { min: 104000, max: 120000, per: 'year' },
    hours: 'part',
    posted: '2026-12-01',
    edu: 'bach',
    emp: 'Beta',
    town: 'Aurora',
  }),
  job('c', { hours: 'oncall', closes: '2026-12-28', entry: true, edu: 'none', town: 'Longmont' }),
  job('d', { pay: hour(30), town: HOME, via: 'A board', shifts: ['weekend'], closes: '2027-02-01' }),
];
const ids = (filters, jobs = JOBS) =>
  narrow(jobs, filters, TODAY)
    .list.map(j => j.id)
    .join('');

test('each filter keeps the right jobs, and leaves out jobs that don’t say', () => {
  const cases = [
    [{}, 'abcd'],
    [{ pay: '25' }, 'bd'],
    [{ hours: 'part' }, 'bc'],
    [{ shift: 'eve' }, 'a'],
    [{ shift: 'weekend' }, 'd'],
    [{ school: 'none' }, 'c'],
    [{ school: 'hs' }, 'ac'],
    [{ posted: '3' }, 'a'],
    [{ noexp: true }, 'c'],
    [{ soon: true }, 'c'],
    [{ emp: 'Beta' }, 'b'],
    [{ where: 'home' }, 'd'],
    [{ where: 'near' }, 'abc'],
    [{ town: 'Denver', dist: '10' }, 'abd'],
    [{ dist: '10' }, 'abcd'],
    [{ pay: '25', where: 'near' }, 'b'],
  ];
  for (const [filters, expected] of cases) assert.equal(ids(filters), expected, JSON.stringify(filters));
});

test('the number beside a choice is the number you get when you choose it', () => {
  for (const filters of [{}, { hours: 'part' }, { pay: '25', where: 'near' }, { emp: 'Acme', school: 'hs' }]) {
    const { count, employers } = narrow(JOBS, filters, TODAY);
    for (const [name, values] of Object.entries({
      pay: ['20', '30'],
      hours: ['full', 'part'],
      shift: ['day', 'eve'],
      school: ['none', 'bach'],
      posted: ['1', '30'],
      kind: ['nursing', 'legal'],
      where: ['near', 'home', ''],
      noexp: [true],
      soon: [true],
    }))
      for (const v of values)
        assert.equal(count(name, v), ids({ ...filters, [name]: v }).length, `${JSON.stringify(filters)} ${name}=${v}`);
    for (const [emp, n] of employers()) assert.equal(n, ids({ ...filters, emp }).length);
  }
});

test('sorting: jobs that don’t say come last', () => {
  const sorted = (sort, more) =>
    [...JOBS]
      .sort(order(sort, more))
      .map(j => j.id)
      .join('');
  assert.equal(sorted('pay'), 'bdac');
  assert.equal(sorted('new').slice(0, 2), 'ab');
  assert.equal(sorted('close').slice(0, 2), 'cd');
  assert.equal(sorted('near', { town: 'Aurora' }), 'bacd');
  assert.equal(sorted('best', { score: j => ({ c: 3, d: 2 })[j.id] ?? 0 }).slice(0, 2), 'cd');
});

test('filters in use', () => {
  assert.deepEqual(inUse({ q: 'x', where: 'home', town: 'Denver', sort: 'pay', open: true, pay: '20', soon: true }), [
    'pay',
    'soon',
  ]);
});
test('equally good results take turns by employer, dated or not', async () => {
  const { arrange, dateJobs } = await import('../public/filters.js');
  const jobs = [
    ...[1, 2, 3].map(n => ({ id: 'a' + n, emp: 'A', src: 'a', posted: '2026-12-2' + n, first: '2026-12-24' })),
    ...[1, 2].map(n => ({ id: 'h' + n, emp: 'H', src: 'h', posted: null, first: '2026-12-26' })),
    { id: 'h3', emp: 'H', src: 'h', posted: null, first: '2026-12-28' },
    { id: 'z', emp: 'Z', src: 'z', posted: '2026-12-01', first: '2026-12-24' },
  ];
  dateJobs(jobs);
  const ids = (sort, more) => arrange(jobs, sort, more).map(j => j.id);
  assert.deepEqual(ids('new').slice(0, 4), ['h3', 'a3', 'a2', 'a1'], 'a new arrival counts as new; the first batch doesn’t');
  assert.deepEqual(
    ids('mix')
      .slice(0, 3)
      .map(x => x[0]),
    ['h', 'a', 'z'],
  );
  assert.equal(ids('best', { score: j => (j.id === 'z' ? 9 : 1) })[0], 'z', 'a better match still comes first');
});
