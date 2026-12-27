// The Help page: one folded part for each stage of getting a job.
import { picked } from '../cards.js';
import { RIGHTS } from '../community/help.js';
import { copyBox, esc, fold, langIndex, section, t, webLink } from '../format.js';
import { HELPERS } from '../helpers.js';
import { HELP_WORDS } from '../help-words.js';
import { mic } from '../speak.js';
import { app } from '../state.js';
import { hasResume } from './resume.js';

const words = k => HELP_WORDS[k][langIndex()];
const pairs = k => /* HTML */ `<dl class="tips">${words(k).map(([a, b]) => /* HTML */ `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join('')}</dl>`; // prettier-ignore
const lines = k =>
  /* HTML */ `<ul>
    ${words(k)
      .map(x => /* HTML */ `<li>${esc(x)}</li>`)
      .join('')}
  </ul>`;
const go = (href, label) => /* HTML */ `<div class="row"><a class="btn" href="#${href}">${esc(label)}</a></div>`;

const name = () => app.saved.me.name.trim() || '[your name]';
const THANKS = () =>
  `Hello [name],\n\nThank you for talking with me today about the [job] position. I liked hearing about [one thing they told you], and I’d be glad to do this work.\n\nIf you need anything else from me, please call or write.\n\nThank you,\n${name()}${app.saved.me.phone ? '\n' + app.saved.me.phone : ''}`;
const CHECK = () =>
  `Hello,\n\nI applied for the [job] position on [date] and I’m still very interested. Is there anything else you need from me? I’m glad to come in or talk by phone.\n\nThank you,\n${name()}${app.saved.me.phone ? '\n' + app.saved.me.phone : ''}`;
const NO = () =>
  `Hello [name],\n\nThank you for letting me know, and for your time. If another job opens up that could fit me, I’d like to hear about it.\n\nThank you,\n${name()}`;

/** One interview question at a time, with a box to say or type an answer. */
const practice = () => {
  const all = words('hp_qs');
  const i = (app.practice ?? 0) % all.length;
  const [ask, tip] = all[i];
  return /* HTML */ `<div class="ask">
    <p class="small">${esc(t('hp_q', { n: i + 1, a: all.length }))}</p>
    <h3>${esc(ask)}</h3>
    <p>${esc(tip)}</p>
    <div class="fld">
      <label for="r-answers-${i}">${esc(t('hp_mine'))}</label>
      <div class="box">
        <textarea id="r-answers-${i}" data-r="answers.${i}">${esc(app.saved.me.answers?.[i] ?? '')}</textarea
        >${mic(`r-answers-${i}`)}
      </div>
    </div>
    <p class="small">${esc(t('hp_mineTip'))}</p>
    <div class="row"><button type="button" class="btn" data-a="nextAsk">${esc(t('hp_nextQ'))}</button></div>
  </div>`;
};

const aiPart = () =>
  /* HTML */ ` <p>${esc(t('hp_ai'))}</p>
    <ol class="numbered">
      ${words('hp_aiSteps')
        .map(([a, b]) => /* HTML */ `<li><b>${esc(a)}.</b> ${esc(b)}</li>`)
        .join('')}
    </ol>
    <p class="note">${esc(t('hp_aiHave', { n: picked().length, r: t(hasResume() ? 'hp_yes' : 'hp_no') }))}</p>
    ${picked().length ? go('assistant', t('hp_aiGo')) : go('home', t('hp_aiFirst'))}
    <h3>${esc(t('hp_aiApps'))}</h3>
    <dl class="tips">
      ${Object.values(HELPERS)
        .map(
          h =>
            /* HTML */ `<dt>${esc(h.n)} (${esc(h.cost[langIndex()])})</dt>
              <dd>${esc(h.one[langIndex()])}</dd>`,
        )
        .join('')}
    </dl>
    <h3>${esc(t('hp_aiRulesT'))}</h3>
    ${lines('hp_aiRules')}
    <p>${esc(t('aiIntro'))} <a href="#privacy">${esc(t('pv_T'))}</a></p>`;

export function applyingScreen() {
  return section(/* HTML */ `
    <h2>${esc(t('hp_T'))}</h2>
    <p class="lead">${esc(t('hp_lead'))}</p>
    <div class="helps">
      ${fold(
        'hres',
        t('hp_resT'),
        /* HTML */ `<p>${esc(t('hp_res'))}</p>
          ${go('history', t('hp_resGo'))}`,
      )}
      ${fold('hform', t('hp_formT'), pairs('hp_form'))} ${fold('assistant', t('hp_aiT'), aiPart())}
      ${fold(
        'hint',
        t('hp_intT'),
        /* HTML */ `<p>${esc(t('hp_int'))}</p>
          ${practice()}
          <h3>${esc(t('hp_dayT'))}</h3>
          ${lines('hp_day')}
          <h3>${esc(t('hp_coach'))}</h3>
          <p>${esc(t('coachTip'))}</p>
          ${copyBox('coach', t('coach'))}`,
      )}
      ${fold(
        'hfol',
        t('hp_folT'),
        /* HTML */ `<p>${esc(t('hp_fol'))}</p>
          <h3>${esc(t('hp_thanksT'))}</h3>
          ${copyBox('n-thanks', THANKS())}
          <h3>${esc(t('hp_checkT'))}</h3>
          ${copyBox('n-check', CHECK())}
          <h3>${esc(t('hp_noT'))}</h3>
          ${copyBox('n-no', NO())} ${go('climb', t('pr_go'))}`,
      )}
      ${fold('hpay', t('hp_payT'), pairs('hp_pay'))} ${fold('hhard', t('hp_hardT'), pairs('hp_hard'))}
      ${
        RIGHTS?.list?.length
          ? fold(
              'hlaw',
              t('hp_lawT'),
              /* HTML */ `<ul>
                  ${RIGHTS.list.map(x => /* HTML */ `<li>${esc(x[langIndex()])}</li>`).join('')}
                </ul>
                <p><a href="${webLink(RIGHTS.url)}" target="_blank" rel="noopener">${esc(t('hp_lawSrc'))}</a></p>`,
            )
          : ''
      }
    </div>
    <div class="row"><a class="btn line" href="#help">${esc(t('humanHelp'))}</a></div>
  `);
}
