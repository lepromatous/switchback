// What the buttons and boxes of the resume builder do.
import { fromWord } from '../apply.js';
import { WORD_TYPE, byId, copyText, download, grow, openFolds, toggle } from '../format.js';
import { show, showFromTop } from '../router.js';
import { builtName, compareView, ideasFor, readDate, resumePage, titleIdeas } from '../screens/resume.js';
import { duty, listen, written } from '../speak.js';
import { app, save } from '../state.js';
import { compare, draftSummary, isResult, withResult, withoutBlanks } from './advice.js';
import { dutyOf } from './library.js';
import { emptyCard, emptyJob, emptyMore, emptySchool, licenses, outline, toText } from './model.js';
import { toPdf } from './pdf.js';
import { readParts } from './read.js';
import { toWordFile } from './word.js';

const me = () => app.saved.me;
const keep = () => {
  me().have = licenses(me());
  me().use = 'built';
  app.matchCache = null;
  save();
};
const EMPTY = { work: emptyJob, schools: emptySchool, cards: emptyCard, more: emptyMore };
const focus = id => byId(id)?.focus();
/** Shows the builder, from wherever they started. */
const openBuilder = () => {
  if (location.hash === '#history') showFromTop();
  else location.hash = 'history';
};

const files = () => {
  const blocks = outline(me());
  const pdf = () => new File([toPdf(blocks, me().look).bytes], builtName('pdf'), { type: 'application/pdf' });
  const word = () => new File([toWordFile(blocks, me().look)], builtName('docx'), { type: WORD_TYPE });
  return { pdf, word };
};
const give = file => download(file.name, file, file.type);

/** Reads the finished Word file back, the way an employer's software would. */
export async function readBack() {
  const bytes = toWordFile(outline(me()), me().look === 'side' ? 'plain' : me().look);
  app.readBack = readParts(await fromWord(bytes.buffer)).me;
}

/** Puts words into a box as if they'd been typed. */
const fill = (box, words) => {
  if (!box) return;
  box.value = words;
  box.dispatchEvent(new Event('input', { bubbles: true }));
  if (box.dataset.blank) box.dispatchEvent(new Event('change', { bubbles: true }));
};

