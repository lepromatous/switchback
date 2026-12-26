// The front page, and the jobs that fit someone's resume.
import { jobCards, kindNames, picked, whereSwitch } from '../cards.js';
import { inKind, inUse, narrow, order } from '../filters.js';
import { fit, know } from '../fit.js';
import { esc, formatDate, langIndex, number, section, t } from '../format.js';
import { remote } from '../places.js';
import { gap } from '../score.js';
import { filterBox, howMany, sortNow, toolRow } from './filter-tools.js';
import { hasResume, resumeCard } from './resume.js';
import { HEALTH_KINDS, hospitalLine } from './search.js';
import { app } from '../state.js';
import { ROLES } from '../words.js';

export const matches = () => {
  if (app.matchCache) return app.matchCache;
  const k = know(app.saved.me, app.saved.kinds);
  return (app.matchCache = {
    k,
    list: fit(app.jobs, k, app.today, {
      town: app.saved.town || app.saved.me.town,
      inKind,
      done: j => {
        const x = app.saved.jobs[j.id];
        return !!(x && (x.applied || x.no || x.interview || x.offer));
      },
    }),
  });
};

export const matchedFrom = () => {
  const { k } = matches();
  const said = k.work.map(x => x.said || (x.role && ROLES[x.role].t[langIndex()])).filter(Boolean);
  return said.length ? t('fi_from', { x: [...new Set(said)].slice(0, 4).join(', ') }) : t('cv_none');
};

/** The jobs that fit, after the person's filters and in the order they chose. */
export const matchResults = () => {
  const jobs = matches().list.map(x => x.j);
  const place = new Map(jobs.map((j, i) => [j.id, -i])); // best first, as fit.js ranked them
  const results = narrow(jobs, app.fitFilters, app.today);
  results.list.sort(order(sortNow(app.fitFilters), { town: app.fitFilters.town, score: j => place.get(j.id) }));
  return results;
};

const matchList = () => {
  const results = matchResults();
  const { list } = results;
  const { where, open } = app.fitFilters;
  const [all, near, home] = ['', 'near', 'home'].map(x => results.count('where', x));
  const used = inUse(app.fitFilters).length;
  const show = list.slice(0, app.matchesShown);
  const free = show.filter(j => !app.saved.jobs[j.id]?.pick);
  return /* HTML */ `${(near && home) || where ? whereSwitch(where || 'all', all, near, home) : ''}
    ${toolRow(app.fitFilters)} ${open ? filterBox(app.fitFilters, results, list.length) : ''}
    ${used ? /* HTML */ `<p class="lead" role="status">${esc(howMany(list.length, app.fitFilters))}</p>` : ''}
    ${list.length ? jobCards(show) : /* HTML */ `<p class="note">${esc(t('none'))}</p>`}
    <div class="row">
      ${free.length > 1 ? /* HTML */ `<button class="btn" data-a="fitall">${esc(t('fi_all', { n: free.length }))}</button>` : ''}${list.length > show.length ? /* HTML */ `<button class="btn line" data-a="fitmore">${esc(t('fi_more'))}</button>` : ''}${used && !list.length ? /* HTML */ `<button class="btn" data-a="clear">${esc(t('clear'))}</button>` : ''}
    </div>`;
};

export function matchesSection() {
  if (!hasResume()) return '';
  const { k, list } = matches();
  const health = list.slice(0, 12).filter(x => HEALTH_KINDS.has(x.j.cat)).length > 3;
  return /* HTML */ `<section class="band first" id="fit">
    <div class="wrap" id="results">
      <details class="mycv" ${app.resumeOpen ? ' open' : ''}>
        <summary><span>${esc(matchedFrom())}</span> <b>${esc(t('fi_change'))}</b></summary>
        ${app.saved.me.resume.trim() ? resumeCard() : /* HTML */ `<div class="row"><a class="btn line" href="#history">${esc(t('fi_edit'))}</a></div>`}
      </details>
      ${list.length ? matchList() : /* HTML */ `<p class="note">${esc(t('fi_0'))}</p>`}
      ${health ? hospitalLine(k.work.map(x => x.said).find(Boolean) ?? '') : ''}
    </div>
  </section>`;
}

export const browseSection = () => {
  const c = kindNames()
    .map(k => [k, app.jobs.filter(j => inKind(j, k)).length])
    .filter(x => x[1]);
  const top = app.allKinds ? c : c.slice(0, 10);
  const a = (go, w, x) => /* HTML */ `<a href="#jobs" data-a="go" data-go="${go}">${esc(w)} <i>${number(x)}</i></a>`;
  return section(
    /* HTML */ `<h2>${esc(t('kinds'))}</h2>
      <div class="kinds">
        ${a('all', t('all'), app.jobs.length)}${a('home', t('fw_home'), app.jobs.filter(remote).length)}${top.map(([k, x]) => a('k:' + k, t('k_' + k), x)).join('')}<button
          class="chip more"
          data-a="kinds"
          aria-expanded="${app.allKinds}"
        >
          ${esc(t(app.allKinds ? 'k_less' : 'k_more'))}
        </button>
      </div>`,
  );
};

export function homeScreen() {
  const old = app.status.day && gap(app.status.day, app.today) > 2;
  const own = matchesSection();
  return (
    (old ? section(/* HTML */ `<p class="note">${esc(t('stale', { d: formatDate(app.status.day) }))}</p>`) : '') +
    own +
    browseSection()
  );
}

export const heroButtons = () => {
  const k = picked().length;
  return /* HTML */ ` <div class="row">
    ${k ? /* HTML */ `<a class="btn gold" href="#apply">${esc(k === 1 ? t('he_go1') : t('he_go', { n: number(k) }))}</a>` : hasResume() ? '' : /* HTML */ `<button class="btn gold" data-a="upload">${esc(t('he_up'))}</button><a class="btn line" href="#history">${esc(t('he_no'))}</a>`}
  </div>`;
};

export const matchedEmployers = () =>
  matches()
    .list.slice(0, 60)
    .map(match => match.j.emp);
