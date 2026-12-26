// The People page itself, someone's own listing and notes, and the reviewer's panel.
import { esc, section, t } from '../format.js';
import { editForm, formField, formProblem, joinForm, noteForm, reportForm } from './forms.js';
import { helperList } from './listings.js';
import { people, peopleOpen } from './state.js';
import { tourScreen } from './tour.js';

export const sentNotes = () =>
  !people.keys.sent?.length
    ? ''
    : section(
        /* HTML */ `<h2>${esc(t('ps_T'))}</h2>
          <ul class="ppl">
            ${people.keys.sent
              .map(k => {
                const s = people.sent[k.id] ?? { status: 'sent' };
                const x = { ...k, name: k.name || s.name || '', emp: k.emp || s.emp || '', job: k.job || s.job || '' };
                return /* HTML */ `<li>
                  <div>
                    <h3>${esc(t('ps_' + s.status, { n: x.name }))}</h3>
                    <p class="emp">${esc(x.name)}, ${esc(x.emp)}${x.job ? '. ' + esc(x.job) : ''}</p>
                    ${s.reply ? /* HTML */ `<p class="say">${esc(s.reply)}</p>` : ''}${s.contact ? /* HTML */ `<p><b>${esc(t('ps_reach', { n: x.name, x: s.contact }))}</b></p>` : ''}${people.emailOn && s.alert && s.status === 'sent' ? /* HTML */ `<p class="small">${esc(t(s.alertOk ? 'al_onask' : 'al_wait', { x: s.alert }))} <button class="txt" data-a="pquiet" data-id="${x.id}">${esc(t('al_stop'))}</button></p>` : ''}${
                      people.reporting === x.id
                        ? /* HTML */ `<label for="p-why"
                              >${esc(t('ps_badq'))}<textarea id="p-why" maxlength="400"></textarea>
                            </label>
                            <div class="row">
                              <button class="btn red" data-a="pbadgo" data-id="${x.id}">${esc(t('ps_send'))}</button>
                            </div>`
                        : ''
                    }
                  </div>
                  <div class="row">
                    ${s.status === 'gone' ? '' : /* HTML */ `<button class="star" data-a="pbad" data-id="${x.id}">${esc(t('ps_bad'))}</button>`}<button
                      class="star"
                      data-a="pundo"
                      data-id="${x.id}"
                    >
                      ${esc(t('ps_undo'))}
                    </button>
                  </div>
                </li>`;
              })
              .join('')}
          </ul>`,
      );

