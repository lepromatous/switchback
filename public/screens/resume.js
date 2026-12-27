// "My resume": reading one a person already has, or building one a step at a time by tapping, typing or talking.
import { readResume } from '../apply.js';
import { byId, esc, fold, langIndex, number, t, toast } from '../format.js';
import { groupsOf } from '../fit.js';
import { GROUPS, rate } from '../find.js';
import { ENDINGS, RESULTS, SENIOR_RESULTS, advice, hasBlank, isResult, isSenior } from '../resume/advice.js';
import { LOOKS, hasWork, isStarted, outline, toText } from '../resume/model.js';
import { dutyOf, findJobs, findTitles, loadJob, loadLibrary, loadTitles } from '../resume/library.js';
import { lost } from '../resume/pdf.js';
import { show } from '../router.js';
import { mic } from '../speak.js';
import { app, emptyFilters, save } from '../state.js';
import { WHEN } from '../words.js';
import { matches } from './home.js';

const me = () => app.saved.me;
export const STEPS = ['you', 'work', 'school', 'skills', 'finish'];

// ---- What the rest of the site asks about the resume

/** The past job that's closest to this one. */
export const bestPastJob = j => {
  const near = w =>
    Math.max(
      0,
      ...groupsOf(w.title).map(id => rate({ ...j, tags: [] }, { group: GROUPS[id], said: GROUPS[id].say[0] })),
    );
  return me().work.filter(w => w.title.trim()).sort((a, b) => near(b) - near(a))[0]; // prettier-ignore
};
export const tasksDone = w => (w ? w.lines.filter(x => x.trim() && !hasBlank(x)) : []);

export const hasBuiltResume = () => isStarted(me());
/** Someone can have both a file and a resume built here. The last one they worked on is the one we use. */
export const usesBuilt = () => hasBuiltResume() && (me().use === 'built' || !me().resume.trim());
export const hasResume = () => !!me().resume.trim() || hasBuiltResume();
export const builtResumeText = () => (hasBuiltResume() || me().name ? toText(outline(me())) : '');
export const myResumeText = () => (usesBuilt() ? builtResumeText() : me().resume.trim());
export const myHistory = () =>
  usesBuilt()
    ? builtResumeText()
    : [me().resume.trim(), hasBuiltResume() ? builtResumeText() : ''].filter(Boolean).join('\n\n');
export const builtName = ending =>
  `${me().name.trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'My'}-Resume.${ending}`; // prettier-ignore
export const resumeFileName = () => (!usesBuilt() && me().resume.trim() && me().file) || builtName('docx');

// ---- Small pieces

const label = (id, words, box, side = '') =>
  /* HTML */ `<div class="fld">
    <label for="${id}">${esc(words)}</label>
    <div class="box">${box}${side}</div>
  </div>`;

/** A box tied to one part of the saved resume. `path` says which part, such as work.0.title. */
function field(path, words, { type = 'text', ph = '', extra = '', big = false, voice = true } = {}) {
  const id = 'r-' + path.replaceAll('.', '-');
  const value = path.split('.').reduce((o, k) => o?.[k], me()) ?? '';
  const at = `id="${id}" data-r="${path}" ${extra} ${ph ? `placeholder="${esc(ph)}"` : ''}`;
  return label(id, words, big ? /* HTML */ `<textarea ${at}>${esc(value)}</textarea>` : /* HTML */ `<input type="${type}" ${at} value="${esc(value)}" />`, voice ? mic(id) : ''); // prettier-ignore
}

