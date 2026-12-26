import test from 'node:test';
import a from 'node:assert/strict';
import { readFileSync as rf } from 'node:fs';
import { fromWorkday, workdayApi, workday, spotOf } from '../collector/sources/workday.mjs';
import { fromGovFeed } from '../collector/sources/governmentjobs.mjs';
import { fromUsajobs, usajobs } from '../collector/sources/usajobs.mjs';
import { shape } from '../collector/job.mjs';
import { fromLever } from '../collector/sources/lever.mjs';
import { fromAshby } from '../collector/sources/ashby.mjs';
import { fromGreenhouse } from '../collector/sources/greenhouse.mjs';
import { pay, kind, shifts } from '../collector/rules.mjs';
import { town, metro, HOME } from '../public/places.js';
import { robotsAllows } from '../collector/lib.mjs';
import { merge, remember } from '../collector/history.mjs';
const F = f => rf(new URL('fixtures/' + f, import.meta.url), 'utf8');
const W = f => JSON.parse(F(f)).jobPostingInfo;
const E = Object.fromEntries(
  JSON.parse(rf(new URL('../examples/denver/employers.json', import.meta.url))).workday.map(e => [e.id, e]),
);

test('custodian: pay, no diploma, evening shift, bus pass, last day', () => {
  const j = fromWorkday(W('dhealth-custodian.json'), E.dhealth);
  a.deepEqual(j.pay, { min: 21, max: 24.12, per: 'hour' });
  a.equal(j.edu, 'none');
  a.equal(j.entry, true);
  a.deepEqual(j.shifts, ['evening']);
  a.equal(j.cat, 'cleaning');
  a.equal(j.town, 'Denver');
  a.equal(j.closes, '2026-12-27');
  a.ok(j.perks.includes('bus'));
  a.ok(j.checks.includes('drug'));
  a.match(j.sum, /^The Custodian/);
  a.equal(j.hours, 'full');
});
test('nurse: license, night shift, associate degree', () => {
  const j = fromWorkday(W('dhealth-nurse.json'), E.dhealth);
  a.equal(j.cat, 'nursing');
  a.deepEqual(j.shifts, ['night']);
  a.equal(j.edu, 'assoc');
  a.ok(j.lic.includes('rn'));
  a.ok(j.lic.includes('cpr'));
  a.equal(j.pay.max, 57.77);
  a.equal(j.closes, null);
  a.equal(j.open, true);
});
test('heating technician: recruiter number kept, disability desk skipped', () => {
  const j = fromWorkday(W('jeffco-hvac.json'), E.jeffco);
  a.deepEqual(j.pay, { min: 32, max: 37.2, per: 'hour' });
  a.equal(j.cat, 'trades');
  a.equal(j.contact.phone, '303-271-8420');
  a.equal(j.contact.email, 'CareerTalent@Jeffco.us');
  a.equal(j.closes, '2026-12-31');
  a.equal(j.town, 'Golden');
  a.equal(j.edu, null);
  a.ok(j.lic.includes('driver'));
});
test('library utility worker: nothing required but a license', () => {
  const j = fromWorkday(W('denver-utility.json'), E.denver);
  a.equal(j.edu, 'none');
  a.equal(j.entry, true);
  a.equal(j.pay.min, 20.06);
  a.equal(j.closes, '2027-01-01');
  a.equal(j.contact.email, 'jobs@denvergov.org');
  a.match(j.sum, /unskilled, routine work/);
});
test('body mechanic: commercial license and the safer deadline', () => {
  const j = fromWorkday(W('rtd-body.json'), E.rtd);
  a.equal(j.cat, 'trades');
  a.ok(j.lic.includes('cdl'));
  a.equal(j.closes, '2026-12-30');
  a.equal(j.pay.min, 36.41);
  a.equal(j.town, 'Denver');
  a.deepEqual(j.contact, {});
});
test('government feed: pay, deadline, lowest schooling; other states and far towns dropped', () => {
  const t = fromGovFeed(F('thornton.xml'), { key: 'thornton', name: 'City of Thornton', town: 'Thornton' });
  a.equal(t.length, 2);
  a.deepEqual(t[1].pay, { min: 57974, max: 90642, per: 'year' });
  a.equal(t[1].closes, '2027-01-04');
  a.equal(t[1].edu, 'hs');
  a.equal(t[1].cat, 'trades');
  a.ok(t[1].lic.includes('cdl'));
  a.equal(t[1].entry, true);
  a.equal(t[0].contact.email, 'jobs@thorntonco.gov');
  const c = fromGovFeed(F('colorado.xml'), { key: 'colorado', name: 'State of Colorado' });
  a.deepEqual(
    c.map(j => j.town),
    ['Lakewood', 'Denver'],
  );
  a.equal(c[1].staged, true);
  a.equal(
    fromGovFeed('<rss><channel><title>City of Westminster, CA</title></channel></rss>', { key: 'westminster' }),
    null,
  );
  a.equal(fromGovFeed('<Error>Invalid agency or RSS feed not enabled</Error>', { key: 'x' }), null);
});
test('pay reader ignores bonuses and money that is not a wage', () => {
  a.equal(pay('$15,000 Retention Agreement'), null);
  a.equal(pay('sign-on bonus $5,000 - $10,000'), null);
  a.equal(pay('raised $4 million'), null);
  a.deepEqual(pay('Pay: $62,000 to $71,500 annually'), { min: 62000, max: 71500, per: 'year' });
  a.deepEqual(pay('Starting at $19.50/hr'), { min: 19.5, max: 19.5, per: 'hour' });
  a.deepEqual(pay('$60k - $75k'), { min: 60000, max: 75000, per: 'year' });
});
test('sorting real titles seen today', () => {
  for (const [t, k] of Object.entries({
    'Certified Registered Nurse Anesthetist': 'physician',
    'RN Charge Nurse, Advice Line': 'nursing',
    'Electrician I - Denver International Airport': 'trades',
    'Early Head Start Lead Teacher (Year-Round)': 'childcare',
    'GIS Manager': 'tech',
    'Applications Administrator': 'tech',
    'Library Page - Multiple Locations': 'retail',
    'Certified Water Fitness Instructor': 'parks',
    'Technician II, Behavioral Health (Float)-2': 'care',
    'Surgical Technologist (Certified) Labor & Delivery - Nights': 'care',
    'Signal Maintainer - CRT-2': 'trades',
    'POST Deputy Sheriff Trainee': 'safety',
    'County Court Deputy District Attorney': 'legal',
    'Assistant/County Attorney – Human Services': 'legal',
    'Stockroom Supervisor': 'warehouse',
    'Manufacturing Associate I/II': 'warehouse',
    'Senior/Principal Scientist': 'science',
    'Senior QA Specialist, Disposition': 'science',
    'Senior Director, DMPK': 'science',
    'Senior Forensic Scientist - Latent Prints': 'engineering',
    'Remote Sensing Data Scientist': 'tech',
    'Staff Kubernetes Security Engineer': 'tech',
    'Junior Mechanical Engineer': 'engineering',
    'Manufacturing Engineer II': 'engineering',
    'Turbomachinery Structures Lead': 'engineering',
    'Press Brake Operator': 'warehouse',
    'Suites Runner': 'food',
    'Enterprise Account Executive, Digital Native': 'office',
    'Security Guard': 'safety',
    'Patient Service Representative': 'care',
    'Night Auditor': 'retail',
    'Parks Steward - Reservoir': 'parks',
    'Accounts Payable Specialist': 'money',
    'Water Engineer Senior': 'engineering',
    'Senior Specialist, Public Relations': 'office',
    'Facility Maintenance Technician - Red Rocks': 'trades',
    'Adult Psychiatry Fellow APP (July 2027)': 'physician',
    'Building Maintenance Technician - HVAC': 'trades',
    'Traffic Signal Technician': 'trades',
    'Behavior and Care Technician II - Denver Animal Protection': 'parks',
    'Room Service Attendant': 'food',
    'CDL Bus Driver': 'driving',
    'Detention Counselor': 'safety',
    'Coordinator, Materials Management Durable Medical Equipment': 'warehouse',
  }))
    a.equal(kind(t), k, t);
});
test('shift words', () => {
  a.deepEqual(shifts('Custodian I - (Day & Night Shifts)'), ['night', 'day']);
  a.deepEqual(shifts('Clerk', 'Posted 3 days ago'), []);
});
test('places', () => {
  a.equal(town('Main Campus - 790 Delaware Street, Denver, CO 80204'), 'Denver');
  a.equal(town('Motor Vehicle - Lakewood'), 'Lakewood');
  a.equal(town('Canon City'), null);
  a.equal(town('Denver International Airport'), 'Denver Airport');
  a.equal(town('Colorado Springs, CO'), null);
  a.equal(town('100 Broomfield Way, Aurora, CO'), 'Aurora');
});
test('robots rules as published', () => {
  const r =
    'Sitemap: https://x/siteMap.xml\nUser-agent: *\nAllow: /DHHA-Main/\nDisallow: /DHHA-Residents-Students/\nDisallow: /refreshFacet/';
  a.equal(robotsAllows(r, '/DHHA-Main/'), true);
  a.equal(robotsAllows(r, '/DHHA-Residents-Students/'), false);
  a.equal(robotsAllows(r, '/wday/cxs/x'), true);
  a.equal(robotsAllows('User-agent: *\nDisallow: /', '/a'), false);
  a.equal(robotsAllows('User-agent: bad\nDisallow: /', '/a'), true);
});
test('whole morning for one employer, then a second day that reuses what it has', async () => {
  const u = 'https://rtddenver.wd5.myworkdayjobs.com/Careers/job/District-Shops/Body-Mechanic--Body-Shop_R7507';
  let calls = [];
  const web = async x => {
    calls.push(x);
    return x.endsWith('robots.txt')
      ? 'User-agent: *\nAllow: /Careers/'
      : x.endsWith('siteMap.xml')
        ? `<urlset><url><loc>${u}</loc></url></urlset>`
        : F('rtd-body.json');
  };
  a.equal(
    workdayApi(u),
    'https://rtddenver.wd5.myworkdayjobs.com/wday/cxs/rtddenver/Careers/job/District-Shops/Body-Mechanic--Body-Shop_R7507',
  );
  const one = await workday(E.rtd, [], '2026-12-23', { fetchText: web, pause: 0 });
  a.equal(one.length, 1);
  a.equal(calls.length, 3);
  calls = [];
  const two = await workday(E.rtd, one, '2026-12-24', { fetchText: web, pause: 0 });
  a.equal(two.length, 1);
  a.equal(calls.length, 2);
});
test('repeats, expired jobs, reposts and closings', () => {
  const j = o => shape({ emp: 'A', title: 'Cook', town: 'Denver', url: 'https://a.co/1', ...o });
  const m = merge(
    [
      [
        j({ id: '2', src: 'a' }),
        j({ id: '2', src: 'a' }),
        j({ id: '3', src: 'a', title: 'Old', closes: '2026-12-01' }),
      ],
    ],
    '2026-12-23',
  );
  a.deepEqual(
    m.map(x => x.id),
    ['2'],
  );
  const h = {};
  remember(m, h, '2026-12-01', new Set(['a']));
  const gone = remember([], h, '2026-12-10', new Set(['a']));
  a.equal(gone.length, 1);
  const back = [j({ id: '9', src: 'a' })];
  remember(back, h, '2026-12-20', new Set(['a']));
  a.equal(back[0].again, 1);
  const h2 = {};
  remember([j({ id: '5', src: 'b' })], h2, '2026-12-01', new Set(['b']));
  a.equal(remember([], h2, '2026-12-02', new Set()).length, 0, 'a source that failed does not close its jobs');
});
test('federal feed', () => {
  const f = fromUsajobs({
    SearchResult: {
      SearchResultItems: [
        {
          MatchedObjectDescriptor: {
            PositionID: 'VA-1',
            PositionTitle: 'Housekeeping Aid',
            PositionURI: 'https://www.usajobs.gov/job/1',
            OrganizationName: 'Veterans Health Administration',
            PositionLocation: [{ LocationName: 'Aurora, Colorado' }],
            PositionRemuneration: [{ MinimumRange: '20.1', MaximumRange: '23.4', Description: 'Per Hour' }],
            PublicationStartDate: '2026-12-20',
            ApplicationCloseDate: '2099-01-02',
            UserArea: { Details: {} },
          },
        },
      ],
    },
  });
  a.equal(f[0].cat, 'cleaning');
  a.equal(f[0].pay.per, 'hour');
});

