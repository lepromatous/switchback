// `npm run check`: reads the community files and says, in plain words, what's wrong or still missing.
import { load, exists, PLACE } from './files.mjs';

const wrong = [];
const missing = [];
const say = (ok, list, message) => ok || list.push(message);

const open = async file => {
  try {
    return await import(new URL(`../${PLACE}${file}`, import.meta.url));
  } catch (error) {
    wrong.push(`${file} can't be read. Usually a comma, quote or bracket is missing. ${error.message}`);
    return null;
  }
};
const openList = file => {
  try {
    return JSON.parse(load(PLACE + file));
  } catch (error) {
    wrong.push(`${file} can't be read. Usually a comma, quote or bracket is missing. ${error.message}`);
    return null;
  }
};
const settings = (await open('settings.js'))?.default;
const towns = await open('towns.js');
const help = await open('help.js');
const employers = openList('employers.json');
const local = openList('local-jobs.json');

const { TOWNS = {}, SHARED = [], LANDMARKS = {}, COUNTIES = {} } = towns ?? {};
const isTown = name => Object.hasOwn(TOWNS, name);
const isLink = url => /^https:\/\/[^\s]+\.[^\s]+/.test(url ?? '');

if (settings) {
  say(
    /^https:\/\/.+\/$/.test(settings.address ?? ''),
    wrong,
    'settings.js: address has to start with https:// and end with a slash.',
  );
  say(
    !/example\.org/.test(settings.address ?? ''),
    missing,
    'settings.js: address is still example.org. Put your real one, then run "npm run page".',
  );
  say(isTown(settings.city), wrong, `settings.js: city is "${settings.city}", which isn't in towns.js.`);
  say(
    settings.states?.length && settings.states.every(s => /^[A-Z]{2}$/.test(s.code) && s.name),
    wrong,
    'settings.js: each state needs a two-letter code and a name.',
  );
  try {
    new Intl.DateTimeFormat('en', { timeZone: settings.timeZone || 'none' });
  } catch {
    wrong.push(`settings.js: "${settings.timeZone}" isn't a time zone's name. It should look like America/Chicago.`);
  }
  say(
    settings.mailFrom,
    missing,
    'settings.js: mailFrom is empty, so nobody gets emails about notes or new volunteers.',
  );
  const page = load('public/index.html');
  say(page.includes(`content="${settings.address}"`), wrong, 'The page still has an old address. Run "npm run page".');
  const codes = settings.states?.map(s => s.code) ?? [];
  for (const [name, [lat, lon, state]] of Object.entries(TOWNS)) {
    say(
      Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && lat !== undefined && lon !== undefined,
      wrong,
      `towns.js: ${name} needs a latitude, then a longitude.`,
    );
    say(
      !state || codes.includes(state),
      wrong,
      `towns.js: ${name} is in ${state}, which isn't one of the states in settings.js.`,
    );
  }
}
for (const name of SHARED) say(isTown(name), wrong, `towns.js: SHARED has "${name}", which isn't in TOWNS.`);
for (const [list, title] of [
  [LANDMARKS, 'LANDMARKS'],
  [COUNTIES, 'COUNTIES'],
])
  for (const [says, name] of Object.entries(list))
    say(isTown(name), wrong, `towns.js: ${title} puts "${says}" in "${name}", which isn't in TOWNS.`);

if (help) {
  say(help.CENTERS.length, missing, 'help.js: no job centers yet. They are the part people can’t get from a website.');
  for (const c of help.CENTERS) {
    say(isTown(c.town), wrong, `help.js: "${c.name}" is in "${c.town}", which isn't in towns.js.`);
    say(c.hours?.length === 2, wrong, `help.js: "${c.name}" needs its hours twice, in English and Spanish.`);
  }
  for (const s of [...help.CENTERS, ...help.SITES, ...help.MORE])
    say(isLink(s.url), wrong, `help.js: "${s.name}" needs an address that starts with https://`);
  for (const s of help.MORE)
    say(s.says?.length === 2, wrong, `help.js: "${s.name}" needs its line twice, in English and Spanish.`);
}

if (employers) {
  const systems = ['governmentjobs', 'workday', 'oracle', 'bamboohr', 'greenhouse', 'lever', 'ashby', 'published', 'waypoint'];
  const all = systems.flatMap(system => employers[system] ?? []);
  for (const name of Object.keys(employers))
    say(
      [...systems, 'usajobs', 'federalCourts'].includes(name),
      wrong,
      `employers.json: "${name}" isn't a hiring system this site reads.`,
    );
  say(
    all.length >= 5,
    missing,
    `employers.json: ${all.length || 'no'} employers so far. Start with your city, county, schools, hospitals and transit.`,
  );
  for (const system of systems) {
    const ids = (employers[system] ?? []).map(e => e.id ?? e.key);
    for (const id of new Set(ids.filter((x, i) => ids.indexOf(x) !== i)))
      wrong.push(`employers.json: "${id}" is under ${system} twice.`);
  }
  for (const e of all)
    if (e.town)
      say(isTown(e.town), wrong, `employers.json: ${e.name ?? e.key} is in "${e.town}", which isn't in towns.js.`);
  for (const e of [...(employers.workday ?? []), ...(employers.oracle ?? [])])
    say(
      e.id && e.name && e.host,
      wrong,
      `employers.json: ${e.name ?? e.id ?? 'one entry'} needs an id, a name and a host.`,
    );
}
for (const e of employers?.waypoint ?? [])
  say(
    e.key && e.name && e.system && /^[a-z0-9.-]+$/i.test(e.host ?? ''),
    wrong,
    `employers.json: "${e.name ?? e.key ?? 'one entry'}" needs a key, a name, a Waypoint system and a careers host.`,
  );
for (const e of employers?.published ?? [])
  say(
    e.key && e.name && isLink(e.list ?? e.search),
    wrong,
    `employers.json: ${e.name ?? e.key ?? 'one entry'} needs a key, a name and its list's https:// address.`,
  );
for (const job of local ?? []) {
  say(
    job.id && job.emp && job.title && isLink(job.url),
    wrong,
    `local-jobs.json: "${job.title ?? job.id}" needs an id, emp, title and an https:// url.`,
  );
  say(isTown(job.town), wrong, `local-jobs.json: "${job.title}" is in "${job.town}", which isn't in towns.js.`);
}
say(exists(`${PLACE}picture.svg`), wrong, 'picture.svg is missing. Copy the one in tools/starter/.');

for (const line of wrong) console.log(`✗ ${line}`);
for (const line of missing) console.log(`• ${line}`);
if (wrong.length) {
  console.log(`\n${wrong.length} to fix.`);
  process.exit(1);
}
console.log(missing.length ? '\nNothing is broken. The points above are still to do.' : 'Everything is in order.');
