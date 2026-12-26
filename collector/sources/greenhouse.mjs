// Greenhouse, used by many technology and science companies. Its public list needs no key.
import { get, decode } from '../lib.mjs';
import { read } from '../rules.mjs';
import { shape, tidy, nearby } from '../job.mjs';

export const fromGreenhouse = (d, src) =>
  d.jobs.flatMap(j => {
    const where = nearby(j.location?.name, src);
    if (!where) return [];
    const { plain, ...rest } = read({ title: j.title, html: decode(j.content) });
    const last = j.application_deadline ?? (j.metadata ?? []).find(m => /deadline/i.test(m.name) && m.value)?.value;
    return [
      shape({
        ...rest,
        id: `gh-${j.id}`,
        src: `gh-${src.key}`,
        emp: src.name,
        field: src.field ?? null,
        title: tidy(j.title),
        url: j.absolute_url,
        loc: j.location.name,
        town: where,
        posted: (j.first_published || j.updated_at || '').slice(0, 10) || null,
        closes: last ? String(last).slice(0, 10) : null,
      }),
    ];
  });
export const greenhouse = async src =>
  fromGreenhouse(JSON.parse(await get(`https://boards-api.greenhouse.io/v1/boards/${src.key}/jobs?content=true`)), src);
