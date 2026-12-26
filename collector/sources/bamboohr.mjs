// BambooHR, used by many nonprofits, clinics and small companies. Each has a public list at NAME.bamboohr.com/careers.
import { get, sleep, mayRead } from '../lib.mjs';
import { metro, HOME } from '../../public/places.js';
import { read } from '../rules.mjs';
import { shape } from '../job.mjs';

const NOT_FOR_US = /internal (only|candidates|applicants)|talent (pool|community)|general application/i;

export function fromBambooRow(row, employer) {
  if (NOT_FOR_US.test(row.jobOpeningName ?? '')) return null;
  const spot = row.location?.city ? row.location : (row.atsLocation ?? {});
  const place = [spot.city, spot.state ?? spot.province].filter(Boolean).join(', ');
  const where = metro(place) || (row.isRemote && employer.home ? HOME : null) || (!place && employer.town) || null;
  if (!where) return null;
  const { plain, ...facts } = read({ title: row.jobOpeningName, html: '', given: row.employmentStatusLabel });
  return shape({
    ...facts,
    id: `bb-${employer.key}-${row.id}`,
    src: `bb-${employer.key}`,
    emp: employer.name,
    field: employer.field ?? null,
    title: row.jobOpeningName.replace(/\s+/g, ' ').trim(),
    url: `https://${employer.key}.bamboohr.com/careers/${row.id}`,
    loc: place || where,
    town: where,
    full: false,
  });
}

export function withBambooDetails(job, opening) {
  const { plain, ...facts } = read({
    title: job.title,
    html: `${opening.description ?? ''}<br>Salary: ${opening.compensation ?? ''}`,
    given: opening.employmentStatusLabel,
  });
  return {
    ...job,
    ...facts,
    cat: facts.cat === 'other' ? job.cat : facts.cat,
    posted: opening.datePosted ?? null,
    full: true,
  };
}

export async function bamboohr(employer, old, { stop = Infinity, wait = 700, ask = get } = {}) {
  const root = `https://${employer.key}.bamboohr.com/careers`;
  const had = new Map(old.map(job => [job.id, job]));
  if (!(await mayRead(`${root}/list`, ask))) throw new Error('its robots.txt says to stay out');
  const list = JSON.parse(await ask(`${root}/list`)).result ?? [];
  const jobs = [];
  for (const row of list) {
    const job = fromBambooRow(row, employer);
    if (!job) continue;
    const known = had.get(job.id);
    if (known?.full && known.title === job.title) jobs.push(known);
    else if (Date.now() > stop) jobs.push(job);
    else {
      await sleep(wait);
      const opening = await ask(`${root}/${row.id}/detail`).then(
        s => JSON.parse(s).result?.jobOpening,
        () => null,
      );
      jobs.push(opening ? withBambooDetails(job, opening) : job);
    }
  }
  return jobs;
}
