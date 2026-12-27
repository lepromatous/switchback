// The list of jobs: searching, filtering and links to other sites.
import { jobCards, whereSwitch } from '../cards.js';
import { SITES } from '../community/help.js';
import settings from '../community/settings.js';
import { FIELD_KIND, arrange, inUse, narrow } from '../filters.js';
import { ask, search } from '../find.js';
import { esc, langIndex, number, openFolds, outLink, section, t } from '../format.js';
import { helpersForSearch } from '../people/listings.js';
import { cityState, town, TOWNS } from '../places.js';
import { filterBox, howMany, sortNow, toolRow } from './filter-tools.js';
import { app } from '../state.js';
import { T } from '../words.js';

export const kindWords = j =>
  [T['k_' + j.cat], FIELD_KIND[j.field] ? T['k_' + FIELD_KIND[j.field]] : null].flat().filter(Boolean).join(' ');

// An explicit hospital name must never be spell-corrected to a general term such as "health".
const hospitalFor = q => SITES.find(x => x.health && x.match?.test(q));

// A town shortcut and a search for that town must return the same jobs, even for multi-city employers.
const townNames = new Map(Object.keys(TOWNS).map(name => [name.toLowerCase(), name]));
const exactTown = q => townNames.get(q.trim().toLowerCase());

// The general keyword search ignores the main city's name. For a named hospital, apply
// the town before ranking jobs so a role or facility name can't pull in another town.
function hospitalQuery(q, site) {
  const words = q.replace(site.match, '').trim();
  const place = town(words);
  const at = place ? words.toLowerCase().indexOf(place.toLowerCase()) : -1;
  // A landmark can imply a town without naming it. Keep that term for normal keyword matching.
  if (at < 0 || (place === 'Ward' && /\bward (?:clerk|secretary|manager|nurse)\b/i.test(words)))
    return { words };
  return { place, words: (words.slice(0, at) + words.slice(at + place.length)).trim() };
}

// Searching reads every job, so it's done once for each search and not again for each filter.
const searched = () => {
  const { q } = app.filters;
  if (app.searchCache?.q !== q || app.searchCache.jobs !== app.jobs) {
    const site = hospitalFor(q);
    const placeOnly = exactTown(q);
    const { place, words } = site ? hospitalQuery(q, site) : { place: placeOnly, words: placeOnly ? '' : q };
    let jobs = app.jobs;
    if (site) jobs = jobs.filter(j => j.emp === site.name);
    if (place) jobs = jobs.filter(j => j.town === place);
    app.searchCache = {
      q,
      jobs: app.jobs,
      ...search(jobs, words, { vocab: app.vocabulary, names: app.names, kindWords }),
    };
  }
  return app.searchCache;
};

/** What the person asked for: `top` matches, jobs that `also` mention it, or the `close` ones when nothing has that name. */
export function filterJobs() {
  const { list, close, terms, fixed } = searched();
  const scores = new Map((list.length ? list : close).map(x => [x.j.id, x.s]));
  const results = narrow(
    (list.length ? list : close.slice(0, 60)).map(x => x.j),
    app.filters,
    app.today,
  );
  const jobs = arrange(results.list, sortNow(app.filters), { town: app.filters.town, score: j => scores.get(j.id) });
  const mentions = j => list.length > 0 && terms.length > 0 && scores.get(j.id) <= 1;
  return {
    ...results,
    top: list.length ? jobs.filter(j => !mentions(j)) : [],
    also: jobs.filter(mentions),
    close: list.length ? [] : jobs,
    fixed,
  };
}

export const HEALTH_KINDS = new Set(['nursing', 'physician', 'care']);

// Hospital job sites only find the words their own titles use, so everyday words are swapped for those.
export const HOSPITAL_WORDS = {
  janitor: 'environmental services',
  nurse: 'RN',
  doctor: 'physician',
  cna: 'nursing assistant',
  caregiver: 'patient care',
  reception: 'patient access',
  custserv: 'patient access',
  warehouse: 'supply chain',
  security: 'security',
  cook: 'food',
  dishwasher: 'food',
  food: 'food',
};