export const myListing = () => {
  if (!people.mine) return '';
  const m = people.mine.me;
  return section(/* HTML */ `${
    people.mine.notes.length
      ? /* HTML */ `<h2>${esc(t('pm_notes'))}</h2>
          ${
            /* HTML */ `<ul class="ppl">
              ${people.mine.notes
                .map(
                  x =>
                    /* HTML */ `<li>
                      <div>
                        <h3>${esc(t('pm_wants', { n: x.name, x: t('k2_' + x.kind).toLowerCase() }))}</h3>
                        ${x.job ? /* HTML */ `<p class="emp">${esc(t('pm_for', { x: x.job }))}</p>` : ''}
                        <p class="say">${esc(x.body)}</p>
                        ${
                          x.status === 'yes'
                            ? /* HTML */ `<p><b>${esc(t('pm_saidyes', { n: x.name, x: x.contact }))}</b></p>`
                            : x.status === 'no'
                              ? /* HTML */ `<p class="emp">${esc(t('pm_saidno'))}</p>`
                              : /* HTML */ `<label for="r-${x.id}"
                                    >${esc(t('pm_reply'))}<textarea id="r-${x.id}" maxlength="600"></textarea>
                                  </label>
                                  <p class="small">${esc(t('pm_yes2', { n: x.name }))}</p>
                                  <div class="row">
                                    <button class="btn" data-a="pans" data-id="${x.id}" data-s="yes">
                                      ${esc(t('pm_yes'))}</button
                                    ><button class="btn line" data-a="pans" data-id="${x.id}" data-s="no">
                                      ${esc(t('pm_no'))}
                                    </button>
                                  </div>`
                        }
                      </div>
                      <button class="star" data-a="pans" data-id="${x.id}" data-s="report">${esc(t('ps_bad'))}</button>
                    </li>`,
                )
                .join('')}
            </ul>`
          }`
      : ''
  }<h2${people.mine.notes.length ? ' style="margin-top:34px"' : ''}>${esc(t('pm_T'))}</h2><p class="lead">${esc(t('pm_' + m.status))}${people.mine.notes.length || m.status !== 'ok' ? '' : ' ' + esc(t('pm_none'))}</p>${people.emailOn ? /* HTML */ `<p class="${m.alert && !m.alertOk ? 'note' : 'small'}">${esc(m.alert ? t(m.alertOk ? 'al_on' : 'al_wait', { x: m.alert }) : t('al_none'))}</p>` : ''}${m.contact ? '' : /* HTML */ `<p class="note red">${esc(t('pe_need'))}</p>`}<div class="row"><a class="btn line" href="#edit">${esc(t('pe_T'))}</a></div>
    <details class="acc" data-acc="mine"${people.confirmDelete || people.moreOpen ? ' open' : ''}><summary>${esc(t('pm_more'))}</summary><div><p class="small">${esc(t('pm_link3'))}</p><div class="row"><button class="btn line" data-a="plink">${esc(t('pm_link'))}</button>${['ok', 'paused'].includes(m.status) ? /* HTML */ `<button class="btn line" data-a="ppause">${esc(t(m.status === 'ok' ? 'pm_pause' : 'pm_back'))}</button>` : ''}<button class="btn red" data-a="pleave">${esc(t(people.confirmDelete ? 'pm_sure' : 'pm_leave'))}</button></div></div></details>`);
};

export const reviewPanel = () => {
  if (!people.keys.boss || !people.review) return '';
  const l = [...people.review.all].sort(
    (a, b) =>
      ['held', 'pending', 'ok', 'paused'].indexOf(a.status) - ['held', 'pending', 'ok', 'paused'].indexOf(b.status),
  );
  return section(
    /* HTML */ `<details
      class="see rev"
      ${people.reviewOpen || l.some(x => ['held', 'pending'].includes(x.status)) || people.review.reports.length ? 'open' : ''}
    >
      <summary>
        ${esc(t('pr2_T'))}
        (${l.filter(x => ['held', 'pending'].includes(x.status)).length + people.review.reports.length})
      </summary>
      ${people.review.mailBad ? /* HTML */ `<p class="note red">${esc(t('al_bad'))} ${esc(people.review.mailBad.slice(17))}</p>` : ''}${
        l.length
          ? /* HTML */ `<ul class="ppl">
              ${l
                .map(
                  x =>
                    /* HTML */ `<li>
                      <div>
                        <h3>${esc(x.name)}</h3>
                        <p class="emp">${esc(t('pp_at', { r: x.role, e: x.emp }))}. ${esc(x.contact)}</p>
                        ${x.about ? /* HTML */ `<p>${esc(x.about)}</p>` : ''}
                        <p class="tags">
                          <span class="${x.status === 'ok' ? 'yes' : 'soon'}">${esc(t('s2_' + x.status))}</span>
                        </p>
                      </div>
                      <div class="row">
                        ${x.status === 'ok' ? /* HTML */ `<button class="star" data-a="prev" data-id="${x.id}" data-s="held">${esc(t('pr2_held'))}</button>` : x.status === 'paused' ? '' : /* HTML */ `<button class="btn" data-a="prev" data-id="${x.id}" data-s="ok">${esc(t('pr2_ok'))}</button>`}<button
                          class="star"
                          data-a="prev"
                          data-id="${x.id}"
                          data-s="remove"
                        >
                          ${esc(t('pr2_remove'))}
                        </button>
                      </div>
                    </li>`,
                )
                .join('')}
            </ul>`
          : /* HTML */ `<p class="lead">${esc(t('pr2_none'))}</p>`
      }${
        people.review.reports.length
          ? /* HTML */ `<h3 style="margin-top:20px">${esc(t('pr2_rep'))}</h3>
              <ul class="ppl">
                ${people.review.reports
                  .map(
                    x =>
                      /* HTML */ `<li>
                        <div>
                          <h3>
                            ${x.helper === 'site' ? esc(x.job || t('pr2_site')) : `${esc(people.review.all.find(y => y.id === x.helper)?.name ?? '')} / ${esc(x.name)}`}
                          </h3>
                          ${x.helper === 'site' ? (x.back ? /* HTML */ `<p>${esc(x.back)}</p>` : '') : /* HTML */ `<p>${esc(x.report)}</p>`}
                          <p class="say">${esc(x.body)}${x.reply ? '\n\n' + esc(x.reply) : ''}</p>
                        </div>
                        <button class="star" data-a="pclear" data-id="${x.id}">${esc(t('pr2_done'))}</button>
                      </li>`,
                  )
                  .join('')}
              </ul>`
          : ''
      }${
        people.emailOn
          ? /* HTML */ `<form class="pform" data-f="boss" novalidate>
              ${formField('alert', 'al_boss', 'maxlength="120" inputmode="email" autocomplete="email"', people.review.mail ? t(people.review.mailOk ? 'al_bosson' : 'al_wait', { x: people.review.mail }) : '', people.review.mail)}${formProblem()}
              <div class="row"><button class="btn line">${esc(t('al_save'))}</button></div>
            </form>`
          : ''
      }
    </details>`,
  );
};

