// Lever, used by many startups. Its public list needs no key.
import { get, localDay } from '../lib.mjs';
import { read } from '../rules.mjs';
import { shape, tidy, nearby } from '../job.mjs';

const PER = { 'per-hour-wage': 'hour', 'per-year-salary': 'year', 'per-month-salary': 'month' };
export const fromLever = (list, src) =>
  list.flatMap(j => {
    const c = j.categories ?? {};
    const loc = [...new Set([c.location, ...(c.allLocations ?? [])])].filter(Boolean).join('; ');
    const where = nearby(loc, src);
    if (!where) return [];
    const html = [j.description, ...(j.lists ?? []).map(l => `<h3>${l.text}</h3>${l.content}`), j.additional].join(
      '<br>',
    );
    const { plain, ...rest } = read({ title: j.text, html, given: c.commitment });
    const s = j.salaryRange;
    const per = PER[s?.interval];
    return [
      shape({
        ...rest,
        id: `lv-${j.id}`,
        src: `lv-${src.key}`,
        emp: src.name,
        field: src.field ?? null,
        title: tidy(j.text),
        url: j.hostedUrl,
        loc,
        town: where,
        posted: j.createdAt ? localDay(new Date(j.createdAt)) : null,
        pay: s?.min && per ? { min: s.min, max: s.max || s.min, per } : rest.pay,
      }),
    ];
  });
export const lever = async src =>
  fromLever(JSON.parse(await get(`https://api.lever.co/v0/postings/${src.key}?mode=json`)), src);
