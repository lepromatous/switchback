// The Sort and Filters controls. Search results and the jobs that fit a resume both use them, each with its own choices.
import { kindNames } from '../cards.js';
import { inUse } from '../filters.js';
import { esc, number, t } from '../format.js';
import { TOWNS as PLACES } from '../places.js';
import { app } from '../state.js';

// "Best match" means nothing without a search or a resume, so then it's the newest.
const hasBest = filters => filters === app.fitFilters || !!filters.q;
export const sortNow = filters => (filters.sort === 'best' && !hasBest(filters) ? 'new' : filters.sort);

/** "55 jobs", and a note when a filter leaves out postings that don't say. */
export const howMany = (n, filters, more = '') => {
  const leavesOut = inUse(filters).some(x => ['pay', 'hours', 'shift', 'school', 'posted', 'noexp'].includes(x));
  return (n === 1 ? t('found1') : t('found', { n: number(n) })) + more + (leavesOut ? '. ' + t('payHidden') : '');
};

// What each choice is called, in its menu and on the button that removes it.
const schoolName = v => (v === 'none' ? t('f_nodip') : t('f_schoolN', { x: t('f_' + v) }));
const postedName = v => (+v === 1 ? t('f_p1') : t('f_pN', { n: v }));
const shiftName = v => t(v === 'eve' ? 'f_eve' : 'sh_' + v);
const choiceName = (name, v, filters) =>
  ({
    kind: () => t('k_' + v),
    emp: () => v,
    dist: () => t('f_of', { x: t('f_mi', { n: v }), y: filters.town }),
    pay: () => t('f_payMin', { n: v }),
    hours: () => t('h_' + v),
    shift: () => shiftName(v),
    school: () => schoolName(v),
    posted: () => postedName(v),
    noexp: () => t('c_noexp'),
    soon: () => t('w_close'),
  })[name]();

// A menu for one filter. Each choice says how many jobs it would leave; choices that would leave none aren't offered.
const menu = (name, chosen, label, choices, all = 'f_all') => {
  const now = String(chosen);
  const options = choices.filter(([v, , n]) => n || String(v) === now);
  if (!options.length) return '';
  return /* HTML */ `<label for="f-${name}"
    >${esc(label)}<select id="f-${name}" data-f="${name}">
      <option value="">${esc(t(all))}</option>
      ${options.map(([v, text, n]) => /* HTML */ `<option value="${esc(v)}" ${String(v) === now ? 'selected' : ''}>${esc(text)}${String(v) === now ? '' : ` (${number(n)})`}</option>`).join('')}
    </select></label
  >`;
};

const townMenu = (town, label, any) => {
  const towns = Object.keys(PLACES).sort();
  return /* HTML */ `<label for="f-town"
    >${esc(label)}<select id="f-town" data-f="town">
      <option value="">${esc(any)}</option>
      ${towns.map(x => /* HTML */ `<option ${x === town ? 'selected' : ''}>${esc(x)}</option>`).join('')}
    </select></label
  >`;
};

/** The box of filters. `results` comes from narrow(), and `shown` is how many jobs are left. */
export const filterBox = (filters, results, shown) => {
  const counted = (name, values, call) => values.map(v => [v, call(v), results.count(name, v)]);
  const flag = (name, text) => {
    const n = results.count(name, true);
    return n || filters[name]
      ? /* HTML */ `<button class="chip" data-a="flag" data-k="${name}" aria-pressed="${!!filters[name]}">
          ${esc(t(text))} <i>${number(n)}</i>
        </button>`
      : '';
  };
  return /* HTML */ `<div class="filters" id="filterbox">
    <div class="grid">
      ${menu(
        'pay',
        filters.pay,
        t('f_pay'),
        counted('pay', [18, 20, 25, 30, 40, 60], n => t('f_payN', { n })),
        'f_payAny',
      )}
      ${menu(
        'hours',
        filters.hours,
        t('f_hours'),
        counted('hours', ['full', 'part', 'temp'], v => t('h_' + v)),
        'f_anyHours',
      )}
      ${menu('shift', filters.shift, t('f_shift'), counted('shift', ['day', 'eve', 'weekend'], shiftName), 'f_anyShift')}
      ${menu('school', filters.school, t('f_school'), counted('school', ['none', 'hs', 'assoc', 'bach'], schoolName))}
      ${menu('posted', filters.posted, t('f_posted'), counted('posted', [1, 3, 7, 14], postedName), 'f_anyTime')}
      ${menu(
        'kind',
        filters.kind,
        t('f_kind'),
        counted('kind', kindNames(), v => t('k_' + v)),
        'all',
      )}
      ${menu(
        'emp',
        filters.emp,
        t('f_emp'),
        results
          .employers()
          .slice(0, 100)
          .map(([name, n]) => [name, name, n]),
      )}
      ${filters.sort === 'near' && !filters.town ? '' : townMenu(filters.town, t('f_town'), t('f_any'))}
      ${
        filters.town
          ? menu(
              'dist',
              filters.dist,
              t('f_dist'),
              counted('dist', [5, 10, 20], n => t('f_mi', { n })),
              'f_any',
            )
          : ''
      }
    </div>
    <div class="kinds">${flag('noexp', 'c_noexp')}${flag('soon', 'w_close')}</div>
    <div class="row">
      <button class="btn" data-a="results">
        ${esc(t(shown > 1 ? 'f_show' : shown ? 'f_show1' : 'f_show0', { n: number(shown) }))}
      </button>
      ${inUse(filters).length ? /* HTML */ `<button class="btn line" data-a="clear">${esc(t('clear'))}</button>` : ''}
    </div>
  </div>`;
};

/** Sort and Filters, always in view above the results, then a button to take off each filter in use. */
export const toolRow = filters => {
  const used = inUse(filters);
  const sorts = ['best', 'new', 'pay', 'close', 'near'].filter(x => x !== 'best' || hasBest(filters));
  return /* HTML */ `<div class="tools" id="tools">
      <button class="chip" data-a="filters" aria-expanded="${filters.open}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M6 12h12M10 18h4" /></svg
        >${esc(t('filters'))}${used.length ? /* HTML */ ` <b>${used.length}</b>` : ''}
      </button>
      <label class="sortby" for="f-sort"
        ><span>${esc(t('f_sort'))}</span
        ><select id="f-sort" data-f="sort">
          ${sorts.map(x => /* HTML */ `<option value="${x}" ${x === sortNow(filters) ? 'selected' : ''}>${esc(t('s_' + x))}</option>`).join('')}
        </select></label
      >
    </div>
    ${filters.sort === 'near' && !filters.town ? /* HTML */ `<div class="fromtown">${townMenu(filters.town, t('f_from'), t('f_pick'))}</div>` : ''}
    ${
      used.length && !filters.open
        ? /* HTML */ `<div class="kinds used">
            ${used
              .map(name => {
                const text = choiceName(name, filters[name], filters);
                return /* HTML */ `<button
                  class="chip"
                  data-a="unfilter"
                  data-k="${name}"
                  aria-label="${esc(`${t('f_remove')}: ${text}`)}"
                >
                  ${esc(text)} <i aria-hidden="true">✕</i>
                </button>`;
              })
              .join('')}
          </div>`
        : ''
    }`;
};
