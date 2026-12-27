// https://jobs.waypointrecruit.com/developers — public jobs API, 60 requests per minute.
// Statewide pages repeat results and can truncate large systems. Ask by town, with no occupation filter.
import { get, sleep } from '../lib.mjs';
import { shape, tidy } from '../job.mjs';
import { read } from '../rules.mjs';
import { TOWNS } from '../../public/places.js';
import settings from '../../public/community/settings.js';

function posting(row, employer, town, state) {
  const url = URL.parse(row.apply_url);
  const number = url?.pathname.match(/^\/jobs\/(\d+)(?:-[^/]*)?\/?$/)?.[1];
  if (!number || url.origin !== 'https://' + employer.host || url.username || url.password) return;
  if (row.hospital_system !== employer.system || row.state !== state ||
      row.city?.trim().toLowerCase() !== town.toLowerCase()) return;
  const title = tidy(row.title ?? '');
  if (!title) return;
  const facility = row.hospital_name?.trim() || '';
  const { plain, ...facts } = read({ title, given: row.job_type });
  const src = 'wp-' + employer.key;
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
  ask = get, stop = Infinity, wait = 1100, towns = Object.keys(TOWNS),
} = {}) {
  const jobs = new Map();
  let next = 0;
  for (const city of towns) {
    const state = TOWNS[city][2] ?? settings.states[0].code;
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
        const query = new URLSearchParams({ system: employer.system, state, city, limit, offset });
        next = Date.now() + wait;
        const page = JSON.parse(await load(ask, query, stop));
        const end = offset + page.count;
        if (!Number.isSafeInteger(page.total) || page.total < 0 || !Array.isArray(page.jobs) ||
            page.count !== page.jobs.length || page.count > limit || end > page.total ||
            (end < page.total ? !page.count || page.next_offset !== end : page.next_offset != null))
          throw new Error('incomplete Waypoint page for ' + city);
        total = page.total;
        for (const row of page.jobs) {
          const job = posting(row, employer, city, state);
          if (!job) continue;
          ids.add(job.id);
          jobs.set(job.id, job);
        }
        offset = page.next_offset;
        pages++;
      } while (offset != null);
      if (pages === 1 || ids.size >= total) break;
    }
    if (total && !ids.size) throw new Error('no valid employer links for ' + city);
  }
  if (!jobs.size) throw new Error('no local hospital jobs found');
  return [...jobs.values()];
}