const spanish = x => (langIndex() ? (app.library?.spanish.get(x) ?? '') : '');
const chip = (act, k, on, i = '', words = spanish(k) || k) =>
  /* HTML */ `<button type="button" class="chip" data-a="${act}" data-k="${esc(k)}" data-i="${i}" aria-pressed="${on}">
    ${esc(words)}
  </button>`;

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']; // prettier-ignore
const monthOf = s => {
  const word = s
    .match(/\p{L}{3,}/u)?.[0]
    .slice(0, 3)
    .toLowerCase();
  const digits = s.match(/^(\d{1,2})[/.-]/)?.[1];
  return digits ? (MONTHS[digits - 1] ?? '') : (MONTHS.find(m => m.toLowerCase().startsWith(word ?? '-')) ?? '');
};
const yearOf = s => s.match(/(?:19|20)\d\d/)?.[0] ?? s.match(/\d+$/)?.[0] ?? '';
const dateBoxes = (i, k, words) => {
  const v = me().work[i][k];
  const id = `d-${i}-${k}`;
  const month = monthOf(v);
  return /* HTML */ `<fieldset class="when">
    <legend>${esc(words)}</legend>
    <select aria-label="${esc(words + ': ' + t('rs_month'))}" id="${id}-m" data-d="${i}.${k}">
      <option value="">${esc(t('rs_month'))}</option>
      ${MONTHS.map((m, n) => /* HTML */ `<option value="${m}" ${m === month ? 'selected' : ''}>${esc(langIndex() ? new Date(2026, n, 1).toLocaleDateString('es-MX', { month: 'long' }) : m)}</option>`).join('')}
    </select>
    <input
      type="text"
      id="${id}-y"
      data-d="${i}.${k}"
      aria-label="${esc(words + ': ' + t('rs_year'))}"
      inputmode="numeric"
      maxlength="4"
      placeholder="${esc(t('rs_year'))}"
      value="${esc(yearOf(v))}"
    />
  </fieldset>`;
};
/** Puts a month and a year back together, as "March 2021". */
export const readDate = (i, k) =>
  [byId(`d-${i}-${k}-m`).value, byId(`d-${i}-${k}-y`).value.trim()].filter(Boolean).join(' ');

/** The kind of work whose ideas are shown for a job: the one they picked, or the best match for the title. */
export const ideasFor = i => {
  const title = me().work[i]?.title ?? '';
  const picked = app.library?.jobs.find(j => j.t[0] === app.ideas?.[i]);
  if (picked) return picked;
  const [ours] = findJobs(app.library, title, 1);
  const [theirs] = findTitles(app.titles, title, 1);
  // Ours is written for resumes and comes in Spanish, so it wins unless the bigger list knows the exact title and it doesn't.
  if (theirs && theirs.score >= 52 && !(ours?.score >= 50 && theirs.score < 100) && !(ours?.score >= 100)) {
    const job = app.bigJobs[theirs.code];
    if (job) return job;
    if (job === undefined) {
      app.bigJobs[theirs.code] = null; // on its way
      loadJob(theirs.code).then(x => {
        app.bigJobs[theirs.code] = x ?? undefined;
        if (x && app.library) {
          app.library.duties.push(...x.did);
          app.library.seen = null;
        }
        if (x && ['history', 'upload'].includes(app.screen) && !document.activeElement?.matches?.('main input, main textarea')) show();
      });
    }
  }
  return ours?.job;
};

/** Job titles to tap while typing one. Nothing shows once what they typed already names a job we know. */
export function titleIdeas(path) {
  const typed = path.split('.').reduce((o, k) => o?.[k], me()) ?? '';
  const found = findJobs(app.library, typed, 4);
  const sure = found[0]?.score ?? 0;
  const known = (sure >= 50 && sure < 60) || (sure >= 100 && !langIndex());
  const ours = known ? [] : found.filter(x => x.score >= 36).flatMap(({ job }) =>
    job.titles.map(x => ({ x, words: langIndex() && job.titles.length === 1 && job.t[1] !== x ? `${job.t[1]} (${x})` : x })),
  ); // prettier-ignore
  const theirs = known ? [] : findTitles(app.titles, typed, 6).filter(x => x.score > 44 && x.score !== 52).map(x => ({ x: x.name, words: x.shown === x.name ? x.name : `${x.shown} (${x.name})` })); // prettier-ignore
  const titles = [...ours, ...theirs.filter(y => !ours.some(z => z.x.toLowerCase() === y.x.toLowerCase()))];
  if (!titles.length) return '';
  if (titles.some(y => y.x.toLowerCase() === typed.trim().toLowerCase())) return '';
  return /* HTML */ `<div class="kinds">${titles.slice(0, 6).map(y => chip('rsTitle', y.x, false, path, y.words)).join('')}</div>`; // prettier-ignore
}

// ---- The steps

const youStep = () =>
  /* HTML */ ` <h2>${esc(t('rs_youT'))}</h2>
    ${field('name', t('rs_name'), { extra: 'autocomplete="name" autocapitalize="words"' })}
    <div class="pair">
      ${field('phone', t('rs_phone'), { type: 'tel', extra: 'autocomplete="tel"' })}
      ${field('email', t('rs_email'), { type: 'email', extra: 'autocomplete="email"' })}
      ${field('town', t('rs_town'), { extra: 'autocomplete="address-level2"' })} ${field('head', t('rs_want'))}
    </div>
    <div id="ideas-head" data-ideas="head">${titleIdeas('head')}</div>
    ${field('link', t('rs_link'), { type: 'url', voice: false, extra: 'autocapitalize="none"' })}
    <p class="small">${esc(t('rs_noAge'))}</p>`;

