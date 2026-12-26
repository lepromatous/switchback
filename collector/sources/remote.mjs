// Work-from-home jobs from two boards that invite other sites to show theirs: himalayas.app/api and jobicy.com/jobs-rss-feed.
// Their rules, kept here: every link goes to their own page, unchanged; their name shows on every job; closed jobs come off;
// nothing is passed on to other job boards or marked up for search engines; a few unhurried requests, once a day.
import { UA, sleep, localDay, daysBetween, text } from '../lib.mjs';
import { read, kind } from '../rules.mjs';
import { shape } from '../job.mjs';
import settings from '../../public/community/settings.js';
import { HOME, STATE_NAMES as NAMES, STATE_CODES as AB, inOurState } from '../../public/places.js';

export const ASKS = [
  'customer service',
  'call center',
  'data entry',
  'administrative assistant',
  'virtual assistant',
  'receptionist',
  'scheduler',
  'medical billing',
  'medical coding',
  'medical records',
  'nurse',
  'telehealth',
  'case manager',
  'care coordinator',
  'therapist',
  'social worker',
  'pharmacy',
  'insurance',
  'claims',
  'bookkeeper',
  'accountant',
  'payroll',
  'collections',
  'loan',
  'tax',
  'sales representative',
  'account manager',
  'recruiter',
  'human resources',
  'teacher',
  'tutor',
  'instructional designer',
  'writer',
  'editor',
  'social media',
  'marketing',
  'graphic designer',
  'project manager',
  'operations',
  'paralegal',
  'legal assistant',
  'attorney',
  'bilingual spanish',
  'translator',
  'technical support',
  'software engineer',
  'data analyst',
  'cybersecurity',
  'product manager',
  'dispatcher',
  'travel',
  'public health',
];
const TWICE = [
  'customer service',
  'data entry',
  'administrative assistant',
  'nurse',
  'medical billing',
  'sales representative',
];

const STATE = new RegExp(`\\b(${NAMES})\\b`);
const PAIR = /\b[A-Z]{2}\b(?:,? (?:and |or )?\b[A-Z]{2}\b){2,}/;
const NOT =
  /\b((not|aren['’]?t|isn['’]?t) (currently |presently |yet |be |being |legally |actively )*(approved|authorized|registered|eligible|available|able|accept\w*|hiring|hire|open|consider\w*|licensed|offered|employ\w*|recruit\w*|support\w*|permitted|set ?up)|(can|do|does|will|won)['’]?(no|n)?['’]?t (currently |presently |yet |be )*(hire|hiring|employ|accept\w*|consider\w*|recruit|support|sponsor work in)|with the exception|restricted states|states? we (can|do)['’ ]?no?['’]?t|exclud\w+|except(ing)?( for)?|unable to (currently |presently )?(hire|employ|accept|consider|offer)|cannot (hire|employ|accept|be performed)|other than|ineligible|do(es)? not (hire|accept|include))\b/i;
const ONLY =
  /\b(must (currently )?(live|reside|be (located|based|a resident))|residents? of|resid(e|ing) in|only (hir\w+|accept\w*|consider\w*|open|available)|(open|available|limited|restricted) (only )?to (candidates|applicants|residents|people)|eligible states|approved states|following states|states? (we|where we)|(active|current|valid)[^.]{0,30}licen[sc]e in)\b/i;
// "Remote" often means "remote in these states". False when the posting rules our state out.
export function openToUs(plain) {
  const lines = plain.split('\n');
  for (let i = 0; i < lines.length; i++)
    for (const s of lines[i].split(/(?<=[.!?;])\s+/)) {
      const more = /[:]\s*$|(states|approved|eligible|excluded)\W*$/i.test(s) ? s + ' ' + (lines[i + 1] ?? '') : s; // a heading, with its list on the next line
      if (NOT.test(more)) {
        if (inOurState(more.slice(more.search(NOT)))) return false;
        continue;
      }
      if (
        ONLY.test(more) &&
        (STATE.test(more) || PAIR.test(more)) &&
        !inOurState(more) &&
        !/\b(compact|preferred|preferably|ideally|pay|salary|range|compensation)\b/i.test(more)
      )
        return false;
    }
  return true;
}
// The title itself names another state or city: a license, or a sales area.
const CITY =
  /\b(Atlanta|Austin|Baltimore|Bay Area|Birmingham|Boston|Buffalo|Charlotte|Chicago|Cincinnati|Cleveland|Columbus|Dallas|Detroit|Fort Worth|Houston|Indianapolis|Jacksonville|Kansas City|Las Vegas|Long Island|Los Angeles|Louisville|Memphis|Miami|Milwaukee|Minneapolis|Nashville|New England|New Orleans|NYC|Oklahoma City|Orlando|Philadelphia|Phoenix|Pittsburgh|Portland|Raleigh|Sacramento|San Antonio|San Diego|San Francisco|Seattle|St\.? Louis|Tampa|Northeast|Southeast|Mid-?Atlantic|Mid-?west|East Coast|Canada|UK|EMEA|APAC|LATAM|India|Mexico)\b/i;
