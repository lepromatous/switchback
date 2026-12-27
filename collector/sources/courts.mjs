// Jobs in the federal courts: law clerks, courtroom staff, probation officers, public defenders and their paralegals.
// They aren't on USAJOBS. The courts keep one public table for the whole country, so this works for any community.
import { get, sleep, text, mayRead } from '../lib.mjs';
import { town, inOurState } from '../../public/places.js';
import { read } from '../rules.mjs';
import { shape } from '../job.mjs';

const SITE = 'https://www.uscourts.gov';
const LIST = `${SITE}/careers/search-judiciary-jobs`;

// "01/06/2027" becomes "2027-01-06". "Open Until Filled" has no date.
const isoDay = s => {
  const m = String(s ?? '').match(/(\d{2})\/(\d{2})\/(\d{4})/);
  return m ? `${m[3]}-${m[1]}-${m[2]}` : null;
};
const dollars = s => parseFloat(String(s ?? '').replace(/[$,]/g, '')) || 0;
const yearly = (min, max) => (min >= 15000 ? { min, max: Math.max(min, max || min), per: 'year' } : null);

/** One page of the table: title, court, lowest salary, city, state, closing date. */
export function fromCourtList(html) {
  const jobs = [];
  for (const [, row] of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const number = row.match(/href="[^"]*\/careers\/current-job-openings\/(\d+)/)?.[1];
    const cells = [...row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(m => text(m[1]));
    if (!number || cells.length < 6) continue;
    const [title, court, salary, city, state, closing] = cells;
    jobs.push({ number, title, court, salary: dollars(salary), place: `${city}, ${state}`, closing });
  }
  return jobs;
}

/** A listed job, before its own page has been read. */
export function fromCourtRow(row) {
  // A posting can name several cities: "Topeka, Wichita, Kansas City, KS".
  const where = inOurState(row.place) ? town(row.place) : null;
  if (!where) return null;
  const { plain, ...facts } = read({ title: row.title, html: '' });
  return shape({
    ...facts,
    id: `court-${row.number}`,
    src: 'courts',
    emp: row.court,
    title: row.title,
    url: `${SITE}/careers/current-job-openings/${row.number}`,
    loc: row.place,
    town: where,
    cat: facts.cat === 'other' || facts.cat === 'retail' ? 'legal' : facts.cat,
    pay: yearly(row.salary),
    closes: isoDay(row.closing),
    open: /until filled/i.test(row.closing),
    full: false,
  });
}

/** Adds what the job's own page says: duties, requirements, the full salary range and the day it opened. */
export function withCourtPage(job, html) {
  // The page opens with long menus. The job itself starts at its heading.
  const page = text(html.slice(Math.max(0, html.search(/<h1\b/i))).split(/<footer\b/i)[0]);
  const { plain, ...facts } = read({
    title: job.title,
    html: page.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br>'),
  });
  if (plain.length < 400) return job; // the page didn't load
  const range = plain.match(/Salary\s*\n?\s*(?:Starting:?\s*)?(\$[\d,.]+)(?:\s*-\s*(\$[\d,.]+))?/i);
  const opened = plain.match(/Opening and Closing Dates\s*\n?\s*(\d{2}\/\d{2}\/\d{4})/i);
  return {
    ...job,
    ...facts,
    cat: job.cat,
    pay: yearly(dollars(range?.[1]), dollars(range?.[2])) ?? job.pay,
    posted: isoDay(opened?.[1]),
    sum: facts.sum || job.sum,
    full: true,
  };
}

export async function courts(old, { stop = Infinity, wait = 1000, ask = get } = {}) {
  const had = new Map(old.map(job => [job.id, job]));
  const rows = new Map();
  if (!(await mayRead(LIST, ask))) throw new Error('its robots.txt says to stay out');
  for (let page = 0; page < 20; page++) {
    const found = fromCourtList(await ask(`${LIST}?page=${page}`));
    const before = rows.size;
    for (const row of found) rows.set(row.number, row);
    if (rows.size === before) break; // past the last page
    await sleep(wait);
  }
  // Their search is sometimes empty for everyone for days (December 2026), so what we had stays up for a while.
  if (!rows.size) throw Object.assign(new Error('their table is empty or has changed: no jobs read'), { later: true });
  const jobs = [];
  for (const row of rows.values()) {
    const job = fromCourtRow(row);
    if (!job) continue;
    const known = had.get(job.id);
    if (known?.full) jobs.push({ ...known, closes: job.closes, open: job.open });
    else if (Date.now() > stop) jobs.push(job);
    else {
      await sleep(wait);
      jobs.push(
        await ask(job.url).then(
          html => withCourtPage(job, html),
          () => job,
        ),
      );
    }
  }
  console.log(`Federal courts: ${rows.size} listed in the country, ${jobs.length} nearby`);
  return jobs;
}

// The Colorado district, bankruptcy and probation offices also publish their announcements locally.
// Reuse national IDs when the title matches. The district covers more than Denver, so never infer
// a new posting's city from the address of the court's HR department.
const DISTRICT = 'https://www.cod.uscourts.gov/HR/EmploymentOpportunities.aspx';
export async function coloradoCourts(old, { ask = get } = {}) {
  if (!(await mayRead(DISTRICT, ask))) throw new Error('court listing not available');
  const page = await ask(DISTRICT);
  const block = page.match(/id="[^"]*Label_jobs"[^>]*>([\s\S]*?)<\/span>/i)?.[1] ?? '';
  const normal = title => title.replace(/^REVISED\s+/i, '').replace(/\s*\(Denver\)$/i, '').toLowerCase().trim();
  const jobs = [];
  for (const [, file, label] of block.matchAll(/<a\b[^>]*href="\?FileID=(\d+)"[^>]*>([\s\S]*?)<\/a>/gi)) {
    const title = text(label).trim().replace(/^REVISED\s+/i, '');
    const url = DISTRICT + '?FileID=' + file;
    const prior = old.find(j => j.url === url) ??
      old.find(j => j.emp.startsWith('Colorado ') && !j.url.startsWith(DISTRICT) && normal(j.title) === normal(title));
    if (prior) jobs.push({ ...prior, url });
    else {
      // This announcement states Denver in the PDF, but not in its link text.
      const at = file === '7601' && title === 'Case Administration Specialist' ? 'Denver' : town(title);
      if (at) jobs.push(shape({ id: 'court-co-' + file, src: 'courts', title, url, town: at,
        loc: at + ', CO', emp: 'Colorado federal courts', cat: 'legal', full: false }));
    }
  }
  return jobs;
}