const spanText = w =>
  [[w.from, w.now ? t('rs_today') : w.to].filter(Boolean).join(' – '), w.lines.length === 1 ? t('rs_lines1') : t('rs_lines', { n: w.lines.length })].filter(Boolean).join(' · '); // prettier-ignore

const workStep = () =>
  /* HTML */ ` <h2>${esc(t('rs_workT'))}</h2>
    <p>${esc(t('rs_workTip'))}</p>
    ${me()
      .work.map(
        (w, i) =>
          /* HTML */ `<div class="jobbox">
            <h3>${esc(w.title.trim() || t('rs_noTitle'))}</h3>
            <p>${esc([w.place, w.town].filter(Boolean).join(', '))}</p>
            <p class="small">${esc(spanText(w))}</p>
            ${w.lines.length && !w.lines.some(isResult) ? /* HTML */ `<p class="small"><button type="button" class="textlink" data-a="rsEdit" data-i="${i}">${esc(t('rs_noResult'))}</button></p>` : ''}
            <div class="row">
              <button type="button" class="btn line" data-a="rsEdit" data-i="${i}">${esc(t('rs_edit'))}</button>
              ${i ? /* HTML */ `<button type="button" class="star" data-a="rsUp" data-i="${i}">${esc(t('rs_moveUp'))}</button>` : ''}
              <button type="button" class="star" data-a="rsDrop" data-k="work" data-i="${i}">
                ${esc(t('rs_remove'))}
              </button>
            </div>
          </div>`,
      )
      .join('')}
    <div class="row">
      <button type="button" class="btn${me().work.length ? ' line' : ''}" data-a="rsAdd" data-k="work">
        ${esc(t(me().work.length ? 'rs_addJob2' : 'rs_addJob'))}
      </button>
    </div>`;

/** Asks what came of one line, by voice, typing or tapping. */
const resultBox = (i, n) => /* HTML */ `<div class="res">
  <label for="res">${esc(t('rs_resultAsk'))}</label>
  <div class="box"><input type="text" id="res" placeholder="${esc(t('rs_resultPh'))}" enterkeyhint="done" />${mic('res')}<button type="button" class="btn" data-a="rsResultAdd" data-i="${i}" data-k="${n}">${esc(t('rs_add'))}</button></div>
  <p class="small">${esc(t('rs_resultTap'))}</p>
  <div class="kinds">${ENDINGS.map(x => /* HTML */ `<button type="button" class="chip" data-a="rsResultAdd" data-i="${i}" data-k="${n}" data-s="${esc(x[0])}">${esc(x[langIndex()].replaceAll('___', '…'))}</button>`).join('')}</div>
  <button type="button" class="textlink" data-a="rsResult" data-i="${i}" data-k="">${esc(t('rs_close'))}</button>
</div>`; // prettier-ignore

/** One line of what they did. A line that still needs a number shows a small box where the number goes. */
const lineBox = (i, line, n) => {
  const id = `r-work-${i}-lines-${n}`;
  const drop = /* HTML */ `<button
    type="button"
    class="x"
    data-a="rsLineDrop"
    data-i="${i}"
    data-k="${n}"
    aria-label="${esc(t('rs_remove') + ': ' + line)}"
  >
    ✕
  </button>`;
  const es = langIndex() ? dutyOf(app.library, line)?.es : '';
  const under = es ? /* HTML */ `<p class="small" lang="es">${esc(es)}</p>` : '';
  if (!hasBlank(line)) {
    const open = app.resultFor === n;
    const ask = !line.trim() || isResult(line) ? '' : open ? resultBox(i, n) : /* HTML */ `<button type="button" class="star more" data-a="rsResult" data-i="${i}" data-k="${n}">+ ${esc(t('rs_result'))}</button>`; // prettier-ignore
    return /* HTML */ `<li>
      <div class="box"><textarea id="${id}" rows="1" data-r="work.${i}.lines.${n}" aria-label="${esc(t('rs_line', { n: n + 1 }))}">${esc(line)}</textarea>${drop}</div>
      ${under}${ask}
    </li>`; // prettier-ignore
  }
  const bits = line.split('___');
  return /* HTML */ `<li class="gap">
    <div class="box">
      <p>
        ${bits.map((b, k) => esc(b) + (k < bits.length - 1 ? /* HTML */ `<input type="text" data-blank="${i}.${n}.${k}" id="${id}-${k}" aria-label="${esc(t('rs_num'))}" size="5" autocomplete="off" />` : '')).join('')}
      </p>
      ${drop}
    </div>
    ${under}
    <button type="button" class="star" data-a="rsNoNum" data-i="${i}" data-k="${n}">${esc(t('rs_noNum'))}</button>
  </li>`;
};

