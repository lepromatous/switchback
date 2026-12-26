// How volunteers appear: in the list, on a job page and in a search.
import { esc, plainName, slug, t } from '../format.js';
import { people, peopleOpen } from './state.js';
import { matchedEmployers } from '../screens/home.js';

export const helpersAt = e => {
  const x = plainName(e);
  return (people.list ?? []).filter(p => {
    const y = plainName(p.emp);
    return (
      y === x || (Math.min(x.length, y.length) > 5 && (` ${x} `.includes(` ${y} `) || ` ${y} `.includes(` ${x} `)))
    );
  });
};

export const helperTags = p =>
  [
    /^(english|inglés)$/i.test(p.langs.trim()) ? '' : /* HTML */ `<span>${esc(t('pp_speaks', { x: p.langs }))}</span>`,
    ...p.offers.map(o => /* HTML */ `<span class="yes">${esc(t('o_' + o))}</span>`),
  ].join('');

export const writeButton = (p, job, big) =>
  p.full
    ? /* HTML */ `<p class="small full">${esc(t('pp_full'))}</p>`
    : /* HTML */ `<a class="btn${big ? '' : ' line'}" href="#ask-${p.id}${job ? '-' + job : ''}"
        >${esc(t('pp_ask', { n: p.name }))}</a
      >`;

export const helperCard = p =>
  /* HTML */ `<li>
    <div>
      <h3>${esc(p.name)}</h3>
      <p class="emp">${esc(t('pp_at', { r: p.role, e: p.emp }))}</p>
      ${p.about ? /* HTML */ `<p>${esc(p.about)}</p>` : ''}
      <p class="tags">${helperTags(p)}</p>
    </div>
    ${writeButton(p, '', 1)}
  </li>`;

export const shortList = (l, job) =>
  /* HTML */ `<ul>
    ${l
      .map(
        p =>
          /* HTML */ `<li>
            <p><b>${esc(p.name)}</b><br />${esc(p.role)}</p>
            ${writeButton(p, job)}
          </li>`,
      )
      .join('')}
  </ul>`;

export const helpersForJob = j => {
  const l = people.list ? helpersAt(j.emp) : [];
  return l.length
    ? /* HTML */ `<div class="helpbox">
        <h2>${esc(l.length === 1 ? t('pp_way1', { e: j.emp }) : t('pp_way', { n: l.length, e: j.emp }))}</h2>
        ${shortList(l.slice(0, 4), slug(j.id))}
      </div>`
    : '';
};

export const offerLine = j =>
  !peopleOpen() || people.keys.mine
    ? ''
    : /* HTML */ `<p>${esc(t('pp_workq', { e: j.emp }))} <a href="#join">${esc(t('pp_offer'))}</a></p>`;

// Someone searching for an employer by name sees who works there, even on a day with no openings.
export const helpersForSearch = q => {
  const x = plainName(q);
  if (x.length < 3 || !people.list) return '';
  const l = people.list.filter(p => ` ${plainName(p.emp)} `.includes(` ${x} `) || plainName(p.emp).startsWith(x));
  return l.length
    ? /* HTML */ `<div class="helpbox">
        <h2>${esc(l.length === 1 ? t('pp_way1', { e: l[0].emp }) : t('pp_way', { n: l.length, e: l[0].emp }))}</h2>
        ${shortList(l.slice(0, 4), '')}
      </div>`
    : '';
};

export const helperTag = j => {
  if (!people.list?.length) return '';
  const k = helpersAt(j.emp).filter(p => !p.full).length;
  return k ? /* HTML */ `<span class="yes">${esc(k === 1 ? t('pp_tag1') : t('pp_tag', { n: k }))}</span>` : '';
};

export const helperList = () => {
  const x = plainName(people.search);
  const mineEmps = new Set(matchedEmployers().map(plainName));
  const l = (people.list ?? [])
    .filter(p => !x || plainName(`${p.emp} ${p.role} ${p.langs}`).includes(x))
    .sort((a, b) => mineEmps.has(plainName(b.emp)) - mineEmps.has(plainName(a.emp)) || a.full - b.full);
  return l.length
    ? /* HTML */ `<ul class="ppl">
        ${l
          .slice(0, 100)
          .map(p => helperCard(p))
          .join('')}
      </ul>`
    : /* HTML */ `<p class="note">${esc(t(people.list?.length ? 'pp_none' : 'pp_0'))}</p>`;
};
