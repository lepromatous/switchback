import test from 'node:test';
import a from 'node:assert/strict';
import { addresses, factsOn, fromPage, published } from '../collector/sources/published.mjs';

const site = 'https://jobs.acme.com';
const posting = (title, where, more = {}) =>
  `<html><script type="application/ld+json">${JSON.stringify({
    '@type': 'JobPosting',
    title,
    description: '&lt;p&gt;Pick orders in the cold room. Pay: $21.50 per hour.&lt;/p&gt;',
    datePosted: '2026-12-20',
    employmentType: 'FULL_TIME',
    jobLocation: where.map(([city, state]) => ({
      '@type': 'Place',
      address: { addressLocality: city, addressRegion: state, addressCountry: 'US' },
    })),
    ...more,
  })}</script></html>`;
const list = urls => `<urlset>${urls.map(url => `<url><loc>${url}</loc></url>`).join('')}</urlset>`;

/** A pretend website: what's at each address, and what was asked for. */
const web = pages => {
  const asked = [];
  const ask = async url => {
    asked.push(url);
    if (!(url in pages)) throw Object.assign(new Error('404'), { status: 404 });
    return pages[url];
  };
  return { ask, asked };
};

test('reads the facts an employer publishes for search engines', () => {
  const facts = factsOn(posting('Order Selector', [['Aurora', 'CO']]));
  a.equal(facts.title, 'Order Selector');
  a.equal(facts.places[0], 'Aurora, CO, US');
  a.equal(facts.posted, '2026-12-20');
  a.match(facts.html, /^<p>Pick orders/);
  const job = fromPage(posting('Order Selector', [['Aurora', 'CO']]), `${site}/job/aurora/order-selector/12345`, {
    key: 'acme',
    name: 'Acme',
  });
  a.equal(job.town, 'Aurora');
  a.equal(job.hours, 'full');
  a.deepEqual(job.pay, { min: 21.5, max: 21.5, per: 'hour' });
  a.equal(job.id, 'pl-acme-12345');
});

test('reads the older way of marking facts, and nested markup in the description', () => {
  const page = `<meta itemprop="addressLocality" content="Golden"><meta itemprop="addressRegion" content="CO">
    <meta itemprop="datePosted" content="Wed Dec 23 08:00:00 UTC 2026"><h1 itemprop="title">Machinist</h1>
    <span itemprop="description"><span>Runs a lathe.</span> $44.54/hr</span><p>Footer $1.00 per hour</p>`;
  const job = fromPage(page, `${site}/job/Golden-Machinist-CO-80403/1443840200/`, { key: 'acme', name: 'Acme' });
  a.equal(job.town, 'Golden');
  a.equal(job.posted, '2026-12-23');
  a.equal(job.pay.max, 44.54);
  a.equal(factsOn('<h1>About us</h1>'), null);
});

test('finds pay given as its own fact, in a label, or in words', () => {
  const employer = { key: 'acme', name: 'Acme' };
  const url = `${site}/job/denver/clerk/12345`;
  const paid = (more, after = '') =>
    fromPage(posting('Clerk', [['Denver', 'CO']], { description: 'Files things.', ...more }) + after, url, employer)
      .pay;
  a.deepEqual(paid({ baseSalary: { value: { minValue: 112300, maxValue: 187100, unitText: 'YEAR' } } }), {
    min: 112300,
    max: 187100,
    per: 'year',
  });
  a.deepEqual(paid({ baseSalary: { value: { unitText: '' } } }, '<p>Compensation</p><p>$17.31 - $25.96</p>'), {
    min: 17.31,
    max: 25.96,
    per: 'hour',
  });
  a.deepEqual(paid({ description: 'The base pay is generally between $98,900.00 and $175,300.00.' }), {
    min: 98900,
    max: 175300,
    per: 'year',
  });
  a.equal(paid({}, '<p>Our team raised $500 and $900 for charity.</p>'), null);
});

