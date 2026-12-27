import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { hospitalJobs } from '../collector/sources/hospitals.mjs';
import { narrow } from '../public/filters.js';
import { search } from '../public/find.js';

const employers = JSON.parse(readFileSync(new URL('../examples/denver/employers.json', import.meta.url))).waypoint;
const uc = employers.find(e => e.key === 'uchealth');
const hca = employers.find(e => e.key === 'hca');
const row = (e, id, city) => ({
  hospital_system: e.system, hospital_name: e === hca ? 'HCA HealthONE Swedish' : 'UCHealth Clinic',
  state: 'CO', city, job_type: e === hca ? 'Per diem' : 'Full time',
  title: e === hca ? 'Patient Safety Attendant PRN' : 'RN Nights',
  apply_url: `https://${e.host}/jobs/${id}-posting?utm_source=waypoint.jobs`,
});
const page = (jobs, total = jobs.length, next_offset = null) =>
  JSON.stringify({ total, count: jobs.length, next_offset, jobs });
function collect(e, towns, answer) {
  return hospitalJobs(e, { towns, wait: 0, ask: async url => {
    const u = new URL(url);
    assert.equal(u.origin + u.pathname, 'https://jobs.waypointrecruit.com/api/v1/jobs');
    const { system, state, city, offset, limit } = Object.fromEntries(u.searchParams);
    assert.equal(system, e.system);
    assert.equal(state, 'CO');
    return answer(city, +offset, +limit);
  } });
}

test('UCHealth paginates by town and recovers overlapping postings with different page boundaries', async () => {
  const calls = [];
  const jobs = await collect(uc, ['Aurora', 'Longmont'], (city, offset, limit) => {
    calls.push([city, offset, limit]);
    if (city === 'Longmont') return page([row(uc, 104, city)]);
    if (!offset) return page([row(uc, 101, city), row(uc, 102, city)], 3, 2);
    return page([row(uc, limit === 100 ? 102 : 103, city)], 3);
  });
  assert.equal(calls.length, 5);
  assert.deepEqual(jobs.map(j => j.town), ['Aurora', 'Aurora', 'Aurora', 'Longmont']);
  const [job] = jobs;
  assert.equal(job.id, 'wp-uchealth-101');
  assert.equal(job.title, 'RN Nights');
  assert.equal(job.url, row(uc, 101, 'Aurora').apply_url);
  assert.equal(job.cat, 'nursing');
  assert.equal(job.full, false);
  assert.equal(job.hours, 'full');
  assert.deepEqual(job.shifts, ['night']);
});

test('HCA Healthcare and HealthONE find the same jobs across facilities and job categories', async () => {
  const jobs = await collect(hca, ['Englewood', 'Denver'], city => page([
    city === 'Denver' ? { ...row(hca, 702, city), title: 'Cook' } : row(hca, 701, city),
  ]));
  assert.deepEqual(jobs.map(j => j.id), ['wp-hca-701', 'wp-hca-702']);
  for (const q of ['HCA', 'HCA Healthcare', 'HealthONE']) assert.equal(search(jobs, q).list.length, 2, q);
  assert.equal(jobs[0].hours, 'oncall');
  assert.equal(jobs[0].sum, 'HCA HealthONE Swedish');
  assert.equal(jobs[1].title, 'Cook');
});

test('wrong employer, town, state and untrusted links never reach the site', async () => {
  const jobs = await collect(hca, ['Denver'], city => page([
    row(hca, 501, city), row(uc, 502, city), row(hca, 503, 'Pueblo'),
    { ...row(hca, 504, city), state: 'NC' },
    { ...row(hca, 505, city), apply_url: 'https://careers.hcahealthcare.com.example/jobs/505' },
    { ...row(hca, 506, city), apply_url: 'https://user@careers.hcahealthcare.com/jobs/506' },
  ]));
  assert.deepEqual(jobs.map(j => j.id), ['wp-hca-501']);
});

test('Boulder is in range for both employers, including a five-mile search', async () => {
  const jobs = [];
  for (const e of [uc, hca])
    jobs.push(...await collect(e, ['Boulder', 'Denver'], city => page([row(e, city === 'Boulder' ? 801 : 802, city)])));
  const nearby = narrow(jobs, { town: 'Boulder', dist: '5' }).list;
  assert.deepEqual(nearby.map(j => j.src), ['wp-uchealth', 'wp-hca']);
  assert.equal(search(jobs, 'Boulder').list.length, 2);
});

test('a broken page, empty system or unexpected link cannot wipe the prior import', async () => {
  const answer = result => collect(uc, ['Denver'], () => result);
  await assert.rejects(answer(page([row(uc, 1, 'Denver')], 2)), /incomplete/);
  await assert.rejects(answer(page([row(uc, 1, 'Denver')], 2, 0)), /incomplete/);
  await assert.rejects(answer(page([])), /no local/);
  await assert.rejects(answer(page([row(hca, 1, 'Denver')])), /no valid/);
  await assert.rejects(answer('Not JSON'), SyntaxError);
});

