// Ashby, used by many startups. Its public list needs no key.
import { get, localDay } from '../lib.mjs';
import { read } from '../rules.mjs';
import { shape, tidy, nearby } from '../job.mjs';

const PER = { '1 HOUR': 'hour', '1 YEAR': 'year', '1 MONTH': 'month' };
export const fromAshby = (d, src) =>
  (d.jobs ?? [])
    .filter(j => j.isListed !== false && !/^(talent pool|general interest|speculative)/i.test(j.title))
    .flatMap(j => {
      const spot = (l, a) =>
        [l, a?.postalAddress?.addressRegion && !/,|remote/i.test(l) ? a.postalAddress.addressRegion : '']
          .filter(Boolean)
          .join(', ');
      const loc = [
        spot(j.location ?? '', j.address),
        ...(j.secondaryLocations ?? []).map(x => spot(x.location ?? '', x.address)),
      ].join('; ');
      const where = nearby(loc, src);
      if (!where) return [];
      const { plain, ...rest } = read({
        title: j.title,
        html: j.descriptionHtml,
        given: { FullTime: 'Full time', PartTime: 'Part time', Intern: 'Intern', Temporary: 'Temporary' }[
          j.employmentType
        ],
      });
      const s = (j.compensation?.compensationTiers ?? [])
        .flatMap(x => x.components)
        .find(x => /salary|hourly/i.test(x.compensationType) && x.minValue);
      const per = PER[s?.interval];
      return [
        shape({
          ...rest,
          id: `ab-${j.id}`,
          src: `ab-${src.key}`,
          emp: src.name,
          field: src.field ?? null,
          title: tidy(j.title),
          url: j.jobUrl,
          loc,
          town: where,
          posted: j.publishedAt ? localDay(new Date(j.publishedAt)) : null,
          pay: per ? { min: s.minValue, max: s.maxValue || s.minValue, per } : rest.pay,
        }),
      ];
    });
export const ashby = async src =>
  fromAshby(
    JSON.parse(await get(`https://api.ashbyhq.com/posting-api/job-board/${src.key}?includeCompensation=true`)),
    src,
  );
