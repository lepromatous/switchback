// Starts the site: loads the job list and listens for taps, typing and files.
import { fillAll } from './words.js';
import { actions } from './actions.js';
import { batches } from './apply.js';
import { picked } from './cards.js';
import { dateJobs } from './filters.js';
import { plain, wordsIn } from './find.js';
import { byId, esc, openFolds, section, t, toast } from './format.js';
import { HELP_WORDS } from './help-words.js';
import { HELPERS } from './helpers.js';
import { peopleActions } from './people/actions.js';
import { keepForm } from './people/forms.js';
import { isPeopleScreen } from './people/pages.js';
import { loadPeople, openPrivateLink, peopleAreOld } from './people/state.js';
import { PEOPLE_WORDS } from './people/words.js';
import { TOWNS as PLACES } from './places.js';
import { chosen, readBack, resumeActions, typed } from './resume/actions.js';
import { RESUME_WORDS } from './resume/words.js';
import { drawFrame, mainArea, show } from './router.js';
import settings from './community/settings.js';
import { readContacts } from './screens/job.js';
import { instructionsFor, nextQuestion } from './screens/my-list.js';
import { hasResume, readUploadedResume } from './screens/resume.js';
import { app, dayOf, emptyFilters, emptySaved, filtersHere, readOld, save, setFilters } from './state.js';
import { T, WHEN } from './words.js';

document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (!b) return;
  const stay = actions[b.dataset.a](b.dataset);
  if (stay === 'link') {
    if (location.hash === '#jobs') {
      e.preventDefault();
      show(true);
    }
    return;
  }
  if (stay) return;
  const at = b.dataset;
  const y = scrollY;
  show();
  scrollTo(0, y);
  // Put focus back where it was, so keyboard and screen reader users don't lose their place.
  [...document.querySelectorAll(`[data-a="${at.a}"]`)]
    .find(x => ['id', 's', 'k', 'i'].every(k => x.dataset[k] === at[k]))
    ?.focus({ preventScroll: true });
});

// Tapping a button while typing first counts as leaving the box. Drawing the page then would take the button away before
// the tap lands, so the drawing waits for it.
let pressed = false;
let waiting = null;
const drawNow = tapped => {
  pressed = false;
  const draw = waiting;
  waiting = null;
  draw?.(tapped);
};
const afterTap = draw => {
  if (!pressed) return draw(false);
  waiting = draw;
  setTimeout(() => waiting === draw && drawNow(true), 500); // the finger slid off the button
};
addEventListener('mousedown', () => (pressed = true), true);
addEventListener('click', () => setTimeout(() => drawNow(true)), true);

document.addEventListener('input', e => {
  const d = e.target.dataset;
  if (typed(e.target)) return;
  if (d.m) {
    app.saved.me[d.m] = e.target.value;
    if (d.m === 'resume' && !e.target.value.trim()) {
      app.saved.me.file = '';
      app.resumeFile = null;
    }
  } else if (d.ans) app.saved.me.ans[d.ans] = e.target.value;
  else return;
  save();
  const qn = document.querySelector('[data-a="qnext"]');
  if (qn && d.ans) qn.textContent = t(e.target.value.trim() ? 'ap_next' : 'ap_skipq');
  if (byId('packet') && hasResume())
    byId('packet').textContent = instructionsFor(batches(picked())[0], batches(picked()).length === 1);
});

document.addEventListener('change', async e => {
  const d = e.target.dataset;
  const id = e.target.id;
  if (d.f) {
    setFilters({ [d.f]: e.target.value });
    const chosen = filtersHere();
    if (d.f === 'town') {
      app.saved.town = chosen.town;
      save();
      if (!chosen.town) chosen.dist = '';
      else if (chosen.sort !== 'near') chosen.dist ||= '10';
    }
    show();
    byId(id)?.focus({ preventScroll: true });
  } else if (chosen(e.target)) {
    afterTap(tapped => {
      const y = scrollY;
      show();
      scrollTo(0, y);
      if (!tapped) byId(id)?.focus({ preventScroll: true });
    });
  } else if (id === 'look') {
    app.saved.me.look = e.target.checked;
    save();
  } else if (e.target.name === 'helper') {
    app.saved.helper = HELPERS[e.target.value] ? e.target.value : 'muse';
    save();
    const y = scrollY;
    show();
    scrollTo(0, y);
    byId(id)?.focus({ preventScroll: true });
  } else if (id === 'cv') {
    readUploadedResume(e.target.files[0]);
    e.target.value = ''; // so choosing the same file again still counts
  } else if (id === 'm-resume') {
    Object.assign(app.saved.me, { not: [], use: 'file' });
    save();
    const y = scrollY;
    show();
    scrollTo(0, y);
  } else if (id === 'csv') {
    app.contacts = readContacts(await e.target.files[0].text());
    if (!app.contacts.length) {
      app.contacts = null;
      toast(t('way_bad'));
    }
    const y = scrollY;
    show();
    scrollTo(0, y);
  } else if (id === 'restore') {
    try {
      const x = JSON.parse(await e.target.files[0].text());
      if (!x.me || !x.jobs || !Array.isArray(x.me.work)) throw 0;
      const f = emptySaved();
      app.saved = {
        ...f,
        ...x,
        kinds: (x.kinds ?? []).filter(k => T['k_' + k]),
        me: {
          ...readOld(x.me, f.me),
          when: (x.me.when ?? []).filter(k => WHEN[k]),
        },
      };
      save();
      show();
      toast(t('dataOk'));
    } catch {
      toast(t('dataBad'));
    }
  }
});