function jobStep(i) {
  const w = me().work[i];
  const kind = ideasFor(i);
  const used = new Set(w.lines.map(x => dutyOf(app.library, x)?.from));
  const free = (kind?.did ?? []).filter(d => !used.has(d) && !w.lines.includes(d.now) && !w.lines.includes(d.then));
  const senior = isSenior(w.title) || kind?.zone > 3;
  const extra = (senior ? [...SENIOR_RESULTS, ...RESULTS] : RESULTS).map(([then, es]) => ({ then, es }));
  const wins = [...free.filter(d => isResult(d.then)), ...extra.filter(d => !w.lines.includes(d.then))].slice(
    0,
    senior ? 6 : 4,
  );
  const duties = free.filter(d => !isResult(d.then));
  const idea = (d, x) => chip('rsDuty', x, false, i, ((langIndex() && d.es) || x).replaceAll('___', '…'));
  const pick = /* HTML */ `<select id="kind" data-kind="${i}" aria-label="${esc(t('rs_choose'))}">
    <option value="">${esc(t('rs_choose'))}</option>
    ${(app.library?.fields ?? [])
      .map(
        (f, n) =>
          /* HTML */ `<optgroup label="${esc(f[langIndex()])}">
            ${app.library.jobs
              .filter(j => j.field === n)
              .map(
                j =>
                  /* HTML */ `<option value="${esc(j.t[0])}" ${j === kind ? 'selected' : ''}>
                    ${esc(j.t[langIndex()])}
                  </option>`,
              )
              .join('')}
          </optgroup>`,
      )
      .join('')}
  </select>`;
  return /* HTML */ ` ${field(`work.${i}.title`, t('rs_title'), { ph: t('rs_titlePh'), extra: 'autocomplete="organization-title"' })}
    <div id="ideas-title" data-ideas="work.${i}.title">${titleIdeas(`work.${i}.title`)}</div>
    ${field(`work.${i}.place`, t('rs_place'), { extra: 'autocomplete="organization"' })}
    ${field(`work.${i}.town`, t('rs_jobTown'))}
    <div class="pair">${dateBoxes(i, 'from', t('rs_from'))} ${w.now ? '' : dateBoxes(i, 'to', t('rs_to'))}</div>
    <label class="tick"
      ><input type="checkbox" id="now" data-now="${i}" ${w.now ? 'checked' : ''} /> ${esc(t('rs_now'))}</label
    >
    <h2>${esc(t('rs_didT'))}</h2>
    <p>${esc(t(senior ? 'rs_didSenior' : 'rs_didTip'))}</p>
    ${
      w.lines.length
        ? /* HTML */ `<ul class="did">
            ${w.lines.map((x, n) => lineBox(i, x, n)).join('')}
          </ul>`
        : ''
    }
    <div class="row say2">
      ${mic('say', t('rs_say'))}
      <button type="button" class="btn line" data-a="rsLine" data-i="${i}">${esc(t('rs_type'))}</button>
    </div>
    ${
      app.library
        ? kind
          ? /* HTML */ `<h3>${esc(t('rs_ideas'))}</h3>
              <p class="small">${esc(t('rs_ideasFor', { x: kind.t[langIndex()] }))}</p>
              <p class="label">${esc(t('rs_ideasRes'))}</p>
              <div class="ideas">${wins.map(d => idea(d, d.then)).join('')}</div>
              <p class="label">${esc(t('rs_ideasDo'))}</p>
              <div class="ideas">
                ${(app.moreIdeas ? duties : duties.slice(0, 6)).map(d => idea(d, w.now ? d.now : d.then)).join('')}
              </div>
              ${duties.length > 6 && !app.moreIdeas ? /* HTML */ `<button type="button" class="star" data-a="rsMore">${esc(t('rs_moreIdeas'))}</button>` : ''}
              ${kind.code ? /* HTML */ `<p class="small">${esc(t('rs_labor'))}</p>` : ''}
              <p class="small">${esc(t('rs_ideasNot'))}</p>
              ${pick}`
          : /* HTML */ `<p class="label">${esc(t('rs_ideasRes'))}</p>
              <div class="ideas">${wins.map(d => idea(d, d.then)).join('')}</div>
              <h3>${esc(t('rs_ideasPick'))}</h3>
              ${pick}`
        : ''
    }
    <div class="row">
      <button type="button" class="btn" data-a="rsEdit" data-i="">${esc(t('rs_doneJob'))}</button>
    </div>`;
}

