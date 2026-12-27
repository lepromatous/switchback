// Workday, used by most big employers. Each has its own address: NAME.wd1.myworkdayjobs.com/SITE.
import settings from '../../public/community/settings.js';
import { town, abroad } from '../../public/places.js';
import { get, sleep, localDay, addDays, robotsAllows, daysBetween } from '../lib.mjs';
import { read, kind, shifts, hours, entry } from '../rules.mjs';
import { shape, tidy, nearby } from '../job.mjs';

// Only use the matching job, employer and recruitment site. No employer form is opened.
export function applicationLink(raw, employer, id) {
  const u = URL.parse(raw);
  if (!u || u.origin !== 'https://' + employer.host || u.username || u.password ||
      typeof id !== 'string' || !/^[A-Z0-9-]{3,28}$/.test(id)) return;
  u.pathname = u.pathname.replace(/\/apply\/?$/, '').replace(/^\/[a-z]{2}-[A-Z]{2}\//, '/');
  if (!employer.sites.some(s => u.pathname.startsWith('/' + s + '/job/'))) return;
  const req = u.pathname.split('/').pop().split('_').pop();
  if (req !== id && !(req.startsWith(id + '-') && /^\d+$/.test(req.slice(id.length + 1)))) return;
  u.search = u.hash = '';
  return u.href;
}

// "1000 Main St, Denver, CO 80202" ends at the city.
const ZIP = new RegExp(`, ${settings.city}, (${settings.states.map(s => s.code).join('|')}) \\d{5}$`);
export function fromWorkday(info, emp, url) {
  const r = read({ title: info.title, html: info.jobDescription, given: info.timeType });
  const loc = info.location || '';
  const all = [loc, info.jobRequisitionLocation?.descriptor, ...(info.additionalLocations ?? [])].filter(Boolean);
  const city = r.plain.match(/(?:^|\n)(?:Work )?City:\n([^\n]+)\n(?:Work )?State:\n([^\n]+)/i);
  // The site takes a posting down at the first minute of its end date, so the last full day is the day before.
  const said =
    r.plain.match(/(?:clos\w+|close date)[^\n]{0,40}?(\d{1,2})\/(\d{1,2})\/(\d{2,4})/i) ||
    r.plain.match(/Closes at 11:59PM on:\n(\d{1,2})\/(\d{1,2})\/(\d{2,4})/i);
  const closes = info.endDate
    ? addDays(info.endDate, -1)
    : said
      ? `20${said[3].slice(-2)}-${said[1].padStart(2, '0')}-${said[2].padStart(2, '0')}`
      : null;
  const { plain, ...rest } = r;
  if (/\bpart/i.test(info.timeType ?? '') && rest.hours === 'full') rest.hours = 'part';
  const spot = city ? `${city[1]}, ${city[2]}` : emp.many ? (all.find(x => nearby(x, emp)) ?? all.join('; ')) : loc;
  const at = emp.many ? nearby(spot, emp) || null : null;
  return shape({
    ...rest,
    id: `${emp.id}-${info.jobReqId || info.jobPostingId}`,
    src: emp.id,
    emp: emp.name,
    title: tidy(info.title),
    url: info.externalUrl || url,
    loc: (emp.many && !city ? spot : loc).replace(ZIP, `, ${settings.city}`),
    town: emp.many ? at : (town(loc, null) ?? town(info.jobRequisitionLocation?.descriptor, emp.town)),
    field: emp.field ?? null,
    posted: info.startDate || null,
    closes,
    open:
      /on:\nContinuous|until (the position is )?filled|rolling basis|continuous(ly)? (open|recruit)/i.test(plain) &&
      !closes,
    contact: { ...emp.contact, ...r.contact },
  });
}

export const sitemapJobs = xml =>
  [...xml.matchAll(/<loc>\s*([^<]+\/job\/[^<]+?)\s*<\/loc>/g)].map(m => m[1].replace(/&amp;/g, '&'));
export const spotOf = url => {
  const p = new URL(url).pathname.split('/job/')[1]?.split('/') ?? [];
  return p.length > 1
    ? decodeURIComponent(p[0])
        .replace(/---/g, ' - ')
        .replace(/--/g, ', ')
        .replace(/(?<=\S)-(?=\S)/g, ' ')
    : null;
};
export const workdayApi = url => {
  const u = new URL(url);
  const r = u.pathname.match(/^\/recruiting\/([^/]+)(\/.*)$/);
  if (r) return `https://${r[1]}.${u.hostname.replace('myworkdaysite', 'myworkdayjobs')}/wday/cxs/${r[1]}${r[2]}`;
  const p = u.pathname.replace(/^\/[a-z]{2}-[A-Z]{2}\//, '/');
  return `${u.origin}/wday/cxs/${u.hostname.split('.')[0]}${p}`;
};

// Reading Workday happens in two steps, so that a run can list every employer first and then spend its time on the
// postings that matter most: nearby ones, then branches with unclear names, then big companies' jobs elsewhere.
const words = s =>
  decodeURIComponent(s)
    .replace(/_[A-Z]{0,4}-?\d[\w-]*$/, '')
    .replace(/-{3,}/g, ' - ')
    .replace(/--/g, ', ')
    .replace(/(?<=\S)-(?=\S)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
// Until its page has been read, a nearby posting is listed from its address alone: title, place and link.
const stub = (emp, url, at, hit, today) => {
  const last = new URL(url).pathname.split('/').pop();
  const title = tidy(hit?.title ?? '') || words(last);
  const id = last.match(/_([A-Z]{0,4}-?\d+)(?:-\d+)?$/)?.[1];
  return id && at && title
    ? shape({
        id: `${emp.id}-${id}`,
        src: emp.id,
        emp: emp.name,
        title,
        url,
        loc: at,
        town: at,
        field: emp.field ?? null,
        cat: kind(title),
        hours: hours(title),
        shifts: shifts(title),
        entry: entry(title, ''),
        posted: hit ? ago(hit.posted, today) : null,
        full: false,
      })
    : null;
};
const ago = (says, today) => {
  const n = /today/i.test(says ?? '')
    ? 0
    : /yesterday/i.test(says ?? '')
      ? 1
      : +(says?.match(/(\d+)\s*days? ago/i)?.[1] ?? NaN);
  return Number.isNaN(n) || /\+/.test(says) ? null : addDays(today, -n);
};
// Workday's own job search, the one its pages use. Asking it for the city by name takes a few requests where a national
// employer's full list takes thousands, and it knows about jobs open in several cities. `ask` is (url, body) => answer.
async function searchWorkday(emp, site, ask, robots) {
  const tenant = emp.host.split('.')[0];
  const url = `https://${emp.host}/wday/cxs/${tenant}/${site}/jobs`;
  const found = new Map();
  if (!robotsAllows(robots, new URL(url).pathname)) return found;
  // A statewide search stops at 120 results, so smaller cities need their own search too.
  const terms = [settings.city, ...settings.states.map(s => s.name), ...(settings.featuredTowns ?? [])];
  for (const searchText of new Set(terms)) {
    let total = 0;
    for (let offset = 0; offset < 120; offset += 20) {
      const r = await ask(url, { appliedFacets: {}, limit: 20, offset, searchText });
      const list = r?.jobPostings ?? [];
      total = Math.max(total, r?.total ?? 0);
      for (const p of list)
        if (p.externalPath)
          found.set(`https://${emp.host}/${site}${p.externalPath}`, {
            title: p.title ?? '',
            where: p.locationsText ?? '',
            posted: p.postedOn ?? '',
          });
      if (list.length < 20 || offset + 20 >= total) break;
    }
  }
  return found;
}
export async function planWorkday(emp, old, { fetchText = get, places = {}, ask = null, today = localDay() } = {}) {
  const root = `https://${emp.host}`;
  const robots = await fetchText(`${root}/robots.txt`);
  const byUrl = new Map(old.map(j => [j.url, j]));
  const todo = new Map();
  const out = new Map();
  const listed = new Set();
  const said = new Map();
  const problems = [];
  for (const site of emp.sites) {
    if (!robotsAllows(robots, `/${site}/`) || !robotsAllows(robots, '/wday/cxs/')) continue;
    const map =
      robots.match(new RegExp(`Sitemap:\\s*(\\S+/${site}/siteMap\\.xml)`, 'i'))?.[1] ?? `${root}/${site}/siteMap.xml`;
    // Either list can be out of order for a day; the other still counts.
    const from = async f => {
      try {
        return await f();
      } catch (e) {
        if (e.later) throw e;
        problems.push(e);
        return null;
      }
    };
    const mapped = await from(async () => sitemapJobs(await fetchText(map)));
    const hits = ask && emp.many ? await from(() => searchWorkday(emp, site, ask, robots)) : null;
    if (!mapped && !hits) throw problems.at(-1);
    for (const [u, x] of hits ?? []) said.set(u, x);
    for (const url of [...(hits?.keys() ?? []), ...(mapped ?? [])]) {
      if (listed.has(url)) continue;
      listed.add(url);
      const hit = said.get(url);
      const spot = spotOf(url);
      const one = hit && !/^\d+ locations$/i.test(hit.where) && hit.where ? hit.where : spot;
      const says = emp.many ? (one ? nearby(one, emp) || nearby(spot, emp) : null) : town(spot, emp.town);
      // The address names one city. Some companies open the same job in several, so theirs are each looked up once.
      const also =
        emp.many && says === false && !abroad(spot) && (hit ? /^\d+ locations$/i.test(hit.where) : emp.multi && !hits);
      const key = emp.many && !says ? (spot && !also ? `${emp.id}:${spot}` : url) : null;
      if (emp.many && !says && ((says === false && !also) || places[key] === 0)) continue; // another state
      const seen = typeof places[key] === 'string' ? places[key] : null;
      todo.set(url, {
        emp,
        url,
        key,
        had: byUrl.get(url) ?? null,
        at: says || seen,
        hit,
        rank: says || seen ? 0 : says === null ? (town(spot, null) ? 1 : 2) : 3,
      });
    }
  }
  for (const k of Object.keys(places)) if (k.startsWith(root + '/') && !listed.has(k)) delete places[k]; // forget postings that are gone
  return { emp, todo, out, read: 0, missed: 0, today, seen: listed.size, found: said.size };
}
// Being on the site map proves a posting is still up, so its page is only read again now and then, for changes.
export const due = (x, today) => !(x.had?.full && x.had.checked && daysBetween(x.had.checked, today) < 12);
export async function readWorkday(plan, x, today, { fetchText = get, places = {} } = {}) {
  plan.read++;
  try {
    const info = JSON.parse(await fetchText(workdayApi(x.url))).jobPostingInfo;
    if (!info || info.canApply === false) {
      plan.todo.delete(x.url);
      return;
    }
    const j = fromWorkday(info, x.emp, x.url);
    if (x.key) places[x.key] = j.town || 0; // remember each clinic or branch, so it's looked up once
    plan.todo.delete(x.url);
    if (!j.town) return;
    j.checked = today;
    j.url = x.url;
    if (!plan.out.has(j.id)) plan.out.set(j.id, j);
  } catch (e) {
    plan.missed++;
    if ([404, 410].includes(e.status)) plan.todo.delete(x.url);
  }
}
export function finishWorkday(plan) {
  for (const x of plan.todo.values()) {
    const j = x.had ?? stub(plan.emp, x.url, x.at, x.hit, plan.today);
    if (j?.town && !plan.out.has(j.id)) plan.out.set(j.id, j);
  }
  return [...plan.out.values()];
}
export async function workday(emp, old, today, { fetchText = get, pause = 700, most = 450, places = {} } = {}) {
  const plan = await planWorkday(emp, old, { fetchText, places });
  for (const x of [...plan.todo.values()].sort((a, b) => a.rank - b.rank)) {
    if (!due(x, today) || plan.read >= most || (x.key && places[x.key] === 0)) continue;
    await sleep(pause);
    await readWorkday(plan, x, today, { fetchText, places });
  }
  return finishWorkday(plan);
}