byId('find').addEventListener('submit', e => {
  e.preventDefault();
  const q = byId('q').value.trim();
  // A new search from the results keeps the person's filters, except the two that belong to the old search.
  app.filters =
    app.screen === 'jobs' ? { ...app.filters, q, kind: '', emp: '', open: false } : { ...emptyFilters(), q };
  app.shown = 25;
  if (location.hash === '#jobs') show(true);
  else location.hash = 'jobs';
});

addEventListener('hashchange', () => {
  if (openPrivateLink() || isPeopleScreen(location.hash.slice(1)) || peopleAreOld()) loadPeople();
  show(true);
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && dayOf() !== app.today) {
    app.today = dayOf();
    loadJobs();
  }
});

export async function loadJobs() {
  try {
    const [a, b] = await Promise.all(
      ['data/jobs.json', 'data/status.json'].map(u =>
        fetch(u, { cache: 'no-cache' }).then(r => {
          if (!r.ok) throw r.status;
          return r.json();
        }),
      ),
    );
    app.status = b;
    const one = new Map();
    // The list arrives newest first. The same title from the same employer in the same town is shown once.
    app.jobs = a.filter(j => {
      if (j.closes && j.closes < app.today) return false;
      const k = [j.emp, j.title.toLowerCase(), j.town, j.loc, j.shifts].join('|');
      const same = one.get(k);
      if (same) {
        same.more = (same.more ?? 1) + 1;
        return false;
      }
      one.set(k, j);
      return true;
    });
    dateJobs(app.jobs);
    app.vocabulary = wordsIn(app.jobs);
    app.names = [...new Set([...app.jobs.map(j => plain(j.emp)), ...Object.keys(PLACES).map(plain)])];
    if (!keepForm()) show();
  } catch {
    drawFrame('home');
    mainArea.innerHTML = section(
      /* HTML */ `<p class="note">${esc(t('loadBad'))}</p>
        <div class="row"><button class="btn" data-a="retry">${esc(t('retry'))}</button></div>`,
    );
  }
}

// Typing a past job, and dropping a file anywhere on the page
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'res') {
    e.preventDefault();
    document.querySelector('.res .btn[data-a="rsResultAdd"]').click();
  }
  if (e.key === 'Enter' && e.target.matches?.('.bigq input')) {
    e.preventDefault();
    nextQuestion();
  }
});

document.addEventListener(
  'toggle',
  e => {
    const x = e.target;
    const k = x.dataset?.acc;
    if (x.classList?.contains('mycv')) app.resumeOpen = x.open;
    if (k && x.isConnected) openFolds[x.open ? 'add' : 'delete'](k);
    if (k === 'rssee' && x.open && !app.readBack) readBack().then(() => show());
  },
  true,
);

document.addEventListener('submit', e => {
  if (e.target.id === 'addskill') {
    e.preventDefault();
    const words = byId('newskill').value.split(/[,;]/).map(x => x.replace(/\s+/g, ' ').trim().slice(0, 60)).filter(Boolean); // prettier-ignore
    for (const x of words) if (!app.saved.me.skills.includes(x)) resumeActions.rsSkill({ k: x });
    const y = scrollY;
    show();
    scrollTo(0, y);
    byId('newskill')?.focus({ preventScroll: true });
    return;
  }
  if (e.target.id !== 'addtitle') return;
  e.preventDefault();
  const x = byId('newtitle').value.replace(/\s+/g, ' ').trim().slice(0, 60);
  if (!x) return;
  app.saved.me.not = (app.saved.me.not ?? []).filter(y => plain(y) !== plain(x));
  app.saved.me.did = [...new Set([x, ...(app.saved.me.did ?? [])])].slice(0, 8);
  save();
  const y = scrollY;
  show();
  scrollTo(0, y);
  byId('newtitle')?.focus({ preventScroll: true });
});

document.addEventListener('dragover', e => {
  if ([...(e.dataTransfer?.types ?? [])].includes('Files')) {
    e.preventDefault();
    document.body.classList.add('over');
  }
});

document.addEventListener('dragleave', e => {
  if (!e.relatedTarget) document.body.classList.remove('over');
});

document.addEventListener('drop', e => {
  document.body.classList.remove('over');
  const f = e.dataTransfer?.files?.[0];
  if (f) {
    e.preventDefault();
    readUploadedResume(f);
  }
});

// ---- Start
Object.assign(T, fillAll(PEOPLE_WORDS), fillAll(RESUME_WORDS), HELP_WORDS);
if (!settings.law?.noAgeQuestions) T.rs_yearTip = T.rs_yearTip_ok;
Object.assign(actions, peopleActions, resumeActions);
if (!openPrivateLink()) loadPeople();
loadJobs();
