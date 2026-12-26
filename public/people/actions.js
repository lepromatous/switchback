// What the buttons and forms on the People pages do.
import { copyText, esc, t, toast } from '../format.js';
import { isEmail } from './forms.js';
import { helperList } from './listings.js';
import { callServer, errorText, isTyping, people, savePeople } from './state.js';
import { showTourStep } from './tour.js';
import { refresh } from '../router.js';
import { app } from '../state.js';

export const runPeople = async f => {
  if (people.busy) return;
  people.busy = true;
  try {
    await f();
    refresh();
  } catch (e) {
    toast(errorText(e), 5000);
  } finally {
    people.busy = false;
  }
};

export const peopleActions = {
  pquiet(d) {
    const x = people.keys.sent.find(y => y.id === d.id);
    runPeople(async () => {
      await callServer('quiet', x);
      people.sent[x.id] = { ...people.sent[x.id], alert: '' };
    });
    return 1;
  },
  ptour(d) {
    people.tourStep = +d.s;
    showTourStep();
    return 1;
  },
  ptouryes(d) {
    people.tourAnswer = d.s;
    people.tourStep = 4;
    showTourStep();
    return 1;
  },
  plink() {
    copyText(`${location.origin}${location.pathname}#mine-${people.keys.mine.id}${people.keys.mine.key}`);
    return 1;
  },
  ppause() {
    runPeople(async () => {
      people.mine = await callServer('pause', people.keys.mine);
    });
    return 1;
  },
  pleave() {
    if (!people.confirmDelete) {
      people.confirmDelete = 1;
      setTimeout(() => {
        if (people.confirmDelete) {
          people.confirmDelete = 0;
          if (!isTyping()) refresh();
        }
      }, 6000);
      return;
    }
    people.confirmDelete = 0;
    runPeople(async () => {
      await callServer('leave', people.keys.mine);
      delete people.keys.mine;
      people.mine = null;
      savePeople();
      people.list = (await callServer('list')).people;
    });
    return 1;
  },
  pans(d) {
    runPeople(async () => {
      people.mine = await callServer('answer', {
        ...people.keys.mine,
        note: d.id,
        say: d.s,
        reply: document.getElementById('r-' + d.id)?.value ?? '',
      });
    });
    return 1;
  },
  pundo(d) {
    const x = people.keys.sent.find(y => y.id === d.id);
    runPeople(async () => {
      try {
        await callServer('undo', x);
      } catch (e) {
        if (e !== 'gone') throw e;
      }
      people.keys.sent = people.keys.sent.filter(y => y !== x);
      savePeople();
    });
    return 1;
  },
  pbad(d) {
    people.reporting = people.reporting === d.id ? '' : d.id;
  },
  pbadgo(d) {
    const x = people.keys.sent.find(y => y.id === d.id);
    const why = document.getElementById('p-why').value;
    runPeople(async () => {
      await callServer('report', { ...x, why });
      people.reporting = '';
      people.message = t('ps_badok');
      people.list = (await callServer('list')).people;
    });
    return 1;
  },
  prev(d) {
    runPeople(async () => {
      people.review = await callServer('review/set', { id: d.id, to: d.s });
      people.list = (await callServer('list')).people;
    });
    return 1;
  },
  pclear(d) {
    runPeople(async () => {
      people.review = await callServer('review/cleared', { id: d.id });
    });
    return 1;
  },
};

document.addEventListener('input', e => {
  const a = document.getElementById('p-al');
  if (e.target.id === 'p-contact' && a) a.hidden = !/\d{3}/.test(e.target.value) || e.target.value.includes('@');
});

document.addEventListener(
  'toggle',
  e => {
    if (e.target.classList?.contains('rev') && e.target.isConnected) people.reviewOpen = e.target.open;
    if (e.target.dataset?.acc === 'mine' && e.target.isConnected) people.moreOpen = e.target.open;
  },
  true,
);

document.addEventListener('input', e => {
  if (e.target.id === 'p-q') {
    people.search = e.target.value;
    document.getElementById('p-list').innerHTML = helperList();
  }
});

document.addEventListener('submit', async e => {
  const f = e.target;
  if (!f.matches?.('.pform')) return;
  e.preventDefault();
  if (people.busy) return;
  people.busy = true;
  const b = f.querySelector('button.btn');
  const box = document.getElementById('p-err');
  const d = new FormData(f);
  const x = Object.fromEntries(d);
  b.disabled = true;
  box.hidden = true;
  x.adult = d.has('adult');
  x.lang = app.saved.lang === 'es' ? 'es' : 'en';
  if (f.dataset.f !== 'boss' && isEmail(x.contact?.trim())) x.alert = x.contact.trim();
  try {
    if (f.dataset.f === 'boss') {
      people.review = await callServer('review/mail', x);
      people.message = false;
      people.busy = false;
      refresh();
      return;
    }
    if (f.dataset.f === 'tell') {
      await callServer('tell', x);
      people.busy = false;
      f.classList.remove('pform');
      f.innerHTML = /* HTML */ `<h2 tabindex="-1" id="steph">${esc(t('tl_ok'))}</h2>
        <div class="row"><a class="btn" href="#home">${esc(t('n_jobs'))}</a></div>`;
      scrollTo(0, 0);
      document.getElementById('steph').focus();
      return;
    }
    if (f.dataset.f === 'join') {
      people.keys.mine = await callServer('join', { ...x, offers: d.getAll('offers') });
      savePeople();
      people.mine = await callServer('mine', people.keys.mine).catch(() => null);
      people.message = t('pj_ok');
      if (people.keys.boss) people.review = await callServer('review/queue').catch(() => people.review);
    } else if (f.dataset.f === 'edit') {
      people.mine = await callServer('edit', { ...x, ...people.keys.mine, offers: d.getAll('offers') });
      people.message = t('pe_ok');
      people.list = (await callServer('list')).people;
    } else {
      const p = people.list.find(y => y.id === f.dataset.to);
      const r = await callServer('send', { ...x, to: p.id });
      people.keys.sent = [{ ...r, name: p.name, emp: p.emp, job: x.job }, ...(people.keys.sent ?? [])].slice(0, 20);
      people.sent[r.id] = { status: 'sent' };
      savePeople();
      people.message = t('pa_ok2');
      people.sent[r.id] = { status: 'sent', alert: people.emailOn ? x.alert : '' };
    }
    people.busy = false;
    f.classList.remove('pform');
    location.hash = 'people';
  } catch (no) {
    people.busy = false;
    b.disabled = false;
    box.textContent = errorText(no);
    box.hidden = false;
    const at = {
      name: 'name',
      emp: 'emp',
      role: 'role',
      contact: 'contact',
      alert: 'alert',
      short: 'body',
      few: 'body',
      adult: 'adult',
      offers: 'chat',
    }[no];
    ((at && document.getElementById('p-' + at)) || box).scrollIntoView({ block: 'center' });
    if (at) document.getElementById('p-' + at)?.focus({ preventScroll: true });
  }
});
