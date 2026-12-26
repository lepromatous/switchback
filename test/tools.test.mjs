import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { identify } from '../tools/systems.mjs';

test('add-employer knows each hiring system by its address', () => {
  const cases = {
    'https://acme.wd1.myworkdayjobs.com/en-US/Careers/job/Olathe-KS/Nurse_R1': {
      system: 'workday',
      host: 'acme.wd1.myworkdayjobs.com',
      sites: ['Careers'],
    },
    'https://wd5.myworkdaysite.com/recruiting/acme/External': {
      system: 'workday',
      host: 'acme.wd5.myworkdayjobs.com',
      sites: ['External'],
    },
    'https://www.governmentjobs.com/careers/KansasCity?page=2': { system: 'governmentjobs', key: 'kansascity' },
    'https://job-boards.greenhouse.io/acme/jobs/123': { system: 'greenhouse', key: 'acme' },
    'https://boards.greenhouse.io/embed/job_board?for=acme': { system: 'greenhouse', key: 'acme' },
    'https://jobs.lever.co/acme/abc': { system: 'lever', key: 'acme' },
    'https://jobs.ashbyhq.com/Acme': { system: 'ashby', key: 'Acme' },
    'https://acme.bamboohr.com/careers/33': { system: 'bamboohr', key: 'acme' },
    'https://abcd.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1/requisitions': {
      system: 'oracle',
      host: 'abcd.fa.us2.oraclecloud.com',
      site: 'CX_1',
    },
    'https://www.acme.org/careers': null,
    'https://www.bamboohr.com/pricing': null,
    'not an address': null,
  };
  for (const [address, expected] of Object.entries(cases)) assert.deepEqual(identify(address), expected, address);
});

test('a new community from nothing: setup writes files that pass the check, on both sides of a state line', () => {
  const root = new URL('..', import.meta.url).pathname;
  const dir = mkdtempSync(join(tmpdir(), 'community-'));
  for (const d of ['collector', 'tools', 'package.json']) cpSync(join(root, d), join(dir, d), { recursive: true });
  cpSync(join(root, 'examples/denver'), join(dir, 'examples/denver'), { recursive: true, dereference: true });
  mkdirSync(join(dir, 'public'));
  for (const f of ['places.js', 'find.js', 'index.html'])
    cpSync(join(root, 'public', f), join(dir, 'public', f), { dereference: true });
  cpSync(join(root, 'examples/denver'), join(dir, 'public/community'), { recursive: true, dereference: true });
  const run = (...args) => spawnSync('node', args, { cwd: dir, encoding: 'utf8' });
  const made = run(
    'tools/setup.mjs',
    '--city',
    'kansas city',
    '--state',
    'mo',
    '--yes',
    '--name',
    "KC's Jobs",
    '--address',
    'https://jobs.example.com',
  );
  assert.equal(made.status, 0, made.stderr);
  const checked = run('tools/check.mjs');
  assert.equal(checked.status, 0, checked.stdout);
  assert.match(checked.stdout, /no employers so far/);
  assert.doesNotMatch(readFileSync(join(dir, 'public/index.html'), 'utf8'), /Denver|share\.png/);
  assert.match(
    readFileSync(join(dir, 'public/index.html'), 'utf8'),
    /<title>KC's Jobs: jobs around Kansas City<\/title>/,
  );
  writeFileSync(
    join(dir, 'ask.mjs'),
    `import { metro, town, stateOf } from './public/places.js';
     console.log(JSON.stringify(['Overland Park, KS', 'Independence, MO', 'Independence, OH', 'Kansas City, Kansas', 'Kansas City', 'Lees Summit, MO', 'St. Louis, MO', 'Wichita, KS', 'Denver, CO'].map(metro).concat(stateOf('Olathe'), stateOf('Kansas City'))));`,
  );
  assert.deepEqual(JSON.parse(run('ask.mjs').stdout), [
    'Overland Park',
    'Independence',
    false,
    'Kansas City',
    'Kansas City',
    "Lee's Summit",
    false,
    false,
    false,
    'KS',
    'MO',
  ]);
  // A mistake is explained in words.
  writeFileSync(join(dir, 'public/community/employers.json'), '{ "workday": [ }');
  const broken = run('tools/check.mjs');
  assert.equal(broken.status, 1);
  assert.match(broken.stdout, /employers\.json can't be read/);
});
