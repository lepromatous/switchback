// Reading a resume, or building one from taps.
import { readResume } from '../apply.js';
import settings from '../community/settings.js';
import { byId, esc, langIndex, number, t, toast } from '../format.js';
import { show } from '../router.js';
import { matches } from './home.js';
import { app, emptyFilters, save } from '../state.js';
import { HAVE, ROLES, WHEN } from '../words.js';

export const bestPastJob = j => {
  const w =
    app.saved.me.work.find(
      x =>
        x.role &&
        (
          {
            cleaning: ['cleaning'],
            food: ['food'],
            care: ['care', 'health'],
            nursing: ['health'],
            physician: ['health'],
            warehouse: ['warehouse'],
            trades: ['repair', 'construction'],
            driving: ['driving'],
            retail: ['store'],
            office: ['office'],
            childcare: ['care', 'home'],
          }[j.cat] ?? []
        ).includes(x.role),
    ) ?? app.saved.me.work.find(x => x.role);
  return w;
};

export const tasksDone = w =>
  w ? [...w.tasks.map(i => ROLES[w.role].d[i]?.[0]), ...w.own.split('\n')].map(x => x?.trim()).filter(Boolean) : [];

export const myHistory = () =>
  [app.saved.me.resume.trim(), app.saved.me.work.length || app.saved.me.name ? builtResumeText() : '']
    .filter(Boolean)
    .join('\n\n');

export const resumeField = (k, label, type = 'text', cls = '', extra = '') =>
  /* HTML */ `<label class="${cls}" for="m-${k}"
    >${esc(label)}<input id="m-${k}" type="${type}" data-m="${k}" value="${esc(app.saved.me[k])}" ${extra}
  /></label>`;

export const chips = (obj, list, act, i = '') =>
  /* HTML */ `<div class="kinds">
    ${Object.entries(obj)
      .map(
        ([k, v]) =>
          /* HTML */ `<button
            type="button"
            class="chip"
            data-a="${act}"
            data-k="${k}"
            data-i="${i}"
            aria-pressed="${list.includes(Array.isArray(obj) ? +k : k)}"
          >
            ${esc(v[langIndex()])}
          </button>`,
      )
      .join('')}
  </div>`;

export function resumePage() {
  const m = app.saved.me;
  if (!m.name && !m.work.some(w => w.role)) return /* HTML */ `<p>${esc(t('outEmpty'))}</p>`;
  return /* HTML */ `<h2>${esc(m.name)}</h2>
    <p>${[m.town && m.town + ', ' + settings.states[0].name, m.phone, m.email].filter(Boolean).map(esc).join(' | ')}</p>
    ${
      m.work.some(w => w.role)
        ? /* HTML */ `<h3>Work experience</h3>
            ${m.work
              .filter(w => w.role)
              .map(
                w =>
                  /* HTML */ `<p>
                      <b>${esc(w.title || ROLES[w.role].t[0])}</b
                      >${w.place ? ', ' + esc(w.place) : ''}${w.from || w.to ? /* HTML */ `<br />${esc([w.from, w.to].filter(Boolean).join(' to '))}` : ''}
                    </p>
                    <ul>
                      ${tasksDone(w)
                        .map(x => /* HTML */ `<li>${esc(x)}</li>`)
                        .join('')}
                    </ul>`,
              )
              .join('')}`
        : ''
    }${
      m.have.length
        ? /* HTML */ `<h3>Licenses and skills</h3>
            <p>${m.have.map(x => esc(HAVE[x][0])).join('; ')}</p>`
        : ''
    }${
      m.langs
        ? /* HTML */ `<h3>Languages</h3>
            <p>${esc(m.langs)}</p>`
        : ''
    }${
      m.school
        ? /* HTML */ `<h3>School and training</h3>
            <p>${esc(m.school)}</p>`
        : ''
    }${
      m.when.length
        ? /* HTML */ `<h3>Availability</h3>
            <p>${m.when.map(x => esc(WHEN[x][0])).join('; ')}</p>`
        : ''
    }`;
}