export function peoplePage() {
  const busyMine = people.mine?.notes.some(x => x.status === 'sent');
  const say =
    people.message || people.error
      ? section(
          `${people.message ? /* HTML */ `<p class="note first" role="status"><b>${esc(people.message)}</b></p>` : ''}${people.error ? /* HTML */ `<p class="note red first">${esc(people.error)}</p>` : ''}`,
        )
      : '';
  const top = section(
    /* HTML */ `<h2>${esc(t('pp_T'))}</h2>
      <p class="lead">${esc(t('pp_1'))}</p>
      ${(people.list?.length ?? 0) > 5 ? /* HTML */ `<label for="p-q" style="margin-top:16px">${esc(t('pp_find'))}<input type="search" id="p-q" value="${esc(people.search)}" /></label>` : ''}
      <div id="p-list">${people.list ? helperList() : ''}</div>
      <p style="margin-top:16px"><a href="#tour">${esc(t(people.mine ? 'tr_mine' : 'tr_go'))}</a></p>`,
  );
  const offer = people.keys.mine
    ? ''
    : section(
        /* HTML */ `<div class="prog">
          <div>
            <h3>${esc(t('pp_helpT'))}</h3>
            <p>${esc(t('pp_help1'))}</p>
          </div>
          <a class="btn line" href="#join">${esc(t('pp_offer'))}</a>
        </div>`,
      );
  return (
    say +
    reviewPanel() +
    (busyMine
      ? myListing() + sentNotes() + top
      : sentNotes() + (people.mine && people.message ? myListing() + top : top + myListing())) +
    offer
  );
}

export const peopleScreen = v =>
  v.startsWith('tell')
    ? reportForm(v)
    : v === 'tour'
      ? tourScreen()
      : v === 'join'
        ? joinForm()
        : v === 'edit'
          ? editForm()
          : v.startsWith('ask-')
            ? noteForm(v)
            : peoplePage();

export const isPeopleScreen = v =>
  v === 'tell' ||
  v.startsWith('tell-') ||
  (peopleOpen() && (v === 'people' || v === 'join' || v === 'edit' || v === 'tour' || /^ask-[a-f0-9]{16}/.test(v)));
