// Employers with their own job site and no hiring system we know. Most publish two things for search engines:
// a list of every page (a "sitemap"), and tidy facts on each job page. This reads the list, picks the jobs whose
// address names one of our towns, and opens each one once.
//
// Check the employer's terms before adding it. Some welcome search engines and still say no to job sites.
import { get, sleep, decode, text, robotsAllows } from '../lib.mjs';
import { metro, cityState, TOWNS, HOME, inOurState } from '../../public/places.js';
import settings from '../../public/community/settings.js';
import { read, pay } from '../rules.mjs';
import { shape, tidy } from '../job.mjs';
import { localSearch } from './local-search.mjs';

const MOST = 150; // pages to open for one employer in one run; the rest wait for the next
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const OUR_TOWNS = new RegExp(`(^|-)(${Object.keys(TOWNS).map(slug).join('|')})(-|$)`);
const OUR_TOWN_PAGE = new RegExp(
  `/location/(${Object.keys(TOWNS).map(slug).join('|')})-(${settings.states.map(s => slug(s.name)).join('|')})-`,
);
const path = url => decodeURIComponent(new URL(url).pathname);
const isJob = url => /\/jobs?\/.*\d|JobDetail/i.test(path(url));

/** The addresses in a sitemap, following a sitemap of sitemaps one step down. */
export async function addresses(list, ask, most = 12) {
  const found = new Set();
  const lists = [list];
  for (let i = 0; i < lists.length && i < most; i++) {
    const xml = await ask(lists[i]);
    const urls = [...xml.matchAll(/<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]\s]+)/g)].map(m => decode(m[1]));
    if (/<sitemapindex/i.test(xml)) lists.push(...urls.filter(url => !lists.includes(url)));
    else for (const url of urls) found.add(url);
  }
  return [...found];
}

/**
 * The jobs on an employer's own search page, for one that publishes no list.
 * `{n}` in the address becomes 0, 10, 20 and so on. Jobs offered in many cities at once are left out unless `multi` is set.
 */
export async function searched(employer, ask, { stop, wait, most = 80 }) {
  const found = new Map(); // address: one of our towns, when the search page says so
  const seen = new Set();
  for (let n = 0; n < most * 10; n += 10) {
    if (Date.now() > stop) throw Object.assign(new Error('ran out of time'), { later: true });
    if (n) await sleep(wait);
    const page = await ask(employer.search.replace('{n}', n));
    const rows = page.split(/(?=<a\b[^>]*href="[^"]*JobDetail)/i).filter(row => /^<a\b[^>]*JobDetail/i.test(row));
    const said = new Map(); // a job can have several links, so everything said about it is put together
    for (const row of rows) {
      const url = decode(row.match(/href="([^"]+)"/)[1]).split('?')[0];
      said.set(url, `${said.get(url) ?? ''}\n${text(row)}`);
    }
    if ([...said.keys()].every(url => seen.has(url))) break;
    for (const [url, words] of said) {
      if (seen.has(url)) continue;
      seen.add(url);
      if (!employer.multi && /multiple locations/i.test(words)) continue;
      const at = metro(words.split('|').at(-1));
      found.set(url, at && at !== HOME ? at : null);
    }
  }
  return found;
}

const inside = (html, name) => {
  // everything inside the element marked itemprop="name", however deep
  const start = html.match(new RegExp(`<(\\w+)[^>]*itemprop="${name}"[^>]*>`));
  if (!start) return '';
  const from = start.index + start[0].length;
  const tags = new RegExp(`<(/?)${start[1]}\\b[^>]*>`, 'g');
  tags.lastIndex = from;
  for (let depth = 1, m; (m = tags.exec(html));) if (!(depth += m[1] ? -1 : 1)) return html.slice(from, m.index);
  return html.slice(from);
};

const day = said => {
  const date = new Date(said ?? '');
  return isNaN(date) ? null : date.toISOString().slice(0, 10);
};

// Pay given as its own fact, or beside a label outside the description.
const salary = said => {
  const [min, max] = [+(said?.minValue ?? said?.value), +(said?.maxValue ?? said?.value)];
  const per = { HOUR: 'hour', YEAR: 'year' }[said?.unitText?.toUpperCase()];
  return per && min > 0 && max >= min ? { min, max, per } : null;
};
const payOn = page =>
  pay(
    text(page).match(/(?:compensation|salary|pay)(?: range)?:?\s[^$]{0,20}\$[^$]{3,20}\$[\d,.]+[^\n]{0,12}/i)?.[0] ??
      '',
  );

