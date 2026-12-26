import test from 'node:test';
import a from 'node:assert/strict';
import {
  tooGood,
  elsewhere,
  openToUs,
  fromHimalayas,
  fromJobicy,
  trim,
  onlyNew,
} from '../collector/sources/remote.mjs';
import { remote, HOME } from '../public/places.js';
import { packet } from '../public/apply.js';
const T = '2026-12-24';
const H = o => ({
  title: 'Member Services Representative',
  companyName: 'PharmaCentra',
  employmentType: 'Full Time',
  minSalary: 15,
  maxSalary: 15,
  salaryPeriod: 'hourly',
  seniority: ['Entry-level'],
  currency: 'USD',
  locationRestrictions: ['United States'],
  timezoneRestrictions: [-8, -7, -6],
  categories: ['Customer-Service'],
  description: '<h3>What we want</h3><ul><li>High school diploma or GED.</li></ul>',
  pubDate: 1798170654,
  expiryDate: 1803354653,
  applicationLink:
    'https://himalayas.app/companies/pharmacentra-llc/jobs/member-services-representative?utm_source=api',
  guid: 'https://himalayas.app/companies/pharmacentra-llc/jobs/member-services-representative',
  ...o,
});
test('remote in some states only', () => {
  for (const s of [
    'Acme is not authorized to hire in certain states due to internal considerations: AZ, CA, CO, ME, NE',
    'We are not currently hiring in CA, CO, or NY.',
    'We can’t employ people in Colorado at this time.',
    'Remote in the US, with the exception of Colorado and California.',
    'We can’t hire outside. Candidates must reside in Texas.',
    'Not available in Colorado.',
    'Open to candidates in all states except CA, CO and NY.',
    'We do not hire in the following states: California, Colorado, New York',
    'States not approved:\nAR, CA, CO, CT',
    'You must live in Florida, Georgia or Ohio.',
    'Eligible states:\nAZ, FL, GA, TX',
  ])
    a.equal(openToUs(s), false, s);
  for (const s of [
    'We do not discriminate. Colorado pay range: $50,000 to $60,000.',
    'Colorado residents: sponsorship is not available, and the range is $20.',
    'Remote in the United States.',
    'States NOT Approved:\nAR, CA, CT, DE, HI, WY',
    'does not consider applicants from the following states: Alaska, Delaware, Hawaii',
    'Must reside in Colorado, Utah or Texas.',
    'Our office is in Austin, Texas.',
    'Must hold a compact nursing license (Texas preferred).',
    'You must be based in the United States.',
    'For candidates residing in California, the pay range is $20 to $25.',
  ])
    a.equal(openToUs(s), true, s);
});
test('Himalayas: its own link, its own name, honest dates', () => {
  const [j] = fromHimalayas({ jobs: [H()] }, T);
  a.equal(j.url, 'https://himalayas.app/companies/pharmacentra-llc/jobs/member-services-representative?utm_source=api');
  a.equal(j.via, 'Himalayas');
  a.deepEqual(j.pay, { min: 15, max: 15, per: 'hour' });
  a.equal(j.town, HOME);
  a.equal(j.posted, null);
  a.equal(j.closes, null);
  a.equal(j.until, '2027-02-22');
  a.ok(j.entry && remote(j));
  a.equal(j.cat, 'retail');
  a.equal(
    fromHimalayas(
      {
        jobs: [
          H({ locationRestrictions: ['Canada'] }),
          H({ timezoneRestrictions: [-5] }),
          H({ expiryDate: 1700000000 }),
          H({ applicationLink: 'https://elsewhere.example/x' }),
          H({ description: '<p>We are not actively hiring for this position.</p>' }),
        ],
      },
      T,
    ).length,
    0,
  );
});
test('Jobicy', () => {
  const [j] = fromJobicy(
    {
      jobs: [
        {
          id: 7,
          url: 'https://jobicy.com/jobs/7-nurse',
          jobTitle: 'Nurse Advocate (Remote)',
          companyName: 'Care &amp; Co',
          jobIndustry: ['Healthcare'],
          jobType: ['Part-Time'],
          jobGeo: 'USA',
          jobDescription: '<p>Help people.</p>',
          expiryDate: '2027-01-24T23:59:59+00:00',
          salaryMin: 60000,
          salaryMax: 70000,
          salaryCurrency: 'USD',
          salaryPeriod: 'yearly',
        },
      ],
    },
    T,
  );
  a.equal(j.title, 'Nurse Advocate');
  a.equal(j.emp, 'Care & Co');
  a.equal(j.hours, 'part');
  a.equal(j.cat, 'nursing');
  a.equal(j.pay.per, 'year');
});
test('one of each, ten to an employer, and the employer’s own posting wins', () => {
  const L = Array.from({ length: 30 }, (_, i) => ({ emp: 'A', title: 'T' + i }));
  a.equal(trim([...L, ...L], 99).length, 10);
  a.equal(onlyNew([{ emp: 'Gusto', title: 'Engineer' }], [{ emp: 'gusto', title: 'Engineer' }]).length, 0);
});
test('what counts as remote', () => {
  const R = (title, loc, town = 'Denver') => remote({ title, loc, town });
  a.ok(R('Care Navigation Specialist (Remote)', 'Denver'));
  a.ok(R('Architect', 'Denver, Colorado, United States; Remote, United States'));
  a.ok(R('Rep', 'Colorado - Remote'));
  a.ok(!R('Remote Sensing Data Scientist', 'Denver, CO'));
  a.ok(!R('Sales', 'Atlanta, GA - Remote; Denver, CO - Hybrid'));
  a.ok(!R('Architect', 'US, CA, Santa Clara', HOME));
  a.ok(!R('Cook', 'Denver'));
});
test('the helper is told what a job board link is', () => {
  const j = { id: 'hm-1', title: 'Rep', emp: 'P', town: HOME, url: 'https://himalayas.app/x', via: 'Himalayas' };
  a.match(packet([j], { history: 'x' }), /8\. Links to Himalayas open the job board/);
  a.doesNotMatch(packet([{ ...j, via: undefined }], { history: 'x' }), /job board where/);
});
test('a title that names another place', () => {
  for (const s of [
    'Clinical Pharmacist - TN License Required',
    'Mental Health Therapist - 1099 Contractor - Missouri',
    'llinois | Addiction Counselor | Telehealth',
    'Therapist (LCSW) - Arizona Licensed',
    'Account Executive (Boston)',
    'Nurse Practitioner, NY',
    'Territory Manager - Pacific Northwest, Seattle',
  ])
    a.equal(elsewhere(s), true, s);
  for (const s of [
    'Onboarding and Operations Coordinator',
    'Therapist - Colorado or Texas',
    'Customer Service Representative',
    'Nurse (RN) - Compact License',
    'Work-at-home or hybrid clerk',
    'Medical Assistant',
  ])
    a.equal(elsewhere(s), false, s);
});
test('when space runs out, first jobs stay and director roles go', () => {
  a.deepEqual(
    trim(
      [
        { emp: 'A', title: 'Director of Ads' },
        { emp: 'B', title: 'Data Entry Clerk', entry: true },
        { emp: 'C', title: 'Scheduler' },
      ],
      2,
    ).map(j => j.emp),
    ['B', 'C'],
  );
});
test('"entry level" that asks for years isn’t "no experience"', () => {
  const e = d => fromHimalayas({ jobs: [H({ description: `<p>${d}</p>` })] }, T)[0].entry;
  a.ok(e('Answer calls.'));
  a.ok(e('0–2 years of relevant experience.'));
  a.ok(!e('1-2 years of customer service experience.'));
  a.ok(!e('At least two years of experience.'));
  a.ok(!e('Previous call center experience required.'));
});
test('a whole visit: closed jobs come off, open ones stay, and a job that stops qualifying isn’t kept', async () => {
  const { himalayas, jobicy } = await import('../collector/sources/remote.mjs');
  const real = globalThis.fetch;
  const one = (slug, o) =>
    H({
      title: slug,
      guid: `https://himalayas.app/companies/a/jobs/${slug}`,
      applicationLink: `https://himalayas.app/companies/a/jobs/${slug}?utm_source=api`,
      ...o,
    });
  const J = (d, status = 200) => new Response(JSON.stringify(d), { status });
  const old = fromHimalayas({ jobs: ['open', 'closed', 'moved'].map(x => one(x)) }, T).map(j => ({
    ...j,
    checked: '2026-12-23',
  }));
  globalThis.fetch = async u => {
    u = new URL(u);
    if (u.pathname.endsWith('/search'))
      return J({ jobs: [one('fresh'), one('moved', { description: '<p>Not available in Colorado.</p>' })] });
    return u.pathname.endsWith('/open') ? J({ job: one('open') }) : J({}, 410);
  };
  try {
    a.deepEqual((await himalayas(old, T, { wait: 0 })).map(j => j.title).sort(), ['fresh', 'open']);
    const jc = (id, o) => ({
      id,
      url: `https://jobicy.com/jobs/${id}-x`,
      jobTitle: 'Clerk ' + id,
      companyName: 'C',
      jobGeo: 'USA',
      jobDescription: '<p>Hi.</p>',
      expiryDate: '2027-01-24T23:59:59+00:00',
      ...o,
    });
    const had = fromJobicy({ jobs: [1, 2, 3].map(i => jc(i)) }, T).map(j => ({ ...j, checked: '2026-12-23' }));
    globalThis.fetch = async u => {
      u = new URL(u);
      if (u.pathname.endsWith('/status'))
        return J({
          jobs: [
            { id: 1, status: 'active' },
            { id: 2, status: 'closed' },
          ],
        });
      return u.searchParams.get('cursor')
        ? J({ jobs: [jc(5)], nextCursor: null })
        : J({ jobs: [jc(4), jc(3, { jobGeo: 'Germany' })], nextCursor: 'n' });
    };
    a.deepEqual((await jobicy(had, T, { wait: 0 })).map(j => j.id).sort(), ['jc-1', 'jc-4', 'jc-5']);
  } finally {
    globalThis.fetch = real;
  }
});
test('postings shaped like a common scam are left out', () => {
  const d = 'We need people to enter and update data from home. No prior experience required.';
  a.ok(tooGood('Customer Service', d, { min: 60000, max: 75000, per: 'year' }));
  a.ok(tooGood('Clerk', 'Interviews are held on Telegram.', null));
  a.ok(!tooGood('Data Entry Clerk', d, { min: 17, max: 18, per: 'hour' }));
  a.ok(!tooGood('Data Entry Clerk', d, null));
  a.ok(!tooGood('Nurse', 'Two years required.', { min: 45, max: 50, per: 'hour' }));
  a.ok(!tooGood('Social Media Manager', 'Run our WhatsApp and Instagram channels.', null));
});
