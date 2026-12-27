// Public employer pages that publish their own searchable list alongside a Workday application link.
import { get, sleep, text, decode, robotsAllows } from '../lib.mjs';
import { shape, tidy } from '../job.mjs';
import { read } from '../rules.mjs';
import { TOWNS, stateOf } from '../../public/places.js';
import settings from '../../public/community/settings.js';
import { applicationLink } from './workday.mjs';
import { fromPage } from './published.mjs';

const towns = new Map(Object.keys(TOWNS).map(t => [t.toLowerCase(), t]));
const localTown = (city, state) => {
  const name = towns.get(city?.trim().toLowerCase());
  const code = settings.states.find(s => s.code === state || s.name === state)?.code;
  return name && code === stateOf(name) ? name : null;
};

async function reader(root, ask, stop, wait) {
  const robots = await ask(root + '/robots.txt').catch(e => {
    if (e.status === 404) return '';
    throw e;
  });
  let next = 0;
  return async url => {
    const u = new URL(url);
    if (u.origin !== root || !robotsAllows(robots, u.pathname)) throw new Error('outside allowed career pages');
    const pause = Math.max(0, next - Date.now());
    if (Date.now() + pause + 12000 >= stop) throw new Error('career page time limit');
    if (pause) await sleep(pause);
    next = Date.now() + wait;
    return ask(url, { tries: 1, timeout: 12000 });
  };
}

// Read just the JSON array embedded in the search results. Nested lists and quoted brackets are common.
function searchRows(html) {
  const m = /"totalHits":(\d+),"data":\{"jobs":\[/.exec(html);
  if (!m) throw new Error('no employer search results');
  const start = m.index + m[0].length - 1;
  let quoted = false, depth = 0;
  for (let i = start; i < html.length; i++) {
    const c = html[i];
    if (quoted && c === '\\') i++;
    else if (c === '"') quoted = !quoted;
    else if (!quoted && c === '[') depth++;
    else if (!quoted && c === ']' && --depth === 0)
      return { total: +m[1], rows: JSON.parse(html.slice(start, i + 1)) };
  }
  throw new Error('incomplete employer results');
}

function localJob(row, employer) {
  const url = applicationLink(row.applyUrl, employer, row.jobId);
  const title = tidy(row.title ?? '');
  if (!url || !title) return;
  let town = localTown(row.city, row.state);
  for (const spot of row.multi_location_array ?? []) {
    if (town) break;
    const parts = (spot.location ?? '').split(/,\s*/);
    for (let i = 1; i < parts.length && !town; i++)
      town = localTown(parts[i - 1], parts[i].replace(/\s+\d{5}.*$/, ''));
  }
  if (!town) return;
  const { plain, ...facts } = read({ title, given: row.type, html: row.descriptionTeaser ?? '' });
  return shape({ ...facts, id: employer.id + '-' + row.jobId, src: employer.id, emp: employer.name,
    title, url, town, loc: town + ', ' + stateOf(town), field: employer.field ?? null,
    posted: row.postedDate?.match(/^\d{4}-\d\d-\d\d/)?.[0] ?? null, full: false });
}

export async function careerJobs(employer, { ask = get, stop = Infinity, wait = 1100 } = {}) {
  const load = await reader(new URL(employer.careers).origin, ask, stop, wait);
  const url = employer.careers + 'search-results?keywords=' + encodeURIComponent(settings.states[0].name);
  const jobs = new Map(), seen = new Set();
  let offset = 0, expected;
  for (let page = 0; page < 35; page++) {
    const { total, rows } = searchRows(await load(url + (offset ? '&from=' + offset : '')));
    expected ??= total;
    if (total > expected * 2 || total > 1500) throw new Error('employer dropped the state filter');
    const count = seen.size;
    for (const row of rows) {
      seen.add(row.jobId);
      const job = localJob(row, employer);
      if (job) jobs.set(job.id, job);
    }
    offset += rows.length;
    if (offset >= total) return [...jobs.values()];
    if (seen.size === count) throw new Error('repeated career search page');
  }
  throw new Error('too many career search pages');
}

// Target lists every store on its Colorado page. Only open new local postings, to get their permanent IDs.
export async function targetJobs(employer, old, { ask = get, stop = Infinity, wait = 1000 } = {}) {
  const root = 'https://corporate.target.com';
  const load = await reader(root, ask, stop, wait);
  const html = await load(root + '/careers/job-search/states/' + employer.targetState);
  const known = new Map(old.filter(j => j.url.startsWith(root + '/jobs/')).map(j => [j.url, j]));
  const jobs = new Map(), pages = new Map();
  for (const [, block] of html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)) {
    const path = block.match(/href="(\/jobs\/[^"]+)"/)?.[1];
    const address = text(block.split(/<a\b/i)[0]).trim();
    const m = address.match(/,\s*([^,]+),\s*([A-Z]{2})\s+\d{5}/);
    const town = m && localTown(m[1], m[2]);
    if (town && path) pages.set(root + decode(path), { town, address });
  }
  for (const [url, place] of pages) {
    const cached = known.get(url);
    if (cached) jobs.set(cached.id, cached);
    else if (Date.now() + wait + 12000 < stop) {
      let page;
      try { page = await load(url); }
      catch (e) {
        if (e.status === 404 || e.status === 410) continue;
        if (jobs.size) break;
        throw e;
      }
      const id = page.match(/"identifier"\s*:\s*"(R\d+)"/)?.[1];
      const job = id && fromPage(page, url, employer, place.town);
      if (job && job.town === place.town) {
        job.id = employer.id + '-' + id;
        job.src = employer.id;
        job.loc = place.address;
        jobs.set(job.id, job);
      }
    }
  }
  return [...jobs.values()];
}

