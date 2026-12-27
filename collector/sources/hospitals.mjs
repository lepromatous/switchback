// https://jobs.waypointrecruit.com/developers — public jobs API, 60 requests per minute.
// Statewide pages repeat results and can truncate large systems. Ask by town, with no occupation filter.
import { get, sleep, daysBetween, localDay } from '../lib.mjs';
import { shape, tidy } from '../job.mjs';
import { read } from '../rules.mjs';
import { TOWNS, stateOf } from '../../public/places.js';
import { applicationLink } from './workday.mjs';

function posting(row, employer, town, state, today) {
  const url = URL.parse(row.apply_url);
  if (!url || url.origin !== 'https://' + employer.host || url.username || url.password) return;
  const number = employer.waypoint ? row.job_id : url.pathname.match(/^\/jobs\/(\d+)(?:-[^/]*)?\/?$/)?.[1];
  if (!number || !town) return;
  if (employer.waypoint) {
    if (!applicationLink(row.apply_url, employer, number)) return;
    const age = daysBetween(row.scraped_at?.slice(0, 10), today);
    if (!Number.isFinite(age) || age < -1 || age > 2) return;
    url.search = '';
  }
  if (row.hospital_system !== (employer.waypoint ?? employer.system) || row.state !== state ||
      row.city?.trim().toLowerCase() !== town.toLowerCase()) return;
  const title = tidy(row.title ?? '');
  if (!title) return;
  const facility = row.hospital_name?.trim() || '';
  const { plain, ...facts } = read({ title, given: row.job_type });
  const src = employer.waypoint ? employer.id : 'wp-' + employer.key;
  return shape({
    ...facts, src, id: src + '-' + number, emp: employer.name, title, town,
    loc: [facility, town, state].filter(Boolean).join(', '),
    sum: facility, url: url.href, full: false,
  });
}

// Retry a temporary server error once. A rate limit applies to the shared feed for a full minute.
async function load(ask, query, stop) {
  const url = 'https://jobs.waypointrecruit.com/api/v1/jobs?' + query;
  for (let attempt = 0; ; attempt++) {
    try {
      return await ask(url, { tries: 1, timeout: 12000 });
    } catch (error) {
      if (error.status === 429) {
        await sleep(60000);
        throw Object.assign(error, { later: true });
      }
      if (attempt || error.status < 500 || Date.now() + 15000 >= stop) throw error;
      await sleep(2000);
    }
  }
}

export async function hospitalJobs(employer, {
  ask = get, stop = Infinity, wait = 1100, towns = Object.keys(TOWNS), today = localDay(),
} = {}) {
  const jobs = new Map();
  let next = 0;
  // Smaller partner feeds can be checked statewide in a handful of requests. Match each city
  // exactly and retain unconfirmed postings separately, since a partner may list only some roles.
  const queries = employer.waypoint
    ? [...new Set(towns.map(stateOf))].map(state => ({ state }))
    : towns.map(city => ({ city, state: stateOf(city) }));
  const names = new Map(towns.map(name => [name.toLowerCase(), name]));
  for (const area of queries) {
    const { city, state } = area;
    const ids = new Set();
    let total;
    // Jobs tied in the feed's sort order may cross page boundaries. If that happens, take
    // a second pass with different boundaries and keep the union by employer posting number.
    for (const limit of [100, 75]) {
      let offset = 0;
      let pages = 0;
      do {
        const pause = Math.max(0, next - Date.now());
        if (Date.now() + pause + 15000 >= stop) throw Object.assign(new Error('ran out of time'), { later: true });
        if (pause) await sleep(pause);
        const query = new URLSearchParams({ system: employer.waypoint ?? employer.system, ...area, limit, offset });
        next = Date.now() + wait;
        const page = JSON.parse(await load(ask, query, stop));
        const end = offset + page.count;
        // Some exact multiples advertise one last empty page. Never follow it past the stated total.
        if (end === page.total && page.next_offset === end && page.count === limit) page.next_offset = null;
        if (!Number.isSafeInteger(page.total) || page.total < 0 || !Array.isArray(page.jobs) ||
            page.count !== page.jobs.length || page.count > limit || end > page.total ||
            (end < page.total ? !page.count || page.next_offset !== end : page.next_offset != null))
          throw new Error('incomplete Waypoint page for ' + (city ?? state));
        total = page.total;
        for (const row of page.jobs) {
          const at = city ?? names.get(row.city?.trim().toLowerCase());
          if (employer.waypoint && row.hospital_system === employer.waypoint) ids.add(row.job_id);
          if (!at || stateOf(at) !== state) continue;
          const job = posting(row, employer, at, state, today);
          if (!job) continue;
          if (!employer.waypoint) ids.add(job.id);
          jobs.set(job.id, job);
        }
        offset = page.next_offset;
        pages++;
      } while (offset != null);
      if (pages === 1 || ids.size >= total) break;
    }
    if (city && total && !ids.size) throw new Error('no valid employer links for ' + city);
  }
  if (!jobs.size) throw new Error('no local hospital jobs found');
  return [...jobs.values()];
}
