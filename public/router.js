// Decides which page to show from the part of the address after #, and draws the parts around it.
import { picked } from './cards.js';
import settings from './community/settings.js';
import { byId, esc, formatDate, number, openFolds, t } from './format.js';
import { isPeopleScreen, peopleScreen } from './people/pages.js';
import { leavePeople, peopleOpen, waitingCount } from './people/state.js';
import { heroButtons, homeScreen, matches } from './screens/home.js';
import { helpScreen, privacyScreen } from './screens/info.js';
import { jobScreen } from './screens/job.js';
import { QUESTIONS, listBar, listScreen } from './screens/my-list.js';
import { progressScreen } from './screens/progress.js';
import { hasResume, resumeScreen } from './screens/resume.js';
import { searchScreen } from './screens/search.js';
import { app } from './state.js';

export const ICONS = {
  people:
    'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20c0-4 3-6 6.500-6s6.500 2 6.500 6M16 4.500a3.500 3.500 0 0 1 0 6.500M18 14.500c2.300.8 3.500 2.700 3.500 5.500',
  home: 'M4 8h16v12H4zM9 8V5h6v3M4 13h16',
  apply: 'M21 3 3 10l7 3 3 7zM21 3 10 13',
  climb: 'M3 20 12 5l9 15zM9 20l5-4-4-3 3-3',
  history: 'M6 3h9l4 4v14H6zM9 11h7M9 15h7',
  help: 'M4 21V8l8-5 8 5v13M9 21v-6h6v6',
};

export function drawFrame(v) {
  document.documentElement.lang = app.saved.lang;
  byId('lang').textContent = t('lang');
  byId('lang').lang = app.saved.lang === 'es' ? 'en' : 'es';
  byId('nav').innerHTML = [['home', 'n_jobs'], ['apply', 'n_apply'], ...(peopleOpen() ? [['people', 'n_ppl']] : [])]
    .map(
      ([k, l]) =>
        /* HTML */ `<a
          href="#${k}"
          ${v === k || (k === 'home' && ['jobs', 'job'].includes(v)) || (k === 'apply' && ['climb', 'history'].includes(v)) ? ' aria-current="page"' : ''}
          ><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[k]}" /></svg
          >${esc(t(l))}${k === 'apply' && picked().length ? /* HTML */ `<b class="num1">${number(picked().length)}</b>` : ''}${k === 'people' && waitingCount() ? /* HTML */ `<b class="num1">${number(waitingCount())}</b>` : ''}</a
        >`,
    )
    .join('');
  listBar(v);
  const got = v === 'home' && app.jobs.length && hasResume() ? matches().list.length : 0;
  byId('hero').hidden = !['home', 'jobs'].includes(v);
  byId('hero').classList.toggle('mini', !!got || v === 'jobs');
  byId('hero').classList.toggle('bare', v === 'jobs');
  byId('h1').textContent = got ? (got === 1 ? t('fi_h1') : t('fi_h', { n: number(got) })) : t('he_T');
  byId('h2').textContent = got ? t('ho_2') : app.jobs.length ? t('he_1', { n: number(app.jobs.length) }) : '';
  byId('cta').innerHTML = v === 'home' ? heroButtons() : '';
  byId('q').placeholder = t('search');
  byId('ql').textContent = byId('qgo').textContent = t('searchGo');
  byId('foot').innerHTML = /* HTML */ `<div class="wrap">
    <p>${esc(t('about2'))}</p>
    <p class="links">
      ${[
        ['history', 'n_hist'],
        ['climb', 'pr_T'],
        ['help', 'helpT'],
        ['privacy', 'pv_T'],
        ['tell', 'tl_T'],
      ]
        .map(([k, l]) => /* HTML */ `<a href="#${k}">${esc(t(l))}</a>`)
        .join('')}
    </p>
    ${
      app.status.sources
        ? /* HTML */ `<details>
            <summary>${esc(t('srcT'))}</summary>
            <p>${esc(t('srcSay'))}</p>
            <ul>
              ${(app.status.sources ?? [])
                .filter(s => s.jobs)
                .map(
                  s =>
                    /* HTML */ `<li>
                      ${s.src === 'rb-himalayas' ? '<a href="https://himalayas.app/">Himalayas</a> (remote)' : s.src === 'rb-jobicy' ? '<a href="https://jobicy.com/">Jobicy</a> (remote)' : esc(s.name)}:
                      ${number(s.jobs)}${s.problem && s.day ? `, ${esc(t('srcBad', { d: formatDate(s.day) }))}` : ''}
                    </li>`,
                )
                .join('')}
            </ul>
          </details>`
        : ''
    }
  </div>`;
}

export function show(top) {
  const v = location.hash.slice(1) || 'home';
  const view = isPeopleScreen(v)
    ? v.startsWith('tell')
      ? 'tell'
      : 'people'
    : v.startsWith('job-')
      ? 'job'
      : ['jobs', 'climb', 'history', 'help', 'apply', 'privacy'].includes(v)
        ? v
        : 'home';
  if (v !== app.screen) {
    if (v === 'home') byId('q').value = '';
    openFolds.clear();
    leavePeople(v);
    app.checkResult = app.listMessage = '';
    app.resumeOpen = false;
    if (v === 'apply') app.question = app.saved.asked ? QUESTIONS.length : 0;
  }
  app.matchCache = null;
  drawFrame(view);
  mainArea.innerHTML =
    view === 'people' || view === 'tell'
      ? peopleScreen(v)
      : view === 'job'
        ? jobScreen(v.slice(4))
        : {
            home: homeScreen,
            jobs: searchScreen,
            climb: progressScreen,
            history: resumeScreen,
            help: helpScreen,
            apply: listScreen,
            privacy: privacyScreen,
          }[view]();
  const head = v === 'home' ? '' : mainArea.querySelector('h1, h2')?.textContent;
  document.title = head ? `${head} | ${settings.name}` : t('title');
  if (top) {
    scrollTo(0, 0);
    if (app.screen) mainArea.focus({ preventScroll: true });
  }
  app.screen = v;
}

export const showFromTop = () => {
  show();
  scrollTo(0, 0);
  (byId('steph') ?? mainArea).focus({ preventScroll: true });
};

export const mainArea = document.getElementById('main');

// Draws the page again without moving it under the person's finger.
export const refresh = () => {
  const y = scrollY;
  show();
  scrollTo(0, y);
};
