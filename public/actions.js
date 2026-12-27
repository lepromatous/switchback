// What each button does. A button names its action: <button data-a="pick" data-id="..."> runs actions.pick.
// An action that returns true has already updated the page. Otherwise the page is drawn again.
import { loadJobs } from './app.js';
import { batches, report, toWord } from './apply.js';
import { addToList, getJob, markStep, picked } from './cards.js';
import { WORD_TYPE, byId, copyText, csvCell, download, esc, t, toast, toggle } from './format.js';
import { forgetPeople } from './people/state.js';
import { show, showFromTop } from './router.js';
import { invented } from './score.js';
import { matchResults } from './screens/home.js';
import { tailorPrompt } from './screens/job.js';
import { QUESTIONS, instructionsFor, nextQuestion } from './screens/my-list.js';
import { FEET, logRows } from './screens/progress.js';
import { builtResumeText, hasResume, myHistory, myResumeText, resumeFileName } from './screens/resume.js';
import { STORE, app, emptyFilters, emptySaved, filtersHere, save, setFilters } from './state.js';

// The button that was tapped is gone, so the page and the keyboard both go to the row above the results.
const backToResults = () => {
  show();
  byId('tools')?.scrollIntoView({ block: 'nearest' });
  document.querySelector('[data-a="filters"]')?.focus({ preventScroll: true });
};