const OUR_CITY = new RegExp(`\\b${settings.city}\\b`);
export const elsewhere = title =>
  !inOurState(title) &&
  !OUR_CITY.test(title) &&
  (new RegExp(`\\b(${NAMES}|l?llinois)\\b`, 'i').test(title) ||
    new RegExp(`(^|[-–,(/|] ?)(${AB})\\b(?= ?($|[-–,)/|]|licen))`).test(title) ||
    new RegExp(`\\b(${AB}) (licen|based|only)`, 'i').test(title.replace(/\b(in|or|me|hi|la|de)\b/g, '')) ||
    CITY.test(title.replace(/\bUSA?\b\W+(or |and )?Canada/, '')));
// Listed as remote, but the posting says otherwise.
const DESK =
  /\b(this (is|role is|position is) (a |an )?(hybrid|on-?site|in-?(office|person))|(hybrid|on-?site|in-?office) (role|position)|not (a )?remote|(two|three|four|2|3|4)\+? days (a|per|each) week (in|at|from) (the|our)[^.]{0,20}office)\b/i;
const HOMELY = /\b(fully|100%|completely|entirely) remote\b|remote (role|position|job|opportunity)|work from home/i;
const day = x => {
  const d = new Date(typeof x === 'number' ? x * 1000 : x);
  return isNaN(d) ? null : localDay(d);
};
const PER = {
  annual: 'year',
  yearly: 'year',
  year: 'year',
  hourly: 'hour',
  hour: 'hour',
  monthly: 'month',
  month: 'month',
};
const wage = (lo, hi, per, cur) => {
  const p = PER[String(per ?? '').toLowerCase()];
  if (!lo || !p || (cur && cur !== 'USD')) return null;
  const max = Math.max(lo, hi || lo);
  return (
    p === 'hour' ? lo >= 7 && max <= 600 : p === 'year' ? lo >= 15000 && max <= 1500000 : lo >= 1200 && max <= 60000
  )
    ? { min: lo, max, per: p }
    : null;
};
// The usual shape of a work-from-home scam: simple work, no experience, unusually good pay, or a chat app instead of an interview. Better to lose a real job than list one of these.
const EASY =
  /data entry|typist|typing|virtual assistant|package (handler|inspector)|reship|envelope|mystery shop|personal assistant|enter and update (data|information)/i;
const a40 = p => (!p ? 0 : p.per === 'hour' ? p.min : p.per === 'month' ? (p.min * 12) / 2080 : p.min / 2080);
export const tooGood = (title, plain, pay) =>
  /\b(telegram|whatsapp|signal app|google hangouts?)\b[^.\n]{0,60}(interview|contact|message|text|apply|recruit)|(interview|contact|message|apply)[^.\n]{0,40}\b(via|on|through|over) (telegram|whatsapp|google hangouts?)\b|(cashier.?s|we.{0,20}send you a) che(ck|que)|buy (your )?(own )?equipment from our vendor|gift cards? (purchase|to)/i.test(
    plain,
  ) ||
  (EASY.test(`${title}\n${plain.slice(0, 1200)}`) && /no (prior |previous )?experience/i.test(plain) && a40(pay) >= 25);
const YEARS =
  /(?<![\d–-]\s?)\b([1-9]\d?|one|two|three|four|five)\b\+?(\s*(-|–|to|or)\s*(\d+|more))?\+?\s*years?\b[^.\n]{0,60}(experience|background|working|in an?\b)|(prior|previous|proven|demonstrated) [^.\n]{0,40}experience (is )?(required|in|as|with)/i;
