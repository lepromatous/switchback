import test from 'node:test';
import a from 'node:assert/strict';
import { calm, split, lastDay, open, oracle } from '../collector/sources/oracle.mjs';
import { kind } from '../collector/rules.mjs';
const T = '2026-12-25';
const E = {
  id: 'or-x',
  name: 'Denver Public Schools',
  host: 'x.example',
  site: 'CX_1',
  page: 'https://jobs.example/en/sites/CX_1',
  schools: true,
};
const row = o => ({
  Id: '84866',
  Title: 'CUSTODIAN',
  PostedDate: '2026-12-21',
  PrimaryLocation: 'Denver, CO, United States',
  Department: 'FM - Facility Operations',
  ShortDescriptionStr: 'Cleans the building.',
  secondaryLocations: [],
  ...o,
});
const page = {
  ExternalDescriptionStr:
    '<div>** Applications will be received until <strong>December 28, 2026</strong>. If the position is not filled by then, we may consider applications submitted after the deadline.</div><ul><li><strong>Competitive starting hourly rate of $22.007 per hour.&nbsp;</strong></li><li>Be at least 18 years of age.</li></ul>',
  workLocation: [{ LocationName: 'Hamilton Middle School' }],
  requisitionFlexFields: [
    { Prompt: 'Schedule', Value: 'Full Time Year Round' },
    { Prompt: 'Work Schedule Name', Value: '2pm-10:30pm' },
  ],
};
const site =
  (rows, asked = []) =>
  async u => {
    asked.push(u);
    return u.includes('Details')
      ? { items: [page] }
      : { items: [{ TotalJobsCount: rows.length, requisitionList: u.includes('offset=0,') ? rows : [] }] };
  };
test('titles read like titles', () => {
  a.equal(
    calm('PARAPROFESSIONAL, 1:1 ELEMENTARY SPECIAL EDUCATION'),
    'Paraprofessional, 1:1 Elementary Special Education',
  );
  a.equal(calm('OFFICE SUPPORT III'), 'Office Support III');
  a.equal(calm('Office Support'), 'Office Support');
  a.deepEqual(split('26-27 Iowa CDC: Paraeducator, Preschool .5'), {
    title: 'Paraeducator, Preschool .5',
    where: 'Iowa CDC',
  });
});
test('a posting becomes a job with pay, place, hours and an honest last day', async () => {
  const [j] = await oracle(E, [], T, { get: site([row()]) });
  a.equal(j.title, 'Custodian');
  a.equal(j.cat, 'cleaning');
  a.equal(j.loc, 'Hamilton Middle School');
  a.equal(j.town, 'Denver');
  a.equal(j.closes, '2026-12-28');
  a.equal(Math.floor(j.pay.min), 22);
  a.equal(j.pay.per, 'hour');
  a.equal(j.hours, 'full');
  a.ok(j.shifts.includes('evening'));
  a.equal(j.url, 'https://jobs.example/en/sites/CX_1/job/84866');
  a.ok(j.full);
  const later = open(j, '2026-12-29');
  a.equal(later.closes, null);
  a.equal(later.open, true);
});
test('details are read once, other states and filled jobs are left out', async () => {
  const [j] = await oracle(E, [], T, { get: site([row()]) });
  const asked = [];
  const again = await oracle(E, [j], T, {
    get: site(
      [
        row(),
        row({ Id: '2', PrimaryLocation: 'Dover, DE, United States' }),
        row({ Id: '3', Title: 'Coordinator (Qualified Candidate Under Consideration)' }),
      ],
      asked,
    ),
  });
  a.equal(again.length, 1);
  a.equal(asked.length, 1);
});
test('when a site says slow down, jobs are still listed', async () => {
  let n = 0;
  const L = await oracle(E, [], T, {
    get: async u => {
      if (u.includes('Details')) {
        n++;
        throw Object.assign(new Error('429'), { later: true });
      }
      return site([row(), row({ Id: '9' })])(u);
    },
  });
  a.equal(L.length, 2);
  a.equal(n, 1);
  a.equal(L[0].full, false);
});
test('school jobs land under the right kind of work', () => {
  for (const [t, k] of [
    ['Paraprofessional, 1:1 Elementary Special Education', 'childcare'],
    ['Teacher, Elementary, 4th Grade', 'childcare'],
    ['Paraeducator, Preschool', 'childcare'],
    ['Bus Driver, Non CDL', 'driving'],
    ['Custodian', 'cleaning'],
    ['Office Support III', 'office'],
    ['Girls Volleyball, Head Coach, High School', 'parks'],
    ['HVAC Technician', 'trades'],
    ['Principal, Elementary', 'childcare'],
    ['School Nurse', 'nursing'],
    ['Carpenter Journeyman', 'trades'],
    ['Laborer Journeyman', 'trades'],
    ['Resident Care Associate', 'care'],
    ['Server', 'food'],
    ['Dean of Culture', 'childcare'],
    ['Crew Lead II, Floater (SE)', 'cleaning'],
    ['Technician L2, Preventive Maintenance', 'trades'],
    ['Special Education Para - Pooled', 'childcare'],
    ['School Crossing Guard', 'safety'],
    ['Registered Behavior Technician', 'social'],
    ['Technician, Vehicle Maintenance', 'trades'],
    ['Curriculum Specialist, Literacy', 'childcare'],
  ])
    a.equal(kind(t), k, t);
});
test('lastDay', () => {
  a.equal(lastDay('Applications will be received until 3/30'), null);
  a.equal(lastDay('Applications for this position must be submitted by May 27, 2026'), null);
});
test('a run that is out of time never wipes what we had', async () => {
  const [j] = await oracle(E, [], T, { get: site([row()], []) });
  await a.rejects(oracle(E, [j], T, { stop: Date.now() - 1, get: site([row()], []) }), /no time/);
  let k = 0;
  const stop = { valueOf: () => (k++ < 2 ? Infinity : 0) };
  const many = Array.from({ length: 150 }, (_, i) => row({ Id: String(i + 10) }));
  const L = await oracle(E, [j], T, {
    stop,
    get: async u => {
      const d = site(many.slice(0, 100), [])(u);
      const x = await d;
      if (x.items?.[0]?.requisitionList) x.items[0].TotalJobsCount = 150;
      return x;
    },
  });
  a.ok(L.some(x => x.id === j.id));
});
test('grades and team names read naturally', () => {
  a.equal(calm('Teacher, 6Th - 8Th Grade'), 'Teacher, 6th - 8th Grade');
  a.equal(calm('Jv, Girls Volleyball'), 'JV, Girls Volleyball');
  a.equal(calm('REGISTERED BEHAVIOR TECHNICIAN (Central Pool)'), 'Registered Behavior Technician (Central Pool)');
});
