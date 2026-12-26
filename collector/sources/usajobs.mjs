// USAJOBS, the federal government's job site. It needs a free key (see SETUP.md). Without one, this source is skipped.
import settings from '../../public/community/settings.js';
import { town, inOurState, HOME } from '../../public/places.js';
import { get, sleep, localDay, daysBetween } from '../lib.mjs';
import { read, kind } from '../rules.mjs';
import { shape, tidy } from '../job.mjs';
import { calm } from './oracle.mjs';

// The federal site also carries things that aren't an opening someone here can take: standing lists of names, notices for jobs that may
// come up somewhere in the country, unpaid programs, and posts only for serving officers, guard members or retired federal staff.
const NOTJOB =
  /\brepository\b|\bregister\b(?! ?ed)|public notice|volunteer|accepting resumes|requested reassignment|\bO-\d billet|reemployed annuitant/i;
const NOTOPEN =
  /public notice flyer|opportunities to be hired for certain occupations|military technician (position|\()|title 32 (excepted|dual)|dual status|not a (specific )?vacancy/i;
// Federal job numbers say what kind of work it is when the title doesn't.
const SERIES = [
  [/^(0007|0083|0085|1801|1802|1811|1881|1895|1896|0080|0081)/, 'safety'],
  [/^05|^110[12]/, 'money'],
  [/^0602/, 'physician'],
  [/^06[12]0/, 'nursing'],
  [/^06/, 'care'],
  [/^018/, 'social'],
  [/^17/, 'childcare'],
  [/^08/, 'engineering'],
  [/^2210|^1550|^1560/, 'tech'],
  [/^09/, 'legal'],
  [/^04|^13|^15|^011[05]/, 'science'],
  [/^356/, 'cleaning'],
  [/^74|^1667/, 'food'],
  [/^57/, 'driving'],
  [/^69|^2091|^210/, 'warehouse'],
  [/^(2[5-9]|3[0-46-9]|35|4[0-9]|5[0-468]|8[0-9])\d\d$/, 'trades'],
  [/^0[23]|^1035/, 'office'],
];
const VAGUE =
  /^(offices, boards|deputy assistant|executive director|office of the (secretary|assistant)|executive office for immigration)/i;
export function fromUsajobs(d) {
  return (d.SearchResult?.SearchResultItems ?? []).flatMap(({ MatchedObjectDescriptor: o }) => {
    const all = (o.PositionLocation ?? []).map(l => l.LocationName ?? '');
    const near = all.find(n => inOurState(n) && town(n, null));
    const spot = near ?? all.find(n => /anywhere in the u\.?s|\bremote\b/i.test(n));
    if (!spot) return [];
    if ((o.ApplicationCloseDate ?? '9').slice(0, 10) < localDay()) return [];
    const det = o.UserArea?.Details ?? {};
    const code = o.JobCategory?.[0]?.Code ?? '';
    // Hundreds of towns and a closing date months away is a standing notice, not a job here.
    if (
      NOTJOB.test(o.PositionTitle) ||
      NOTOPEN.test(`${det.JobSummary ?? ''} ${o.QualificationSummary ?? ''}`) ||
      (near && all.length > 40 && daysBetween(localDay(), (o.ApplicationCloseDate ?? '').slice(0, 10)) > 60)
    )
      return [];
    const title = calm(tidy(o.PositionTitle)).replace(/\bSupvy?\b/g, 'Supervisory');
    const m = o.PositionRemuneration?.[0] ?? {};
    const per = /hour/i.test(m.Description || m.RateIntervalCode) ? 'hour' : 'year';
    const html = [
      det.JobSummary,
      [].concat(det.MajorDuties ?? []).join('\n'),
      'Qualifications',
      o.QualificationSummary,
      det.Education,
      det.Requirements,
    ].join('<br>');
    const { plain, ...rest } = read({ title, html, given: o.PositionSchedule?.[0]?.Name });
    const named = kind(title);
    const cat = named !== 'other' ? named : (SERIES.find(([x]) => x.test(code))?.[1] ?? rest.cat);
    const lo = parseFloat(m.MinimumRange);
    const hi = parseFloat(m.MaximumRange);
    return [
      shape({
        ...rest,
        id: `usa-${o.PositionID}`,
        cat,
        src: 'usajobs',
        emp: VAGUE.test(o.OrganizationName) && o.DepartmentName ? o.DepartmentName : o.OrganizationName,
        title,
        url: String(o.PositionURI).replace('.gov:443', '.gov'),
        loc: near ? spot : 'Remote - US',
        town: near ? town(spot) : HOME,
        posted: o.PublicationStartDate?.slice(0, 10) ?? null,
        closes: o.ApplicationCloseDate?.slice(0, 10) ?? null,
        pay: lo > 0 ? { min: lo, max: hi || lo, per } : null,
      }),
    ];
  });
}
export async function usajobs(cfg, env, ask = get) {
  const out = new Map();
  const key = env.USAJOBS_KEY.trim();
  const email = env.USAJOBS_EMAIL.trim();
  // First the nearby jobs, then the ones done from home anywhere in the country.
  for (const where of [
    { LocationName: cfg.place ?? `${settings.city}, ${settings.states[0].name}`, Radius: cfg.miles },
    { RemoteIndicator: 'True' },
  ])
    for (let page = 1; page <= 6; page++) {
      const q = new URLSearchParams({ ...where, ResultsPerPage: 250, Page: page, Fields: 'Full' });
      // The site knows its users by the email they signed up with, sent as the program's name.
      const d = JSON.parse(
        await ask(`https://data.usajobs.gov/api/Search?${q}`, {
          headers: { 'user-agent': email, 'authorization-key': key },
        }),
      );
      const r = d.SearchResult ?? {};
      const kept = fromUsajobs(d);
      for (const x of kept) if (!out.has(x.id)) out.set(x.id, x);
      console.log(
        `Federal jobs, ${where.RemoteIndicator ? 'remote' : 'nearby'}: ${r.SearchResultCount ?? 0} of ${r.SearchResultCountAll ?? 0} on page ${page}, ${kept.length} kept`,
      );
      if (page >= +(r.UserArea?.NumberOfPages ?? 1)) break;
      await sleep(1000);
    }
  return [...out.values()];
}
