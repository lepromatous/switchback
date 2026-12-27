// Runs the real morning job in a scratch folder with recorded responses in place of the internet.
import test from 'node:test';
import a from 'node:assert/strict';
import { mkdtempSync, cpSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
const root = new URL('..', import.meta.url).pathname;
function morning(dir, down = '') {
  return spawnSync('node', ['--import', join(dir, 'fake.mjs'), 'collector/run.mjs'], {
    cwd: dir,
    encoding: 'utf8',
    env: { ...process.env, DOWN: down, USAJOBS_KEY: '', REMOTE: 'off', GAP: '1', REST: '1' },
  });
}
test('two mornings, one with sources down', { timeout: 120000 }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'jobs-'));
  for (const d of ['collector', 'public', 'test', 'package.json'])
    cpSync(join(root, d), join(dir, d), { recursive: true, dereference: true }); // public can be a link to the live page: copy the files, never write through the link
  cpSync(join(root, 'examples/denver'), join(dir, 'public/community'), { recursive: true, dereference: true });
  writeFileSync(join(dir, 'public/data/jobs.json'), '[]');
  writeFileSync(join(dir, 'public/data/status.json'), '{}');
  const E = JSON.parse(readFileSync(join(dir, 'public/community/employers.json')));
  E.governmentjobs = E.governmentjobs.slice(0, 3);
  E.workday = E.workday.filter(e => ['denver', 'dhealth', 'jeffco', 'rtd', 'kbi'].includes(e.id));
  E.oracle = [];
  E.bamboohr = [];
  E.published = [];
  E.waypoint = []; // The two-day hospital feed and outage fixture lives in hospitals.test.mjs.
  E.federalCourts = false;
  E.greenhouse = [{ key: 'umojabiopharma', name: 'Umoja Biopharma' }];
  E.lever = [{ key: 'fetchpackage', name: 'Fetch' }];
  E.ashby = [{ key: 'thinkorbital', name: 'ThinkOrbital' }];
  writeFileSync(join(dir, 'public/community/employers.json'), JSON.stringify(E));
  writeFileSync(
    join(dir, 'fake.mjs'),
    `
import { readFileSync as r } from 'node:fs'; const F = f => r(new URL('test/fixtures/' + f, import.meta.url), 'utf8');
const J = { denver: 'denver-utility', denverhealth: 'dhealth-custodian', jefferson: 'jeffco-hvac', rtddenver: 'rtd-body', jsrglobal: 'kbi' }, API = { 'boards-api': 'greenhouse.json', api: 'lever.json' };
const NOW = Date.parse('2026-12-23T18:00:00Z'), Real = Date; globalThis.Date = class extends Real { constructor(...x) { x.length ? super(...x) : super(NOW); } static now() { return NOW; } };
globalThis.fetch = async u => { u = new URL(u); const ok = s => new Response(s), h = u.hostname.split('.')[0];
  if (process.env.DOWN && u.hostname.includes(process.env.DOWN)) return new Response('', { status: 403 });
  if (u.pathname === '/robots.txt') return ok('User-agent: *\\nDisallow: /refreshFacet/');
  if (J[h]) { const d = F(J[h] + '.json'); if (u.pathname.endsWith('siteMap.xml')) return ok('<urlset><url><loc>' + JSON.parse(d).jobPostingInfo.externalUrl + '</loc></url></urlset>'); return ok(d); }
  if (h === 'www') { const k = u.searchParams.get('agency'); return ok(k === 'thornton' ? F('thornton.xml') : k === 'colorado' ? F('colorado.xml') : '<Error>Invalid agency</Error>'); }
  if (u.hostname === 'api.ashbyhq.com') return ok(F('ashby.json')); if (API[h]) return ok(F(API[h]));
  return new Response('', { status: 404 }); };`,
  );
  let r = morning(dir);
  a.equal(r.status, 0, r.stderr);
  let jobs = JSON.parse(readFileSync(join(dir, 'public/data/jobs.json')));
  let st = JSON.parse(readFileSync(join(dir, 'public/data/status.json')));
  a.equal(jobs.length, 12);
  a.equal(st.jobs, 12);
  a.equal(st.firstLook, undefined);
  a.ok(st.sources.every(s => !s.problem));
  a.ok(jobs.every(j => j.first === '2026-12-23'));
  r = morning(dir, 'denverhealth');
  a.equal(r.status, 0, r.stderr);
  jobs = JSON.parse(readFileSync(join(dir, 'public/data/jobs.json')));
  st = JSON.parse(readFileSync(join(dir, 'public/data/status.json')));
  a.equal(jobs.length, 12, 'yesterday’s jobs stay up for a source that is down');
  a.match(st.sources.find(s => s.src === 'dhealth').problem, /403/);
  r = morning(dir, '.');
  a.equal(r.status, 0, 'everything down: still serves the last good list');
  a.equal(JSON.parse(readFileSync(join(dir, 'public/data/jobs.json'))).length, 12);
});
