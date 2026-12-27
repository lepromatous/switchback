// Small pieces every page uses: safe text, dates, numbers, the two languages, copying and downloading.
import { plain } from './find.js';
import { helper } from './helpers.js';
import { app } from './state.js';
import { T } from './words.js';

export const byId = id => document.getElementById(id);

export const esc = s =>
  String(s ?? '').replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

export const webLink = u => (/^https:\/\//.test(u ?? '') ? esc(u) : '#home');

export const slug = id => id.replace(/[^A-Za-z0-9-]/g, '-');

export const langIndex = () => (app.saved.lang === 'es' ? 1 : 0);

export const chosenHelper = () => helper(app.saved.helper);

export const t = (k, v = {}) =>
  (T[k]?.[langIndex()] ?? k).replace(
    /\{(\w)\}/g,
    (_, x) => v[x] ?? { m: chosenHelper().n, b: chosenHelper().by }[x] ?? '',
  );

export const number = x => Number(x).toLocaleString(app.saved.lang === 'es' ? 'es-MX' : 'en-US');

export const formatDate = (d, o = { month: 'long', day: 'numeric' }) =>
  d ? new Date(d + 'T12:00:00').toLocaleDateString(app.saved.lang === 'es' ? 'es-MX' : 'en-US', o) : '';

export const money = x =>
  '$' + (x < 1000 ? (Number.isInteger(x) ? x : x.toFixed(2)) : Math.round(x).toLocaleString('en-US'));

export const fold = (k, title, body) =>
  /* HTML */ `<details class="acc" data-acc="${k}" ${openFolds.has(k) ? ' open' : ''}>
    <summary>${esc(title)}</summary>
    <div>${body}</div>
  </details>`;

export const openFolds = new Set();

// which folded parts of a page are open, so a tap elsewhere doesn't close them
export const section = (a, extra = '') =>
  /* HTML */ `<section class="band"><div class="wrap">${a}</div></section>
    ${extra}`;

export const outLink = (n, u) => /* HTML */ `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`;

export const lowerFirst = s => (s ? s[0].toLowerCase() + s.slice(1) : s);

export const copyBox = (id, text) =>
  /* HTML */ `<div class="say" id="${id}">${esc(text)}</div>
    <div class="row"><button class="btn line" data-a="copy" data-c="${id}">${esc(t('copy'))}</button></div>`;

export const plainName = s =>
  plain(s)
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\b(inc|llc|the|city and county of|city of|corp|company|co)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export const toast = (m, ms = 2200) => {
  const e = byId('toast');
  e.textContent = m;
  e.classList.add('on');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => e.classList.remove('on'), ms);
};

export const copyText = async s => {
  try {
    await navigator.clipboard.writeText(s);
    toast(t('copied'));
  } catch {
    toast(t('noCopy'));
  }
};

export const download = (name, s, type) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([s], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};

export const WORD_TYPE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export const csvCell = s => {
  s = String(s ?? '');
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
};

export const toggle = (a, x) => (a.includes(x) ? a.filter(y => y !== x) : [...a, x]);

/** Makes a box as tall as the words in it. */
export const grow = box => {
  box.style.height = 'auto';
  box.style.height = box.scrollHeight + 3 + 'px';
};