const removeButton = (k, i) =>
  /* HTML */ `<button type="button" class="star" data-a="rsDrop" data-k="${k}" data-i="${i}">
    ${esc(t('rs_remove'))}
  </button>`;

/** Skills or cards that go with the jobs they've listed, and the job they want. */
const suggested = key => {
  const jobs = [findJobs(app.library, me().head, 1)[0]?.job, ...me().work.map((_, i) => ideasFor(i))];
  return [...new Set(jobs.filter(Boolean).flatMap(j => j[key]))];
};

const schoolStep = () => {
  const cards = suggested('cards').filter(x => !me().cards.some(c => c.name === x));
  return /* HTML */ ` <h2>${esc(t('rs_schoolT'))}</h2>
    <p>${esc(t('rs_schoolTip'))}</p>
    ${me()
      .schools.map(
        (x, i) =>
          /* HTML */ `<div class="jobbox">
            ${field(`schools.${i}.what`, t('rs_what'))}${field(`schools.${i}.where`, t('rs_where'))}
            ${field(`schools.${i}.year`, t('rs_yearOpt'), { voice: false, extra: 'inputmode="numeric"' })}
            <p class="small">${esc(t('rs_yearTip'))}</p>
            ${removeButton('schools', i)}
          </div>`,
      )
      .join('')}
    <div class="row">
      <button type="button" class="btn line" data-a="rsAdd" data-k="schools">${esc(t('rs_addSchool'))}</button>
    </div>
    <h2>${esc(t('rs_cardsT'))}</h2>
    ${me()
      .cards.map(
        (x, i) =>
          /* HTML */ `<div class="jobbox">
            ${field(`cards.${i}.name`, t('rs_card'))}
            <div class="pair">
              ${field(`cards.${i}.by`, t('rs_by'), { voice: false })}${field(`cards.${i}.until`, t('rs_until'), { voice: false })}
            </div>
            ${removeButton('cards', i)}
          </div>`,
      )
      .join('')}
    ${
      cards.length
        ? /* HTML */ `<p class="small">${esc(t('rs_ideas'))}</p>
            <div class="kinds">${cards.map(x => chip('rsCard', x, false)).join('')}</div>`
        : ''
    }
    <div class="row">
      <button type="button" class="btn line" data-a="rsAdd" data-k="cards">${esc(t('rs_addCard'))}</button>
    </div>`;
};

const skillsStep = () => {
  const mine = me().skills;
  const ideas = suggested('skills').filter(x => !mine.includes(x));
  return /* HTML */ ` <h2>${esc(t('rs_skillsT'))}</h2>
    <p>${esc(t('rs_skillsTip'))}</p>
    ${
      mine.length
        ? /* HTML */ `<p class="small">${esc(t('rs_yours'))}</p>
            <div class="kinds">${mine.map(x => chip('rsSkill', x, true)).join('')}</div>`
        : ''
    }
    ${
      ideas.length
        ? /* HTML */ `<p class="small" style="margin-top:16px">${esc(t('rs_ideas'))}</p>
            <div class="kinds">${ideas.map(x => chip('rsSkill', x, false)).join('')}</div>`
        : ''
    }
    <form id="addskill" class="add">
      <label for="newskill">${esc(t('rs_addSkill'))}</label>
      <div>
        <input type="text" id="newskill" enterkeyhint="done" />${mic('newskill')}<button class="btn">
          ${esc(t('rs_add'))}
        </button>
      </div>
    </form>
    ${field('langs', t('rs_langs'), { ph: t('rs_langsPh') })}
    <p class="label">${esc(t('rs_when'))}</p>
    <div class="kinds">
      ${Object.entries(WHEN)
        .map(([k, v]) => chip('when', k, me().when.includes(k), '', v[langIndex()]))
        .join('')}
    </div>
    ${fold(
      'rsmore',
      t('rs_moreT'),
      /* HTML */ `<p>${esc(t('rs_moreTip'))}</p>
        ${me()
          .more.map(
            (x, i) =>
              /* HTML */ `<div class="jobbox">
                ${field(`more.${i}.head`, t('rs_moreHead'), { ph: 'Volunteer Experience' })}
                ${field(`more.${i}.lines`, t('rs_moreLines'), { big: true })}${removeButton('more', i)}
              </div>`,
          )
          .join('')}
        <div class="row">
          <button type="button" class="btn line" data-a="rsAdd" data-k="more">${esc(t('rs_addMore'))}</button>
        </div>`,
    )}`;
};

