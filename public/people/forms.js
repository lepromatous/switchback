// The forms: offer to help, change a listing, write a note, report a problem.
import { esc, section, slug, t } from '../format.js';
import { people } from './state.js';
import { firstNote } from '../screens/job.js';
import { app } from '../state.js';

export const OFFERS = ['chat', 'refer', 'like'];

export const formField = (id, l, more = '', small = '', v = '') =>
  /* HTML */ `<label for="p-${id}"
    >${esc(t(l, more.n ? more : {}))}<input
      type="text"
      id="p-${id}"
      name="${id}"
      value="${esc(v)}"
      ${typeof more === 'string' ? more : (more.a ?? '')}
    />${small ? /* HTML */ `<span class="small">${esc(small)}</span>` : ''}</label
  >`;

export const SPAM_TRAP =
  '<div class="sr" aria-hidden="true"><label>Leave this empty<input type="text" name="trap" tabindex="-1" autocomplete="off"></label></div>';

export const adultBox = () =>
  /* HTML */ `<label class="tick" for="p-adult"
    ><input type="checkbox" id="p-adult" name="adult" /> <span>${esc(t('pp_adult'))}</span></label
  >`;

export const formProblem = () =>
  /* HTML */ `<p class="note red" id="p-err" role="alert" ${people.formError ? '' : ' hidden'}>
    ${esc(people.formError)}
  </p>`;

export const isEmail = x => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(x ?? '');

// An email typed as the contact is the one for alerts too. Only someone who gives a phone number is asked for one.
export const alertField = (l, v, c) =>
  people.emailOn
    ? /* HTML */ `<div id="p-al" ${c && !isEmail(c) ? '' : ' hidden'}>
        ${formField('alert', l, 'maxlength="120" inputmode="email" autocomplete="email"', t('al_2'), v)}
      </div>`
    : '';

export const employerOptions = () =>
  [...new Set(app.jobs.filter(j => !j.via).map(j => j.emp))]
    .sort()
    .map(e => /* HTML */ `<option value="${esc(e)}"></option>`)
    .join('');

// The job list can arrive while someone is already filling in a form. Then only the employer suggestions are refreshed.
export const keepForm = () => {
  if (
    !document.querySelector('main .pform:not([data-f="boss"])') ||
    ![...document.querySelectorAll('main .pform input, main .pform textarea')].some(
      x => x.value !== x.defaultValue || x === document.activeElement,
    )
  )
    return false;
  const d = document.getElementById('p-emps');
  if (d) d.innerHTML = employerOptions();
  return true;
};

export function joinForm() {
  return section(
    /* HTML */ `<a class="back" href="#people">← ${esc(t('n_ppl'))}</a>
      <form class="pform" data-f="join" novalidate>
        <h2>${esc(t('pj_T'))}</h2>
        <p class="lead">${esc(t('pj_1'))}</p>
        ${formField('name', 'pj_name', 'maxlength="30" autocomplete="given-name"', '', app.saved.me.name.trim().split(' ')[0])}${formField('emp', 'pj_emp', 'maxlength="80" list="p-emps" autocomplete="organization"')}<datalist
          id="p-emps"
        >
          ${employerOptions()}</datalist
        >${formField('role', 'pj_role', 'maxlength="60" autocomplete="organization-title"')}${formField('langs', 'pj_langs', 'maxlength="60"', '', app.saved.lang === 'es' ? 'Español' : 'English')}
        <fieldset>
          <legend>${esc(t('pj_offers'))}</legend>
          ${OFFERS.map(o => /* HTML */ `<label class="tick" for="p-${o}"><input type="checkbox" id="p-${o}" name="offers" value="${o}" ${o === 'chat' ? ' checked' : ''} /> <span>${esc(t('j_' + o))}</span></label>`).join('')}
        </fieldset>
        ${formField('about', 'pj_about', 'maxlength="200"')}${formField('contact', 'pj_contact', 'maxlength="120"', t('pj_contact2'))}${alertField('al_join', '', '')}${adultBox()}${SPAM_TRAP}
        <p class="note">${esc(t('pj_store'))} <a href="#privacy">${esc(t('pv_link'))}</a></p>
        ${formProblem()}
        <div class="row"><button class="btn">${esc(t('pj_go'))}</button></div>
      </form>`,
  );
}

