// Employer searches already limited to one city. Read the listings, without a request per opening.
import { decode, sleep, text, feedDay } from '../lib.mjs';
import { shape, tidy } from '../job.mjs';
import { read } from '../rules.mjs';
import { metro, cityState } from '../../public/places.js';

function campus(html, url) {
  const rows = [];
  for (const card of html.split(/<li\b[^>]*class=["']listSingleColumnItem["'][^>]*>/i).slice(1)) {
    const heading = card.match(/<h4\b[^>]*>\s*<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);
    const meta = card.match(/<p\b[^>]*class=["']listSingleColumnItemMiscData["'][^>]*>([\s\S]*?)<\/p>/i);
    const link = heading && URL.parse(decode(heading[1]), url);
    const id = link?.pathname.match(/\/jobs\/JobDetail\/[^/]+\/(\d+)\/?$/i)?.[1];
    if (!id || link.origin !== url.origin || link.username || link.password || !meta) throw new Error('unrecognized campus listing');
    const fields = text(meta[1]).split('|').map(s => s.trim());
    const loc = fields.find(s => /,\s*(?:CO|Colorado)\b/.test(s));
    const given = fields.find(s => /^(?:full|part)[- ]time/i.test(s));
    const end = fields.find(s => /Posting End Date/i.test(s));
    rows.push({
      id,
      url: link.href,
      title: text(heading[2]),
      loc,
      given,
      closes: end ? feedDay(end.replaceAll('-', ' ')) : null,
    });
  }
  const offset = Number(url.searchParams.get('jobOffset') || 0);
  const next = [...html.matchAll(/href=["']([^"']*[?&]jobOffset=(\d+))["']/gi)]
    .map(m => Number(m[2]))
    .filter(n => n > offset)
    .sort((a, b) => a - b)[0];
  if (next && offset + rows.length !== next) throw new Error('incomplete campus search');
  if (next) {
    url.pathname = url.pathname.replace(/\/?$/, '/');
    url.searchParams.set('jobOffset', next);
  }
  return { rows, more: !!next };
}

function google(html, url, town) {
  const rows = [];
  const total = text(html).match(/([\d,]+)\s+jobs?\s+matched/i)?.[1];
  if (!total) throw new Error('missing Google result count');
  for (const [, attrs] of html.matchAll(/<a\b([^>]+)>/gi)) {
    const link = attrs.match(/\bhref=["']jobs\/results\/((\d+)-[a-z0-9-]+)(?:\?[^"']*)?["']/i);
    if (!link) continue;
    const label = attrs.match(/aria-label="Learn more about ([^"]+)"/i)?.[1];
    if (!label) throw new Error('missing Google job title');
    rows.push({
      id: link[2],
      url: new URL(link[1], url).href,
      title: decode(label),
      loc: cityState(town),
    });
  }
  const page = Number(url.searchParams.get('page') || 1);
  const count = Number(total.replaceAll(',', ''));
  if (rows.length !== Math.min(20, count - 20 * (page - 1))) throw new Error('incomplete Google search');
  url.searchParams.set('page', page + 1);
  return { rows, more: page * 20 < count };
}

export async function localSearch(employer, { ask, stop, wait }) {
  const url = new URL(employer.search);
  const src = 'pl-' + employer.key;
  const jobs = new Map();
  for (let page = 1; page <= 30; page++) {
    if (Date.now() + wait >= stop) throw Object.assign(new Error('ran out of time'), { later: true });
    await sleep(wait);
    const html = await ask(url.href);
    const { rows, more } = employer.format === 'campus' ? campus(html, url) : google(html, url, employer.town);
    const before = jobs.size;
    for (const row of rows) {
      const town = metro(row.loc);
      if (town !== employer.town) continue;
      const title = tidy(row.title);
      const { plain, ...facts } = read({ title, given: row.given, html: '' });
      const id = src + '-' + row.id;
      const job = shape({
        ...facts,
        src,
        id,
        title,
        town,
        loc: row.loc,
        url: row.url,
        emp: employer.name,
        closes: row.closes ?? null,
        full: false,
      });
      jobs.set(id, job);
    }
    if (!rows.length || jobs.size === before) throw new Error('empty or repeated local search page ' + page);
    if (!more) return [...jobs.values()];
  }
  throw new Error('local search exceeded 30 pages');
}
