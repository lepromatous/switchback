import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('Search and saved jobs work without an assistant in either language', async t => {
  const elements = {};
  const getElementById = id => elements[id] ??= {
    classList: { toggle() {} }, setAttribute() {}, querySelector() { return null; },
  };
  globalThis.document = { getElementById, documentElement: {} };
  globalThis.location = { hash: '#home' };
  t.after(() => { delete globalThis.document; delete globalThis.location; });
  const oldStore = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const data = new Map();
  let full = false;
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem: key => data.get(key) ?? null,
    setItem(key, value) {
      if (full) throw new Error('Storage full');
      data.set(key, value);
    },
  } });
  t.after(() => {
    if (oldStore) Object.defineProperty(globalThis, 'localStorage', oldStore);
    else delete globalThis.localStorage;
  });
  const { app, save } = await import('../public/state.js');
  const { addToList, markStep } = await import('../public/cards.js');
  const { show } = await import('../public/router.js');
  const job = JSON.parse(readFileSync(new URL('fixtures/jobs.json', import.meta.url)))[0];
  app.jobs = [job];
  const view = hash => {
    location.hash = '#' + hash;
    show();
    return elements.main.innerHTML;
  };
  for (const lang of ['en', 'es']) {
    app.saved.lang = lang;
    app.saved.jobs = {};
    app.saved.step = 'go'; // An earlier visit left the person halfway through the optional assistant.
    const home = view('home');
    assert.match(elements.h1.textContent, lang === 'en' ? /Find work near you/ : /Encuentre trabajo/);
    assert.match(elements.trust.textContent, lang === 'en' ? /No account/ : /sin cuenta/);
    assert.match(elements.nav.innerHTML, /href="#applying"/);
    assert.doesNotMatch(home + view('apply'), /\b(AI|IA)\b|data-a="upload"|id="packet"/);
    assert.match(elements.fitlink.innerHTML, lang === 'en' ? /fit my resume/ : /mi currículum/);
    const emptyList = view('apply');
    assert.match(emptyList, /id="restore"/);
    const warning = lang === 'en' ? /incognito.*site’s data/ : /incógnito.*datos del sitio/;
    assert.match(emptyList.split('<details')[0], warning);
    view('home');
    addToList(job.id);
    full = true;
    save();
    assert.equal(elements['save-warning'].hidden, false);
    assert.match(elements['save-warning'].innerHTML, /data-a="backup"/);
    assert.match(elements.bar.innerHTML, lang === 'en' ? /Only in this tab/ : /Solo en esta pestaña/);
    full = false;
    save();
    assert.equal(elements['save-warning'].hidden, true);
    const fresh = await import(`../public/state.js?reopen=${lang}`);
    assert.equal(fresh.app.saved.jobs[job.id].pick, 1);
    const list = view('apply');
    assert.ok(list.includes(job.url.replaceAll('&', '&amp;')));
    assert.match(list.split('<details')[0], warning);
    assert.match(list, /data-acc="saving"/);
    assert.match(list, /id="restore"/);
    assert.match(list, /data-s="applied"/);
    assert.doesNotMatch(list, /data-a="to"|id="packet"|data-a="upload"/);
    const help = view('applying');
    assert.match(help, /href="#history"/);
    assert.match(help, /<details[^>]*data-acc="assistant"[^>]*>[^]*href="#assistant"/);
    assert.doesNotMatch(help, /<details[^>]+open/);
    assert.match(view('assistant'), /id="packet"/);
    assert.equal(app.saved.step, 'go');
    markStep(job.id, 'applied');
    assert.doesNotMatch(view('apply'), /data-s="applied"/);
    assert.ok(app.saved.jobs[job.id].applied);
  }
});
