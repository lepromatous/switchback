import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { published } from '../collector/sources/published.mjs';
import { planWorkday } from '../collector/sources/workday.mjs';

const employers = JSON.parse(readFileSync(new URL('../examples/denver/employers.json', import.meta.url)));
const employer = key => employers.published.find(e => e.key === key);
const collect = (key, pages) => published(employer(key), [], {
  wait: 0,
  ask: async url => {
    if (url.endsWith('/robots.txt')) return 'User-agent: *\nAllow: /';
    const params = new URL(url).searchParams;
    return pages[params.get('jobOffset') ?? params.get('page') ?? 0] ?? '';
  },
});

const campus = (id, title, city = 'Boulder') => `
  <li class="listSingleColumnItem">
    <h4 class="listSingleColumnItemTitle"><a href="/jobs/JobDetail/job/${id}">${title}</a></h4>
    <p class="listSingleColumnItemMiscData">
      <span>Transportation Services</span> | <span>Requisition Number: ${id}</span> |
      <span>${city}, Colorado</span> | <span>Full-Time</span> | <span>Posting End Date: 12-Jan-2027</span>
    </p>
  </li>`;

test('CU Boulder follows offsets, reads deadlines, and keeps jobs across occupations', async () => {
  const jobs = await collect('cuboulder', {
    0: campus(1, 'Campus Bus Driver - CDL') + '<a href="/jobs/SearchJobs/?jobOffset=1">Next</a>',
    1: campus(2, 'Custodian') + campus(3, 'Administrative Assistant') + campus(4, 'Cook', 'Pueblo'),
  });
  assert.deepEqual(jobs.map(j => j.title), ['Campus Bus Driver - CDL', 'Custodian', 'Administrative Assistant']);
  assert.equal(jobs[0].closes, '2027-01-12');
  assert.equal(jobs[0].hours, 'full');
  assert.equal(jobs[0].url, 'https://jobs.colorado.edu/jobs/JobDetail/job/1');
  assert.ok(jobs.every(j => j.town === 'Boulder' && !j.full));
  await assert.rejects(collect('cuboulder', { 0: campus(1, 'Driver') + '<a href="?jobOffset=25">Next</a>' }), /incomplete/);
});

test('Google keeps long IDs intact, follows pages, and rejects a truncated search', async () => {
  const link = id => `<a href="jobs/results/${id}-sales?location=Boulder,+CO,+USA" aria-label="Learn more about Sales &amp; Support"></a>`;
  const first = '21 jobs matched' + Array.from({ length: 20 }, (_, i) => link('113344556677889900' + i)).join('');
  const jobs = await collect('google', { 0: first, 2: '21 jobs matched' + link('987654321987654321') });
  assert.equal(jobs.length, 21);
  assert.equal(jobs[20].id, 'pl-google-987654321987654321');
  assert.equal(jobs[20].title, 'Sales & Support');
  assert.equal(jobs[20].url, 'https://www.google.com/about/careers/applications/jobs/results/987654321987654321-sales');
  await assert.rejects(collect('google', { 0: first, 2: '21 jobs matched' }), /incomplete/);
});

test('Workday searches Boulder independently of the Denver and state result limits', async () => {
  const terms = [];
  const plan = await planWorkday({ id: 'shop', host: 'shop.example.org', sites: ['External'], many: true }, [], {
    fetchText: async () => '',
    ask: async (_, { searchText }) => {
      terms.push(searchText);
      const row = { title: 'Cashier', locationsText: 'Boulder, CO', externalPath: '/job/Boulder-CO/Cashier_R12345' };
      return { jobPostings: searchText === 'Boulder' ? [row] : [] };
    },
  });
  assert.deepEqual(terms, ['Denver', 'Colorado', 'Boulder']);
  assert.equal(plan.found, 1);
  assert.equal([...plan.todo.values()][0].at, 'Boulder');
});

test('city shortcuts and typed searches match the same jobs in both languages', async t => {
  globalThis.document = { getElementById: () => null };
  t.after(() => { delete globalThis.document; });
  const { app } = await import('../public/state.js');
  const { filterJobs, otherSites } = await import('../public/screens/search.js');
  const { browseSection } = await import('../public/screens/home.js');
  const { T } = await import('../public/words.js');
  const { shape } = await import('../collector/job.mjs');
  app.jobs = ['Denver', 'Boulder', 'Longmont', 'Niwot'].map(town =>
    shape({ id: town, emp: 'Boulder County', title: 'Bus Driver', town, loc: town + ', CO' }),
  );
  for (const lang of ['en', 'es']) {
    app.saved.lang = lang;
    const home = browseSection();
    assert.ok(home.includes(T.kinds[lang === 'en' ? 0 : 1]));
    for (const place of ['Denver', 'Boulder', 'Longmont']) {
      assert.ok(home.includes('data-go="town:' + place + '"'));
      app.filters.q = place;
      assert.deepEqual(filterJobs().top.map(j => j.town), [place]);
      assert.ok(otherSites(true).includes('location=' + place + '%2C%20CO'));
    }
    assert.match(otherSites(true), /St\. Vrain Valley Schools/);
    assert.doesNotMatch(otherSites(true), /Downtown Boulder/);
    app.filters.q = 'boulder';
    assert.match(otherSites(true), /Downtown Boulder/);
  }
  assert.match(T.title[0], /Denver\/Boulder Area Jobs/);
  assert.match(T.title[1], /Denver y Boulder/);
});

test('outlying towns match locally without pulling in other states', async () => {
  const { metro } = await import('../public/places.js');
  for (const place of ['Niwot', 'Gunbarrel', 'Frederick', 'Firestone', 'Dacono', 'Lyons', 'Mead', 'Valmont', 'Berkley'])
    assert.equal(metro(place + ', CO'), place);
  assert.equal(metro('Frederick, MD'), false);
  assert.equal(metro('Nederland, TX'), false);
  assert.equal(metro('Longmont, Colorado'), 'Longmont');
});