export const actions = {
  upload() {
    byId('cv').click();
    return true;
  },
  // Choosing a job also keeps it in My climb. Taking it off the list removes it again, unless the person had saved it or done something with it.
  pick(d) {
    const x = app.saved.jobs[d.id];
    if (x?.pick) {
      delete x.pick;
      delete x.state;
      delete x.why;
      if (x.auto && !Object.keys(FEET).some(k => k !== 'saved' && x[k])) delete app.saved.jobs[d.id];
    } else {
      const isFirst = !picked().length;
      addToList(d.id);
      save();
      if (isFirst && !app.saveFailed) toast(t('saveTip'), 7000);
      return;
    }
    save();
  },
  where(d) {
    setFilters({ where: d.k === 'all' ? '' : d.k });
  },
  fitall() {
    for (const j of matchResults().list.slice(0, app.matchesShown)) if (!app.saved.jobs[j.id]?.pick) addToList(j.id);
    save();
  },
  fitmore() {
    app.matchesShown += 12;
  },
  untitle(d) {
    app.saved.me.not = [...(app.saved.me.not ?? []), d.k];
    app.saved.me.did = (app.saved.me.did ?? []).filter(x => x !== d.k);
    save();
  },
  tofit2() {
    setTimeout(() => byId('fit')?.scrollIntoView(), 60);
    return 1;
  },
  tofit() {
    byId('fit')?.scrollIntoView({
      behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth',
    });
    return 1;
  },
  pickall() {
    for (const [id, x] of Object.entries(app.saved.jobs))
      if (x.saved && !x.applied && !x.no && app.jobs.some(j => j.id === id)) x.pick = 1;
    save();
  },
  hand(d) {
    if (!hasResume()) toast(t('ap_need'));
    else copyText(instructionsFor(batches(picked())[d.i], +d.i === batches(picked()).length - 1));
    return 1;
  },
  word() {
    if (!hasResume()) toast(t('ap_need'));
    else download(resumeFileName(), toWord(myResumeText()), WORD_TYPE);
    return 1;
  },
  dev(d) {
    app.device = d.k;
  },
  kinds() {
    app.allKinds = !app.allKinds;
  },
  to(d) {
    app.saved.step = d.k;
    if (app.saved.step === 'q') app.question = app.saved.asked ? QUESTIONS.length : 0;
    save();
    app.listMessage = '';
    showFromTop();
    return 1;
  },
  ans(d) {
    if (d.k === 'each') app.saved.me.each = d.s === '1';
    else app.saved.me.ans[d.k] = d.s;
    nextQuestion();
    return 1;
  },
  qnext() {
    nextQuestion();
    return 1;
  },
  qback() {
    if (app.saved.asked) app.question = QUESTIONS.length;
    else if (app.question) app.question--;
    else app.saved.step = 'list';
    showFromTop();
    return 1;
  },
  qat(d) {
    app.question = +d.i;
    showFromTop();
    return 1;
  },
  report() {
    const r = report(
      byId('report').value,
      picked().map(j => j.id),
    );
    const c = { sent: 0, waiting: 0, skipped: 0 };
    for (const [id, x] of r) {
      const s = app.saved.jobs[id];
      c[x.state]++;
      delete s.state;
      delete s.why;
      if (x.state === 'sent') {
        s.applied ??= app.today;
        delete s.pick;
      } else Object.assign(s, x);
    }
    save();
    app.listMessage = /* HTML */ `<p class="note" role="status">
      <b>${esc(r.size ? t('ap_res', { a: c.sent, b: c.waiting, c: c.skipped }) : t('ap_resNo'))}</b>
    </p>`;
    if (r.size) {
      app.saved.step = 'list';
      save();
      show();
      scrollTo(0, 0);
    } else toast(t('ap_resNo'));
    return 1;
  },
  lang() {
    app.saved.lang = app.saved.lang === 'es' ? 'en' : 'es';
    save();
    show();
  },
  step(d) {
    markStep(d.id, d.s);
  },
  drop(d) {
    delete app.saved.jobs[d.id];
    save();
  },
  more() {
    app.shown += 25;
  },
  clear() {
    const { q, where, sort } = filtersHere();
    setFilters({ ...emptyFilters(), q, where, sort });
    backToResults();
    return true;
  },
  go(d) {
    app.filters = emptyFilters();
    app.shown = 25;
    const g = d.go;
    byId('q').value = '';
    if (g.startsWith('town:')) {
      app.filters.q = app.filters.town = g.slice(5);
      byId('q').value = app.filters.q;
    } else if (g === 'home') app.filters.where = 'home';
    else if (g.startsWith('k:')) app.filters.kind = g.slice(2);
    return 'link';
  },
  filters() {
    filtersHere().open = !filtersHere().open;
  },
  results() {
    filtersHere().open = false;
    backToResults();
    return true;
  },
  flag(d) {
    setFilters({ [d.k]: !filtersHere()[d.k] });
  },
  unfilter(d) {
    setFilters({ [d.k]: '' });
    backToResults();
    return true;
  },
  copy(d) {
    copyText(byId(d.c).textContent);
    return 1;
  },
  pack(d) {
    if (!myHistory()) toast(t('packNeed'));
    else copyText(tailorPrompt(getJob(d.id)));
    return 1;
  },
  check() {
    const d = byId('draft').value;
    if (!myHistory()) {
      toast(t('packNeed'));
      return 1;
    }
    if (!d.trim()) return 1;
    const x = invented(myHistory(), d.split(/\n\W*ask me about/i)[0]);
    byId('checked').innerHTML = app.checkResult = /* HTML */ `<p class="note">
        <b>${esc(t(x.length ? 'packBad' : 'packOk'))}</b>
      </p>
      ${
        x.length
          ? /* HTML */ `<ul class="list">
              ${x.map(y => /* HTML */ `<li class="q">${esc(y)}</li>`).join('')}
            </ul>`
          : ''
      }`;
    return 1;
  },
  have(d) {
    app.saved.me.have = toggle(app.saved.me.have, d.k);
    save();
  },
  when(d) {
    app.saved.me.when = toggle(app.saved.me.when, d.k);
    save();
  },
  task(d) {
    const w = app.saved.me.work[d.i];
    w.tasks = toggle(w.tasks, +d.k).sort((a, b) => a - b);
    save();
  },
  addjob() {
    app.saved.me.work.push({ role: '', title: '', place: '', from: '', to: '', tasks: [], own: '' });
    save();
  },
  deljob(d) {
    app.saved.me.work.splice(d.i, 1);
    save();
  },
  print() {
    window.print();
    return 1;
  },
  pagecopy() {
    copyText(builtResumeText());
    return 1;
  },
  logcopy() {
    copyText(
      logRows()
        .map(r => r.join(' | '))
        .join('\n'),
    );
    return 1;
  },
  logdown() {
    download(
      'work-search-log.csv',
      '\ufeffDate,What I did,Job,Employer,Link\n' +
        logRows()
          .map(r => r.map(csvCell).join(','))
          .join('\n'),
      'text/csv',
    );
    return 1;
  },
  backup() {
    download('switchback-copy.json', JSON.stringify(app.saved), 'application/json');
    return 1;
  },
  wipe() {
    if (!app.confirmErase) {
      app.confirmErase = 1;
      setTimeout(() => {
        if (app.confirmErase) {
          app.confirmErase = 0;
          if (app.screen === 'climb') show();
        }
      }, 6000);
      return;
    }
    app.confirmErase = 0;
    const l = app.saved.lang;
    app.saved = emptySaved();
    app.saved.lang = l;
    app.contacts = app.resumeFile = null;
    app.filters = emptyFilters();
    app.fitFilters = emptyFilters();
    try {
      localStorage.removeItem(STORE);
      app.saveFailed = false;
    } catch {
      /* nothing stored */
    }
    forgetPeople();
  },
  retry() {
    loadJobs();
    return 1;
  },
};