export function editForm() {
  if (!people.mine) return section(/* HTML */ `<p class="note">${esc(people.error || '…')}</p>`);
  const m = people.mine.me;
  return section(
    /* HTML */ `<a class="back" href="#people">← ${esc(t('n_ppl'))}</a>
      <form class="pform" data-f="edit" novalidate>
        <h2>${esc(t('pe_T'))}</h2>
        <p class="lead"><b>${esc(m.name)}, ${esc(t('pp_at', { r: m.role, e: m.emp }))}</b></p>
        <p class="small">${esc(t('pe_1'))}</p>
        ${formField('contact', 'pj_contact', 'maxlength="120"', t('pj_contact2'), m.contact)}${alertField('al_join', m.alert, m.contact)}
        <fieldset>
          <legend>${esc(t('pj_offers'))}</legend>
          ${OFFERS.map(o => /* HTML */ `<label class="tick" for="p-${o}"><input type="checkbox" id="p-${o}" name="offers" value="${o}" ${m.offers.includes(o) ? ' checked' : ''} /> <span>${esc(t('j_' + o))}</span></label>`).join('')}
        </fieldset>
        ${formField('langs', 'pj_langs', 'maxlength="60"', '', m.langs)}
        <label for="p-weekly"
          >${esc(t('pj_week'))}<select id="p-weekly" name="weekly">
            ${[1, 2, 3, 5, 10].map(x => /* HTML */ `<option${x === m.weekly ? ' selected' : ''}>${x}</option>`).join('')}
          </select></label
        >${formProblem()}
        <div class="row"><button class="btn">${esc(t('pe_go'))}</button></div>
      </form>`,
  );
}

export function noteForm(v) {
  const id = v.slice(4, 20);
  const p = (people.list ?? []).find(x => x.id === id);
  const j = app.jobs.find(x => slug(x.id) === v.slice(21));
  if (!people.list && !people.error) return section(/* HTML */ `<p class="note">…</p>`);
  if (!p)
    return section(
      /* HTML */ `<p class="note">${esc(people.error || t('no_gone'))}</p>
        <div class="row"><a class="btn" href="#people">${esc(t('n_ppl'))}</a></div>`,
    );
  return section(
    /* HTML */ `<a class="back" href="${j ? '#job-' + slug(j.id) : '#people'}">← ${esc(j ? j.title : t('n_ppl'))}</a>
      <form class="pform" data-f="send" data-to="${p.id}" novalidate>
        <h2>${esc(t('pa_T', { n: p.name }))}</h2>
        <p class="lead">${esc(t('pp_at', { r: p.role, e: p.emp }))}. ${esc(t('pa_1', { n: p.name }))}</p>
        ${formField('name', 'pa_name', 'maxlength="60" autocomplete="name"', '', app.saved.me.name)}${formField('job', 'pa_job', 'maxlength="140"', '', j ? j.title : '')}<label
          for="p-body"
          >${esc(t('pa_body'))}<textarea id="p-body" name="body" maxlength="900" rows="7">
${esc(firstNote(p, j))}</textarea></label
        >${formField('contact', 'pa_contact', 'maxlength="120"', t('pa_contact2', { n: p.name }), app.saved.me.email || app.saved.me.phone)}${alertField('al_ask', '', app.saved.me.email || app.saved.me.phone)}${adultBox()}${SPAM_TRAP}
        <p class="note">${esc(t('pa_store'))} <a href="#privacy">${esc(t('pv_link'))}</a></p>
        ${formProblem()}
        <div class="row"><button class="btn">${esc(t('pa_go'))}</button></div>
      </form>`,
  );
}

export const reportForm = v => {
  const j = app.jobs.find(x => slug(x.id) === v.slice(5));
  return section(
    /* HTML */ `<form class="pform" data-f="tell" novalidate>
      <h2>${esc(t('tl_T'))}</h2>
      <p class="lead">${esc(t('tl_1'))}</p>
      ${
        j
          ? /* HTML */ `<p class="note"><b>${esc(j.title)}</b><br />${esc(j.emp)}</p>
              <input type="hidden" name="about" value="${esc(`${j.title}, ${j.emp}, ${j.town}`)}" />`
          : ''
      }<label for="p-body"
        >${esc(t('tl_body'))}<textarea id="p-body" name="body" maxlength="900" rows="5"></textarea></label
      >${formField('contact', 'tl_back', 'maxlength="120"')}${SPAM_TRAP}${formProblem()}
      <div class="row"><button class="btn">${esc(t('tl_go'))}</button></div>
    </form>`,
  );
};