export const builtResumeText = () => {
  const m = app.saved.me;
  return [
    m.name,
    [m.town && m.town + ', ' + settings.states[0].name, m.phone, m.email].filter(Boolean).join(' | '),
    ...(m.work.some(w => w.role)
      ? [
          '',
          'WORK EXPERIENCE',
          ...m.work
            .filter(w => w.role)
            .flatMap(w => [
              `${w.title || ROLES[w.role].t[0]}${w.place ? ', ' + w.place : ''}${w.from || w.to ? ` (${[w.from, w.to].filter(Boolean).join(' to ')})` : ''}`,
              ...tasksDone(w).map(x => '- ' + x),
              '',
            ]),
        ]
      : []),
    ...(m.have.length ? ['LICENSES AND SKILLS', m.have.map(x => HAVE[x][0]).join('; '), ''] : []),
    ...(m.langs ? ['LANGUAGES', m.langs, ''] : []),
    ...(m.school ? ['SCHOOL AND TRAINING', m.school, ''] : []),
    ...(m.when.length ? ['AVAILABILITY', m.when.map(x => WHEN[x][0]).join('; ')] : []),
  ]
    .join('\n')
    .trim();
};

export function resumeScreen() {
  const m = app.saved.me;
  if (!m.work.length) m.work.push({ role: '', title: '', place: '', from: '', to: '', tasks: [], own: '' });
  const w1 = (w, i) => {
    const f = (k, l, ph = '', cls = '') =>
      /* HTML */ `<label class="${cls}" for="w-${i}-${k}"
        >${esc(l)}<input
          type="text"
          id="w-${i}-${k}"
          data-w="${i}"
          data-k="${k}"
          value="${esc(w[k])}"
          placeholder="${esc(ph)}"
      /></label>`;
    return /* HTML */ `<div class="jobbox">
      <div class="pair">
        <label class="full" for="w-${i}-role"
          >${esc(t('q_role'))}<select id="w-${i}-role" data-w="${i}" data-k="role">
            <option value="">${esc(t('q_pick'))}</option>
            ${Object.entries(ROLES)
              .map(
                ([k, r]) =>
                  /* HTML */ `<option value="${k}" ${w.role === k ? ' selected' : ''}>
                    ${esc(r.t[langIndex()])}
                  </option>`,
              )
              .join('')}
          </select></label
        >${w.role ? `${f('title', t('q_title'), ROLES[w.role].t[0])}${f('place', t('q_place'))}${f('from', t('q_from'), 'May 2021')}${f('to', t('q_to'), 'now')}` : ''}
      </div>
      ${
        w.role
          ? /* HTML */ `<p style="margin-top:14px"><b>${esc(t('q_tasks'))}</b></p>
              ${chips(ROLES[w.role].d, w.tasks, 'task', i)}<label for="w-${i}-own" style="margin-top:14px"
                >${esc(t('q_own'))}<textarea id="w-${i}-own" data-w="${i}" data-k="own">${esc(w.own)}</textarea>
              </label>
              <p class="small">${esc(t('q_ownTip'))}</p>`
          : ''
      }${m.work.length > 1 ? /* HTML */ `<div class="row"><button type="button" class="star" data-a="deljob" data-i="${i}">${esc(t('delJob'))}</button></div>` : ''}
    </div>`;
  };
  const up = app.saved.me.resume.trim();
  const open = !up || hasBuiltResume();
  return /* HTML */ `<div class="wrap noprint cvpage">${resumeCard({ top: 3 })}</div>
    <div class="wrap">
      <details class="build" ${open ? ' open' : ''}>
        <summary>${esc(t(up ? 'cv_build2' : 'cv_build'))}</summary>
        <div class="hist">
          <div class="noprint">
            <p class="lead">${esc(t('hist2'))} ${esc(t('histEs'))}</p>
            <p class="note">${esc(t('q_tip'))}</p>
            <fieldset>
              <legend>${esc(t('q_you'))}</legend>
              <div class="pair">
                ${resumeField('name', t('q_name'), 'text', 'full', 'autocomplete="name"')}${resumeField('phone', t('q_phone'), 'tel', '', 'autocomplete="tel"')}${resumeField('town', t('q_town'))}${resumeField('email', t('q_email'), 'email', 'full', 'autocomplete="email"')}
              </div>
            </fieldset>
            <fieldset>
              <legend>${esc(t('q_work'))}</legend>
              <p class="small">${esc(t('q_work2'))}</p>
              ${m.work.map(w1).join('')}
              <div class="row"><button type="button" class="btn line" data-a="addjob">${esc(t('addJob'))}</button></div>
            </fieldset>
            <fieldset>
              <legend>${esc(t('q_have'))}</legend>
              ${chips(HAVE, m.have, 'have')}
              <div class="pair">
                ${resumeField('langs', t('q_langs'), 'text', 'full')}${resumeField('school', t('q_school'), 'text', 'full')}
              </div>
            </fieldset>
            <fieldset>
              <legend>${esc(t('q_avail'))}</legend>
              ${chips(WHEN, m.when, 'when')}
            </fieldset>
          </div>
          <div>
            <h2 class="noprint" style="margin-bottom:12px">${esc(t('outT'))}</h2>
            <div class="paper" id="paper" lang="en">${resumePage()}</div>
            <div class="row noprint" style="margin-top:26px">
              <button class="btn" data-a="print">${esc(t('print'))}</button
              ><button class="btn line" data-a="pagecopy">${esc(t('copy'))}</button>
            </div>
          </div>
        </div>
      </details>
    </div>`;
}