/** The resume on screen, drawn from the same outline as the files. */
export function resumePage() {
  const blocks = outline(me());
  const same = me().look !== 'plain';
  let list = false;
  const html = blocks
    .map(b => {
      const close = list && b.type !== 'line' ? '</ul>' : '';
      const open = !list && b.type === 'line' ? '<ul>' : '';
      list = b.type === 'line';
      const under = [b.place, !same && b.dates].filter(Boolean).join(' | ');
      return (
        close +
        open +
        {
          name: () => (b.text ? `<h2>${esc(b.text)}</h2>` : ''),
          title: () => `<p class="as">${esc(b.text)}</p>`,
          contact: () => `<p class="to">${b.items.map(esc).join(' | ')}</p>`,
          head: () => `<h3>${esc(b.text)}</h3>`,
          text: () => `<p>${esc(b.text)}</p>`,
          line: () => `<li>${esc(b.text)}</li>`,
          entry: () =>
            `<p class="at"><b>${esc(b.title)}</b>${same && b.dates ? `<span>${esc(b.dates)}</span>` : ''}</p>${under ? `<p class="to">${esc(under)}</p>` : ''}`,
        }[b.type]()
      );
    })
    .join('');
  return html + (list ? '</ul>' : '');
}

const readBackView = () => {
  const r = app.readBack;
  if (!r) return '';
  const names = t('rs_sees').split('|');
  const row = (n, x) =>
    /* HTML */ `<dt>${esc(names[n])}</dt>
      <dd>${x.length ? x.map(esc).join('<br />') : /* HTML */ `<b>${esc(t('rs_nothing'))}</b>`}</dd>`;
  return /* HTML */ `<dl class="sees">
    ${row(0, [r.name].filter(Boolean))}${row(1, [r.phone, r.email, r.town].filter(Boolean))}
    ${row(2, r.work.map(w => [w.title, w.place, [w.from, w.now ? 'Present' : w.to].filter(Boolean).join(' - ')].filter(Boolean).join(', ')))}
    ${row(3, r.schools.map(x => [x.what, x.where].filter(Boolean).join(', ')))}${row(4, r.skills.length ? [r.skills.join(', ')] : [])}
  </dl>`; // prettier-ignore
};

export const compareView = () => {
  const c = app.compared;
  if (!c) return '';
  if (!c.has.length && !c.not.length) return /* HTML */ `<p class="note">${esc(t('rs_cmpNone'))}</p>`;
  return /* HTML */ `${
    c.has.length
      ? /* HTML */ `<p><b>${esc(t('rs_cmpHas'))}</b></p>
          <p>${c.has.map(esc).join(', ')}</p>`
      : ''
  }
  ${
    c.not.length
      ? /* HTML */ `<p style="margin-top:14px"><b>${esc(t('rs_cmpNot'))}</b></p>
          <div class="kinds">${c.not.map(x => chip('rsSkill', x, me().skills.includes(x))).join('')}</div>`
      : ''
  }`;
};

