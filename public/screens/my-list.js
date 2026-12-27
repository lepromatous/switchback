// My list opens postings directly. The optional assistant is a separate route under Help applying.
import { BATCH, batches, order, packet, worth } from '../apply.js';
import { deadline, picked, placeOf } from '../cards.js';
import { byId, chosenHelper, esc, fold, langIndex, number, section, slug, t, webLink } from '../format.js';
import { HELPERS } from '../helpers.js';
import { cityState } from '../places.js';
import { showFromTop } from '../router.js';
import { builtResumeText, hasBuiltResume, hasResume, myResumeText, resumeFileName, usesBuilt } from './resume.js';
import { otherHospitals } from './search.js';
import { app, save } from '../state.js';
import { backupControls } from './progress.js';

export const listBar = v => {
  const k = picked().length;
  const b = byId('bar');
  b.hidden = !k || ['apply', 'applying', 'assistant'].includes(v);
  b.innerHTML = b.hidden
    ? ''
    : /* HTML */ `<div class="wrap">
        <p><b>${esc(k === 1 ? t('ap_bar1') : t('ap_bar', { n: number(k) }))}</b><br />${esc(t(app.saveFailed ? 'tabOnly' : 'ap_bar2'))}</p>
        <a class="btn gold" href="#apply">${esc(t('ap_go'))}</a>
      </div>`;
};

export const chatPicture = where =>
  /* HTML */ `<div class="chat" aria-hidden="true">
    <i class="${where === 'plus' ? 'here' : ''}">+</i
    ><span class="${where === 'box' ? 'here' : ''}">${where === 'box' ? esc(langIndex() ? 'Pegar' : 'Paste') : ''}</span
    ><i>↑</i>
  </div>`;

export const aboutHelpers = open =>
  /* HTML */ `<details class="see about" ${open ? ' open' : ''}>
    <summary>${esc(t('mu_T'))}</summary>
    <p>${esc(t('mu_1'))}</p>
    <ul class="list">
      ${Object.values(HELPERS)
        .map(
          x =>
            /* HTML */ `<li class="${x.free ? 'y' : 'q'}">
              <b>${esc(x.n)}</b>, ${esc(x.cost[langIndex()].toLowerCase())}. ${esc(x.one[langIndex()])}
            </li>`,
        )
        .join('')}
    </ul>
  </details>`;

// Additional hospital searches, only when requested in the assistant.
const lookToo = () => otherHospitals();
const near = () => cityState(app.saved.me.town);

export const instructionsFor = (list, last = true) =>
  packet(list, {
    look:
      last && app.saved.me.look
        ? lookToo().map(x => ({
            name: x.name,
            url: x.url.replace('{words}', '').replace('{town}', encodeURIComponent(near())),
          }))
        : [],
    near: near(),
    history:
      app.saved.me.resume.trim() && hasBuiltResume() && !usesBuilt()
        ? app.saved.me.resume.trim() + '\n\nMORE ABOUT MY WORK\n' + builtResumeText()
        : [
            !usesBuilt() &&
              [app.saved.me.name, app.saved.me.phone, app.saved.me.email, app.saved.me.town]
                .filter(Boolean)
                .join(' | '),
            myResumeText(),
          ]
            .filter(Boolean)
            .join('\n'),
    answers: app.saved.me.ans,
    when: app.saved.me.when,
    each: app.saved.me.each !== false,
    spanish: app.saved.lang === 'es',
    file: resumeFileName(),
  });

export const QUESTIONS = ['auth', 'sponsor', 'adult', 'start', 'address', 'pay', 'more', 'each'];

export const YES_NO = new Set(['auth', 'sponsor', 'adult']);

export const applySteps = () => [
  'list',
  ...(hasResume() && app.saved.step !== 'cv' ? [] : ['cv']),
  'q',
  'who',
  'go',
  'done',
];