test('a town of ours in another state doesn’t count, and that page isn’t opened twice', async () => {
  const urls = [
    `${site}/job/westminster/clerk/100001`,
    `${site}/job/denver/clerk/100002`,
    `${site}/job/omaha/clerk/3003`,
  ];
  const { ask, asked } = web({
    [`${site}/robots.txt`]: 'User-agent: *\nDisallow: /search',
    [`${site}/sitemap.xml`]: list(urls),
    [urls[0]]: posting('Clerk', [['Westminster', 'California']]),
    [urls[1]]: posting('Clerk', [['Denver', 'Colorado']]),
  });
  const employer = { key: 'acme', name: 'Acme', list: `${site}/sitemap.xml` };
  const places = {};
  const jobs = await published(employer, [], { ask, wait: 0, places });
  a.deepEqual(
    jobs.map(j => j.town),
    ['Denver'],
  );
  a.ok(!asked.includes(urls[2]), 'an address that names another town is left alone');
  asked.length = 0;
  const again = await published(employer, jobs, { ask, wait: 0, places });
  a.equal(again.length, 1);
  a.deepEqual(asked, [`${site}/robots.txt`, `${site}/sitemap.xml`]);
});

test('finds jobs open in several places through the page for our town', async () => {
  const town = `${site}/location/denver-colorado-united-states-jobs/1/2/4`;
  const job = `${site}/job/reston/architect/104397`;
  const { ask } = web({
    [`${site}/robots.txt`]: '',
    [`${site}/sitemap.xml`]: list([town, job]),
    [town]: '<a href="/job/reston/architect/104397">Architect</a> <a href="https://elsewhere.com/job/1234">Ad</a>',
    [job]: posting('Architect', [
      ['Reston', 'Virginia'],
      ['Denver', 'Colorado'],
    ]),
  });
  const jobs = await published({ key: 'acme', name: 'Acme', list: `${site}/sitemap.xml` }, [], { ask, wait: 0 });
  a.deepEqual(
    jobs.map(j => [j.title, j.town]),
    [['Architect', 'Denver']],
  );
});

test('stays out when robots.txt says so, and says how many pages are left', async () => {
  const employer = { key: 'acme', name: 'Acme', list: `${site}/sitemap.xml` };
  await a.rejects(
    published(employer, [], { wait: 0, ask: web({ [`${site}/robots.txt`]: 'User-agent: *\nDisallow: /' }).ask }),
    /stay out/,
  );
  const urls = [1, 2, 3].map(n => `${site}/job/denver/clerk/10000${n}`);
  const pages = Object.fromEntries(urls.map(url => [url, posting('Clerk', [['Denver', 'CO']])]));
  const { ask } = web({ ...pages, [`${site}/sitemap.xml`]: list(urls) });
  const jobs = await published(employer, [], { ask, wait: 0, most: 2 });
  a.equal(jobs.length, 2);
  a.equal(jobs.left, 1);
});

test('an employer with only a search page: reads to the end, skipping jobs offered everywhere', async () => {
  const row = (n, where) =>
    `<a href="${site}/careers/JobDetail/Clerk/${n}">Clerk</a> <span>Acme | Acme LLP | ${where}, United States</span>`;
  const at = n => `${site}/careers/SearchJobs/Denver?from=${n}`;
  const { ask, asked } = web({
    [at(0)]: row(5001, 'Denver, Colorado') + row(5002, 'Multiple Locations'),
    [at(10)]: row(5003, 'Denver, Colorado'),
    [at(20)]: 'No more jobs',
    [`${site}/careers/JobDetail/Clerk/5001`]: posting('Clerk', [['Denver', 'CO']]),
    [`${site}/careers/JobDetail/Clerk/5003`]: posting('Clerk', []) + posting('Tax Clerk', []),
  });
  const employer = { key: 'acme', name: 'Acme', search: `${site}/careers/SearchJobs/Denver?from={n}` };
  const jobs = await published(employer, [], { ask, wait: 0 });
  a.deepEqual(
    jobs.map(j => [j.id, j.title, j.loc]),
    [
      ['pl-acme-5001', 'Clerk', 'Denver, CO'],
      ['pl-acme-5003', 'Tax Clerk', 'Denver, CO'],
    ],
  );
  a.ok(!asked.includes(at(30)));
});

test('follows a list of lists', async () => {
  const { ask } = web({
    [`${site}/a.xml`]: `<sitemapindex><sitemap><loc>${site}/b.xml</loc></sitemap></sitemapindex>`,
    [`${site}/b.xml`]: list([`${site}/job/denver/x/12345`]),
  });
  a.deepEqual(await addresses(`${site}/a.xml`, ask), [`${site}/job/denver/x/12345`]);
});
