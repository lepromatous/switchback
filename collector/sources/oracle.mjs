// Employers whose job pages run on Oracle Recruiting: school districts, senior living, construction.
// Their pages load a public list, then one page of details per job. The list is read once a day; a job's details are read once.
import { UA, sleep, localDay } from '../lib.mjs';
import { kind, read } from '../rules.mjs';
import { shape } from '../job.mjs';
import { metro, HOME } from '../../public/places.js';

const MONTH = {
  january: 1,
  february: 2,
  march: 3,
  april: 4,
  may: 5,
  june: 6,
  july: 7,
  august: 8,
  september: 9,
  october: 10,
  november: 11,
  december: 12,
};
const KEEP =
  /^(II|III|IV|VI|HVAC|IT|HR|RN|LPN|CNA|CDL|EMT|ESL|ELA|ELL|ECE|SPED|JROTC|SLP|PM|AM|QA|DON|LVN|STEM|STEAM|MRI|CT|ICU|PTSD|SYSADMIN|INFOSEC|APPSW|SYSANALYSIS|US|DHA|VA|GS|ATC)$/;
const SMALL = /^(and|or|of|the|in|for|to|at|a|an|with|non)$/i;
// Some districts write every title in capitals.
const tidy = s =>
  s
    .replace(/\b(\d+)(St|Nd|Rd|Th)\b/gi, (_, n, x) => n + x.toLowerCase())
    .replace(/\b(Jv|Cte|Hse)\b/g, x => x.toUpperCase())
    .replace(/\((Se|Ne|Sw|Nw)\)/g, x => x.toUpperCase());
export const calm = s =>
  tidy(
    /[a-z]/.test(s.replace(/\([^)]*\)/g, ''))
      ? s
      : s.replace(/[A-Z][A-Z'’.]*/g, (w, i) =>
          KEEP.test(w) ? w : i && SMALL.test(w) ? w.toLowerCase() : w[0] + w.slice(1).toLowerCase(),
        ),
  );
