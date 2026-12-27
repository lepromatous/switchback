// The page for one job, with the notes and scripts it offers.
import { deadline, facts, payLine, pickButton, placeOf, postedAgo } from '../cards.js';
import { CENTERS } from '../community/help.js';
import settings from '../community/settings.js';
import {
  copyBox,
  esc,
  fold,
  formatDate,
  langIndex,
  lowerFirst,
  number,
  plainName,
  section,
  slug,
  t,
  webLink,
} from '../format.js';
import { helpersForJob, offerLine } from '../people/listings.js';
import { TOWNS as PLACES } from '../places.js';
import { gap, miles, real } from '../score.js';
import { matches } from './home.js';
import { bestPastJob, myHistory, tasksDone } from './resume.js';
import { app } from '../state.js';
import { peopleSearch, ties } from '../ties.js';
import { ROLES, WHEN } from '../words.js';

export const myName = () => app.saved.me.name.trim() || '[your name]';

export const phoneScript = j =>
  `Hi, my name is ${myName()}. I’m calling about the ${j.title} job${j.id.match(/R-?\d+$/) ? ', number ' + j.id.match(/R-?\d+$/)[0] : ''}. Is it still open?\n\nWho should I ask for when I apply, and what do they care about most in this job?\n\nWhat happens after I apply, and about how long does it take?\n\nThank you. Can I ask your name, so I can mention that we talked?`;

export const applicationNote = j => {
  const w = bestPastJob(j);
  const d = tasksDone(w);
  return `Hello,\n\nI’d like to work for ${j.emp} as ${/^[aeiou]/i.test(j.title) ? 'an' : 'a'} ${j.title}.${w ? ` I worked as ${w.title || lowerFirst(ROLES[w.role].t[0])}${w.place ? ' at ' + w.place : ''}${d.length ? ', where I ' + d.slice(0, 2).map(lowerFirst).join(' and ') : ''}.` : ''}${
    app.saved.me.when.length
      ? ` I’m available ${
          app.saved.me.when
            .filter(x => x !== 'now')
            .map(x => WHEN[x][0].toLowerCase())
            .join(', ') || 'now'
        }${app.saved.me.when.includes('now') && app.saved.me.when.length > 1 ? ' and can start right away' : ''}.`
      : ''
  }\n\nI’d be glad to come in and talk.\n\nThank you,\n${myName()}${app.saved.me.phone ? '\n' + app.saved.me.phone : ''}`;
};

export const followUpNote = j =>
  `Hello,\n\nI applied for the ${j.title} job${app.saved.jobs[j.id]?.applied ? ' on ' + new Date(app.saved.jobs[j.id].applied + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric' }) : ''} and I’m still very interested. Is there anything else you need from me, or a good time to talk?\n\nThank you,\n${myName()}${app.saved.me.phone ? '\n' + app.saved.me.phone : ''}`;

export const nearestCenter = j =>
  PLACES[j.town]
    ? [...CENTERS].sort((a, b) => miles(PLACES[a.town], PLACES[j.town]) - miles(PLACES[b.town], PLACES[j.town]))[0]
    : CENTERS[0];

export const contactsAt = j => {
  const e = plainName(j.emp);
  return (app.contacts ?? []).filter(p => {
    const c = plainName(p.co);
    return c && e && (c === e || (c.length > 5 && e.includes(c)) || (e.length > 5 && c.includes(e)));
  });
};

