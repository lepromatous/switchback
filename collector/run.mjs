// The collector: read every employer's list, remove repeats, remember when each posting was first seen, write plain files.
// `npm run collect` runs it by hand. GitHub runs it every three hours (.github/workflows/jobs.yml).
import { readFile, writeFile, appendFile, mkdir } from 'node:fs/promises';
import { localDay, sleep } from './lib.mjs';
import { kind } from './rules.mjs';
import { shape } from './job.mjs';
import { merge, remember } from './history.mjs';
import { allWorkday } from './workday-run.mjs';
import { governmentjobs } from './sources/governmentjobs.mjs';
import { greenhouse } from './sources/greenhouse.mjs';
import { lever } from './sources/lever.mjs';
import { ashby } from './sources/ashby.mjs';
import { oracle } from './sources/oracle.mjs';
import { bamboohr } from './sources/bamboohr.mjs';
import { hospitalJobs } from './sources/hospitals.mjs';
import { published } from './sources/published.mjs';
import { alternateFeeds, retained, supplement } from './alternates.mjs';
import { coloradoCourts, courts } from './sources/courts.mjs';
import { usajobs } from './sources/usajobs.mjs';
import { himalayas, jobicy, trim, onlyNew } from './sources/remote.mjs';

// Eight short runs a day fit in GitHub's free minutes, and give a busy site time to recover.
const MINUTES = 5;
const MOST_REMOTE = 1000;

const load = (file, otherwise) =>
  readFile(file, 'utf8')
    .then(JSON.parse)
    .catch(() => otherwise);

const { env } = process;
const today = localDay();
const stop = Date.now() + MINUTES * 60e3;
const employers = JSON.parse(await readFile('public/community/employers.json', 'utf8'));
const local = await load('public/community/local-jobs.json', []);
const before = await load('public/data/jobs.json', []);
const status = await load('public/data/status.json', {});
const seen = await load('history/seen.json', {}); // every posting: when it appeared and when it went
const places = await load('history/places.json', {}); // branches whose names don't say where they are

const collected = []; // jobs
const report = []; // one line for each source, shown on the site
const good = new Set(); // sources read without trouble, so a missing posting there has closed

const last = src => status.sources?.find(s => s.src === src);
const oldBy = src => before.filter(job => job.src === src);

/**
 * Reads one source and notes how it went. If it fails, its earlier jobs stay up for three days, or two weeks if it was
 * only out of reach. The site says when they were last seen.
 *   again: read it on every run, not once a day
 *   once: even after a failure, wait until tomorrow to try again
 *   quiet: don't report a failure, because this one was only a guess
 */
async function step(src, name, read, { again = false, once = false, quiet = false, keepName = false } = {}) {
  const was = last(src);
  const backup = alternates.get(src);
  if ((once && was?.attempted === today) || (!again && was?.day === today && !was.problem && !was.left)) {
    collected.push(...oldBy(src));
    if (!was.problem && !was.backup) good.add(src);
    report.push(was);
    return;
  }
  try {
    const jobs = await read();
    if (jobs === null) return; // there's no list at that address
    if (!jobs.length && (backup || oldBy(src).length > 5)) throw new Error('came back empty');
    // A full direct listing supersedes any temporary last-seen markers.
    for (const j of jobs) delete j.lastConfirmed;
    collected.push(...jobs);
    good.add(src);
    report.push({
      src,
      name: keepName ? name : (jobs[0]?.emp ?? name),
      jobs: jobs.length,
      day: today,
      left: jobs.left || undefined,
    });
  } catch (error) {
    const day = was?.day ?? null;
    if (backup) {
      const feeds = await backup;
      const { jobs, confirmed } = supplement(oldBy(src), day, today, feeds.map(f => f.jobs));
      if (confirmed) {
        const via = feeds.map(f => f.name).join(' + ');
        collected.push(...jobs);
        report.push({ src, name, jobs: jobs.length, day: today, backup: via, confirmed });
        console.log(`${name} via ${via}: ${confirmed} confirmed, ${jobs.length - confirmed} retained`);
        return;
      }
    }
    const keep = retained(oldBy(src), day, today, error.later || was?.backup ? 14 : 3);
    collected.push(...keep);
    if (!quiet || keep.length)
      report.push({
        src,
        name,
        jobs: keep.length,
        day,
        attempted: once || backup ? today : undefined,
        problem: String(error.message ?? error),
      });
    console.warn(`! ${name}: ${error.message}`);
  }
}

/** Every employer on one hiring system, one after another. */
async function each(list, prefix, read, options = () => ({}), pause = 1100) {
  for (const employer of list ?? []) {
    const src = employer.key ? `${prefix}-${employer.key}` : employer.id;
    await step(src, employer.name ?? employer.key, () => read(employer, oldBy(src)), options(employer));
    await sleep(pause);
  }
}

