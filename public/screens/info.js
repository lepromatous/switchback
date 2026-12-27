// Help in person, and privacy.
import { CENTERS, MORE } from '../community/help.js';
import { copyBox, esc, fold, langIndex, section, t, webLink } from '../format.js';
import { stateOf } from '../places.js';

export function applyingScreen() {
  const guide = (title, tip, href, label) => /* HTML */ `<div class="place">
    <h3>${esc(t(title))}</h3>
    <p>${esc(t(tip))}</p>
    ${href ? `<p><a href="#${href}">${esc(t(label))}</a></p>` : ''}
  </div>`;
  return section(/* HTML */ `
    <h2>${esc(t('n_applying'))}</h2>
    <p class="lead">${esc(t('helpIntro'))}</p>
    <div class="places">
      ${guide('buildT', 'buildTip', 'history', 'n_hist')}
      ${guide('tailorT', 'tailorTip', 'apply', 'n_apply')}
      ${guide('interviewT', 'interviewTip')}
      ${guide('followTipT', 'followTip', 'climb', 'pr_go')}
    </div>
    <div class="row"><a class="btn line" href="#help">${esc(t('humanHelp'))}</a></div>
    ${fold('assistant', t('aiOption'), /* HTML */ `
      <p>${esc(t('aiIntro'))} <a href="#privacy">${esc(t('pv_T'))}</a></p>
      <h3>${esc(t('coachT'))}</h3>
      <p>${esc(t('coachTip'))}</p>
      ${copyBox('coach', t('coach'))}
      <h3>${esc(t('optForms'))}</h3>
      <p>${esc(t('formIntro'))}</p>
      <div class="row"><a class="btn line" href="#assistant">${esc(t('startAI'))}</a></div>
    `)}
  `);
}

export function helpScreen() {
  return (
    (CENTERS.length
      ? section(
          /* HTML */ `<h2>${esc(t('helpT'))}</h2>
            <p class="lead">${esc(t('help2'))}</p>
            <div class="places">
              ${CENTERS.map(
                c =>
                  /* HTML */ `<div class="place">
                    <h3>${esc(c.name)}</h3>
                    <p>${esc(c.address)}</p>
                    <p>${esc(c.hours[langIndex()])}</p>
                    <p>
                      ${c.phone ? /* HTML */ `<a href="tel:${esc(c.phone.replace(/\D/g, ''))}"><b>${esc(c.phone)}</b></a> | ` : ''}<a
                        href="https://www.google.com/maps/dir/?api=1&travelmode=transit&destination=${encodeURIComponent(`${c.name}, ${c.address}, ${stateOf(c.town)}`)}"
                        target="_blank"
                        rel="noopener"
                        >${esc(t('map'))}</a
                      >
                      | <a href="${webLink(c.url)}" target="_blank" rel="noopener">${esc(t('site2'))}</a>
                    </p>
                  </div>`,
              ).join('')}
            </div>`,
        )
      : '') +
    section(
      /* HTML */ `<div class="warn">
        <h2>${esc(t('scamT'))}</h2>
        <p>${esc(t('scam'))}</p>
      </div>`,
    ) +
    section(
      /* HTML */ `<h2>${esc(t('otherT'))}</h2>
        <p class="lead">${esc(t('other2'))}</p>
        <div class="places">
          ${MORE.map(
            o =>
              /* HTML */ `<div class="place">
                <h3><a href="${webLink(o.url)}" target="_blank" rel="noopener">${esc(o.name)}</a></h3>
                <p>${esc(o.says[langIndex()])}</p>
              </div>`,
          ).join('')}
        </div>`,
    )
  );
}

export const privacyScreen = () =>
  section(
    /* HTML */ `<h2>${esc(t('pv_T'))}</h2>
      <ul class="list">
        ${[1, 2, 3, 4, 5, 6].map(i => /* HTML */ `<li>${esc(t('pv_' + i))}</li>`).join('')}
      </ul>`,
  ) +
  section(
    /* HTML */ `<h2>${esc(t('pv_rT'))}</h2>
      <ul class="list">
        ${[1, 2, 3, 4].map(i => /* HTML */ `<li>${esc(t('pv_r' + i))}</li>`).join('')}
      </ul>
      <div class="row"><a class="btn line" href="#tell">${esc(t('tl_T'))}</a></div>`,
  );