// Searches for someone they already have something in common with, for the person to open in their own LinkedIn.
export const linkedinSection = j => {
  const x = ties({ resume: app.saved.me.resume, work: app.saved.me.work, school: app.saved.me.school });
  const e = j.emp.replace(/\s*\(.*\)/, '');
  const go = (u, w) => /* HTML */ `<a class="btn line" href="${esc(u)}" target="_blank" rel="noopener">${esc(w)}</a>`;
  const warm = [
    ...x.places
      .filter(p => plainName(p) !== plainName(e))
      .slice(0, 2)
      .map(p => go(peopleSearch(e, p), t('li_both', { e, x: p }))),
    ...x.schools.slice(0, 1).map(p => go(peopleSearch(e, p), t('li_school', { e, x: p }))),
  ];
  const tie = x.places.find(p => plainName(p) !== plainName(e)) ?? x.schools[0];
  return /* HTML */ `<div class="row">${warm.join('')}${go(peopleSearch(e, settings.city), t('way_li', { e }))}</div>
    ${warm.length ? /* HTML */ `<p class="small" style="margin-top:8px">${esc(t('li_why'))}</p>` : ''}
    <h3 style="margin-top:16px">${esc(t('li_noteT'))}</h3>
    ${copyBox('hello', linkedinNote(j, tie))}`;
};

export const linkedinNote = (j, tie) =>
  `Hi, I’m ${myName()}.${tie ? ` I saw that you were at ${tie} too.` : ''} I’m about to apply for the ${j.title} job at ${j.emp}. Could I ask you two quick questions about what it’s like to work there? Ten minutes, whenever suits you. Thank you either way.`;

// The first words of a note to a volunteer, from what the person already told us.
export const firstNote = (p, j) => {
  const did2 = matches()
    .k.work.map(x => x.said || (x.role && ROLES[x.role].t[0]))
    .filter(Boolean)
    .slice(0, 2);
  return `Hi ${p.name},\n\n${app.saved.me.name.trim() ? `I’m ${app.saved.me.name.trim()}. ` : ''}I’m applying for ${j ? `the ${j.title} job` : 'a job'} at ${p.emp}.${did2.length ? ` My past work: ${did2.join(', ')}.` : ''}\n\nCould I ask you what the work is really like, and what they look for? Ten or fifteen minutes would help me a lot.\n\nThank you.`;
};

export const DESK_KINDS = [
  'office',
  'money',
  'legal',
  'engineering',
  'tech',
  'science',
  'physician',
  'nursing',
  'social',
  'childcare',
];

export function tailorPrompt(j) {
  return `You are helping me tailor my resume for one real job. Follow these rules exactly.\n1. Use only facts from MY HISTORY. Never add a job, employer, number, skill, license or date that isn't there.\n2. If the job asks for something I haven't shown, list it at the end under "Ask me about" instead of putting it in the resume.\n3. Put what matters most for this job first, use the job's own words where they are true for me, and start each line with a plain verb.\n4. One page, no tables or columns. Leave out my age and graduation years.\n\nTHE JOB\n${j.title}, ${j.emp}, ${j.town}\n${j.url}\n${j.sum}\n(Paste the full posting from the link here.)\n\nMY HISTORY\n${myHistory()}`;
}

// When an employer's list couldn't be reached for a few days, its jobs stay up with the day they were last seen.
const oldNews = j => {
  const from = app.status.sources?.find(x => x.src === j.src);
  return from?.problem && from.day && gap(from.day, app.today) > 1
    ? /* HTML */ `<p class="note">${esc(t('lastSeen', { d: formatDate(from.day) }))}</p>`
    : '';
};

