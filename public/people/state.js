// People, "neighbors who'll help": what the pages remember, and how they talk to the server (server/people.js).
// Unlike the rest of the site, listings and notes are kept on a server. The pages say so wherever someone types.
import { t } from '../format.js';
import { PEOPLE_WORDS } from './words.js';
import { refresh } from '../router.js';

export const PEOPLE_STORE = 'switchback-people';

export const savePeople = () => {
  try {
    localStorage.setItem(PEOPLE_STORE, JSON.stringify(people.keys));
  } catch {
    /* full or blocked: it still works until the page closes */
  }
};

export const callServer = async (what, x = {}) => {
  let r;
  try {
    r = await fetch('api/' + what, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-pass': people.keys.boss || people.keys.pass || '' },
      body: JSON.stringify(x),
    }).then(r => r.json());
  } catch {
    throw 'down';
  }
  if (r.no) throw r.no;
  people.emailOn = !!r.mails;
  return r;
};

export const errorText = e => (typeof e === 'string' && PEOPLE_WORDS['no_' + e] ? t('no_' + e) : t('no_down'));

export const peopleOpen = () =>
  !people.closed || !!people.keys.boss || !!people.keys.mine || !!people.keys.sent?.length;

export const isTyping = () =>
  !!document.querySelector('.pform:not([data-f="boss"])') ||
  !!document.activeElement?.matches?.('main textarea, main input');

export async function loadPeople() {
  const get1 = async f => {
    try {
      await f();
    } catch (e) {
      return e;
    }
  };
  const bads = await Promise.all([
    get1(async () => {
      people.list = (await callServer('list')).people;
      people.closed = false;
      people.loadedAt = Date.now();
    }).then(e => {
      people.closed = e === 'pass';
      return people.closed ? undefined : e;
    }),
    people.keys.mine &&
      get1(async () => {
        people.mine = await callServer('mine', people.keys.mine);
      }).then(e => {
        if (e === 'gone') {
          delete people.keys.mine;
          people.mine = null;
          savePeople();
        }
        return e === 'gone' ? undefined : e;
      }),
    people.keys.sent?.length &&
      get1(async () => {
        people.sent = Object.fromEntries(
          (await callServer('check', { notes: people.keys.sent.map(({ id, key }) => ({ id, key })) })).notes.map(x => [
            x.id,
            x,
          ]),
        );
      }),
    people.keys.boss &&
      get1(async () => {
        people.review = await callServer('review/queue');
      }).then(e => {
        if (e !== 'gone' && e !== 'pass') return e;
        delete people.keys.boss;
        delete people.keys.look;
        people.review = null;
        savePeople();
        people.message = t('no_look');
      }),
  ]);
  people.error = bads.find(Boolean) ? errorText(bads.find(Boolean)) : '';
  if (!isTyping()) refresh();
}

// Links that open this part. The code is taken out of the address bar right away.
export function openPrivateLink() {
  const m = location.hash.match(/^#(preview|review|look|mine|note|okmine|oknote|okboss)-([a-f0-9]{32,64})$/);
  if (!m) return false;
  const me = m[2].length === 48 && { id: m[2].slice(0, 16), key: m[2].slice(16) };
  const w = m[1];
  const ok = w.startsWith('ok');
  if (/mine$|note$|okboss/.test(w)) {
    if (!me) return false;
    history.replaceState(null, '', '#people');
    // The person's own key stays if this device has it, because keys in emails run out.
    if (w.endsWith('mine')) {
      if (people.keys.mine?.id !== me.id) people.keys.mine = me;
    } else if (w.endsWith('note') && !people.keys.sent?.some(x => x.id === me.id))
      people.keys.sent = [{ ...me, name: '', emp: '', job: '' }, ...(people.keys.sent ?? [])].slice(0, 20);
    savePeople();
    const go = !ok
      ? null
      : w === 'okboss'
        ? people.keys.boss
          ? callServer('review/mailok', { key: me.key })
          : Promise.reject('boss')
        : callServer('confirm', { ...me, what: w === 'oknote' ? 'notes' : 'helpers' });
    (go
      ? go.then(
          () => {
            people.message = t('al_ok');
          },
          e => {
            people.message = errorText(e);
          },
        )
      : Promise.resolve()
    ).then(loadPeople);
    return true;
  }
  // The link in a review email runs out after 30 days, so it never replaces the reviewer's own.
  if (w === 'preview') people.keys.pass = m[2];
  else if (w === 'review') {
    people.keys.boss = m[2];
    delete people.keys.look;
  } else if (me && (!people.keys.boss || people.keys.look)) {
    people.keys.boss = me.key;
    people.keys.look = 1;
  }
  savePeople();
  history.replaceState(null, '', '#people');
  loadPeople();
  return true;
}

export const peopleAreOld = () => Date.now() - people.loadedAt > 18e4;

export const waitingCount = () =>
  (people.mine?.notes ?? []).filter(x => x.status === 'sent').length +
  (people.review?.all ?? []).filter(x => ['pending', 'held'].includes(x.status)).length +
  (people.review?.reports?.length ?? 0);

export const leavePeople = v => {
  if (v === 'tour') {
    people.tourStep = 1;
    people.tourAnswer = 'yes';
  }
  if (v !== 'people') people.message = false;
  people.formError = '';
  people.reporting = '';
};

export const forgetPeople = () => {
  people.keys = {};
  people.list = people.mine = people.review = null;
  people.sent = {};
  try {
    localStorage.removeItem(PEOPLE_STORE);
  } catch {
    /* nothing stored */
  }
};

const readKeys = () => {
  try {
    return JSON.parse(localStorage.getItem(PEOPLE_STORE)) ?? {};
  } catch {
    return {}; // a private window
  }
};

// What the People pages know. `keys` is kept in the browser: it's what lets someone back in to their own listing and notes.
export const people = {
  keys: readKeys(), // { mine, sent, boss, pass }
  list: null, // volunteers, or null before they arrive
  mine: null, // this person's own listing and the notes for it
  sent: {}, // answers to the notes they sent
  review: null, // for the reviewer: new listings and reports
  closed: false, // the owner turned People off
  loadedAt: 0,
  emailOn: false,
  busy: false,
  error: '',
  formError: '',
  message: '',
  search: '',
  confirmDelete: 0,
  reporting: '',
  reviewOpen: false,
  moreOpen: false,
  tourStep: 1,
  tourAnswer: 'yes',
};
