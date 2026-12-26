// A job in a list, and what someone can do with it.
import { esc, formatDate, langIndex, money, number, slug, t } from './format.js';
import { helperTag } from './people/listings.js';
import { HOME } from './places.js';
import { gap, hourly } from './score.js';
import { FEET } from './screens/progress.js';
import { app, save } from './state.js';
import { T } from './words.js';

export const placeOf = j => (j.town === HOME ? t('home') : j.town);

export const payLine = j => {
  if (!j.pay) return /* HTML */ `<div class="big ask">${esc(t(j.full ? 'payNone' : 'payAsk'))}</div>`;
  const { min, max, per } = j.pay;
  const hr = hourly(j.pay);
  return /* HTML */ `<div class="big">
    ${money(min)}<small
      >${max > min ? (langIndex() ? 'a ' : 'to ') + money(max) + ' ' : ''}${esc(t(per))}${per !== 'hour' ? ', ' + esc(t('about', { x: '$' + Math.round(hr) + ' ' + t('hour') })) : ''}</small
    >
  </div>`;
};

export const deadline = j => {
  if (!j.closes) return j.open ? t('d_open') : '';
  const d = gap(app.today, j.closes);
  return d <= 0
    ? t('d_today')
    : d === 1
      ? t('d_tom')
      : d <= 7
        ? t('d_left', { n: d })
        : t('d_by', { d: formatDate(j.closes) });
};

export const postedAgo = j => {
  if (!j.posted) return '';
  const d = gap(j.posted, app.today);
  return d <= 0 ? t('p_today') : d === 1 ? t('p_1') : t('p_ago', { n: d });
};

export const facts = (j, all) =>
  [
    ...j.shifts.filter(s => all || s !== 'day').map(s => t('sh_' + s)),
    j.hours && (all || j.hours !== 'full') && t('h_' + j.hours),
  ].filter(Boolean);

export const jobCard = j => {
  const x = app.saved.jobs[j.id] ?? {};
  const soon = j.closes && gap(app.today, j.closes) <= 7;
  return /* HTML */ `<li>
    ${payLine(j)}
    <div>
      <h3><a href="#job-${slug(j.id)}">${esc(j.title)}</a></h3>
      <p class="emp">
        ${esc(j.emp)},
        ${esc(placeOf(j))}${j.via ? /* HTML */ `. <span class="via">${esc(t('via', { x: j.via }))}</span>` : ''}
      </p>
      <p class="tags">
        ${[x.applied && /* HTML */ `<span class="yes">${esc(t('ta_done', { d: formatDate(x.applied) }))}</span>`, helperTag(j), soon && /* HTML */ `<span class="soon">${esc(deadline(j))}</span>`, j.edu === 'none' && /* HTML */ `<span class="yes">${esc(t('e_none'))}</span>`, ...facts(j).map(x => /* HTML */ `<span>${esc(x)}</span>`), j.more && /* HTML */ `<span>${esc(t('more1', { n: j.more }))}</span>`].filter(Boolean).slice(0, 3).join('')}
      </p>
    </div>
    ${x.applied ? '' : /* HTML */ `<div class="acts">${pickButton(j)}</div>`}
  </li>`;
};

export const jobCards = list =>
  /* HTML */ `<ul class="jobs">
    ${list.map(jobCard).join('')}
  </ul>`;

export const kindNames = () =>
  Object.keys(T)
    .filter(k => k.startsWith('k_'))
    .map(k => k.slice(2));

export const whereSwitch = (on, all, near, home) =>
  /* HTML */ `<div class="seg" role="group" aria-label="${esc(t('where'))}">
    ${[
      ['all', all],
      ['near', near],
      ['home', home],
    ]
      .map(
        ([k, x]) =>
          /* HTML */ `<button data-a="where" data-k="${k}" aria-pressed="${on === k}">
            ${esc(t('fw_' + k))}<span>${number(x)}</span>
          </button>`,
      )
      .join('')}
  </div>`;

// ---- Applying to several jobs with the person's own AI helper
export const picked = () =>
  Object.entries(app.saved.jobs)
    .filter(([, x]) => x.pick)
    .map(([id, x]) => app.jobs.find(j => j.id === id) ?? x.job)
    .filter(Boolean);

export const pickButton = (j, big) => {
  const on = !!app.saved.jobs[j.id]?.pick;
  return /* HTML */ `<button
    class="${big ? 'btn gold ' : ''}forme"
    data-a="pick"
    data-id="${esc(j.id)}"
    aria-pressed="${on}"
    ${big ? '' : ` aria-label="${esc(t(on ? 'ap_picked' : 'ap_pick'))}: ${esc(j.title)}, ${esc(j.emp)}"`}
  >
    ${on ? '<i aria-hidden="true">✓</i> ' : ''}${esc(t(on ? 'ap_picked' : 'ap_pick'))}
  </button>`;
};

export const getJob = id => app.jobs.find(j => j.id === id) ?? app.saved.jobs[id]?.job;

export function addToList(id) {
  const x = (app.saved.jobs[id] ??= { job: getJob(id), auto: 1 });
  x.pick = 1;
  x.saved ??= app.today;
  x.job = getJob(id) ?? x.job;
  delete x.state;
  delete x.why;
}

export function markStep(id, f) {
  const x = (app.saved.jobs[id] ??= { job: getJob(id) });
  if (x[f]) {
    delete x[f];
    if (f === 'saved' || !Object.keys(FEET).some(k => x[k])) delete app.saved.jobs[id];
  } else {
    x[f] = app.today;
    x.saved ??= app.today;
    x.job = getJob(id);
    if (f === 'applied') delete x.pick;
  }
  save();
}
