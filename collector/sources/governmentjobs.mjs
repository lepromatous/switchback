// governmentjobs.com (also called NEOGOV), used by many states, counties, cities and special districts. Each has a public feed.
import { town, inOurState } from '../../public/places.js';
import { get, tag, feedDay } from '../lib.mjs';
import { read } from '../rules.mjs';
import { shape, tidy } from '../job.mjs';

export function fromGovFeed(xml, src) {
  if (/<Error>/.test(xml.slice(0, 400))) return null; // not an agency, or its feed is off
  const name = tag(xml.slice(0, 3000), 'title');
  if (!inOurState(name.replace(/,\s*([a-z]{2})\s*$/i, (_, c) => `, ${c.toUpperCase()}`))) return null; // same key, a town in another state
  const jobs = [];
  for (const [, item] of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/g)) {
    const f = n => tag(item, `joblisting:${n}`);
    const loc = f('location');
    const where = town(loc, null) ?? (src.town && src.town) ?? (src.statewide ? null : town(name, null));
    if (!where) continue; // elsewhere in the state
    if (/^\s*internal\s*$/i.test(f('examtype'))) continue;
    const html = [
      tag(item, 'description'),
      f('examplesofduties'),
      'Qualifications',
      f('qualifications'),
      f('supplementalinformation'),
    ].join('<br>');
    const r = read({
      title: tag(item, 'title'),
      html,
      given: f('jobType'),
      extra: [...item.matchAll(/<Category>([^<]*)/g)].map(m => m[1]).join(' '),
    });
    const lo = parseFloat(f('minimumSalary'));
    const hi = parseFloat(f('maximumSalary'));
    const per = { hour: 'hour', year: 'year', month: 'month' }[f('salaryInterval').toLowerCase()];
    const { plain, ...rest } = r;
    const ongoing = /yes/i.test(f('continuous'));
    jobs.push(
      shape({
        ...rest,
        id: `gov-${src.key}-${f('jobId')}`,
        src: `gov-${src.key}`,
        emp: src.name ?? name.replace(/,\s*[A-Z]{2}\s*$/, ''),
        title: tidy(tag(item, 'title')),
        url: tag(item, 'link'),
        loc,
        town: where,
        posted: feedDay(f('advertiseFromDate')),
        closes: ongoing ? null : feedDay(f('advertiseToDateTime')),
        open: ongoing,
        pay: per && lo > 0 ? { min: lo, max: hi || lo, per } : r.pay,
        contact: { ...src.contact, ...r.contact },
      }),
    );
  }
  return jobs;
}
export const governmentjobs = async src =>
  fromGovFeed(
    await get(`https://www.governmentjobs.com/SearchEngine/JobsFeed?agency=${src.key}`, { timeout: 120000 }),
    src,
  );