const HOURS = {
  'full time': 'full',
  'full-time': 'full',
  'part time': 'part',
  'part-time': 'part',
  temporary: 'temp',
  intern: 'temp',
  internship: 'temp',
};
function make({ id, src, via, emp, title, url, html, pay, type, until, entry, cats }) {
  const { plain, ...rest } = read({ title, html, given: type ?? '' });
  if (
    !emp ||
    !title ||
    elsewhere(title) ||
    !openToUs(plain) ||
    (DESK.test(plain) && !HOMELY.test(plain)) ||
    /not (currently |actively )+hiring|no open position/i.test(plain)
  )
    return null;
  const j = shape({
    ...rest,
    id,
    src,
    via,
    emp: emp.replace(/\s+-\s+(Internal|External|Careers)$/i, '').trim(),
    title:
      title
        .replace(/\s+/g, ' ')
        .replace(/\s*[-–(,|]*\s*\b(100% |fully )?remote\b\)?\s*$/i, '')
        .replace(/[\s|–,(-]+$/, '')
        .trim() || title,
    url,
    loc: 'Remote (United States)',
    town: HOME,
    until,
    hours: HOURS[String(type ?? '').toLowerCase()] ?? rest.hours,
    contact: {},
  });
  if (tooGood(title, plain, pay ?? rest.pay)) return null;
  // Neither board says when a job was first posted or when applications close, so neither date is shown.
  j.pay = pay ?? rest.pay;
  j.posted = null;
  j.closes = null;
  if (entry && !YEARS.test(plain) && !j.lic?.length) j.entry = true; // the board's "entry level" often still wants a year or two
  if (j.cat === 'other') j.cat = kind(cats.join(' ').replace(/-/g, ' '));
  return j;
}
// Hours from Greenwich in winter, the way Himalayas counts time zones.
const ZONE = (() => {
  const d = new Date('2026-01-15T12:00:00Z');
  return (
    (new Date(d.toLocaleString('en-US', { timeZone: settings.timeZone })) -
      new Date(d.toLocaleString('en-US', { timeZone: 'UTC' }))) /
    36e5
  );
})();
const hmId = j =>
  'hm-' +
  new URL(j.guid).pathname
    .replace(/^\/companies\//, '')
    .replace('/jobs/', '-')
    .replace(/[^a-z0-9-]/gi, '-');
export const fromHimalayas = (d, today) =>
  (d.jobs ?? []).flatMap(j => {
    const where = j.locationRestrictions ?? [];
    const zone = j.timezoneRestrictions ?? [];
    const until = day(j.expiryDate);
    if (
      (where.length && !where.some(x => /united states|^usa?$/i.test(x.name ?? x))) ||
      (zone.length && !zone.includes(ZONE)) ||
      (until && until < today) ||
      !/^https:\/\/himalayas\.app\//.test(j.applicationLink ?? '')
    )
      return [];
    const x = make({
      id: hmId(j),
      src: 'rb-himalayas',
      via: 'Himalayas',
      emp: j.companyName,
      title: j.title,
      url: j.applicationLink,
      html: j.description,
      pay: wage(j.minSalary, j.maxSalary, j.salaryPeriod, j.currency),
      type: j.employmentType,
      until,
      entry: (j.seniority ?? []).includes('Entry-level'),
      cats: [...(j.categories ?? []), ...(j.parentCategories ?? [])],
    });
    return x ? [x] : [];
  });
export const fromJobicy = (d, today) =>
  (d.jobs ?? []).flatMap(j => {
    const until = j.expiryDate ? day(j.expiryDate) : null;
    if (
      !/\bUSA\b|United States|Anywhere/i.test(j.jobGeo ?? '') ||
      (until && until < today) ||
      !/^https:\/\/jobicy\.com\//.test(j.url ?? '')
    )
      return [];
    const x = make({
      id: `jc-${j.id}`,
      src: 'rb-jobicy',
      via: 'Jobicy',
      emp: text(j.companyName),
      title: text(j.jobTitle),
      url: j.url,
      html: j.jobDescription,
      pay: wage(j.salaryMin, j.salaryMax, j.salaryPeriod, j.salaryCurrency),
      type: j.jobType?.[0],
      until,
      entry: (j.jobLevelSlugs ?? []).some(s => /entry|junior/.test(s)),
      cats: (j.jobIndustry ?? []).map(text),
    });
    return x ? [x] : [];
  });
const same = j => `${j.emp}|${j.title}`.toLowerCase().replace(/[^a-z0-9|]+/g, ' ');
// This site is for everyone, so when there's room for only some, first jobs and hourly work go ahead of director roles.
const HIGH =
  /\b(senior|sr\.?|staff|principal|director|head|vp|vice president|chief|lead|manager|architect|founding|counsel)\b/i;
const rank = j =>
  (j.entry ? 0 : 2) +
  (HIGH.test(j.title) ? 3 : 0) +
  (j.hours === 'part' || j.pay?.per === 'hour' ? -1 : 0) +
  (['tech', 'engineering'].includes(j.cat) ? 1 : 0);
// One of each job, and no more than ten from one employer, so nobody fills the page.
export function trim(list, most) {
  const seen = new Set();
  const n = {};
  return list
    .map((j, i) => [rank(j), i, j])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1])
    .map(x => x[2])
    .filter(j => {
      const k = same(j);
      if (seen.has(k) || (n[j.emp] ?? 0) >= 10) return false;
      seen.add(k);
      n[j.emp] = (n[j.emp] ?? 0) + 1;
      return true;
    })
    .slice(0, most);
}

