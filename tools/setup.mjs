// `npm run setup`: starts a site for your city. It asks a few questions and writes the files in public/community/.
// To skip the questions: npm run setup -- --city "Kansas City" --state MO --name "KC Jobs" --address https://example.org/
import { lstatSync, rmSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { STATE_NAMES, STATE_CODES } from './states.mjs';
import { load, save, exists, options, quit, employersText, PLACE } from './files.mjs';

const given = options(process.argv.slice(2), ['yes', 'example']);
const asking = !given.city && process.stdin.isTTY;
const io = asking ? createInterface({ input: process.stdin, output: process.stdout }) : null;
const ask = async (name, question, usual = '') => {
  if (given[name] !== undefined) return String(given[name]).trim();
  if (!io) return usual;
  return (await io.question(`${question}${usual ? ` [${usual}]` : ''}: `)).trim() || usual;
};

const ZONES = {
  'America/New_York': 'CT DC DE FL GA IN KY MA MD ME MI NC NH NJ NY OH PA RI SC VA VT WV',
  'America/Chicago': 'AL AR IA IL KS LA MN MO MS ND NE OK SD TN TX WI',
  'America/Denver': 'CO ID MT NM UT WY',
  'America/Phoenix': 'AZ',
  'America/Los_Angeles': 'CA NV OR WA',
  'America/Anchorage': 'AK',
  'Pacific/Honolulu': 'HI',
};
const SPLIT = 'AK FL ID IN KS KY MI ND NE OR SD TN TX'.split(' '); // states with two time zones

const towns = load('tools/us-towns.csv')
  .split('\n')
  .slice(2)
  .filter(Boolean)
  .map(line => line.split(','))
  .map(([name, state, lat, lon, people]) => ({ name, state, lat: +lat, lon: +lon, people: +people }));
const same = s =>
  s
    .toLowerCase()
    .replace(/^saint /, 'st. ')
    .replace(/[^a-z]/g, '');
const miles = (a, b) => {
  const rad = Math.PI / 180;
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 7918 * Math.asin(Math.sqrt(h));
};
const quote = s => (s.includes("'") ? `"${s}"` : `'${s}'`);
const key = s => (/^[A-Za-z]+$/.test(s) ? s : quote(s));

if (lstatSync(new URL('../examples/denver', import.meta.url)).isSymbolicLink())
  quit('This copy is the live Denver site. Start a new community from the shareable copy instead.');
if (exists(`${PLACE}settings.js`) && !given.yes) {
  const sure = io ? await io.question('This replaces the files in public/community/. Go on? (yes/no) ') : 'no';
  if (!/^y/i.test(sure)) quit('Nothing was changed. To replace them without being asked, add --yes.');
}

// The city.
const city = await ask('city', 'Main city');
const state = (await ask('state', 'Its state, as two letters')).toUpperCase();
if (!STATE_CODES.includes(state)) quit(`"${state}" isn't a state's two letters, like CO or MO.`);
const middle = towns.find(t => t.state === state && same(t.name) === same(city));
if (!middle) {
  const close = towns.filter(t => t.state === state && same(t.name).startsWith(same(city).slice(0, 4))).slice(0, 6);
  quit(
    `No town called "${city}" in ${state}.${close.length ? ` Did you mean ${close.map(t => t.name).join(', ')}?` : ''}`,
  );
}
const name = await ask('name', 'What to call the site', `${middle.name} Jobs`);
let address = await ask('address', 'Its web address (you can change this later)', 'https://example.org/');
if (!/^https:\/\//.test(address)) quit('The address has to start with https://');
if (!address.endsWith('/')) address += '/';
const reach = +(await ask('miles', 'How many miles out to go', '25'));
if (!(reach > 0 && reach <= 100)) quit('Miles has to be a number from 1 to 100.');
const usualZone = Object.keys(ZONES).find(zone => ZONES[zone].split(' ').includes(state));
const timeZone = await ask(
  'zone',
  SPLIT.includes(state) ? `Time zone (${state} has two, so check this one)` : 'Time zone',
  usualZone,
);
try {
  new Intl.DateTimeFormat('en', { timeZone });
} catch {
  quit(`"${timeZone}" isn't a time zone's name. It should look like America/Chicago.`);
}
io?.close();

// Its towns: the biggest 80 within reach. When two share a name across a state line, the one in the main state stays.
const near = towns
  .filter(t => miles(middle, t) <= reach)
  .sort((a, b) => (b === middle) - (a === middle) || (b.state === state) - (a.state === state) || b.people - a.people)
  .filter((t, i, all) => all.findIndex(x => x.name === t.name) === i)
  .sort((a, b) => (b === middle) - (a === middle) || b.people - a.people)
  .slice(0, 80);
const states = [state, ...new Set(near.map(t => t.state).filter(s => s !== state))];
const ours = new Set(near.map(t => t.name));
const elsewhere = new Set(towns.filter(t => !states.includes(t.state)).map(t => t.name));
// A name that belongs to one of our towns can't be on the "too far" list, even for a second town with that name.
const far = towns
  .filter(t => states.includes(t.state) && miles(middle, t) > reach + 10 && t.people >= 8000)
  .filter(t => ![...ours].some(o => o.toLowerCase().startsWith(t.name.toLowerCase())))
  .sort((a, b) => b.people - a.people)
  .slice(0, 60);
// Other ways to write a town's name: "St. Joseph", "St Joseph", "Lees Summit".
const spellings = near.flatMap(({ name: is }) => {
  const ways = /^(Saint|St\.) /.test(is)
    ? ['Saint ', 'St. ', 'St '].map(start => is.replace(/^(Saint|St\.) /, start))
    : is.includes("'")
      ? [is.replace(/'/g, ''), is.replace(/'/g, '’')]
      : [];
  return ways.filter(says => says !== is).map(says => [says, is]);
});

const list = items => items.map(x => `  ${x},\n`).join('');
save(
  `${PLACE}towns.js`,
  `// The towns your site covers. \`npm run setup\` wrote this file. Add, remove and correct anything.
// Town locations are from GeoNames (https://www.geonames.org), CC BY 4.0.

// Each town and its rough center: latitude, longitude. In an area that crosses a state line, towns outside your
// main state end with their state: [39.114, -94.627, 'KS'].
export const TOWNS = {
${list(near.map(t => `${key(t.name)}: [${t.lat}, ${t.lon}${t.state === state ? '' : `, '${t.state}'`}]`))}};

// Town names that other states use too. For these, a posting must also name your state.
export const SHARED = [
${list(near.filter(t => elsewhere.has(t.name)).map(t => quote(t.name)))}];

// Other things postings call a place, and the town each belongs to: airports, hospitals, bases, campuses, business parks.
//   'denver tech center': 'Greenwood Village',
export const LANDMARKS = {
${list(spellings.map(([says, is]) => `${quote(says)}: ${quote(is)}`))}};

// Counties, and the town to list their jobs under when a posting names only the county.
//   'Adams County': 'Brighton',
export const COUNTIES = {};

// Places in your state that are too far away to include. This saves time: their postings are never opened.
export const FAR = [
${list([...new Set(far.map(t => quote(t.name.toLowerCase())))])}];
`,
);

const stateList = states.map(code => `{ code: '${code}', name: '${STATE_NAMES[code]}' }`).join(', ');
save(
  `${PLACE}settings.js`,
  load('examples/denver/settings.js')
    .replace(/name: 'Switchback'/, () => `name: ${quote(name)}`)
    .replace(/address: '[^']*'/, () => `address: '${address}'`)
    .replace(/city: '[^']*'/, () => `city: ${quote(middle.name)}`)
    .replace(/townShortcuts: \[.*\]/, 'townShortcuts: []')
    .replace(/featuredTowns: \[.*\]/, 'featuredTowns: []')
    .replace(/states: \[.*\]/, () => `states: [${stateList}]`)
    .replace(/timeZone: '[^']*'/, () => `timeZone: '${timeZone}'`)
    .replace(/mailFrom: '[^']*'/, "mailFrom: ''")
    .replace(/payInPostings: true/, 'payInPostings: false')
    .replace(/noAgeQuestions: true/, 'noAgeQuestions: false')
    .replace(/unemploymentSite: '[^']*'/, "unemploymentSite: ''")
    .replace(/transitPass: \[[^\]]*\]/, 'transitPass: []')
    .replace(/\n  \/\/ "My progress" is a climb[\s\S]*?\n  \},\n(?=\};)/, ''),
);
save(
  `${PLACE}employers.json`,
  employersText({
    usajobs: { miles: reach },
    federalCourts: true,
    governmentjobs: [],
    workday: [],
    oracle: [],
    bamboohr: [],
    greenhouse: [],
    lever: [],
    ashby: [],
    published: [],
  }),
);
save(`${PLACE}local-jobs.json`, '[]\n');
save(`${PLACE}help.js`, load('tools/starter/help.js'));
save(`${PLACE}picture.svg`, load('tools/starter/picture.svg'));
// The link-preview picture names the last city. Yours is optional.
rmSync(new URL(`../${PLACE}share.png`, import.meta.url), { force: true });
await import('./page.mjs');

// The collector's timer is off in the shareable copy, so a copy nobody has set up doesn't run.
const WORKFLOW = '.github/workflows/jobs.yml';
if (exists(WORKFLOW) && !given.example) save(WORKFLOW, load(WORKFLOW).replace(/^  #- /gm, '  '));

console.log(`
${name} covers ${near.length} towns within ${reach} miles of ${middle.name}: ${near
  .slice(0, 8)
  .map(t => t.name)
  .join(', ')}${near.length > 8 ? ' and more' : ''}.
${
  states.length > 1
    ? `Your area crosses into ${states
        .slice(1)
        .map(s => STATE_NAMES[s])
        .join(' and ')}, so those towns are in too.\n`
    : ''
}
Next:
  1. Add employers:   npm run add-employer -- "the address of an employer's job page"
  2. Look it over:    npm run check
  3. Collect jobs:    npm run collect
  4. See your site:   npm start
`);
