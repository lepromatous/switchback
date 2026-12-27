// Typing by voice. The phone or browser does the listening and writes the words; nothing is recorded or sent to this site.
// Where a browser can't do it, the buttons don't appear, and the microphone key on the phone's own keyboard still works.
import { byId, esc, t, toast } from './format.js';
import { app } from './state.js';

const Listener = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
export const canSpeak = !!Listener;

const ICON =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-5a3.5 3.5 0 0 0-7 0v5A3.5 3.5 0 0 0 12 15Zm6-3.5a6 6 0 0 1-12 0M12 17.5V21m-3.5 0h7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** A microphone button for the box with this id. With `label`, a full-size button that says what to do. */
export const mic = (id, label = '') =>
  canSpeak
    ? /* HTML */ `<button type="button" class="${label ? 'btn mic wide' : 'mic'}" data-a="speak" data-for="${id}" aria-pressed="false" ${label ? '' : `aria-label="${esc(t('sp_go'))}" title="${esc(t('sp_go'))}"`}>${ICON}${label ? /* HTML */ `<span>${esc(label)}</span>` : ''}</button>` // prettier-ignore
    : '';

/** Tidies spoken words for the kind of box they're going into. */
export function written(said, type = 'text') {
  let s = said.trim().replace(/\s+/g, ' ');
  if (type === 'email')
    return s
      .toLowerCase()
      .replace(/ ?\b(at|arroba)\b ?/g, '@')
      .replace(/ ?\b(dot|punto)\b ?/g, '.')
      .replace(/ ?\b(underscore|guion bajo)\b ?/g, '_')
      .replace(/ ?\b(dash|hyphen|guion)\b ?/g, '-')
      .replace(/\s/g, '');
  if (type === 'tel' || type === 'number') return s.replace(/[^\d()+ .-]/g, '').trim();
  s = s.replace(/^(um+|uh+|so|okay|well|este|pues|bueno)[, ]+/i, '').replace(/[.。]$/, '');
  return s && s[0].toUpperCase() + s.slice(1);
}

/** What someone did, said out loud: "and I cooked for 200 people" becomes "Cooked for 200 people". */
export const duty = s => {
  const x = written(s).replace(/^(and |then |also |y |también )*(i('ve| have| also| would|'d)? |we |yo )/i, '');
  return x && x[0].toUpperCase() + x.slice(1);
};

let ear = null;
let done = null;
const stop = () => {
  clearTimeout(stop.timer);
  document.querySelectorAll('.mic.on').forEach(b => {
    b.classList.remove('on');
    b.setAttribute('aria-pressed', 'false');
  });
  const old = ear;
  if (old && byId('toast').textContent === t('sp_on')) byId('toast').classList.remove('on');
  ear = null;
  try {
    old?.abort();
  } catch {
    /* it had already stopped */
  }
};

/** Listens once, until the person pauses, then hands over the words. */
export function listen(id, use) {
  const again = done === id && ear;
  stop();
  if (again) return; // a second tap turns it off
  done = id;
  const box = byId(id);
  const button = document.querySelector(`[data-a="speak"][data-for="${id}"]`);
  const before = box?.value ?? '';
  let heard = '';
  ear = new Listener();
  const mine = ear;
  mine.lang = app.saved.lang === 'es' ? 'es-US' : 'en-US';
  mine.interimResults = true;
  mine.continuous = false;
  mine.onresult = e => {
    if (mine !== ear) return;
    heard = [...e.results].map(r => r[0].transcript).join(' ');
    if (box && box.type !== 'email') box.value = heard; // show the words as they come
    wait(6000);
  };
  const finish = () => {
    if (mine !== ear) return;
    stop();
    if (heard.trim()) use(heard);
    else if (box) box.value = before;
  };
  mine.onend = finish;
  mine.onerror = e => {
    if (mine !== ear || e.error === 'aborted') return;
    if (e.error === 'no-speech') toast(t('sp_none'), 3500);
    else {
      toast(t(e.error === 'not-allowed' ? 'sp_ask' : 'sp_key'), 7000);
      heard = '';
    }
    finish();
  };
  // Some phones stop listening without saying so.
  const wait = ms => {
    clearTimeout(stop.timer);
    stop.timer = setTimeout(() => {
      if (mine !== ear) return;
      if (!heard) toast(t('sp_key'), 6000);
      finish();
    }, ms);
  };
  button?.classList.add('on');
  button?.setAttribute('aria-pressed', 'true');
  toast(t('sp_on'), 14000);
  try {
    mine.start();
    wait(14000);
  } catch {
    stop();
    toast(t('sp_key'), 6000);
  }
}