test('federal jobs: the email goes alone, remote ones count, closed ones and other states do not', async () => {
  const item = (id, place, close = '2099-01-01') => ({
    MatchedObjectDescriptor: {
      PositionID: id,
      PositionTitle: 'Clerk',
      PositionURI: 'https://www.usajobs.gov:443/job/1',
      OrganizationName: 'Department of the Interior',
      PositionLocation: [{ LocationName: place }],
      ApplicationCloseDate: close,
      UserArea: { Details: {} },
    },
  });
  const asked = [];
  const L = await usajobs(
    { place: 'Denver, Colorado', miles: 35 },
    { USAJOBS_KEY: ' k\n', USAJOBS_EMAIL: 'a@b.c\n' },
    async (u, o) => {
      asked.push([u, o.headers]);
      return JSON.stringify({
        SearchResult: {
          SearchResultItems: /Remote/.test(u)
            ? [item('R', 'Anywhere in the U.S. (remote job)'), item('D', 'Denver, Colorado')]
            : [item('D', 'Denver, Colorado'), item('O', 'Reno, Nevada'), item('C', 'Denver, Colorado', '2020-01-01')],
          UserArea: { NumberOfPages: '1' },
        },
      });
    },
  );
  a.deepEqual(
    L.map(x => x.id),
    ['usa-D', 'usa-R'],
  );
  a.equal(L[1].town, HOME);
  a.equal(L[0].url, 'https://www.usajobs.gov/job/1');
  a.deepEqual(asked[0][1], { 'user-agent': 'a@b.c', 'authorization-key': 'k' });
  a.equal(new Headers({ 'user-agent': 'x', ...asked[0][1] }).get('user-agent'), 'a@b.c');
  a.equal(asked.length, 2);
});
test('federal: standing notices and posts for serving officers are left out, and job numbers name the work', () => {
  const one = (title, more = {}, code = '', sum = '', places = ['Denver, Colorado'], close = '2099-01-01') =>
    fromUsajobs({
      SearchResult: {
        SearchResultItems: [
          {
            MatchedObjectDescriptor: {
              PositionID: title,
              PositionTitle: title,
              PositionURI: 'https://www.usajobs.gov/job/1',
              OrganizationName: 'Forest Service',
              DepartmentName: 'Department of Agriculture',
              JobCategory: [{ Code: code }],
              PositionLocation: places.map(LocationName => ({ LocationName })),
              ApplicationCloseDate: close,
              UserArea: { Details: { JobSummary: sum } },
              ...more,
            },
          },
        ],
      },
    })[0];
  for (const x of [
    'PUBLIC NOTICE - DEA Criminal Investigators',
    'Schedule A Repository 2027',
    'Actuary (12-Month Register)',
    'Semester of Service Student Volunteer',
    'Investigator (O-5 Billet) Non-Supervisory',
  ])
    a.equal(one(x), undefined, x);
  a.ok(one('Nurse (Registered Nurse)'));
  a.equal(
    one(
      'Metal Work',
      {},
      '3806',
      'The Air Force offers qualified applicants opportunities to be hired for certain occupations covered by Direct Hire',
    ),
    undefined,
  );
  a.equal(
    one('Correctional Officer', {}, '0007', '', ['Denver, Colorado', ...Array(60).fill('Reno, Nevada')]),
    undefined,
  );
  a.ok(one('Correctional Officer', {}, '0007', '', ['Denver, Colorado', 'Reno, Nevada']));
  a.equal(one('MEATCUTTING WORKER', {}, '7407').title, 'Meatcutting Worker');
  a.equal(one('Custodial Worker', {}, '3566').cat, 'cleaning');
  a.equal(one('Special Agent', {}, '1811').cat, 'safety');
  a.equal(one('Economist', {}, '0110').cat, 'science');
  a.equal(one('Diag Rad Tech (MRI)', {}, '0647').cat, 'care');
  a.equal(one('Clerk', { OrganizationName: 'Offices, Boards and Divisions' }).emp, 'Department of Agriculture');
});
test('employers in many states: only metro Denver gets through', () => {
  for (const [x, y] of Object.entries({
    'USA - CO - Boulder': 'Boulder',
    'USA - NC - Durham': false,
    'Denver Colorado United States of America': 'Denver',
    'Louisville, Kentucky': false,
    'Louisville, Colorado, United States': 'Louisville',
    'Aurora, IL': false,
    Aurora: null,
    Denver: 'Denver',
    'Denver, NC': false,
    'Colorado Springs, CO': false,
    'San Francisco, CA; Denver, CO': 'Denver',
    'Colorado Springs, CO; Washington, DC': false,
    US: HOME,
    'Remote - US': HOME,
    'United States': HOME,
    'EU / Location Flexible': false,
    'USA - CO - Remote': HOME,
    'Ball Arena - Colorado': null,
    'Saint Joseph Hospital': null,
    'Arvada, CO - US': 'Arvada',
    'United States Colorado Aurora': 'Aurora',
    'Sioux Falls SD': false,
    'Tel Aviv - IL': false,
  }))
    a.equal(metro(x), y, x);
  a.equal(spotOf('https://x.wd1.myworkdayjobs.com/K/job/USA---CO---Boulder/T_R1'), 'USA - CO - Boulder');
  a.equal(spotOf('https://x.wd1.myworkdayjobs.com/careers/job/Housekeeper_R1'), null);
});
const B = f =>
  fromWorkday(
    W(f + '.json'),
    E[{ kbi: 'kbi', 'legends-cook': 'legends', 'imh-ma': 'imh', 'dcsd-custodian': 'dcsd' }[f]],
  );