// Public Eightfold career boards expose the employer's requisition and all offered locations.
export async function boardJobs(employer, { ask = get, stop = Infinity, wait = 1100 } = {}) {
  const { origin, domain } = employer.board;
  const load = await reader(origin, ask, stop, wait);
  const jobs = new Map(), seen = new Set();
  let start = 0;
  for (let page = 0; page < 55; page++) {
    const query = new URLSearchParams({ domain, location: settings.states[0].name, start });
    let response;
    try {
      response = await load(origin + '/api/pcsx/search?' + query);
    } catch (error) {
      if (error.status !== 429 || !jobs.size) throw error;
      console.warn(employer.name, 'public board rate limit, retaining only confirmed rows from this pass');
      break;
    }
    const { positions, count } = JSON.parse(response).data;
    if (!Array.isArray(positions) || !Number.isSafeInteger(count) || count < 0) throw new Error('invalid board page');
    const previous = seen.size;
    for (const row of positions) {
      seen.add(row.id);
      if (!Number.isSafeInteger(row.id) || row.positionUrl !== '/careers/job/' + row.id ||
          !/^[A-Z0-9-]{3,28}$/.test(row.displayJobId ?? '') || !row.name?.trim()) continue;
      const town = (row.standardizedLocations ?? []).map(s => localTown(...s.split(/,\s*/))).find(Boolean);
      if (!town) continue;
      const title = tidy(row.name);
      const { plain, ...facts } = read({ title });
      const id = employer.id + '-' + row.displayJobId;
      jobs.set(id, shape({ ...facts, id, title, emp: employer.name, src: employer.id,
        url: origin + row.positionUrl, town, loc: town + ', ' + stateOf(town), field: employer.field ?? null,
        posted: row.postedTs > 0 ? new Date(row.postedTs * 1000).toISOString().slice(0, 10) : null, full: false }));
    }
    start += positions.length;
    if (start >= count) return [...jobs.values()];
    if (seen.size === previous) throw new Error('repeated career board page');
  }
  return [...jobs.values()];
}

// A featured-jobs table can confirm its own rows, never the employer's entire inventory.
export async function featuredJobs(employer, { ask = get, stop = Infinity } = {}) {
  const load = await reader(new URL(employer.featured).origin, ask, stop, 0);
  const html = await load(employer.featured);
  const jobs = [];
  for (const [, row] of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const [title, , place] = [...row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(m => text(m[1]).trim());
    const town = place && localTown(...place.split(/,\s*/));
    const link = row.match(/href="([^"]+)"/i)?.[1];
    const id = link?.match(/_(R\d+)(?:-\d+)?$/)?.[1];
    const url = id && applicationLink(link, employer, id);
    if (!title || !town || !url) continue;
    const { plain, ...facts } = read({ title });
    jobs.push(shape({ ...facts, id: employer.id + '-' + id, src: employer.id, emp: employer.name,
      title, url, town, loc: place, full: false }));
  }
  return jobs;
}