function finishStep() {
  const fix = advice(me());
  const look = me().look;
  const odd = lost(toText(outline(me())));
  const fits = hasWork(me()) ? matches().list.length : 0;
  return /* HTML */ ` <h2>${esc(t('rs_finishT'))}</h2>
    ${field('sum', t('rs_sum'), { big: true })}
    <p class="small">${esc(t('rs_sumTip'))}</p>
    ${me().sum.trim() ? '' : /* HTML */ `<div class="row"><button type="button" class="btn line" data-a="rsSum">${esc(t('rs_sumGo'))}</button></div>`}
    ${
      fix.length
        ? /* HTML */ `<div class="note fix">
            <p><b>${esc(t('rs_adT'))}</b></p>
            <ul>
              ${fix
                .slice(0, 6)
                .map(
                  x =>
                    /* HTML */ `<li>
                      <button type="button" class="textlink" data-a="rsStep" data-k="${x.to}">
                        ${esc(t(x.k, { x: x.x }))}
                      </button>
                    </li>`,
                )
                .join('')}
            </ul>
          </div>`
        : /* HTML */ `<p class="note">${esc(t('rs_adOk'))}</p>`
    }
    <h3>${esc(t('rs_lookT'))}</h3>
    <div class="looks">
      ${LOOKS.map(
        k =>
          /* HTML */ `<button type="button" data-a="rsLook" data-k="${k}" aria-pressed="${k === look}">
            <b>${esc(t('rs_' + k))}</b><span>${esc(t(`rs_${k}Tip`))}</span>
          </button>`,
      ).join('')}
    </div>
    ${fold('rswhy', t('rs_whyT'), /* HTML */ `<p>${esc(t('rs_why'))}</p>`)}
    <div class="paper look-${look}" id="paper" lang="en">${resumePage()}</div>
    ${look === 'side' ? /* HTML */ `<p class="note">${esc(t('rs_sideNote'))}</p>` : ''}
    <div class="row gets">
      ${look === 'side' ? '' : /* HTML */ `<button type="button" class="btn" data-a="rsWord">${esc(t('rs_word'))}</button>`}
      <button type="button" class="btn${look === 'side' ? '' : ' line'}" data-a="rsPdf">${esc(t('rs_pdf'))}</button>
      ${app.canShare ? /* HTML */ `<button type="button" class="btn line" data-a="rsShare">${esc(t('rs_share'))}</button>` : ''}
      <button type="button" class="btn line" data-a="rsText">${esc(t('rs_text'))}</button>
    </div>
    <p class="small">
      ${esc(t(look === 'side' ? 'rs_noWord' : 'rs_which'))}${odd.length ? ' ' + esc(t('rs_lost', { x: odd.join(' ') })) : ''}
    </p>
    ${fits ? /* HTML */ `<div class="row"><a class="btn" href="#home" data-a="tofit2">${esc(t('rs_fits', { n: number(fits) }))}</a></div>` : ''}
    ${fold(
      'rssee',
      t('rs_seeT'),
      /* HTML */ `<p>${esc(t('rs_seeTip'))}</p>
        <div id="readback">${readBackView()}</div>`,
    )}
    ${fold(
      'rscmp',
      t('rs_cmpT'),
      /* HTML */ `<label for="posting">${esc(t('rs_cmpTip'))}</label
        ><textarea id="posting" class="tall">${esc(app.posting ?? '')}</textarea>
        <div class="row"><button type="button" class="btn line" data-a="rsCompare">${esc(t('rs_cmpGo'))}</button></div>
        <div id="compared">${compareView()}</div>`,
    )}
    <div class="row">
      <button type="button" class="star" data-a="rsOver">${esc(t(app.confirmOver ? 'rs_overSure' : 'rs_over'))}</button>
    </div>`;
}

function builder() {
  const step = STEPS.includes(me().step) ? me().step : 'you';
  const n = STEPS.indexOf(step);
  const job = step === 'work' && me().work[app.editJob] ? app.editJob : null;
  const body = job !== null ? jobStep(job) : { you: youStep, work: workStep, school: schoolStep, skills: skillsStep, finish: finishStep }[step](); // prettier-ignore
  const left = app.left?.length ? fold('rsleft', t('rs_leftT'), /* HTML */ `<p>${esc(t('rs_leftTip'))}</p><ul>${app.left.map(x => /* HTML */ `<li>${esc(x)}</li>`).join('')}</ul>`) : ''; // prettier-ignore
  return /* HTML */ `<div class="wrap rs ${step}">
    <div>
      <div class="steps" role="group" aria-label="${esc(t('rs_T'))}">
        ${STEPS.map((k, i) => /* HTML */ `<button type="button" data-a="rsStep" data-k="${k}" ${k === step ? 'aria-current="step"' : ''}><i>${i + 1}</i>${esc(t('rs_' + k))}</button>`).join('')}
      </div>
      ${app.moved ? /* HTML */ `<p class="note">${esc(t('rs_moved'))}</p>` : ''}${left} ${body}
      ${
        job === null
          ? /* HTML */ `<div class="row ends">
              ${n ? /* HTML */ `<button type="button" class="btn line" data-a="rsStep" data-k="${STEPS[n - 1]}" data-s="back">${esc(t('rs_back'))}</button>` : ''}
              ${n < 4 ? /* HTML */ `<button type="button" class="btn" data-a="rsStep" data-k="${STEPS[n + 1]}" data-s="next">${esc(t('rs_next'))}</button>` : ''}
            </div>`
          : ''
      }
      <p class="small">${esc(t('rs_private'))}</p>
    </div>
    ${step === 'finish' ? '' : /* HTML */ `<aside><div class="paper look-${me().look}" id="paper" lang="en">${resumePage() || `<p>${esc(t('outEmpty'))}</p>`}</div></aside>`}
  </div>`;
}

