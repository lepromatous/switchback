// The list of jobs: searching, filtering and links to other sites.
import { jobCards, whereSwitch } from '../cards.js';
import { SITES } from '../community/help.js';
import settings from '../community/settings.js';
import { FIELD_KIND, inUse, narrow, order } from '../filters.js';
import { ask, search } from '../find.js';
import { esc, langIndex, number, openFolds, outLink, section, t } from '../format.js';
import { helpersForSearch } from '../people/listings.js';
import { cityState } from '../places.js';
import { filterBox, howMany, sortNow, toolRow } from './filter-tools.js';
import { app } from '../state.js';
import { T } from '../words.js';

export const kindWords = j =>
  [T['k_' + j.cat], FIELD_KIND[j.field] ? T['k_' + FIELD_KIND[j.field]] : null].flat().filter(Boolean).join(' ');

// Searching reads every job, so it's done once for each search and not again for each filter.
const searched = () => {
  const { q } = app.filters;
  if (app.searchCache?.q !== q || app.searchCache.jobs !== app.jobs)
    app.searchCache = {
      q,
      jobs: app.jobs,
      ...search(app.jobs, q, { vocab: app.vocabulary, names: app.names, kindWords }),
    };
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
  const jobs = results.list.sort(order(sortNow(app.filters), { town: app.filters.town, score: j => scores.get(j.id) }));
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
  const a = ask(said ?? app.filters.q, app.vocabulary, app.names);
  const group = a.terms.find(x => x.group)?.group.id;
  return (
    HOSPITAL_WORDS[group] ??
    (app.filters.q.trim() && app.screen === 'jobs'
      ? (a.fixed ?? app.filters.q.trim())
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
  const words = site.hospitalWords ? hospitalSearch(said) : inEnglish();
  return site.url
    .replace('{words}', encodeURIComponent(words))
    .replace('{town}', encodeURIComponent(cityState(app.filters.town || site.town || settings.city)));
};

export const isHealthSearch = () =>
  HEALTH_KINDS.has(app.filters.kind) ||
  ask(app.filters.q).terms.some(x => x.group && [...x.group.same, ...x.group.close].some(k => HEALTH_KINDS.has(k)));

// Hospitals this site can't list get a row of links at the top of a health search.
export const hospitalLine = said => {
  const l = SITES.filter(x => x.health);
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
  const what = app.filters.q || (app.filters.kind ? T['k_' + app.filters.kind][0] : '');
  const where = cityState(app.filters.town);
  const e = encodeURIComponent;
  const about = kindsInMind();
  const sites = SITES.filter(x =>
    isHealthSearch() ? !x.kinds && !x.health : x.kinds ? x.kinds.some(k => about.has(k)) : !x.health || !about.size,
  );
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

const resultsList = f => {
  const cut = f.top.length;
  const hits = [...f.top, ...f.also];
  const r = hits.length ? hits : f.close;
  const near = !hits.length && r.length > 0;
  const narrowed = inUse(app.filters);
  const said = app.filters.q.trim();
  const count = howMany(cut, app.filters, f.also.length ? t('mention', { n: number(f.also.length) }) : '');
  return /* HTML */ `${helpersForSearch(said)}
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
    ${otherSites(!hits.length)}`;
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
