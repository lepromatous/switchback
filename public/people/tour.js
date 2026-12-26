// A practice walk-through. Nothing in it is sent or saved.
import { esc, section, t } from '../format.js';
import { people } from './state.js';
import { refresh } from '../router.js';
import { app } from '../state.js';

export const tourPerson = () =>
  people.mine
    ? { ...people.mine.me, own: 1 }
    : {
        name: 'Rosa',
        emp: t('tr_ex'),
        role: app.saved.lang === 'es' ? 'Limpieza' : 'Custodian',
        langs: app.saved.lang === 'es' ? 'Español, inglés' : 'Spanish, English',
        offers: ['chat', 'refer'],
        about: '',
        contact: 'rosa@example.com',
      };

export function tourScreen() {
  const p = tourPerson();
  const v = { n: p.name, e: p.emp };
  const btn = (k, w, line) =>
    /* HTML */ `<button class="btn${line ? ' line' : ''}" data-a="${k[0]}" data-s="${k[1]}">${esc(w)}</button>`;
  const frame = x => /* HTML */ `<div class="peek">${x}</div>`;
  const reach = people.mine && !p.contact ? t('tr_yours') : p.contact;
  const note = t('tr_note', v);
  const said = (T, x) =>
    /* HTML */ `<h3 style="margin-top:20px">${esc(T)}</h3>
      ${frame(x)}`;
  const step = [
    () =>
      /* HTML */ `<h2 id="steph" tabindex="-1">${esc(t(p.own ? 'tr_1T' : 'tr_1T2'))}</h2>
        <p class="lead">${esc(t('tr_1', v))}</p>
        ${frame(
          /* HTML */ `<h3>${esc(t('pp_way1', v))}</h3>
            <p class="emp" style="margin-top:8px"><b>${esc(p.name)}</b>. ${esc(t('pp_at', { r: p.role, e: p.emp }))}</p>
            ${p.about ? /* HTML */ `<p>${esc(p.about)}</p>` : ''}
            <p class="tags">
              <span>${esc(t('pp_speaks', { x: p.langs }))}</span
              >${p.offers.map(o => /* HTML */ `<span class="yes">${esc(t('o_' + o))}</span>`).join('')}
            </p>
            <div class="row">${btn(['ptour', 2], t('pp_ask', v))}</div>`,
        )}
        <p class="small">${esc(t('tr_1b'))} ${esc(t('tr_tap'))}</p>`,
    () =>
      /* HTML */ `<h2 id="steph" tabindex="-1">${esc(t('tr_2T'))}</h2>
        <p class="lead">${esc(t('tr_2'))}</p>
        ${frame(
          /* HTML */ `<h3>${esc(t('pa_T', v))}</h3>
            <p class="say">${esc(note)}</p>
            <p class="emp" style="margin-top:10px">${esc(t('pa_contact'))}: 303-555-0100</p>
            <p class="small">${esc(t('pa_contact2', v))}</p>
            <div class="row">${btn(['ptour', 3], t('pa_go'))}</div>`,
        )}`,
    () =>
      /* HTML */ `<h2 id="steph" tabindex="-1">${esc(p.own ? t('tr_3T') : t('tr_3T2', v))}</h2>
        <p class="lead">${esc(p.own ? t('tr_3') : t('tr_32', v))}</p>
        ${frame(
          /* HTML */ `<h3>${esc(t('pm_wants', { n: 'Maria', x: t('k2_chat').toLowerCase() }))}</h3>
            <p class="say">${esc(note)}</p>
            <p class="small" style="margin-top:10px">${esc(t('tr_hid'))}</p>
            <div class="row">${btn(['ptouryes', 'yes'], t('pm_yes'))}${btn(['ptouryes', 'no'], t('pm_no'), 1)}</div>`,
        )}`,
    () =>
      /* HTML */ `<h2 id="steph" tabindex="-1">${esc(t('tr_4T'))}</h2>
        ${said(
          t('tr_her'),
          people.tourAnswer === 'yes'
            ? /* HTML */ `<h3>${esc(t('ps_yes', v))}</h3>
                <p><b>${esc(t('ps_reach', { n: p.name, x: reach }))}</b></p>`
            : /* HTML */ `<h3>${esc(t('ps_no', v))}</h3>`,
        )}${said(p.own ? t('tr_you') : t('tr_him', v), people.tourAnswer === 'yes' ? /* HTML */ `<p><b>${esc(p.own ? t('pm_saidyes', { n: 'Maria', x: '303-555-0100' }) : t('ps_reach', { n: 'Maria', x: '303-555-0100' }))}</b></p>` : /* HTML */ `<p><b>${esc(t(p.own ? 'pm_saidno' : 'pm_no'))}</b></p>`)}${people.tourAnswer === 'yes' ? '' : /* HTML */ `<p class="lead">${esc(t('tr_4n'))}</p>`}
        <div class="row">
          ${btn(['ptouryes', people.tourAnswer === 'yes' ? 'no' : 'yes'], t('tr_other'), 1)}<a
            class="btn"
            href="#people"
            >${esc(t('tr_done'))}</a
          >
        </div>`,
  ][people.tourStep - 1]();
  return section(
    /* HTML */ `<div class="step">
      <a class="back" href="#people">← ${esc(t('n_ppl'))}</a>
      <p class="note"><b>${esc(t('tr_pr'))}</b></p>
      <div class="bar1" aria-hidden="true">
        ${[1, 2, 3, 4].map(x => /* HTML */ `<i class="${x <= people.tourStep ? 'on' : ''}"></i>`).join('')}
      </div>
      <p class="stepn">${esc(t('tr_step', { i: people.tourStep }))}</p>
      ${step}${people.tourStep > 1 ? /* HTML */ `<div class="row"><button class="btn line" data-a="ptour" data-s="${people.tourStep - 1}">${esc(t('ap_backb'))}</button></div>` : ''}
    </div>`,
  );
}

export const showTourStep = () => {
  refresh();
  scrollTo(0, 0);
  document.getElementById('steph')?.focus({ preventScroll: true });
};