export const HOSPITAL_KINDS = { nursing: 'RN', cleaning: 'environmental services', food: 'food' };

export const hospitalSearch = said => {
  const query = said ?? app.filters.q;
  const employer = hospitalFor(query);
  const words = employer ? query.replace(employer.match, '').trim() : query;
  const a = ask(words, app.vocabulary, app.names);
  const group = a.terms.find(x => x.group)?.group.id;
  return (
    HOSPITAL_WORDS[group] ??
    (words.trim() && app.screen === 'jobs'
      ? (a.fixed ?? words.trim())
      : (HOSPITAL_KINDS[app.filters.kind] ?? ''))
  );
};

// These sites are searched in English, so a search made in Spanish is sent as the kind of work it means.
const inEnglish = () => {
  const kind = app.filters.q
    ? langIndex() && ask(app.filters.q, app.vocabulary, app.names).terms.find(x => x.group)?.group.same[0]
    : app.filters.kind;
  return T['k_' + kind]?.[0] ?? app.filters.q;
};

export const siteLink = (site, said) => {
  const query = said ?? app.filters.q;
  const placeOnly = exactTown(query);
  const { place, words: role } = site.match?.test(query)
    ? hospitalQuery(query, site)
    : { place: placeOnly, words: placeOnly ? '' : query };
  const words = site.hospitalWords ? hospitalSearch(role) : placeOnly ? '' : inEnglish();
  return site.url
    .replace('{words}', encodeURIComponent(words))
    .replace('{town}', encodeURIComponent(cityState(place || app.filters.town || site.town || settings.city)));
};

export const isHealthSearch = () =>
  !!hospitalFor(app.filters.q) ||
  HEALTH_KINDS.has(app.filters.kind) ||
  ask(app.filters.q).terms.some(x => x.group && [...x.group.same, ...x.group.close].some(k => HEALTH_KINDS.has(k)));

// Hospitals whose jobs aren't in our own list today. One searched for by name always gets its link.
export const otherHospitals = () => SITES.filter(x => x.health && !(x.match && app.jobs.some(j => j.emp === x.name)));

export const hospitalLine = said => {
  const employer = hospitalFor(said ?? app.filters.q);
  const l = employer ? [employer] : otherHospitals();
  return l.length
    ? /* HTML */ `<div class="also1">
        <p>${esc(t('look'))}</p>
        <p class="links">${l.map(x => outLink(x.short ?? x.name, siteLink(x, said))).join('')}</p>
      </div>`
    : '';
};

// The kinds of work a search is about: the chosen one, or the ones its words belong to.
export const kindsInMind = () =>
  new Set([app.filters.kind, ...ask(app.filters.q).terms.flatMap(x => x.group?.same ?? [])].filter(Boolean));

export const otherSites = open => {
  const place = exactTown(app.filters.q);
  const what = place ? '' : app.filters.q || (app.filters.kind ? T['k_' + app.filters.kind][0] : '');
  const where = cityState(place || town(app.filters.q) || app.filters.town);
  const e = encodeURIComponent;
  const about = kindsInMind();
  const sites = SITES.filter(x => {
    if (x.local) return x.local === (place || town(app.filters.q) || app.filters.town);
    return isHealthSearch() ? !x.kinds && !x.health : x.kinds ? x.kinds.some(k => about.has(k)) : !x.health || !about.size;
  });
  const l = [
    ['Google', `https://www.google.com/search?q=${e(`${what} jobs near ${where}`.trim())}`],
    ['Indeed', `https://www.indeed.com/jobs?q=${e(what)}&l=${e(where)}`],
    ...sites
      .filter((x, i) => sites.findIndex(y => y.name === x.name) === i)
      .map(x => [(langIndex() && x.es) || x.name, siteLink(x)]),
  ];
  return /* HTML */ `<details class="acc" data-acc="beyond" ${open || openFolds.has('beyond') ? ' open' : ''}>
    <summary>${esc(t('beyond'))}</summary>
    <div>
      <p>${esc(t('beyond2'))}</p>
      <p class="links">${l.map(([n, u]) => outLink(n, u)).join('')}</p>
    </div>
  </details>`;
};