export function jobScreen(id) {
  const j =
    app.jobs.find(x => slug(x.id) === id) ??
    Object.values(app.saved.jobs)
      .map(x => x.job)
      .find(x => x && slug(x.id) === id);
  if (!j)
    return section(
      /* HTML */ `<p class="note">${esc(t('goneJob'))}</p>
        <div class="row"><a class="btn" href="#jobs">${esc(t('back'))}</a></div>`,
    );
  const r = real(j, app.today);
  const k = app.saved.jobs[j.id] ?? {};
  const c = j.contact ?? {};
  const w = nearestCenter(j); // none, until help.js lists some
  const li = (x, y = '') => /* HTML */ `<li class="${y}">${esc(x)}</li>`;
  const who = contactsAt(j);
  const asks = [
    j.edu ? li(t('e_' + j.edu), j.edu === 'none' ? 'y' : '') : j.full ? li(t('unsure'), 'q') : '',
    j.entry ? li(t('entryOk'), 'y') : '',
    ...j.lic.map(x => li(t('l_' + x), app.saved.me.have.includes(x) ? 'y' : '')),
    ...j.checks.map(x => li(t('x_' + x))),
  ].join('');
  const track = /* HTML */ `<div class="track">
    ${[
      ['saved', 'save'],
      ['contacted', 'st_contact'],
      ['applied', 'st_apply'],
      ['followed', 'st_follow'],
      ['interview', 'st_interview'],
      ['no', 'st_no'],
      ['offer', 'st_offer'],
    ]
      .map(
        ([f, l]) =>
          /* HTML */ `<button data-a="step" data-id="${esc(j.id)}" data-s="${f}" aria-pressed="${!!k[f]}">
            ${esc(t(l))}<span>${k[f] ? esc(formatDate(k[f], { month: 'short', day: 'numeric' })) : ''}</span>
          </button>`,
      )
      .join('')}
  </div>`;
  const inside = /* HTML */ `${
      c.phone || c.email
        ? /* HTML */ `<h3>${esc(t('say'))}</h3>
            ${t('sayNote') ? /* HTML */ `<p class="small">${esc(t('sayNote'))}</p>` : ''}${copyBox('say', phoneScript(j))}`
        : ''
    }${
      j.cat === 'physician'
        ? /* HTML */ `<h3>${esc(t('way_doc'))}</h3>
            <p>${esc(t('way_doc2'))}</p>`
        : ''
    }
    <p>${esc(t('way_know2', { e: j.emp }))}</p>
    ${
      app.contacts
        ? /* HTML */ `<p>
              <b
                >${esc(who.length ? t(who.length === 1 ? 'way_hit1' : 'way_hit', { n: who.length }) : t('way_miss', { n: number(app.contacts.length), e: j.emp }))}</b
              >
            </p>
            ${
              who.length
                ? /* HTML */ `<ul class="list">
                    ${who
                      .slice(0, 12)
                      .map(
                        p =>
                          /* HTML */ `<li class="y"><a href="${webLink(p.url)}">${esc(p.name)}</a>, ${esc(p.pos)}</li>`,
                      )
                      .join('')}
                  </ul>`
                : ''
            }`
        : ''
    }${linkedinSection(j)}${
      app.contacts
        ? ''
        : /* HTML */ `<h3>${esc(t('way_file'))}</h3>
            <p class="small">${esc(t('way_file2'))}</p>
            <div class="row">
              <label class="btn line" for="csv">${esc(t('way_open'))}</label
              ><input class="sr" type="file" id="csv" accept=".csv,text/csv" />
            </div>`
    }${offerLine(j)}`;
  const write = /* HTML */ `<h3>${esc(t(k.applied ? 'followT' : 'noteT'))}</h3>
    ${copyBox('note', k.applied ? followUpNote(j) : applicationNote(j))}${
      DESK_KINDS.includes(j.cat)
        ? /* HTML */ `<details class="see"><summary>${esc(t('packT'))}</summary>
            <p>${esc(t('pack2'))}</p>
            <div class="row">
              <button class="btn line" data-a="pack" data-id="${esc(j.id)}">${esc(t('packCopy'))}</button>
            </div>
            <label for="draft" style="margin-top:16px">${esc(t('packPaste'))}</label><textarea id="draft"></textarea>
            <div class="row"><button class="btn line" data-a="check">${esc(t('packCheck'))}</button></div>
            <div id="checked">${app.checkResult}</div></details>`
        : ''
    }`;
  const center = w
    ? /* HTML */ `<p>${esc(t('way_center2'))}</p>
        <p>
          <b>${esc(t('nearest'))}: ${esc(w.name)}</b
          ><br />${esc(w.address)}${w.phone ? /* HTML */ `<br /><a href="tel:${esc(w.phone.replace(/\D/g, ''))}">${esc(w.phone)}</a>` : ''}<br />${esc(w.hours[langIndex()])}
        </p>
        <p><a href="#help">${esc(t('allCenters'))}</a></p>`
    : '';
  const soon = j.closes && gap(app.today, j.closes) <= 7;
  const perks = j.perks.map(x => li(t('b_' + x), 'y')).join('');
  const about = `${j.sum ? /* HTML */ `<p class="sum" lang="en">${esc(j.sum)}</p>` : ''}${
    j.full
      ? asks || perks
        ? /* HTML */ `<ul class="list">
            ${asks}${perks}
          </ul>`
        : ''
      : /* HTML */ `<p class="small">${esc(t('notYet'))}</p>`
  }`;
  return /* HTML */ `<div class="wrap job">
    <a class="back" href="#jobs">← ${esc(t('back'))}</a>
    <h1>${esc(j.title)}</h1>
    <p class="lead">${esc(j.emp)}, ${esc(placeOf(j))}</p>
    ${payLine(j)}
    <p class="tags">
      ${[deadline(j) && /* HTML */ `<span class="${soon ? 'soon' : ''}">${esc(deadline(j))}</span>`, ...facts(j, 1).map(x => /* HTML */ `<span>${esc(x)}</span>`), postedAgo(j) && /* HTML */ `<span class="dim">${esc(postedAgo(j))}</span>`].filter(Boolean).join('')}
    </p>
    ${k.applied ? /* HTML */ `<p class="note"><b>${esc(t('ta_done', { d: formatDate(k.applied) }))}</b></p>` : ''}
    <div class="go2">
      <a class="btn gold" href="${webLink(j.url)}" target="_blank" rel="noopener"
        >${esc(j.via ? t('goVia', { x: j.via }) : t('apply'))}</a>
      ${k.applied ? '' : pickButton(j, true)}
    </div>
    ${oldNews(j)}${j.via ? /* HTML */ `<p class="small" style="margin-top:12px">${esc(t(j.via === 'Himalayas' ? 'viaH' : 'viaJ'))}</p>` : ''}${c.phone || c.email ? /* HTML */ `<p class="ques">${esc(t('quest'))} ${[c.phone && /* HTML */ `<a href="tel:${esc(c.phone.replace(/\D/g, ''))}">${esc(c.phone)}</a>`, c.email && /* HTML */ `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>`].filter(Boolean).join(', ')}</p>` : ''}
    ${helpersForJob(j)}${r.level === 'ask' ? /* HTML */ `<p class="note"><b>${esc(t('r_ask'))}.</b> ${esc(r.ask.map(x => t('a_' + x).replace(/\.$/, '')).join('. '))}.</p>` : ''}
    <section>
      <h2>${esc(t('aboutJob'))}</h2>
      ${about}
    </section>
    <div class="accs">
      ${fold('inside', t('wayT'), inside)}${fold('write', t('ready'), write)}${center && fold('center', t('way_center'), center)}${fold('track', t('stepsT'), track)}
    </div>
    <p class="small end"><a href="#tell-${slug(j.id)}">${esc(t('tl_job'))}</a></p>
  </div>`;
}

export function readContacts(csv) {
  const rows = [];
  let r = [];
  let c = '';
  let q = false;
  for (let i = 0; i < csv.length; i++) {
    const ch = csv[i];
    if (q) {
      if (ch === '"') {
        if (csv[i + 1] === '"') {
          c += '"';
          i++;
        } else q = false;
      } else c += ch;
    } else if (ch === '"') q = true;
    else if (ch === ',') {
      r.push(c);
      c = '';
    } else if (ch === '\n') {
      r.push(c);
      rows.push(r);
      r = [];
      c = '';
    } else if (ch !== '\r') c += ch;
  }
  if (c || r.length) {
    r.push(c);
    rows.push(r);
  }
  const i = rows.findIndex(x => x.includes('First Name') && x.includes('Company'));
  if (i < 0) return [];
  const at = k => rows[i].indexOf(k);
  return rows
    .slice(i + 1)
    .filter(x => x.length > 3 && x[at('Company')])
    .map(x => ({
      name: `${x[at('First Name')]} ${x[at('Last Name')]}`.trim(),
      co: x[at('Company')],
      pos: x[at('Position')] ?? '',
      url: x[at('URL')] ?? '',
    }));
}