// "26-27 Iowa CDC: Paraeducator, Preschool" is a school year, a building, then the job.
export const split = s => {
  const m = s.match(/^\d\d-\d\d\s+([^:]{2,70}?)\s*:\s*(.+)$/);
  return m ? { title: m[2], where: m[1] } : { title: s.replace(/^\d\d-\d\d\s+/, ''), where: '' };
};
export const TAKEN =
  /\(?\s*(qualified )?candidate under consideration|internal (only|candidates only)|current employees only/i;
export const lastDay = plain => {
  const m = plain.match(
    /(?:received|accepted|open|apply)[^.\n]{0,25}?(?:until|through|by)\s+([A-Z][a-z]+) (\d{1,2})(?:st|nd|rd|th)?,? (20\d\d)/,
  );
  return m && MONTH[m[1].toLowerCase()]
    ? `${m[3]}-${String(MONTH[m[1].toLowerCase()]).padStart(2, '0')}-${m[2].padStart(2, '0')}`
    : null;
};
// After the date it names, a posting that's still up says it may keep taking people.
export const open = (j, today) => (j.closes && j.closes < today ? { ...j, closes: null, open: true } : j);

// "2pm-10:30pm" says which shift it is without using the word.
export const clock = s => {
  const m = String(s).match(/\b(\d{1,2})(?::(\d\d))?\s*([ap])\.?m\.?\s*(?:-|–|to)\s*(\d{1,2})(?::\d\d)?\s*([ap])\.?m/i);
  if (!m) return [];
  const h = (x, p) => (+x % 12) + (/p/i.test(p) ? 12 : 0);
  const from = h(m[1], m[3]);
  const to = h(m[4], m[5]);
  return from >= 20 || from < 4
    ? ['night']
    : from >= 12 && (to >= 20 || to < 6)
      ? ['evening']
      : from >= 5 && from <= 10 && to >= 12 && to <= 18
        ? ['day']
        : [];
};
const link = (e, id) => `${e.page ?? `https://${e.host}/hcmUI/CandidateExperience/en/sites/${e.site}`}/job/${id}`;
export function fromList(r, e, today) {
  if (TAKEN.test(r.Title ?? '')) return null;
  const spots = [r.PrimaryLocation, ...(r.secondaryLocations ?? []).map(x => x.Name)]
    .filter(Boolean)
    .map(x => x.replace(/, United States$/, ''));
  const town = spots.map(metro).find(x => x && x !== HOME);
  if (!town) return null;
  const { title, where } = split(r.Title);
  const name = calm(title.replace(/\s+/g, ' ').trim());
  const { plain, ...rest } = read({ title: name, html: r.ShortDescriptionStr ?? '', given: r.JobSchedule ?? '' });
  return shape({
    ...rest,
    id: `${e.id}-${r.Id}`,
    src: e.id,
    emp: e.name,
    title: name,
    url: link(e, r.Id),
    loc:
      where ||
      (e.schools && r.Department && !(e.notBuildings && new RegExp(e.notBuildings, 'i').test(r.Department))
        ? r.Department
        : spots.find(x => metro(x) === town)),
    town,
    posted: r.PostedDate ?? null,
    full: false,
    contact: e.contact ?? {},
  });
}
export function withDetails(j, d, e, today) {
  const flex = Object.fromEntries((d.requisitionFlexFields ?? []).map(x => [x.Prompt, x.Value ?? '']));
  const when = [d.JobSchedule, d.JobShift, flex.Schedule, flex['Work Schedule Name'], flex['Shift Info']]
    .filter(Boolean)
    .join(', ');
  const html = [
    d.ExternalDescriptionStr,
    d.ExternalResponsibilitiesStr,
    d.ExternalQualificationsStr,
    when && `<p>Schedule: ${when}</p>`,
  ]
    .filter(Boolean)
    .join('<br>');
  const { plain, ...rest } = read({ title: j.title, html, given: when });
  const place = d.workLocation?.[0]?.LocationName;
  const says = lastDay(plain);
  const ends = d.ExternalPostedEndDate ? localDay(new Date(d.ExternalPostedEndDate)) : null;
  if (!rest.shifts.length) rest.shifts = clock(when);
  return open(
    {
      ...j,
      ...rest,
      cat: rest.cat === 'other' ? j.cat : rest.cat,
      sum: rest.sum || j.sum,
      loc: e.schools && place && !/\d{3,}/.test(place) ? calm(place) : j.loc,
      closes: ends ?? says,
      contact: { ...j.contact, ...rest.contact },
      full: true,
    },
    today,
  );
}
export async function oracle(e, old, today, { stop = Infinity, wait = 350, get = null } = {}) {
  const api = `https://${e.host}/hcmRestApi/resources/latest`;
  const ask =
    get ??
    (async url => {
      await sleep(wait);
      const r = await fetch(url, {
        headers: { 'user-agent': UA, accept: 'application/json' },
        signal: AbortSignal.timeout(40000),
      });
      if (!r.ok)
        throw Object.assign(new Error(`${r.status} from ${e.host}`), { status: r.status, later: r.status === 429 });
      return r.json();
    });
  const rows = [];
  let total = 1;
  // Out of time before starting: say so, and the last list stays up until the next run.
  if (Date.now() >= stop) throw Object.assign(new Error('no time left in this run'), { later: true });
  for (let at = 0; at < total && at < 2000 && Date.now() < stop; at += 100) {
    const d = await ask(
      `${api}/recruitingCEJobRequisitions?onlyData=true&expand=requisitionList.secondaryLocations&finder=findReqs;siteNumber=${e.site},limit=100,offset=${at},facetsList=NONE,${e.where ? `selectedLocationsFacet=${e.where},` : ''}sortBy=POSTING_DATES_DESC`,
    );
    const one = d.items?.[0];
    if (!one) break;
    total = one.TotalJobsCount ?? 0;
    rows.push(...(one.requisitionList ?? []));
    if (!one.requisitionList?.length) break;
  }
  const had = new Map(old.map(j => [j.id, j]));
  const out = [];
  let asked = 0;
  let tired = false;
  for (const r of rows) {
    const j = fromList(r, e, today);
    if (!j) continue;
    const k = had.get(j.id);
    if (k?.full && k.posted === j.posted && k.title.toLowerCase() === j.title.toLowerCase()) {
      const c = kind(j.title);
      out.push(open({ ...k, title: j.title, cat: c === 'other' ? k.cat : c }, today));
      continue;
    }
    if (tired || Date.now() > stop) {
      out.push(k ? open(k, today) : j);
      continue;
    }
    try {
      asked++;
      const d = await ask(
        `${api}/recruitingCEJobRequisitionDetails?expand=all&onlyData=true&finder=ById;Id=%22${encodeURIComponent(r.Id)}%22,siteNumber=${e.site}`,
      );
      out.push(d.items?.[0] ? withDetails(j, d.items[0], e, today) : j);
    } catch (err) {
      if (err.later || err.status === 403) tired = true;
      out.push(k ?? j);
    }
  }
  // The list was cut short: keep what we already had from the part we didn't reach.
  if (rows.length < total && total > 1) {
    const seen = new Set([...rows.map(r => fromList(r, e, today)?.id), ...out.map(j => j.id)]);
    out.push(...old.filter(j => !seen.has(j.id)).map(j => open(j, today)));
  }
  console.log(
    `${e.name}: ${rows.length} listed, ${out.length} nearby, ${asked} read${tired ? '; it asked us to slow down' : ''}`,
  );
  return out;
}