// An unavailable feed can have no jobs here at all, so match against the source list.
export function employerLinks(query) {
  const normalize = value => value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const q = normalize(query);
  if (!q) return '';
  const links = [];
  for (const source of app.status.sources ?? []) {
    if (!source.careers?.length) continue;
    const name = normalize(source.name.split(' (')[0]);
    if (!(' ' + q + ' ').includes(' ' + name + ' ') && !(q.length >= 3 && name.startsWith(q + ' '))) continue;
    for (const [i, url] of source.careers.entries())
      if (/^https:\/\/[a-z0-9.-]+\.myworkdayjobs\.com\//i.test(url))
        links.push(outLink(source.name + (source.careers.length > 1 ? ' (' + (i + 1) + ')' : ''), url));
  }
  return links.length ? `<p class="note">${esc(t('partialJobs'))} ${links.join(' · ')}</p>` : '';
}

const resultsList = f => {
  const cut = f.top.length;
  const hits = [...f.top, ...f.also];
  const r = hits.length ? hits : f.close;
  const near = !hits.length && r.length > 0;
  const narrowed = inUse(app.filters);
  const said = app.filters.q.trim();
  const count = howMany(cut, app.filters, f.also.length ? t('mention', { n: number(f.also.length) }) : '');
  return /* HTML */ `${helpersForSearch(said)}${employerLinks(said)}
    <p class="lead" role="status">
      ${f.fixed ? esc(t('fixed', { q: f.fixed })) + ' ' : ''}${esc(near ? t('closest', { q: f.fixed ?? said }) : count)}
    </p>
    ${isHealthSearch() ? hospitalLine() : ''}${
      !r.length
        ? /* HTML */ `<p class="note">${esc(t(said && !narrowed.length ? 'noneQ' : 'none'))}</p>`
        : f.also.length && !near
          ? (cut ? jobCards(r.slice(0, Math.min(cut, app.shown))) : '') +
            (app.shown > cut
              ? /* HTML */ `<h3 class="also">${esc(t('also', { q: f.fixed ?? said }))}</h3>
                  ${jobCards(r.slice(cut, app.shown))}`
              : '')
          : jobCards(r.slice(0, app.shown))
    }
    <div class="row">
      ${r.length > app.shown ? /* HTML */ `<button class="btn" data-a="more">${esc(t('more'))}</button>` : ''}${!r.length && narrowed.length ? /* HTML */ `<button class="btn" data-a="clear">${esc(t('clear'))}</button>` : ''}
    </div>
    ${otherSites(!hits.length || !!exactTown(said))}`;
};

export function searchScreen() {
  const f = filterJobs();
  const { q, kind, where } = app.filters;
  const [all, near, home] = ['', 'near', 'home'].map(x => f.count('where', x));
  const title = q.trim() ? `“${q.trim()}”` : kind ? t('k_' + kind) : t(where === 'home' ? 're_T' : 'all');
  const shown = f.top.length + f.also.length || f.close.length;
  return section(
    /* HTML */ `<h2>${esc(title)}</h2>
      ${(near && home) || where ? whereSwitch(where || 'all', all, near, home) : ''}
      ${searched().list.length || f.close.length || inUse(app.filters).length ? toolRow(app.filters) : ''}
      ${app.filters.open ? filterBox(app.filters, f, shown) : ''}
      ${where === 'home' ? /* HTML */ `<p class="small" style="margin-top:12px">${esc(t('re_warn'))} ${esc(t('re_state'))}</p>` : ''}
      <div id="results">${resultsList(f)}</div>`,
  );
}