const pasteFold = () =>
  /* HTML */ `<details class="see">
    <summary>${esc(t(me().resume.trim() ? 'cv_text' : 'cv_paste'))}</summary>
    <label class="sr" for="m-resume">${esc(t('cv_text'))}</label
    ><textarea id="m-resume" data-m="resume">${esc(me().resume)}</textarea>
  </details>`;

/** `uploading`: they came to see jobs that fit a resume, so uploading comes first even if they've started building one. */
export function resumeScreen(uploading = false) {
  if (!app.library)
    loadLibrary().then(x => {
      if (!x || app.library) return;
      app.library = x;
      if (['history', 'upload'].includes(app.screen) && !document.activeElement?.matches?.('main input, main textarea')) show();
    });
  if (app.titlesFor !== langIndex()) {
    app.titlesFor = langIndex();
    loadTitles(!!langIndex()).then(x => (app.titles = x));
  }
  if (me().building && !uploading) return builder();
  const built = hasBuiltResume();
  if (me().resume.trim())
    return /* HTML */ `<div class="wrap cvpage">
      ${resumeCard({ top: 1 })}
      <div class="fixit">
        <h2>${esc(t('rs_fixT'))}</h2>
        <p>${esc(t('rs_fix'))}</p>
        <div class="row">
          <button type="button" class="btn" data-a="rsImport">${esc(t('rs_fixGo'))}</button>
          ${built ? /* HTML */ `<button type="button" class="btn line" data-a="rsStart">${esc(t('ap_edit'))}</button>` : ''}
        </div>
        ${app.confirmImport ? /* HTML */ `<p class="note" role="status">${esc(t('rs_replace'))}</p>` : ''}
      </div>
    </div>`;
  return /* HTML */ `<div class="wrap cvpage start">
    <h2>${esc(t(uploading ? 'rs_fitT' : 'rs_T'))}</h2>
    <p class="lead">${esc(t(uploading ? 'rs_fitLead' : 'rs_lead'))} ${uploading ? '' : esc(t('rs_es'))}</p>
    <div class="two">
      <button type="button" data-a="upload"><b>${esc(t('rs_up'))}</b><span>${esc(t('rs_upTip'))}</span></button>
      <button type="button" data-a="rsStart">
        <b>${esc(t(built || me().building ? 'rs_keep' : 'rs_new'))}</b><span>${esc(t(built || me().building ? 'rs_keepTip' : 'rs_newTip'))}</span>
      </button>
    </div>
    <p class="small">${esc(t('rs_private'))}</p>
    ${pasteFold()}
  </div>`;
}

// The upload card. Before: one big button. After: what was read, how to correct it, and how many jobs fit.
export function resumeCard({ top = 0 } = {}) {
  const has = !!me().resume.trim();
  const up = /* HTML */ `<div class="row">
    <button class="btn${has ? ' line' : ''}" data-a="upload">${esc(t(has ? 'cv_new' : 'ap_up'))}</button>
  </div>`;
  if (!has)
    return /* HTML */ ` <div class="drop">
        <h2>${esc(t('cv_T'))}</h2>
        <p>${esc(t('ap_up2'))}</p>
        ${up}
        <p class="small pc">${esc(t('cv_drop'))}</p>
      </div>
      ${pasteFold()}`;
  const { k, list } = matches();
  const mineT = k.work.filter(x => x.said && !x.role);
  return /* HTML */ ` <div class="drop done">
      <h2>${esc(me().file ? t('cv_ok', { x: me().file }) : t('cv_okT'))}</h2>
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
    ${pasteFold()}`;
}

export async function readUploadedResume(f) {
  if (!f) return;
  toast(t('ap_reading'));
  try {
    const s = await readResume(f);
    Object.assign(me(), { resume: s, file: f.name, not: [], did: [], use: 'file', building: false });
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
