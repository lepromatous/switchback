// `npm run add-employer -- ADDRESS`: works out which hiring system an employer uses, tries it, and adds it to employers.json.
//
//   npm run add-employer -- https://acme.wd1.myworkdayjobs.com/Careers "Acme Health" --town Olathe
//
// ADDRESS is the employer's job page, or its careers page if that links to one.
//   --town NAME   where its jobs are, for an employer in one town
//   --try         only try it, change nothing
import settings from '../public/community/settings.js';
import { TOWNS } from '../public/community/towns.js';

import { get, decode, localDay, UA } from '../collector/lib.mjs';
import { load, save, options, quit, employersText, PLACE } from './files.mjs';
import { identify, CANT } from './systems.mjs';
import { governmentjobs } from '../collector/sources/governmentjobs.mjs';
import { greenhouse } from '../collector/sources/greenhouse.mjs';
import { lever } from '../collector/sources/lever.mjs';
import { ashby } from '../collector/sources/ashby.mjs';
import { oracle } from '../collector/sources/oracle.mjs';
import { bamboohr } from '../collector/sources/bamboohr.mjs';
import { published, addresses, factsOn } from '../collector/sources/published.mjs';
import { planWorkday, finishWorkday } from '../collector/sources/workday.mjs';

/** The employer's own list of job pages, when it publishes one with facts on each page. */
async function ownList(address) {
  const { origin, hostname } = new URL(address);
  const robots = await get(`${origin}/robots.txt`, { tries: 1 }).catch(() => '');
  const listed = [...robots.matchAll(/^\s*sitemap:\s*(\S+)/gim)].map(m => m[1]);
  for (const list of [...listed, `${origin}/sitemap.xml`].filter(url => url.startsWith(origin)).slice(0, 3)) {
    const all = await addresses(list, url => get(url, { tries: 1 }), 3).catch(() => []);
    const job = all.find(url => /\/jobs?\/.*\d/i.test(url));
    if (job && factsOn(await get(job, { tries: 1 }).catch(() => '')))
      return { system: 'published', key: hostname.split('.').slice(-2)[0], list };
  }
  return null;
}

const given = options(process.argv.slice(2), ['try']);
const [address, name] = given.words;
if (!address || !/^https?:\/\//.test(address))
  quit(
    'Give the address of an employer’s job page:\n  npm run add-employer -- https://acme.wd1.myworkdayjobs.com/Careers "Acme Health"',
  );
if (given.town && !TOWNS[given.town])
  quit(`"${given.town}" isn't in towns.js. Its towns are: ${Object.keys(TOWNS).join(', ')}.`);

let found = identify(address);
if (!found) {
  console.log('That address isn’t a hiring system’s own, so I’m looking for one on the page…');
  const page = await get(address, { tries: 1 }).catch(error =>
    quit(`I couldn't open the page: ${error.message}. Try the address you land on after tapping a job.`),
  );
  const links = decode(page).match(/https?:\\?\/\\?\/[^\s"'<>)]+/g) ?? [];
  found = links.map(link => identify(link.replace(/\\/g, ''))).find(Boolean) ?? (await ownList(address));
  if (!found) {
    const cant = CANT.find(([pattern]) => pattern.test(address) || pattern.test(page))?.[1];
    quit(
      `${cant ? `This employer uses ${cant}, which this site can't read.` : 'I found no hiring system I know on that page.'}\n` +
        'Open one of its jobs and try the address you land on. If that fails too, add the employer to SITES in\n' +
        'public/community/help.js, so searches link to its own job page.',
    );
  }
}

const { system, ...entry } = found;
const employers = JSON.parse(load(`${PLACE}employers.json`));
const list = (employers[system] ??= []);
const twin = list.find(
  e => (e.key ?? e.host + (e.site ?? e.sites)) === (entry.key ?? entry.host + (entry.site ?? entry.sites)),
);
if (twin && !given.try) quit(`${twin.name ?? twin.key} is already on the list.`);
const id = (entry.key ?? entry.host.split('.')[0]).toLowerCase().replace(/[^a-z0-9]/g, '');
const employer = {
  ...(entry.key ? { key: entry.key } : { id: system === 'oracle' ? `or-${id}` : id }),
  name: name ?? entry.key ?? id,
  ...entry,
  ...(given.town ? { town: given.town } : {}),
};
console.log(`Hiring system: ${system}. Reading its list…`);

const quick = { stop: Date.now() }; // list the jobs without opening each one
let jobs = [];
try {
  if (system === 'governmentjobs') {
    jobs = await governmentjobs({ ...employer, name: undefined });
    if (!jobs)
      quit(
        `There is no public list at that address, or it belongs to a place outside ${settings.states.map(s => s.name).join(' and ')}.`,
      );
    employer.confirmed = true;
    if (!name && jobs[0]) employer.name = jobs[0].emp;
  } else if (system === 'workday') {
    const read = url => get(url);
    const national = { ...employer, many: true };
    const search = async (url, question) => {
      const headers = { 'user-agent': UA, 'content-type': 'application/json', accept: 'application/json' };
      const answer = await fetch(url, { method: 'POST', headers, body: JSON.stringify(question) });
      if (!answer.ok) throw new Error(`${answer.status} from ${new URL(url).host}`);
      return answer.json();
    };
    const plan = await planWorkday(national, [], { fetchText: read, ask: search, today: localDay() });
    jobs = finishWorkday(plan);
    // An employer with jobs in other places needs each job's own town checked. One that's all here doesn't.
    if (!given.town || plan.seen > jobs.length * 1.5) employer.many = true;
    if (employer.many) delete employer.town;
  } else if (system === 'oracle') jobs = await oracle(employer, [], localDay(), { stop: Date.now() + 20000 });
  else if (system === 'published') jobs = await published(employer, [], { most: 15 });
  else if (system === 'bamboohr') jobs = await bamboohr(employer, [], quick);
  else jobs = await { greenhouse, lever, ashby }[system](employer);
} catch (error) {
  quit(`Its list couldn't be read: ${error.message}. Check the address, or try again in a few minutes.`);
}

console.log(`\n${employer.name}: ${jobs.length} jobs around ${settings.city}`);
for (const job of jobs.slice(0, 6)) console.log(`  ${job.title} (${job.town})`);
if (jobs.length > 6) console.log(`  and ${jobs.length - 6} more`);
if (!jobs.length)
  console.log('  None right now. Add it anyway if you know it hires here; new jobs will show up when it posts them.');
if (system === 'published')
  console.log(
    '\nThis list is on the employer’s own website. Read its terms of use first: if they say no to robots, or to\n' +
      'showing its pages elsewhere, link to it in help.js instead.',
  );
if (!name)
  console.log(`\nIts name on the site will be "${employer.name}". Change it in employers.json if that isn't right.`);
if (given.try) console.log('\nNothing was changed.');
else {
  list.push(employer);
  save(`${PLACE}employers.json`, employersText(employers));
  console.log('\nAdded. It will be collected on the next run.');
}
