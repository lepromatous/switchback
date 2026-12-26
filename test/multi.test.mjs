import test from 'node:test';
import assert from 'node:assert/strict';
import { workday } from '../collector/sources/workday.mjs';
import { metro } from '../public/places.js';
import { turn } from '../collector/workday-run.mjs';
const root = 'https://x.wd1.myworkdayjobs.com';
const at = p => `${root}/Jobs/job/${p}`;
const posts = {
  'Denver-CO/A_R1': ['A', 'Denver, CO'],
  'San-Francisco-California/B_R2': ['B', 'San Francisco, California', ['Denver Office', 'Austin Office']],
  'Austin-Texas/C_R3': ['C', 'Austin, Texas'],
  'Pune-India/D_R4': ['D', 'Pune, India'],
};
const site = () => {
  const seen = [];
  return {
    seen,
    fetchText: async u => {
      if (u.endsWith('robots.txt'))
        return `Sitemap: ${root}/Jobs/siteMap.xml\nUser-agent: *\nAllow: /Jobs/\nDisallow: /refreshFacet/`;
      if (u.endsWith('.xml'))
        return Object.keys(posts)
          .reverse()
          .map(p => `<loc>${at(p)}</loc>`)
          .join('');
      const k = u.split('/job/')[1];
      seen.push(k);
      const [title, location, additionalLocations] = posts[k];
      return JSON.stringify({
        jobPostingInfo: {
          title,
          location,
          additionalLocations,
          jobDescription: '<p>Hi</p>',
          jobReqId: k.split('_')[1],
          externalUrl: at(k),
          startDate: '2026-12-20',
          canApply: true,
        },
      });
    },
  };
};
const emp = { id: 'x', name: 'X', host: 'x.wd1.myworkdayjobs.com', sites: ['Jobs'], many: true };
test('a job posted under San Francisco and also open in Denver is found, once, and the look-up is remembered', async () => {
  const places = {};
  const a = site();
  const got = await workday({ ...emp, multi: true }, [], '2026-12-23', { fetchText: a.fetchText, pause: 0, places });
  assert.deepEqual(got.map(j => j.title).sort(), ['A', 'B']);
  assert.equal(got.find(j => j.title === 'B').town, 'Denver');
  assert.equal(a.seen[0], 'Denver-CO/A_R1');
  assert.ok(!a.seen.includes('Pune-India/D_R4'));
  const b = site();
  await workday({ ...emp, multi: true }, [], '2026-12-23', { fetchText: b.fetchText, pause: 0, places });
  assert.ok(!b.seen.includes('Austin-Texas/C_R3'));
  const c = site();
  const one = await workday(emp, [], '2026-12-23', { fetchText: c.fetchText, pause: 0, places: {} });
  assert.deepEqual(
    one.map(j => j.title),
    ['A'],
  );
  assert.equal(c.seen.length, 1);
});
test('addresses run together, and "remote except Colorado", read correctly', () => {
  assert.equal(metro('7777 E Hampden Ave DenverCO 80231 4806'), 'Denver');
  assert.equal(metro('1 Main St AuroraIL 60505'), false);
  assert.notEqual(metro('09567 - Denver HQ Non-CA or CO Remote'), 'US-wide or remote');
  assert.equal(metro('NC - Denver'), false);
});
test('a different company goes first each day and none is lost', () => {
  const l = [1, 2, 3, 4, 5];
  assert.notDeepEqual(turn(l, '2026-12-23'), turn(l, '2026-12-24'));
  assert.deepEqual([...turn(l, '2026-12-23')].sort(), l);
});
test('the employer’s own search finds Denver jobs its site map leaves out, and jobs open in several cities', async () => {
  const { planWorkday, finishWorkday } = await import('../collector/sources/workday.mjs');
  const asked = [];
  const ask = async (u, b) => {
    asked.push([u, b.searchText, b.offset]);
    return b.searchText === 'Denver' && b.offset === 0
      ? {
          total: 3,
          jobPostings: [
            {
              title: 'Guest Advocate (Cashier) (T3403)',
              externalPath: '/job/93-N-Quebec-St-DenverCO-80230/Guest-Advocate_R0000474755',
              locationsText: '93 N Quebec St, Denver,CO 80230',
              postedOn: 'Posted 5 Days Ago',
            },
            {
              title: 'Analyst',
              externalPath: '/job/Austin-Texas/Analyst_R9',
              locationsText: '4 Locations',
              postedOn: 'Posted 30+ Days Ago',
            },
            {
              title: 'Barista',
              externalPath: '/job/Denver-PA/Barista_R10',
              locationsText: 'Denver, PA',
              postedOn: 'Posted Today',
            },
          ],
        }
      : { total: 0, jobPostings: [] };
  };
  const p = await planWorkday(emp, [], {
    today: '2026-12-24',
    ask,
    fetchText: async u =>
      u.endsWith('robots.txt')
        ? 'User-agent: *\nAllow: /Jobs/\nDisallow: /refreshFacet/'
        : `<loc>${at('Austin-Texas/C_R3')}</loc>`,
  });
  assert.equal(asked[0][0], 'https://x.wd1.myworkdayjobs.com/wday/cxs/x/Jobs/jobs');
  assert.deepEqual(
    [...p.todo.values()].map(x => [x.url.split('_').pop(), x.rank]),
    [
      ['R0000474755', 0],
      ['R9', 3],
    ],
  );
  const [j, ...rest] = finishWorkday(p);
  assert.equal(rest.length, 0);
  assert.deepEqual(
    [j.title, j.town, j.posted, j.cat],
    ['Guest Advocate (Cashier) (T3403)', 'Denver', '2026-12-19', 'retail'],
  );
});