// the person's own file, kept only while the page is open
export const hasBuiltResume = () => app.saved.me.work.some(w => w.role);

export const hasResume = () => !!app.saved.me.resume.trim() || hasBuiltResume();

export const resumeFileName = () =>
  (app.saved.me.resume.trim() && app.saved.me.file) ||
  `${
    app.saved.me.name
      .trim()
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-|-$/g, '') || 'My'
  }-Resume.docx`;

export const myResumeText = () => app.saved.me.resume.trim() || builtResumeText();

// The upload card. Before: one big button. After: what was read, how to correct it, and how many jobs fit.
export function resumeCard({ top = 0 } = {}) {
  const has = !!app.saved.me.resume.trim();
  const up = /* HTML */ `<div class="row">
    <button class="btn${has ? ' line' : ''}" data-a="upload">${esc(t(has ? 'cv_new' : 'ap_up'))}</button>
  </div>`;
  const text = /* HTML */ `<label class="sr" for="m-resume">${esc(t('cv_text'))}</label
    ><textarea id="m-resume" data-m="resume">${esc(app.saved.me.resume)}</textarea>`;
  if (!has)
    return /* HTML */ ` <div class="drop">
        <h2>${esc(t('cv_T'))}</h2>
        <p>${esc(t('ap_up2'))}</p>
        ${up}
        <p class="small pc">${esc(t('cv_drop'))}</p>
      </div>
      <details class="see">
        <summary>${esc(t('cv_paste'))}</summary>
        ${text}
      </details>`;
  const { k, list } = matches();
  const mineT = k.work.filter(x => x.said && !x.role);
  return /* HTML */ ` <div class="drop done">
      <h2>${esc(app.saved.me.file ? t('cv_ok', { x: app.saved.me.file }) : t('cv_okT'))}</h2>
      <p class="found" role="status">
        ${esc(list.length === 1 ? t('cv_n1') : list.length ? t('cv_n', { n: number(list.length) }) : t('fi_0'))}
      </p>
      <p><b>${esc(t(mineT.length ? 'cv_jobs' : 'cv_none'))}</b></p>
      ${mineT.length ? /* HTML */ `<div class="kinds">${mineT.map(x => /* HTML */ `<button class="chip" data-a="untitle" data-k="${esc(x.said)}" aria-label="${esc(t('remove'))}: ${esc(x.said)}">${esc(x.said)} <i aria-hidden="true">✕</i></button>`).join('')}</div>` : ''}
      <form id="addtitle" class="add">
        <label for="newtitle">${esc(t('cv_addL'))}</label>
        <div>
          <input type="text" id="newtitle" autocomplete="organization-title" enterkeyhint="done" /><button class="btn">
            ${esc(t('cv_add'))}
          </button>
        </div>
      </form>
      ${up}
    </div>
    ${top && list.length ? /* HTML */ `<div class="row"><a class="btn" href="#home" data-a="tofit2">${esc(t('cv_see'))}</a></div>` : ''}
    <details class="see">
      <summary>${esc(t('cv_text'))}</summary>
      ${text}
    </details>`;
}

export async function readUploadedResume(f) {
  if (!f) return;
  toast(t('ap_reading'));
  try {
    const s = await readResume(f);
    Object.assign(app.saved.me, { resume: s, file: f.name, not: [], did: [] });
    app.resumeFile = f;
    app.fitFilters = emptyFilters();
    app.matchCache = null;
    save();
  } catch (x) {
    toast(t('up_' + (['big', 'empty', 'kind'].includes(x.message) ? x.message : 'bad')), 7000);

    return;
  }
  const list = matches().list.length;
  if (list && app.screen === 'home') byId('toast').classList.remove('on');
  else toast(list === 1 ? t('cv_n1') : list ? t('cv_n', { n: number(list) }) : t('ap_read'), 3500);
  app.matchesShown = 6;
  if (!['home', 'assistant', 'history'].includes(app.screen)) {
    location.hash = '#home';
    return;
  }
  show();
  if (app.screen === 'home') scrollTo(0, 0);
  else document.querySelector('.drop')?.scrollIntoView();
}