test('biotech plant, arena kitchen, clinic, school district', () => {
  const k = B('kbi');
  a.equal(k.town, 'Boulder');
  a.equal(k.field, 'bio');
  a.deepEqual(k.pay, { min: 26.44, max: 33.17, per: 'hour' });
  a.equal(k.edu, 'hs');
  const c = B('legends-cook');
  a.equal(c.town, 'Denver');
  a.equal(c.cat, 'food');
  a.equal(c.pay.min, 24.5);
  a.equal(c.hours, 'part');
  const m = B('imh-ma');
  a.equal(m.town, 'Thornton');
  a.equal(m.cat, 'care');
  a.equal(m.pay.max, 31.09);
  a.equal(m.closes, '2027-01-12');
  const d = B('dcsd-custodian');
  a.equal(d.cat, 'cleaning');
  a.equal(d.town, 'Castle Rock');
  a.equal(d.pay.min, 18.46);
  a.equal(
    workdayApi(
      'https://wd5.myworkdaysite.com/recruiting/dcsd/DCSD/job/Ranch-View-Middle-School/Custodian_Req-00083535',
    ),
    'https://dcsd.wd5.myworkdayjobs.com/wday/cxs/dcsd/DCSD/job/Ranch-View-Middle-School/Custodian_Req-00083535',
  );
});
test('company job boards', () => {
  const l = fromLever(JSON.parse(F('lever.json')), { key: 'x', name: 'X', field: 'tech' });
  a.deepEqual(
    l.map(j => [j.town, j.pay.min, j.pay.per, j.hours]),
    [
      ['Boulder', 65000, 'year', 'full'],
      ['Denver', 19.77, 'hour', 'full'],
    ],
  );
  a.equal(l[0].posted, '2026-12-22');
  const b = fromAshby(JSON.parse(F('ashby.json')), { key: 'thinkorbital', name: 'ThinkOrbital', field: 'space' });
  a.equal(b.length, 1);
  a.deepEqual(b[0].pay, { min: 85000, max: 115000, per: 'year' });
  a.equal(b[0].cat, 'engineering');
  a.equal(b[0].posted, '2026-12-01');
  const g = JSON.parse(F('greenhouse.json'));
  const near = fromGreenhouse(g, { key: 'x', name: 'X' });
  const all = fromGreenhouse(g, { key: 'x', name: 'X', home: true });
  a.deepEqual(
    near.map(j => j.town),
    ['Louisville', 'Centennial'],
  );
  a.equal(near[0].cat, 'science');
  a.deepEqual(near[0].pay, { min: 26.92, max: 33.17, per: 'hour' });
  a.equal(near[1].closes, '2027-01-25');
  a.equal(all.filter(j => j.town === HOME).length, 2);
});
test('a clinic whose name gives no town is looked up once, then remembered', async () => {
  const host = 'https://imh.wd108.myworkdayjobs.com';
  const u = JSON.parse(F('imh-ma.json')).jobPostingInfo.externalUrl;
  const far = `${host}/IntermountainCareers/job/Park-City-Hospital/Nurse_R1`;
  const utah = `${host}/IntermountainCareers/job/Murray-UT/Nurse_R2`;
  let calls = [];
  const web = async x => {
    calls.push(x);
    if (x.endsWith('robots.txt')) return 'User-agent: *\nAllow: /IntermountainCareers/';
    if (x.endsWith('siteMap.xml')) return [u, far, utah].map(z => `<loc>${z}</loc>`).join('');
    return x.includes('Park-City')
      ? F('imh-ma.json').replace('Thornton', 'Park City').replace('Colorado', 'Utah')
      : F('imh-ma.json');
  };
  const places = {};
  const one = await workday(E.imh, [], '2026-12-23', { fetchText: web, pause: 0, places });
  a.deepEqual(
    one.map(j => j.town),
    ['Thornton'],
  );
  a.equal(calls.length, 4);
  a.deepEqual(places, { 'imh:Larkridge Clinic': 'Thornton', 'imh:Park City Hospital': 0 });
  calls = [];
  await workday(E.imh, one, '2026-12-24', { fetchText: web, pause: 0, places });
  a.equal(calls.length, 2);
});