const named = { keepName: true };
const alternates = new Map();
const hospitals = each(employers.waypoint, 'wp', e => hospitalJobs(e, { stop }), () => ({ once: true }));
const workday = (employers.workday ?? []).filter(e => {
  const was = last(e.id);
  if (!was?.backup || was.day !== today) return true;
  collected.push(...oldBy(e.id));
  report.push(was);
  return false;
});
for (const [id, result] of alternateFeeds(workday, { hospitals, last, oldBy, today, stop }))
  alternates.set(id, result);
const daily = [
  each(employers.governmentjobs, 'gov', governmentjobs, e => ({ quiet: !e.confirmed }), 0),
  each(employers.greenhouse, 'gh', greenhouse),
  each(employers.lever, 'lv', lever),
  each(employers.ashby, 'ab', ashby),
  each(employers.bamboohr, 'bb', (e, old) => bamboohr(e, old, { stop })),
  hospitals,
  // Each of these is a different company's website, so they can be read side by side.
  ...(employers.published ?? []).map(e =>
    each(
      [e],
      'pl',
      (employer, old) => published(employer, old, { stop, places }),
      () => ({ once: e.once }),
    ),
  ),
  each(
    employers.oracle,
    'or',
    (e, old) => oracle(e, old, today, { stop }),
    () => ({ again: true }),
    0,
  ),
  allWorkday({
    employers: workday,
    lastRead: src => (last(src)?.problem ? '' : (last(src)?.day ?? '')),
    step: (src, name, read) => step(src, name, read, { again: true }),
    oldBy,
    places,
    stop,
    today,
  }),
];
if (employers.federalCourts) {
  const was = last('courts');
  if (employers.federalCourts.colorado && (was?.problem || was?.backup) && was?.day !== today && was?.attempted !== today)
    alternates.set('courts', coloradoCourts(oldBy('courts')).then(
      jobs => [{ name: 'Colorado courts', jobs }],
      error => { console.warn('Colorado courts', error.message); return []; },
    ));
  daily.push(step('courts', 'Federal courts', () => courts(oldBy('courts'), { stop }), named));
}
if (env.REMOTE !== 'off')
  daily.push(
    step('rb-himalayas', 'Himalayas (remote jobs)', () => himalayas(oldBy('rb-himalayas'), today, { stop }), named),
    step('rb-jobicy', 'Jobicy (remote jobs)', () => jobicy(oldBy('rb-jobicy'), today, { stop }), named),
  );
// Different hiring systems side by side; within one, a request at a time.
await Promise.all([...daily, ...alternates.values()]);
// When a direct import is down or partial, give visitors the original employer board as well.
for (const e of employers.workday ?? []) {
  const entry = report.find(s => s.src === e.id);
  if (entry?.problem || entry?.backup) entry.careers = e.sites.map(site => 'https://' + e.host + '/' + site);
}
if (employers.usajobs && env.USAJOBS_KEY && env.USAJOBS_EMAIL)
  await step('usajobs', 'Federal jobs, from USAJOBS', () => usajobs(employers.usajobs, env), { ...named, again: true });
if (local.length)
  await step('local', 'Neighborhood employers', () => local.map(job => shape({ ...job, src: 'local' })), {
    again: true,
  });
report.sort((a, b) => a.name.localeCompare(b.name));

// A remote job is dropped when we already list it from the employer. The two remote boards also share many jobs.
const own = collected.filter(job => !job.via);
const remote = collected.filter(job => job.via && !(job.until && job.until < today));
const jobs = merge([own, trim(onlyNew(remote, own), MOST_REMOTE)], today);
if (!jobs.length) throw new Error('No jobs from any source. Leaving the last list in place.');
for (const job of jobs) {
  const now = kind(job.title); // sorting rules improve over time, so postings read earlier are sorted again
  if (now !== 'other') job.cat = now;
}
const closed = remember(jobs, seen, today, good);
jobs.sort((a, b) => (b.posted ?? '').localeCompare(a.posted ?? '') || a.title.localeCompare(b.title));

// One job per line keeps each day's change small and readable.
const lines = (open, rows, close) => `${open}\n${rows.join(',\n')}\n${close}\n`;
const pairs = object => Object.entries(object).map(([k, v]) => `${JSON.stringify(k)}:${JSON.stringify(v)}`);
await mkdir('history', { recursive: true });
await mkdir('public/data', { recursive: true });
await writeFile(
  'public/data/jobs.json',
  lines(
    '[',
    jobs.map(job => JSON.stringify(job)),
    ']',
  ),
);
await writeFile('public/data/status.json', JSON.stringify({ day: today, jobs: jobs.length, sources: report }, null, 1));
await writeFile('history/seen.json', lines('{', pairs(seen), '}'));
await writeFile('history/places.json', lines('{', pairs(places), '}'));
if (closed.length)
  await appendFile(
    'history/closed.csv',
    closed.map(row => row.map(x => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\n') + '\n',
  );

const working = report.filter(source => !source.problem).length;
console.log(`${jobs.length} jobs from ${working} sources; ${closed.length} closed since the last run`);