export const resumeActions = {
  speak(d) {
    if (d.for === 'say') {
      const i = app.editJob;
      listen('say', words => {
        const line = duty(words);
        if (!line || !me().work[i]) return;
        me().work[i].lines.push(line);
        keep();
        show();
      });
    } else {
      const box = byId(d.for);
      const long = box?.tagName === 'TEXTAREA' && box.value.trim();
      listen(d.for, words => {
        const said = written(words, box?.type);
        fill(byId(d.for), long ? `${long} ${said}${/[.!?]$/.test(said) || d.for !== 'r-sum' ? '' : '.'}` : said);
        if (d.for === 'q') byId('find').requestSubmit();
      });
    }
    return 1;
  },
  rsStart() {
    Object.assign(me(), { building: true, step: me().step || 'you' });
    app.editJob = null;
    save();
    openBuilder();
    return 1;
  },
  async rsImport() {
    if (me().use === 'built' && !app.confirmImport && me().work.length) {
      app.confirmImport = true;
      show();
      return 1;
    }
    app.confirmImport = false;
    const { me: parts, left } = readParts(me().resume);
    const { look, when } = me();
    for (const [k, v] of Object.entries(parts))
      me()[k] = v.length || !['phone', 'email', 'town'].includes(k) ? v : me()[k];
    Object.assign(me(), { look, when, building: true, step: 'you' });
    app.left = left;
    app.moved = true;
    app.editJob = null;
    app.ideas = {};
    keep();
    openBuilder();
    return 1;
  },
  rsStep(d) {
    if (d.s) app.moved = false;
    app.editJob = app.resultFor = null;
    me().step = d.k;
    app.readBack = app.compared = null;
    openFolds.delete('rssee');
    keep();
    showFromTop();
    return 1;
  },
  rsEdit(d) {
    app.resultFor = null;
    app.moreIdeas = false;
    app.editJob = d.i === '' ? null : +d.i;
    if (d.i === '') me().work = me().work.filter(w => w.title.trim() || w.place.trim() || w.lines.length);
    keep();
    showFromTop();
    return 1;
  },
  rsAdd(d) {
    const list = me()[d.k];
    if (d.k === 'work') {
      list.unshift(emptyJob());
      app.ideas = {};
      app.editJob = 0;
      showFromTop();
      focus('r-work-0-title');
      return 1;
    }
    list.push(EMPTY[d.k]());
    const y = scrollY;
    show();
    scrollTo(0, y);
    focus(`r-${d.k}-${list.length - 1}-${{ schools: 'what', cards: 'name', more: 'head' }[d.k]}`);
    return 1;
  },
  rsDrop(d) {
    me()[d.k].splice(+d.i, 1);
    if (d.k === 'work') app.ideas = {};
    keep();
  },
  rsUp(d) {
    const [w] = me().work.splice(+d.i, 1);
    me().work.splice(d.i - 1, 0, w);
    app.ideas = {};
    keep();
  },
  // A suggested job title. data-i says which box it's for.
  rsTitle(d) {
    fill(byId('r-' + d.i.replaceAll('.', '-')), d.k);
  },
  rsDuty(d) {
    me().work[d.i].lines.push(d.k);
    keep();
  },
  rsLine(d) {
    const { lines } = me().work[d.i];
    if (lines.at(-1) !== '') lines.push('');
    const y = scrollY;
    show();
    scrollTo(0, y);
    focus(`r-work-${d.i}-lines-${lines.length - 1}`);
    return 1;
  },
  // Opens the "what got better?" box under a line, or closes it.
  rsResult(d) {
    app.resultFor = d.k === '' ? null : +d.k;
    const y = scrollY;
    show();
    scrollTo(0, y);
    byId('res')?.focus({ preventScroll: true });
    return 1;
  },
  rsMore() {
    app.moreIdeas = true;
  },
  rsResultAdd(d) {
    const words = d.s ?? byId('res').value;
    if (!words.trim()) {
      byId('res').focus();
      return 1;
    }
    const { lines } = me().work[d.i];
    lines[d.k] = withResult(lines[d.k], words);
    app.resultFor = null;
    keep();
  },
  rsLineDrop(d) {
    app.resultFor = null;
    me().work[d.i].lines.splice(+d.k, 1);
    keep();
  },
  rsNoNum(d) {
    const { lines } = me().work[d.i];
    const x = withoutBlanks(lines[d.k]);
    if (x) lines[d.k] = x;
    else lines.splice(+d.k, 1);
    keep();
  },
  rsCard(d) {
    me().cards.push({ ...emptyCard(), name: d.k });
    keep();
  },
  rsSkill(d) {
    me().skills = toggle(me().skills, d.k);
    keep();
  },
  rsLook(d) {
    me().look = d.k;
    app.readBack = null;
    openFolds.delete('rssee');
    keep();
  },
  rsSum() {
    me().sum = draftSummary(me());
    keep();
  },
  rsWord() {
    give(files().word());
    return 1;
  },
  rsPdf() {
    give(files().pdf());
    return 1;
  },
  rsShare() {
    const file = me().look === 'side' ? files().pdf() : files().word();
    const send = f => navigator.share({ files: [f], title: f.name });
    // Some phones only pass along PDFs.
    send(navigator.canShare({ files: [file] }) ? file : files().pdf()).catch(e => {
      if (e.name !== 'AbortError') give(file);
    });
    return 1;
  },
  rsText() {
    copyText(toText(outline(me())));
    return 1;
  },
  rsCompare() {
    app.posting = byId('posting').value;
    app.compared = app.posting.trim() ? compare(toText(outline(me())), app.posting, app.library) : null;
    byId('compared').innerHTML = compareView();
    return 1;
  },
  rsOver() {
    if (!app.confirmOver) {
      app.confirmOver = true;
      setTimeout(() => (app.confirmOver = false), 6000);
      return;
    }
    app.confirmOver = false;
    Object.assign(me(), { work: [], schools: [], cards: [], skills: [], more: [], sum: '', head: '', langs: '', step: 'you', building: false, use: me().resume.trim() ? 'file' : '' }); // prettier-ignore
    me().have = [];
    app.left = app.readBack = null;
    app.matchCache = null;
    save();
    showFromTop();
    return 1;
  },
};

/** Typing in one of the builder's boxes. Returns true if it was one of ours. */
export function typed(box) {
  const { r } = box.dataset;
  if (!r) return false;
  const keys = r.split('.');
  const last = keys.pop();
  me().answers ??= {}; // practice answers from the Help page
  const at = keys.reduce((o, k) => o?.[k], me());
  if (!at) return true;
  at[last] = box.value;
  if (keys[0] === 'answers') {
    save();
    return true;
  }
  keep();
  if (box.closest('.did') || r === 'sum') grow(box);
  const ideas = document.querySelector(`[data-ideas="${r}"]`);
  if (ideas) ideas.innerHTML = titleIdeas(r);
  if (byId('paper')) byId('paper').innerHTML = resumePage();
  return true;
}

/** A choice made in one of the builder's boxes. Returns true if the page should be drawn again. */
export function chosen(box) {
  const { d, now, kind, blank, r } = box.dataset;
  if (d) {
    const [i, k] = d.split('.');
    me().work[i][k] = readDate(i, k);
    keep();
    if (byId('paper')) byId('paper').innerHTML = resumePage();
  } else if (now) {
    const w = me().work[now];
    w.now = box.checked;
    if (w.now) w.to = '';
    // "Cook orders" becomes "Cooked orders" once the job is over
    // results stay in the past: they're done
    w.lines = w.lines.map(x => {
      const duty = dutyOf(app.library, x);
      return (duty && (!w.now || !isResult(duty.from.then)) && duty[w.now ? 'now' : 'then']) || x;
    });
    keep();
    return true;
  } else if (kind) {
    (app.ideas ??= {})[kind] = box.value;
    return true;
  } else if (blank) {
    const [i, n, k] = blank.split('.');
    const value = box.value.trim();
    if (!value) return false;
    let at = -1;
    const { lines } = me().work[i];
    lines[n] = lines[n].replace(/___/g, x => (++at === +k ? value : x));
    keep();
    return true;
  } else if (/^work\.\d+\.title$/.test(r ?? '')) return !!ideasFor(r.split('.')[1]); // now the ideas can be shown
  return false;
}