test('a failed hospital refresh leaves yesterday’s jobs in place and waits until the next local day', async t => {
  const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { addDays, localDay } = await import('../collector/lib.mjs');
  const root = mkdtempSync(join(tmpdir(), 'hospital-run-'));
  const cwd = process.cwd();
  const remote = process.env.REMOTE;
  t.after(() => {
    process.chdir(cwd);
    rmSync(root, { recursive: true, force: true });
    if (remote === undefined) delete process.env.REMOTE;
    else process.env.REMOTE = remote;
  });
  process.chdir(root);
  process.env.REMOTE = 'off';
  mkdirSync('public/community', { recursive: true });
  const save = (path, data) => writeFileSync('public/' + path + '.json', JSON.stringify(data));
  const load = path => JSON.parse(readFileSync('public/data/' + path + '.json'));
  save('community/employers', { waypoint: [uc, hca] });
  let blocked = false;
  const requests = [];
  t.mock.method(globalThis, 'fetch', async url => {
    requests.push(url);
    const { system, city } = Object.fromEntries(new URL(url).searchParams);
    if (system === hca.system && blocked) return new Response('Forbidden', { status: 403 });
    const e = system === uc.system ? uc : hca;
    return new Response(page(city === 'Denver' ? [row(e, 111, city)] : []));
  });
  // Skip the collector's network pauses in this offline test.
  t.mock.method(globalThis, 'setTimeout', fn => queueMicrotask(fn));
  await import('../collector/run.mjs?first');
  assert.equal(load('jobs').length, 2);
  const calls = requests.length;
  assert.ok(calls > 2);
  await import('../collector/run.mjs?cached');
  assert.equal(requests.length, calls);
  const status = load('status');
  const yesterday = addDays(localDay(), -1);
  for (const source of status.sources) source.day = yesterday;
  save('data/status', status);
  blocked = true;
  await import('../collector/run.mjs?unavailable');
  const failure = load('status').sources.find(s => s.src === 'wp-hca');
  assert.match(failure.problem, /403/);
  assert.equal(failure.day, yesterday);
  assert.equal(requests.length, calls + calls / 2 + 1);
  await import('../collector/run.mjs?later');
  assert.equal(requests.length, calls + calls / 2 + 1);
  assert.equal(load('jobs').length, 2);
  assert.equal(load('status').sources.find(s => s.src === 'wp-hca').problem, failure.problem);
});

test('named hospital searches keep their employer, role and town even without a local result', async t => {
  t.after(() => { delete globalThis.document; });
  globalThis.document = { getElementById: () => null };
  const { filterJobs, hospitalLine, isHealthSearch } = await import('../public/screens/search.js');
  const { app } = await import('../public/state.js');
  app.screen = 'jobs';
  app.jobs = [
    ...await collect(uc, ['Boulder'], city => page([row(uc, 111, city)])),
    ...await collect(hca, ['Denver'], city => page([row(hca, 222, city)])),
  ];
  app.filters.q = 'UC Health RN Boulder';
  assert.deepEqual(filterJobs().top.map(j => j.emp), ['UCHealth']);
  assert.match(hospitalLine(), /companies\/uchealth\/jobs\/\?q=RN&amp;location=Boulder%2C%20CO/);
  app.filters.q = 'HCA Healthcare (HealthONE)';
  assert.deepEqual(filterJobs().top.map(j => j.emp), [hca.name]);
  app.jobs = await collect(hca, ['Lone Tree', 'Denver'], city => page([{
    ...row(hca, city === 'Denver' ? 201 : 202, city), title: 'Cook PRN', hospital_name: 'Denver Metro',
  }]));
  for (const [q, expected] of [
    ['HealthONE cook Denver', ['Denver']],
    ['HCA Denver', ['Denver']],
    ['HCA cook Lone Tree', ['Lone Tree']],
    ['HCA cook Boulder', []],
  ]) {
    app.filters.q = q;
    const { top, also, close } = filterJobs();
    assert.deepEqual([...top, ...also, ...close].map(j => j.town), expected, q);
  }
  app.jobs = [{ ...app.jobs[0], emp: 'Another Health System', sum: 'HCA' }];
  app.vocabulary = new Set(['health', 'boulder']);
  for (const q of ['UCHealth Boulder', 'HCA Healthcare', 'HealthONE']) {
    app.filters.q = q;
    const { top, also, close, fixed } = filterJobs();
    assert.equal(fixed, null);
    assert.deepEqual([...top, ...also, ...close], []);
  }
  app.filters.town = 'Boulder';
  assert.ok(isHealthSearch());
  assert.match(hospitalLine(), /companies\/hca-healthcare\/jobs\/\?q=&amp;location=Boulder%2C%20CO/);
  assert.doesNotMatch(hospitalLine(), /uchealth/);
});