export function listScreen(assisted = false) {
  const list = order(picked());
  const saved = Object.entries(app.saved.jobs).filter(
    ([id, x]) => x.saved && !x.pick && !x.applied && !x.no && app.jobs.some(j => j.id === id),
  ).length;
  const a = app.saved.me.ans;
  const own = !!(app.saved.me.resume.trim() && app.saved.me.file && !usesBuilt());
  const H = chosenHelper();
  const addAll = saved
    ? /* HTML */ `<button class="btn line" data-a="pickall">
        ${esc(saved === 1 ? t('ap_all1') : t('ap_all', { n: number(saved) }))}
      </button>`
    : '';
  const saving = assisted ? '' : /* HTML */ `
    ${app.saveFailed ? '' : `<p>${esc(t('data2'))}</p>`}
    ${fold('saving', t('saveDetails'), backupControls())}
  `;
  const prog = Object.keys(app.saved.jobs).length
    ? section(/* HTML */ `<p><a href="#climb">${esc(t('pr_go'))}</a></p>`)
    : '';
  if (!list.length)
    return (
      section(
        /* HTML */ `<h2>${esc(t(assisted ? 'optForms' : 'n_apply'))}</h2>
          ${app.listMessage}
          <p class="lead">${esc(t(assisted && !app.listMessage ? 'chooseJobs' : 'ap_none'))}</p>
          ${saving}
          <div class="row"><a class="btn" href="#home">${esc(t('find'))}</a>${addAll}</div>
          <p class="lead"><a href="#applying">${esc(t('n_applying'))}</a></p>`,
      ) + prog
    );
  const flags = j => {
    const x = app.saved.jobs[j.id];
    const f = worth(j, app.saved.me, app.today, list)
      .filter(([k]) => k !== 'same')
      .map(([k, v]) => t('w_' + k, { x: k === 'lic' ? t('l_' + v) : k === 'edu' ? t('e_' + v) : v }));
    if (!app.jobs.some(y => y.id === j.id)) f.unshift(t('w_gone'));
    if (x?.state === 'waiting') f.unshift(t('ap_wait', { x: x.why || '…' }));
    if (x?.state === 'skipped') f.unshift(t('ap_skip', { x: x.why || '…' }));
    return f.length
      ? /* HTML */ `<ul class="flags">
          ${f.map(y => /* HTML */ `<li>${esc(y)}</li>`).join('')}
        </ul>`
      : '';
  };
  const items = /* HTML */ `<ul class="follow applist">
    ${list
      .map(
        j =>
          /* HTML */ `<li>
            <div>
              <a href="#job-${slug(j.id)}">${esc(j.title)}</a>
              <p class="emp">${esc(j.emp)}, ${esc(placeOf(j))}${j.closes ? '. ' + esc(deadline(j)) : ''}</p>
              ${flags(j)}
            </div>
            ${assisted ? '' : /* HTML */ `<div class="list-actions">
              <a class="btn" href="${webLink(j.url)}" target="_blank" rel="noopener">${esc(t('listLink'))}</a>
              <button class="star" data-a="step" data-id="${esc(j.id)}" data-s="applied">${esc(t('st_apply'))}</button>
            </div>`}
            <button
              class="star"
              data-a="pick"
              data-id="${esc(j.id)}"
              aria-label="${esc(t('remove'))}: ${esc(j.title)}"
            >
              ${esc(t('remove'))}
            </button>
          </li>`,
      )
      .join('')}
  </ul>`;
  if (!assisted) {
    return section(/* HTML */ `
      <h2>${esc(t('n_apply'))}</h2>
      <p class="lead">${esc(t('listIntro'))}</p>
      ${saving}
      <p class="links"><a href="#climb">${esc(t('pr_go'))}</a><a href="#applying">${esc(t('n_applying'))}</a></p>
      ${items}
      <div class="row"><a class="btn line" href="#home">${esc(t('find'))}</a>${addAll}</div>
    `);
  }
  const all = applySteps();
  if (!all.includes(app.saved.step)) app.saved.step = 'list';
  const i = all.indexOf(app.saved.step);
  const g = batches(list);
  const nav = (next = t('ap_next'), ok = true) =>
    /* HTML */ `<div class="row wiz">
      ${i ? /* HTML */ `<button class="btn line" data-a="to" data-k="${all[i - 1]}">${esc(t('ap_backb'))}</button>` : ''}${i < all.length - 1 ? /* HTML */ `<button class="btn${ok ? '' : ' line'}" data-a="to" data-k="${all[i + 1]}">${esc(next)}</button>` : ''}
    </div>`;
  const head = k =>
    /* HTML */ `${app.listMessage}
      <div class="bar1" role="img" aria-label="${esc(t('ap_step', { i: i + 1, n: all.length }))}">
        ${all.map((_, x) => /* HTML */ `<i class="${x <= i ? 'on' : ''}"></i>`).join('')}
      </div>
      <p class="stepn">${esc(t('ap_step', { i: i + 1, n: all.length }))}</p>
      <h2 id="steph" tabindex="-1">${esc(t(k))}</h2>`;
  const many = [...new Set(list.map(j => j.emp))]
    .map(e => [e, list.filter(j => j.emp === e).length])
    .filter(x => x[1] > 3);
  const said = k =>
    k === 'each'
      ? t(app.saved.me.each !== false ? 'an_yes' : 'an_no')
      : YES_NO.has(k)
        ? a[k]
          ? t('an_' + a[k])
          : t('an_later')
        : a[k]?.trim() || t('an_later');
  const asks = k => t(k === 'each' ? 'ap_4T' : 'an_' + k);
  const one = {
    list: () =>
      /* HTML */ `${head('ap_1T')}
        <p class="lead">${esc(t('ap_1'))}</p>
        ${many.map(([e, k]) => /* HTML */ `<p class="note">${esc(t('w_same', { x: k, e }))}</p>`).join('')}
        ${items}
        ${addAll ? /* HTML */ `<div class="row">${addAll}</div>` : ''}
        ${
          lookToo().length
            ? /* HTML */ `<label class="tick" for="look"
                ><input type="checkbox" id="look" ${app.saved.me.look ? ' checked' : ''} /><span
                  >${esc(t('ap_look'))}<small
                    >${esc(
                      lookToo()
                        .map(x => x.name)
                        .join(', '),
                    )}</small
                  ></span
                ></label
              >`
            : ''
        }${nav()}`,
    cv: () =>
      /* HTML */ `${head('ap_2T')}${hasResume() ? /* HTML */ `<p class="lead"><b>${esc(t('ap_have', { x: own ? app.saved.me.file : t(usesBuilt() ? 'ap_built' : 'ap_pasted') }))}</b></p>` : ''}
        <div class="row">
          <button class="btn${hasResume() ? ' line' : ''}" data-a="upload">
            ${esc(t(hasResume() ? 'cv_new' : 'ap_up'))}</button
          ><a class="btn line" href="#history">${esc(t(hasBuiltResume() ? 'ap_edit' : 'ap_make'))}</a>
        </div>
        <p class="small" style="margin-top:12px">${esc(t('ap_up2'))}</p>
        ${nav(t('ap_next'), hasResume())}`,
    q: () => {
      if (app.saved.asked && app.question >= QUESTIONS.length)
        return /* HTML */ `${head('ap_qok')}
          <ul class="follow answers">
            ${QUESTIONS.map(
              (k, x) =>
                /* HTML */ `<li>
                  <div>
                    <p>${esc(asks(k))}</p>
                    <b>${esc(said(k))}</b>
                  </div>
                  <button class="star" data-a="qat" data-i="${x}" aria-label="${esc(t('fi_change'))}: ${esc(asks(k))}">
                    ${esc(t('fi_change'))}
                  </button>
                </li>`,
            ).join('')}
          </ul>
          ${nav()}`;
      const k = QUESTIONS[Math.min(app.question, QUESTIONS.length - 1)];
      const yn = YES_NO.has(k);
      const opt = (v, w, on) =>
        /* HTML */ `<button class="opt" data-a="ans" data-k="${k}" data-s="${v}" aria-pressed="${on}">
          ${esc(w)}
        </button>`;
      return /* HTML */ `${head('ap_3T')}${app.question ? '' : /* HTML */ `<p class="lead">${esc(t('ap_3'))}</p>`}
        <div class="oneq">
          <p class="small">${esc(t('ap_qn', { i: app.question + 1, n: QUESTIONS.length }))}</p>
          ${
            yn
              ? /* HTML */ `<h3>${esc(asks(k))}</h3>
                  <div class="opts">
                    ${opt('yes', t('an_yes'), a[k] === 'yes')}${opt('no', t('an_no'), a[k] === 'no')}${opt('', t('an_later'), app.saved.asked && !a[k])}
                  </div>`
              : k === 'each'
                ? /* HTML */ `<h3>${esc(asks(k))}</h3>
                    <div class="opts">
                      ${opt('1', t('ap_each'), app.saved.asked && app.saved.me.each !== false)}${opt('0', t('ap_auto'), app.saved.asked && app.saved.me.each === false)}
                    </div>
                    <p class="small" style="margin-top:12px">${esc(t('ap_4'))}</p>`
                : /* HTML */ `<label class="bigq" for="a-${k}"
                      >${esc(asks(k))}<input
                        type="text"
                        id="a-${k}"
                        data-ans="${k}"
                        value="${esc(a[k] ?? '')}"
                        enterkeyhint="next"
                        ${k === 'address' ? 'autocomplete="street-address"' : ''} /></label
                    >${k === 'more' ? /* HTML */ `<p class="small" style="margin-top:10px">${esc(t('ap_never'))}</p>` : ''}`
          }
        </div>
        <div class="row wiz">
          <button class="btn line" data-a="qback">${esc(t('ap_backb'))}</button
          >${yn || k === 'each' ? '' : /* HTML */ `<button class="btn" data-a="qnext">${esc(t(a[k]?.trim() ? 'ap_next' : 'ap_skipq'))}</button>`}
        </div>`;
    },
    who: () =>
      /* HTML */ `${head('ap_whoT')}
        <p class="lead">${esc(t('ap_who'))}</p>
        <div class="pickone" role="radiogroup" aria-labelledby="steph">
          ${Object.entries(HELPERS)
            .map(
              ([k, x]) =>
                /* HTML */ `<label for="h-${k}"
                  ><input
                    type="radio"
                    name="helper"
                    id="h-${k}"
                    value="${k}"
                    ${(app.saved.helper || 'muse') === k ? ' checked' : ''}
                  /><span
                    ><b>${esc(x.n)}</b> <em class="${x.free ? 'free' : ''}">${esc(x.cost[langIndex()])}</em
                    ><br />${esc(x.one[langIndex()])}${(app.saved.helper || 'muse') === k ? x.facts.map(y => /* HTML */ `<small>${esc(y[langIndex()])}</small>`).join('') : ''}</span
                  ></label
                >`,
            )
            .join('')}
        </div>
        ${nav()}`,
    go: () =>
      /* HTML */ `${head('ap_5T')}
        <p class="lead">${esc(t('ap_5'))}</p>
        <div class="kinds">
          ${['iphone', 'android', 'pc'].map(k => /* HTML */ `<button class="chip" data-a="dev" data-k="${k}" aria-pressed="${app.device === k}">${esc(t('dv_' + k))}</button>`).join('')}
        </div>
        <ol class="steps">
          <li>
            <h3>${esc(t('mg_T'))}</h3>
            <p>${esc(app.device === 'pc' ? t('mg_pc') : H.app[langIndex()])}</p>
            <div class="row">
              <a class="btn" href="${H.links[app.device]}" target="_blank" rel="noopener"
                >${esc(t(app.device === 'pc' ? 'ap_open' : 'mg_get'))}</a
              >
            </div>
            ${app.device === 'pc' ? '' : /* HTML */ `<p class="small">${esc(t('mg_old'))}</p>`}
          </li>
          <li>
            <h3>${esc(t('mi_T'))}</h3>
            <p>${esc(H.start[langIndex()])}</p>
          </li>
          <li>
            <h3>${esc(t('mr_T'))}</h3>
            ${
              own
                ? ''
                : /* HTML */ `<p>${esc(t('mr_save'))}</p>
                    <div class="row"><button class="btn line" data-a="word">${esc(t('ap_down'))}</button></div>`
            }
            <p>${esc(H.file[langIndex()].replace('{x}', own ? app.saved.me.file : resumeFileName()))}</p>
            ${chatPicture('plus')}
          </li>
          <li>
            <h3>${esc(t('mc_T'))}</h3>
            <p>${esc(t(app.device === 'pc' ? 'mc_pc' : 'mc_phone'))}${g.length > 1 ? ' ' + esc(t('ap_groups')) : ''}</p>
            <div class="row">
              ${g.map((x, i) => /* HTML */ `<button class="btn" data-a="hand" data-i="${i}">${esc(g.length > 1 ? t('ap_copyN', { a: i * BATCH + 1, b: i * BATCH + x.length }) : t('ap_copy'))}</button>`).join('')}
            </div>
            ${chatPicture('box')}
          </li>
          <li>
            <h3>${esc(t('mw_T'))}</h3>
            <p>${esc(t('mw_1'))}</p>
          </li>
        </ol>
        <p class="note">${esc(t('ap_priv'))} ${esc(H.priv[langIndex()])}</p>
        <details class="see">
          <summary>${esc(t('ap_see'))}</summary>
          <div class="say" id="packet" lang="en">
            ${esc(hasResume() ? instructionsFor(g[0], g.length === 1) : t('ap_need'))}
          </div>
        </details>
        ${nav(t('ap_sent'))}`,
    done: () =>
      /* HTML */ `${head('ap_6T')}
        <p class="lead">${esc(t('ap_6'))}</p>
        <label for="report" style="margin-top:14px">${esc(t('ap_box'))}<textarea id="report"></textarea></label>
        <div class="row wiz">
          <button class="btn line" data-a="to" data-k="go">${esc(t('ap_backb'))}</button
          ><button class="btn" data-a="report">${esc(t('ap_done'))}</button>
        </div>`,
  };
  return (
    section(/* HTML */ `<div class="step">
      <p><a href="#applying">← ${esc(t('n_applying'))}</a> · ${esc(t('aiOption'))}</p>
      <p class="lead">${esc(t('aiIntro'))}</p>
      <p class="lead"><a href="#apply">${esc(t('ow_T'))}</a> · ${esc(t('ow_1'))}</p>
      ${one[app.saved.step]()}
      ${aboutHelpers(false)}
    </div>`) + prog
  );
}

export const nextQuestion = () => {
  if (app.saved.asked) app.question = QUESTIONS.length;
  else if (++app.question >= QUESTIONS.length) {
    app.saved.asked = true;
    app.saved.step = 'who';
  }
  save();
  showFromTop();
};