/** The facts on a job page: { title, html, places, pay, posted, closes, given }. Null when it isn't a job page. */
export function factsOn(page) {
  const postings = [];
  for (const [, script] of page.matchAll(/<script[^>]*ld\+json[^>]*>([\s\S]*?)<\/script>/gi))
    try {
      const said = JSON.parse(script.replace(/[\u0000-\u001f]+/g, ' '));
      postings.push(...[said, said?.['@graph']].flat().filter(x => [x?.['@type']].flat().includes('JobPosting')));
    } catch {
      // not tidy enough to read
    }
  const job =
    postings.find(x => [x.jobLocation ?? []].flat().some(spot => spot?.address?.addressLocality)) ?? postings.at(-1);
  if (job) {
    const spots = [job.jobLocation ?? []].flat().map(spot => spot?.address ?? {});
    const country = c => (typeof c === 'string' ? c : (c?.name ?? ''));
    return {
      title: decode(job.title),
      html: /&lt;\w/.test(job.description) ? decode(job.description) : (job.description ?? ''),
      places: spots.map(a =>
        typeof a === 'string'
          ? a
          : [a.addressLocality, a.addressRegion, country(a.addressCountry)].filter(Boolean).join(', '),
      ),
      pay: salary(job.baseSalary?.value) ?? payOn(page),
      home: /telecommute/i.test(job.jobLocationType ?? ''),
      posted: day(job.datePosted),
      closes: day(job.validThrough),
      given: String([job.employmentType ?? []].flat()[0] ?? '').replace(/_/g, ' '),
    };
  }
  const meta = name => decode(page.match(new RegExp(`<meta[^>]*itemprop="${name}"[^>]*content="([^"]*)"`))?.[1] ?? '');
  const title = decode(inside(page, 'title').replace(/<[^>]+>/g, ' '));
  if (!title.trim() || !meta('addressLocality')) return null;
  return {
    title,
    html: inside(page, 'description'),
    places: [[meta('addressLocality'), meta('addressRegion'), meta('addressCountry')].filter(Boolean).join(', ')],
    pay: payOn(page),
    home: false,
    posted: day(meta('datePosted')),
    closes: day(meta('validThrough')),
    given: meta('employmentType'),
  };
}

/** A job page as a job, or null when it isn't in one of our towns. `known` is the town, when the search page gave it. */
export function fromPage(page, url, employer, known = null) {
  const facts = factsOn(page);
  if (!facts) return null;
  const spot = facts.places.find(place => metro(place) && metro(place) !== HOME) ?? (known && cityState(known));
  const from = !spot && facts.home && (employer.home || facts.places.some(inOurState));
  if (!spot && !from) return null;
  const { plain, ...rest } = read({ title: facts.title, html: facts.html, given: facts.given });
  const parts = path(url).split('/').filter(Boolean).reverse();
  return shape({
    ...rest,
    pay: rest.pay ?? facts.pay,
    id: `pl-${employer.key}-${parts.find(p => /\d{4}/.test(p)) ?? parts[0]}`,
    src: `pl-${employer.key}`,
    emp: employer.name,
    field: employer.field ?? null,
    title: tidy(facts.title),
    url,
    loc: spot?.replace(/, (US|USA|United States)$/, '') ?? HOME,
    town: spot ? metro(spot) : HOME,
    posted: facts.posted,
    closes: facts.closes,
  });
}

/**
 * @param places remembers the pages that turned out to be somewhere else, so each is opened once
 */
export async function published(
  employer,
  old,
  { stop = Infinity, wait = 900, ask = get, places = {}, most = MOST } = {},
) {
  const src = `pl-${employer.key}`;
  const start = employer.list ?? employer.search;
  const { origin } = new URL(start);
  const robots = await ask(`${origin}/robots.txt`).catch(error => {
    if (error.status === 404) return '';
    throw error;
  });
  const may = url => new URL(url).origin === origin && robotsAllows(robots, new URL(url).pathname);
  if (!may(start)) throw new Error('its robots.txt says to stay out');
  if (employer.format === 'campus' || employer.format === 'google')
    return localSearch(employer, { ask, stop, wait });
  const towns = employer.list ? new Map() : await searched(employer, ask, { stop, wait });
  const all = (employer.list ? await addresses(employer.list, ask) : [...towns.keys()]).filter(may);

  const here = new Set(
    all.filter(url => isJob(url) && (employer.all || employer.search || OUR_TOWNS.test(slug(path(url))))),
  );
  // Some sites also keep a page for each town, which lists the jobs open in several places.
  for (const url of all.filter(url => OUR_TOWN_PAGE.test(path(url))).slice(0, 12)) {
    if (Date.now() > stop) break;
    await sleep(wait);
    const page = await ask(url).catch(() => '');
    for (const [, link] of page.matchAll(/href="([^"#?]+)"/g)) {
      const job = URL.parse(decode(link), origin)?.href;
      if (job && isJob(job) && may(job)) here.add(job);
    }
  }

  const note = url => src + path(url);
  const listed = new Set([...here].map(note));
  for (const key of Object.keys(places)) if (key.startsWith(`${src}/`) && !listed.has(key)) delete places[key];
  const had = new Map(old.map(job => [job.url, job]));
  const jobs = [];
  let opened = 0;
  let left = 0;
  for (const url of here) {
    if (had.has(url)) jobs.push(had.get(url));
    else if (places[note(url)] === 0) continue;
    else if (opened >= most || Date.now() > stop) left++;
    else {
      opened++;
      await sleep(wait);
      const page = await ask(url).catch(() => null); // a page that's gone, or slow today
      if (!page) continue;
      const job = fromPage(page, url, employer, towns.get(url));
      if (job) jobs.push(job);
      else places[note(url)] = 0;
    }
  }
  return Object.assign(jobs, { left }); // `left` pages wait for the next run
}
