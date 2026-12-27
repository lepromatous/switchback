// Help in person, and privacy.
import { CENTERS, MORE } from '../community/help.js';
import { esc, langIndex, section, t, webLink } from '../format.js';
import { stateOf } from '../places.js';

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
        <li>${esc(t('sp_private'))}</li>
      </ul>`,
  ) +
  section(
    /* HTML */ `<h2>${esc(t('pv_rT'))}</h2>
      <ul class="list">
        ${[1, 2, 3, 4].map(i => /* HTML */ `<li>${esc(t('pv_r' + i))}</li>`).join('')}
      </ul>
      <div class="row"><a class="btn line" href="#tell">${esc(t('tl_T'))}</a></div>`,
  );
