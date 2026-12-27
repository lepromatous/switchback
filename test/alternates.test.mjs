import test from 'node:test';
import assert from 'node:assert/strict';
import { supplement, retained } from '../collector/alternates.mjs';
import { applicationLink } from '../collector/sources/workday.mjs';
import { hospitalJobs } from '../collector/sources/hospitals.mjs';
import { careerJobs, targetJobs, boardJobs } from '../collector/sources/employer-pages.mjs';
import { coloradoCourts } from '../collector/sources/courts.mjs';

const employer = { id: 'dhealth', name: 'Denver Health', waypoint: 'Denver Health',
  host: 'denverhealth.wd1.myworkdayjobs.com', sites: ['DHHA-Main'] };
const today = '2026-12-27';
const link = 'https://' + employer.host + '/DHHA-Main/job/Denver/Technician_R18756-1';
const opts = ask => ({ today, wait: 0, ask: async url => url.endsWith('/robots.txt') ? '' : ask(url) });

test('Waypoint validates employer, requisition, city, freshness and pagination independently of the old list', async () => {
  const good = { hospital_system: employer.name, job_id: 'R18756', title: 'Technician', city: 'Longmont',
    state: 'CO', scraped_at: today, apply_url: link + '?source=Waypoint' };
  const page = jobs => JSON.stringify({ total: jobs.length, count: jobs.length, next_offset: null, jobs });
  const list = await hospitalJobs(employer, opts(() => page([good, good])));
  assert.deepEqual(list.map(j => [j.id, j.url, j.town]), [['dhealth-R18756', link, 'Longmont']]);
  const bad = [{ hospital_system: 'Other' }, { state: 'UT' }, { city: 'Durango' }, { scraped_at: '2026-12-14' },
    { job_id: 'R111' }, { apply_url: link.replace('DHHA-Main', 'StaffOnly') }, { apply_url: link.replace('.com/', '.com.fake/') }];
  await assert.rejects(hospitalJobs(employer, opts(() => page(bad.map(x => ({ ...good, ...x }))))), /no local/);
  assert.equal(applicationLink(link + '/apply', employer, 'R18756'), link);
  assert.equal(applicationLink(link + '/apply', employer, 'R1875'), undefined);
});

test('a second public source preserves full details, never refreshes omitted jobs and honors expiry', () => {
  const old = [{ id: 'a', pay: 16, full: true }, { id: 'b' }, { id: 'c', closes: '2026-12-25' }];
  const hit = { id: 'a', title: 'New title', full: false, url: link };
  const res = supplement(old, '2026-12-23', today, [[hit], [hit, { id: 'd' }]]);
  assert.equal(res.confirmed, 2);
  assert.equal(res.jobs[0].pay, 16);
  assert.equal(res.jobs[1].lastConfirmed, '2026-12-23');
  assert.deepEqual(retained(res.jobs, today, '2027-01-07').map(j => j.id), ['a', 'd']);
  assert.equal(supplement(res.jobs, today, '2026-12-28', [[{id:'b'}]]).jobs[1].lastConfirmed, undefined);
});

test('career search keeps Colorado on later pages and accepts a secondary local location', async () => {
  const e = { ...employer, careers: 'https://example.org/' };
  const row = { jobId: 'R18756', title: 'Clinic [Assistant]', city: 'Denver', state: 'NC', applyUrl: link + '/apply' };
  const seen = [];
  const jobs = await careerJobs(e, opts(url => {
    seen.push(url);
    return JSON.stringify({ totalHits: 2, data: { jobs: seen.length === 1 ? [row] :
      [{ ...row, multi_location_array: [{ location: 'Lafayette, CO, United States' }] }] } });
  }));
  assert.equal(seen[1], e.careers + 'search-results?keywords=Colorado&from=1');
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].town, 'Lafayette');
  await assert.rejects(careerJobs(e, opts(() => '{"totalHits":10,"data":{"jobs":[]}}')), /repeated/);
});

test('Target reads only nearby postings and keeps the same number across imports', async () => {
  const e = { id: 'target', targetState: 'colorado', name: 'Target' };
  let requests = 0;
  const config = opts(url => {
    if (url.includes('/states/')) return ['Denver','Grand Junction'].map(t =>
      `<p><span>123 Main St, ${t}, CO 80000</span><a href="/jobs/w1/23/associate">Associate</a></p>`).join('');
    requests++;
    return '<script type="application/ld+json">{"@type":"JobPosting","identifier":"R123","title":"Associate"}</script>';
  });
  const jobs = await targetJobs(e, [], config);
  assert.equal(jobs[0].id, 'target-R123');
  await targetJobs(e, jobs, config);
  assert.equal(requests, 1);
});

test('a multi-location career board uses stable employer IDs and matching local towns only', async () => {
  const e = { id:'ng', name:'Northrop', board:{ origin:'https://example.org', domain:'ngc.com' } };
  const job = { id:100, displayJobId:'R712', positionUrl:'/careers/job/100', name:'Estimator',
    standardizedLocations:['Boulder, MT, US','Aurora, CO, US'] };
  const jobs = await boardJobs(e, opts(() => JSON.stringify({ data:{ count:2, positions:[job, { ...job, id:101, positionUrl:'//other' }] } })));
  assert.deepEqual(jobs.map(j => [j.id, j.town]), [['ng-R712', 'Aurora']]);
});

test('Colorado court notices preserve national job IDs without treating unrelated links as openings', async () => {
  const old = [{ id:'court-1', emp:'Colorado District Court', title:'Law Clerk', url:'https://www.uscourts.gov/careers/current-job-openings/1' }];
  const page = '<a href="?FileID=8">Form</a><span id="ctl_Label_jobs"><a href="?FileID=321">REVISED Law Clerk</a></span>';
  const jobs = await coloradoCourts(old, opts(() => page));
  assert.deepEqual(jobs.map(j => j.id), ['court-1']);
  assert.match(jobs[0].url, /EmploymentOpportunities.aspx\?FileID=321$/);
});

test('a featured listing confirms only a matching local employer link', async () => {
  const { featuredJobs } = await import('../collector/sources/employer-pages.mjs');
  const row = (city, href) => `<tr><td>Designer</td><td>Sales</td><td>${city}, CO</td><td><a href="${href}">Apply</a></td></tr>`;
  const jobs = await featuredJobs({ ...employer, featured:'https://example.org/jobs' },
    opts(() => row('Denver', link) + row('Aspen', link) + row('Denver', 'https://example.org/jobs_R123')));
  assert.deepEqual(jobs.map(j => j.id), ['dhealth-R18756']);
});

test('a board rate limit stops further requests without discarding the earlier page', async () => {
  const e = { id:'nv', name:'NVIDIA', board:{ origin:'https://example.org', domain:'example.org' } };
  const row = { id:1, displayJobId:'JR123', positionUrl:'/careers/job/1', name:'Assistant',
    standardizedLocations:['Boulder, CO, US'] };
  let n = 0;
  const list = await boardJobs(e, opts(() => {
    if (++n > 1) throw Object.assign(new Error('too many requests'), { status:429 });
    return JSON.stringify({ data:{ count:4, positions:[row] } });
  }));
  assert.equal(n, 2);
  assert.equal(list[0].id, 'nv-JR123');
});