const ask = async (url, wait) => {
  await sleep(wait);
  const r = await fetch(url, {
    headers: { 'user-agent': UA, accept: 'application/json' },
    signal: AbortSignal.timeout(30000),
  });
  if (r.ok) return { status: 200, d: await r.json() };
  if ([404, 410].includes(r.status)) return { status: r.status };
  throw Object.assign(new Error(`${r.status} from ${new URL(url).host}`), {
    status: r.status,
    later: r.status === 429,
  });
};
// Jobs found on an earlier day are asked about, the longest-unchecked first. One nobody could vouch for in three days comes off.
const stillGood = (j, today) => (!j.until || j.until >= today) && j.checked && daysBetween(j.checked, today) <= 3;

export async function himalayas(old, today, { stop = Infinity, wait = 1100, most = 700 } = {}) {
  const base = 'https://himalayas.app/jobs/api';
  const q = o =>
    `${base}/search?${new URLSearchParams({ country: 'US', timezone: String(ZONE), ai_training: 'hide', sort: 'recent', ...o })}`;
  const urls = [
    ...[1, 2, 3].map(page => q({ seniority: 'Entry-level', page })),
    ...[1, 2].map(page => q({ employment_type: 'Part Time', page })),
    ...ASKS.map(x => q({ q: x, page: 1 })),
    ...TWICE.map(x => q({ q: x, page: 2 })),
  ];
  const found = new Map();
  const seen = new Set();
  let bad = null;
  let asked = 0;
  for (const u of urls) {
    if (Date.now() > stop) break;
    try {
      const { d } = await ask(u, wait);
      asked++;
      for (const j of d?.jobs ?? []) seen.add(hmId(j));
      for (const j of fromHimalayas(d ?? {}, today)) {
        j.checked = today;
        if (!found.has(j.id)) found.set(j.id, j);
      }
    } catch (e) {
      bad = e;
      if (e.later || e.status === 403) break;
    }
  }
  if (!found.size) throw bad ?? new Error('came back empty');
  let checks = 0;
  for (const j of old
    .filter(x => !found.has(x.id) && !seen.has(x.id))
    .sort((a, b) => (a.checked ?? '').localeCompare(b.checked ?? ''))) {
    if (checks < 60 && !bad && Date.now() < stop) {
      checks++;
      try {
        const u = new URL(j.url);
        const r = await ask(`${base}${u.pathname}`, wait);
        if (r.status !== 200) continue;
        const [now] = fromHimalayas({ jobs: [r.d?.job].filter(Boolean) }, today);
        if (!now) continue;
        Object.assign(j, now, { checked: today });
      } catch (e) {
        bad = e;
      }
    }
    if (stillGood(j, today)) found.set(j.id, j);
  }
  console.log(
    `Himalayas: ${asked} searches, ${checks} checks, ${found.size} jobs${bad ? `; stopped by ${bad.message}` : ''}`,
  );
  return trim([...found.values()], most);
}
export async function jobicy(old, today, { stop = Infinity, wait = 1100, most = 400 } = {}) {
  const found = new Map();
  const seen = new Set();
  let cursor = null;
  let pages = 0;
  do {
    const { d } = await ask(
      `https://jobicy.com/api/jobs?${new URLSearchParams({ count: 100, geo: 'usa', ...(cursor ? { cursor } : {}) })}`,
      wait,
    );
    for (const j of d?.jobs ?? []) seen.add(`jc-${j.id}`);
    for (const j of fromJobicy(d ?? {}, today)) {
      j.checked = today;
      found.set(j.id, j);
    }
    cursor = d?.nextCursor;
  } while (cursor && ++pages < 12 && Date.now() < stop);
  const had = old.filter(x => !found.has(x.id) && !seen.has(x.id)); // seen but not kept: it no longer passes our rules
  for (let i = 0; i < had.length; i += 100) {
    const some = had.slice(i, i + 100);
    const state = {};
    try {
      const { d } = await ask(`https://jobicy.com/api/jobs/status?ids=${some.map(j => j.id.slice(3)).join(',')}`, wait);
      const l = d?.jobs ?? d?.statuses ?? d?.results ?? d?.data ?? [];
      for (const x of Array.isArray(l) ? l : Object.entries(l).map(([id, v]) => ({ id, status: v?.status ?? v })))
        state[x.id ?? x.jobId] = x.status;
    } catch (e) {
      console.warn('Jobicy status:', e.message);
    }
    for (const j of some) {
      const s = state[j.id.slice(3)];
      if (s === 'closed') continue;
      if (s === 'active') j.checked = today;
      if (stillGood(j, today)) found.set(j.id, j);
    }
  }
  console.log(`Jobicy: ${found.size} jobs`);
  return trim([...found.values()], most);
}
// A job we already have straight from the employer is better than a copy of it.
export const onlyNew = (remote, own) => {
  const have = new Set(own.map(same));
  return remote.filter(j => !have.has(same(j)));
};
