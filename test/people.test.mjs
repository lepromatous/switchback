import test from 'node:test';
import a from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { hash, net, people, tidy, wrong } from '../server/people.js';
import { TABLES } from '../server/tables.js';
// A stand-in for Cloudflare's database with the same few calls.
function fake(empty = false) {
  const q = new DatabaseSync(':memory:');
  if (!empty) for (const sql of TABLES) q.exec(sql);
  const st = (s, v = []) => ({
    bind: (...x) => st(s, x),
    first: async () => q.prepare(s).get(...v) ?? null,
    all: async () => ({ results: q.prepare(s).all(...v) }),
    run: async () => q.prepare(s).run(...v),
  });
  return {
    prepare: s => st(s),
    batch: async l => {
      const o = [];
      for (const x of l) o.push(await x.all());
      return o;
    },
    q,
  };
}
async function start() {
  const db = fake();
  for (const [k, v] of [
    ['preview', await hash('p')],
    ['review', await hash('r')],
    ['salt', 's'],
  ])
    db.q.prepare('INSERT INTO settings VALUES (?, ?)').run(k, v);
  const go = async (what, x = {}, pass = 'p', ip = '1', more = {}) => {
    const r = await people(
      new Request('https://x.test/jobs/api/' + what, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-pass': pass, 'cf-connecting-ip': ip, ...more },
        body: JSON.stringify(x),
      }),
      { PEOPLE: db },
    );
    return { s: r.status, ...(await r.json()) };
  };
  return { db, go };
}
const H = {
  name: 'Rosa',
  emp: 'Denver Health',
  role: 'Custodian',
  langs: 'Spanish, English',
  offers: ['chat', 'refer'],
  about: 'Ten years here',
  contact: 'rosa@example.com',
  weekly: 2,
  adult: true,
};
const N = {
  name: 'Maria',
  job: 'Custodian I',
  kind: 'chat',
  body: 'Hi Rosa, I’m applying for the custodian job. Could I ask you two questions?',
  contact: '303-555-0100',
  adult: true,
};
test('a listing waits for approval, and contact details show only after a yes', async () => {
  const { go } = await start();
  const me = await go('join', H);
  a.equal(me.s, 200);
  a.deepEqual((await go('list')).people, []);
  a.equal((await go('send', { ...N, to: me.id })).no, 'gone');
  a.equal((await go('review/set', { id: me.id, to: 'ok' })).s, 404, 'the preview code can’t approve');
  await go('review/set', { id: me.id, to: 'ok' }, 'r');
  const l = (await go('list')).people;
  a.equal(l.length, 1);
  a.ok(!JSON.stringify(l).includes('rosa@'));
  const n = await go('send', { ...N, to: me.id });
  a.equal(n.s, 200);
  let m = await go('mine', me);
  a.equal(m.notes[0].contact, '');
  a.ok(!JSON.stringify(m.notes).includes('555-0100'));
  a.equal((await go('check', { notes: [n] })).notes[0].contact, '');
  m = await go('answer', { ...me, note: m.notes[0].id, say: 'yes', reply: 'Happy to. Call after 5.' });
  a.equal(m.notes[0].contact, '303-555-0100');
  const c = (await go('check', { notes: [n, { id: '0'.repeat(16), key: '0'.repeat(32) }] })).notes;
  a.equal(c[0].contact, 'rosa@example.com');
  a.equal(c[1].status, 'gone');
  a.equal((await go('answer', { ...me, note: n.id, say: 'no' })).s, 409, 'an answer can’t be changed');
});
test('a no shares nothing, and private keys are needed for everything', async () => {
  const { go } = await start();
  const me = await go('join', H);
  await go('review/set', { id: me.id, to: 'ok' }, 'r');
  const n = await go('send', { ...N, to: me.id });
  await go('answer', { ...me, note: n.id, say: 'no' });
  const c = (await go('check', { notes: [n] })).notes[0];
  a.equal(c.status, 'no');
  a.equal(c.contact, '');
  a.equal((await go('mine', me)).notes[0].contact, '');
  for (const w of ['mine', 'pause', 'leave', 'answer'])
    a.equal((await go(w, { id: me.id, key: 'f'.repeat(32) })).s, 404);
  a.equal((await go('undo', { id: n.id, key: me.key })).s, 404);
  a.equal((await go('list', {}, 'wrong')).s, 403);
  a.equal((await go('review/queue')).s, 404);
  a.equal((await go('list', {}, 'p', '1', { origin: 'https://evil.test' })).s, 403);
  a.equal((await go('constructor')).s, 404);
});
test('limits, reports, pausing and leaving', async () => {
  const { go, db } = await start();
  const me = await go('join', H);
  await go('review/set', { id: me.id, to: 'ok' }, 'r');
  const n = await go('send', { ...N, to: me.id });
  a.equal(
    (await go('send', { ...N, contact: '(303) 555-0100', to: me.id }, 'p', '7')).no,
    'again',
    'one note a week to the same volunteer',
  );
  await go('send', { ...N, contact: 'b@x.org', to: me.id });
  a.equal((await go('send', { ...N, contact: 'c@x.org', to: me.id })).no, 'full');
  a.equal((await go('list')).people[0].full, true);
  a.equal((await go('pause', me)).me.status, 'paused');
  a.deepEqual((await go('list')).people, []);
  a.equal((await go('pause', me)).me.status, 'ok');
  await go('report', { ...n, why: 'Asked for money' });
  a.deepEqual((await go('list')).people, []);
  a.equal((await go('pause', me)).me.status, 'held', 'a held listing can’t bring itself back');
  const q = await go('review/queue', {}, 'r');
  a.match(q.reports[0].report, /Asked for money/);
  a.equal(q.all[0].status, 'held');
  await go('leave', me);
  a.equal(db.q.prepare('SELECT (SELECT COUNT(*) FROM helpers) + (SELECT COUNT(*) FROM notes) AS n').get().n, 0);
  for (let i = 0; i < 10; i++) await go('join', H, 'p', '9');
  a.equal((await go('join', H, 'p', '9')).no, 'limit');
});
test('a held note and old ones go away', async () => {
  const { go, db } = await start();
  const me = await go('join', H);
  await go('review/set', { id: me.id, to: 'ok' }, 'r');
  const n = await go('send', { ...N, to: me.id });
  await go('answer', { ...me, note: n.id, say: 'report' });
  a.equal((await go('mine', me)).notes.length, 0);
  a.equal((await go('check', { notes: [n] })).notes[0].status, 'sent', 'the sender isn’t told');
  db.q.prepare('UPDATE notes SET made = 5').run();
  await tidy(db);
  a.equal((await go('check', { notes: [n] })).notes[0].status, 'gone');
});
test('missing answers, scams, links and private numbers are turned away', async () => {
  const { go } = await start();
  for (const [x, w] of [
    [{ adult: false }, 'adult'],
    [{ name: ' ' }, 'name'],
    [{ contact: 'call me' }, 'contact'],
    [{ offers: [] }, 'offers'],
    [{ about: 'Pay the training fee first' }, 'scam'],
    [{ about: 'see bit.ly/abc' }, 'link'],
  ])
    a.equal((await go('join', { ...H, ...x })).no, w);
  a.equal(wrong('My number is 123-45-6789'), 'number');
  a.equal(wrong('Message me on WhatsApp'), 'scam');
  for (const s of [
    'I’ve cooked for 10 years. Mon.-Fri. works',
    'I can signal traffic and handle cash',
    'Email me at a@b.com',
    'I worked at St. Joseph. I like it.',
    'Call 303-555-0100',
  ])
    a.equal(wrong(s), undefined, s);
});
test('a volunteer can change their own listing, needs a contact before a yes, and needs only their own link', async () => {
  const { go, db } = await start();
  const me = await go('join', H);
  await go('review/set', { id: me.id, to: 'ok' }, 'r');
  db.q.prepare("UPDATE helpers SET contact = ''").run();
  const n = await go('send', { ...N, to: me.id });
  a.equal((await go('answer', { ...me, note: n.id, say: 'yes' }, '')).no, 'contact');
  a.equal((await go('mine', me, '')).notes[0].status, 'sent');
  a.equal((await go('edit', { ...me, contact: 'x', offers: ['chat'] }, '')).no, 'contact');
  const m = await go(
    'edit',
    { ...me, contact: '303-555-0111', offers: ['like'], langs: 'English', weekly: 5, emp: 'Other' },
    '',
  );
  a.equal(m.me.contact, '303-555-0111');
  a.deepEqual(m.me.offers, ['like']);
  a.equal(m.me.weekly, 5);
  a.equal(m.me.emp, 'Denver Health');
  a.equal(m.me.status, 'ok');
  a.equal((await go('edit', { id: me.id, key: 'f'.repeat(32), contact: '303-555-0111', offers: ['chat'] }, '')).s, 404);
  a.equal((await go('list', {}, '')).s, 403);
  a.equal((await go('answer', { ...me, note: n.id, say: 'yes' }, '')).notes[0].contact, '303-555-0100');
});
test('emails: confirmed first, never carry what someone typed, open the right thing, and stop at the daily limit', async () => {
  const { db } = await start();
  const box = [];
  const real = globalThis.fetch;
  globalThis.fetch = async (u, o) => {
    box.push(JSON.parse(o.body));
    return new Response('{}');
  };
  try {
    const waits = [];
    const env = { PEOPLE: db, RESEND_KEY: 'k', MAIL_FROM: 'a@b.c' };
    const go = async (what, x = {}, pass = 'p') => {
      const r = await people(
        new Request('https://x.test/jobs/api/' + what, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-pass': pass, 'cf-connecting-ip': '1' },
          body: JSON.stringify(x),
        }),
        env,
        { waitUntil: p => waits.push(p) },
      );
      await Promise.all(waits);
      return { s: r.status, ...(await r.json()) };
    };
    const at = i => {
      const m = box.at(i).text.match(/#(\w+)-([a-f0-9]{16})([a-f0-9]{32})/);
      return { word: m[1], id: m[2], key: m[3] };
    };
    a.equal((await go('review/mail', { alert: 'tim@x.org' }, 'r')).mailOk, false);
    a.equal(at(-1).word, 'okboss');
    a.equal((await go('review/mailok', { key: at(-1).key }, 'r')).mailOk, true);
    a.equal((await go('review/mailok', { key: 'f'.repeat(32) }, 'r')).s, 404);
    a.equal((await go('join', { ...H, alert: 'nope' })).no, 'alert');
    const me = await go('join', { ...H, contact: '303-555-0111', alert: 'Rosa@x.org' });
    a.equal(me.mails, true);
    const [c] = box.filter(x => x.to[0] === 'rosa@x.org');
    const k = c.text.match(/#okmine-([a-f0-9]{16})([a-f0-9]{32})/);
    a.equal(box.filter(x => x.to[0] === 'tim@x.org').length, 2, 'the reviewer hears about it');
    await go('review/set', { id: me.id, to: 'ok' }, 'r');
    a.equal(box.filter(x => x.to[0] === 'rosa@x.org').length, 1, 'nothing more until confirmed');
    a.equal((await go('confirm', { id: k[1], key: k[2] }, '')).ok, 1);
    const n0 = box.length;
    const n = await go('send', { ...N, to: me.id, alert: 'maria@x.org' });
    const mine = box.slice(n0);
    a.deepEqual(mine.map(x => x.to[0]).sort(), ['maria@x.org', 'rosa@x.org']);
    a.ok(mine.every(x => !/Maria|custodian|555-0100|two questions/i.test(x.text + x.html + x.subject)));
    const toRosa = mine.find(x => x.to[0] === 'rosa@x.org').text.match(/#mine-([a-f0-9]{16})([a-f0-9]{32})/);
    const viaLink = await go('mine', { id: toRosa[1], key: toRosa[2] }, '');
    a.equal(viaLink.notes.length, 1);
    a.equal((await go('undo', { id: n.id, key: toRosa[2] }, '')).s, 404, 'a link opens only its own thing');
    const ok = mine.find(x => x.to[0] === 'maria@x.org').text.match(/#oknote-([a-f0-9]{16})([a-f0-9]{32})/);
    await go('confirm', { id: ok[1], key: ok[2], what: 'notes' }, '');
    await go('answer', { ...me, note: n.id, say: 'yes', reply: 'Call me' }, '');
    a.equal(box.at(-1).to[0], 'maria@x.org');
    a.ok(!/555-0111|Call me/.test(box.at(-1).text));
    a.equal(at(-1).word, 'note');
    const seen = (await go('check', { notes: [{ id: at(-1).id, key: at(-1).key }] }, '')).notes[0];
    a.equal(seen.contact, '303-555-0111');
    a.equal(seen.name, 'Rosa');
    await go('edit', { ...me, contact: '303-555-0111', offers: ['chat'], alert: '' }, '');
    a.equal((await go('mine', me, '')).me.alert, '');
    const q = box.length;
    a.equal((await go('send', { ...N, contact: 'd@x.org', to: me.id })).s, 200);
    a.equal(box.length, q, 'stopped means stopped');
    db.q.prepare("UPDATE limits SET n = 90 WHERE k LIKE 'mail %'").run();
    await go('review/mail', { alert: 'new@x.org' }, 'r');
    a.equal(box.length, q, 'the daily limit holds');
    await go('leave', me, '');
    a.equal(
      db.q.prepare("SELECT COUNT(*) AS n FROM links WHERE ref LIKE 'helpers:%' OR ref LIKE 'notes:%'").get().n,
      0,
    );
  } finally {
    globalThis.fetch = real;
  }
});

const mailer = async f => {
  const { db } = await start();
  const box = [];
  const real = globalThis.fetch;
  const waits = [];
  globalThis.fetch = async (u, o) => {
    box.push(JSON.parse(o.body));
    return new Response('{}');
  };
  const go = async (what, x = {}, pass = '', ip = '1') => {
    const r = await people(
      new Request('https://x.test/jobs/api/' + what, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-pass': pass, 'cf-connecting-ip': ip },
        body: JSON.stringify(x),
      }),
      { PEOPLE: db, RESEND_KEY: 'k', MAIL_FROM: 'a@b.c' },
      { waitUntil: p => waits.push(p) },
    );
    await Promise.all(waits);
    return { s: r.status, ...(await r.json()) };
  };
  try {
    await f({ db, box, go });
  } finally {
    globalThis.fetch = real;
  }
};
const set = (db, k, v) => db.q.prepare('INSERT OR REPLACE INTO settings VALUES (?, ?)').run(k, v);
test('open to everyone: no code needed to read, join or write, and still none for the review page', async () => {
  const { go, db } = await start();
  a.equal((await go('list', {}, '')).no, 'pass');
  set(db, 'open', 'yes');
  a.equal((await go('list', {}, '')).s, 200);
  const me = await go('join', H, '');
  a.equal(me.s, 200);
  a.deepEqual((await go('list', {}, '')).people, []);
  a.equal((await go('review/queue', {}, '')).s, 404);
  a.equal((await go('review/set', { id: me.id, to: 'ok' }, 'f'.repeat(32))).s, 404);
});
test('nobody can use the site to flood inboxes', () =>
  mailer(async ({ db, box, go }) => {
    set(db, 'open', 'yes');
    const me = await go('join', { ...H, alert: 'a0@x.org' });
    for (let i = 1; i < 30; i++)
      await go('edit', { ...me, contact: '303-555-0111', offers: ['chat'], alert: `a${i}@x.org` });
    a.equal(box.length, 10, 'ten confirmations a day from one connection');
    for (let i = 0; i < 9; i++)
      await go(
        'edit',
        { ...me, contact: '303-555-0111', offers: ['chat'], alert: i % 2 ? 'same@x.org' : 'other@x.org' },
        '',
        '2001:db8:1:2::' + i,
      );
    a.equal(box.filter(x => x.to[0] === 'same@x.org').length, 2, 'two a day to one address');
  }));
test('one long address and its neighbors count as one connection', () => {
  const at = ip => net(new Request('https://x.test', { headers: { 'cf-connecting-ip': ip } }));
  a.equal(at('2001:db8:1:2:aaaa::1'), at('2001:0db8:0001:0002:bbbb:1:2:3'));
  a.notEqual(at('2001:db8:1:3::1'), at('2001:db8:1:2::1'));
  a.equal(at('10.0.0.1'), '10.0.0.1');
  a.equal(at('2001:db8::1'), '2001:db8:0:0');
});
test('a library full of people can each write a note, but one person can’t write to everyone', async () => {
  const { go, db } = await start();
  const to = [];
  for (let i = 0; i < 8; i++) {
    const m = await go('join', { ...H, weekly: 10 }, 'p', 'v' + i);
    await go('review/set', { id: m.id, to: 'ok' }, 'r');
    to.push(m.id);
  }
  for (let i = 0; i < 10; i++)
    a.equal((await go('send', { ...N, contact: `p${i}@x.org`, to: to[0] }, 'p', 'library')).s, 200);
  a.equal((await go('list')).people.filter(x => x.full).length, 1);
  for (let i = 1; i < 6; i++)
    a.equal((await go('send', { ...N, contact: 'one@x.org', to: to[i] }, 'p', 'x' + i)).s, 200);
  a.equal((await go('send', { ...N, contact: 'one@x.org', to: to[6] }, 'p', 'x9')).no, 'limit');
  db.q.exec('SELECT 1');
});
test('problem reports reach only the reviewer, by email link too, at most six emails a day', () =>
  mailer(async ({ db, box, go }) => {
    set(db, 'open', 'yes');
    set(db, 'bossmail', 'tim@x.org');
    set(db, 'bossok', 'yes');
    a.equal((await go('tell', { body: 'bad' })).no, 'few');
    a.equal(
      (await go('tell', { body: 'This job closed last week https://x.co', about: 'Custodian, Denver', contact: 'x' }))
        .no,
      'contact',
    );
    for (let i = 0; i < 9; i++)
      a.equal(
        (
          await go('tell', {
            body: 'This job closed last week. See https://x.co',
            about: 'Custodian, Denver',
            contact: i ? '' : 'me@x.org',
          })
        ).ok,
        1,
      );
    a.equal(box.length, 6);
    a.ok(box.every(x => x.to[0] === 'tim@x.org' && !/closed last week|me@x/.test(x.text)));
    a.equal((await go('list')).people.length, 0);
    const key = box[0].text.match(/#look-0{16}([a-f0-9]{32})/)[1];
    const q = await go('review/queue', {}, key);
    a.equal(q.reports.length, 9);
    a.ok(q.reports.some(r => r.back === 'me@x.org' && r.job === 'Custodian, Denver'));
    a.equal((await go('review/cleared', { id: q.reports[0].id }, key)).reports.length, 8);
    a.equal((await go('review/queue', {}, 'f'.repeat(32))).s, 404);
    db.q.prepare('UPDATE links SET until = 1').run();
    a.equal((await go('review/queue', {}, key)).s, 404, 'the link runs out');
  }));
test('twenty sent notes are checked with a handful of database calls', async () => {
  const { go, db } = await start();
  const me = await go('join', { ...H, weekly: 10 });
  await go('review/set', { id: me.id, to: 'ok' }, 'r');
  const n = await go('send', { ...N, to: me.id });
  let calls = 0;
  const p = db.prepare;
  db.prepare = s => {
    calls++;
    return p(s);
  };
  const r = await go('check', {
    notes: Array(20)
      .fill(0)
      .map(() => ({ ...n })),
  });
  a.equal(r.notes.length, 20);
  a.equal(r.notes[19].name, 'Rosa');
  a.ok(calls < 25, String(calls));
  a.equal((await go('check', { notes: [null, 5, { id: 'x' }] })).notes[0].status, 'gone');
});

test('a brand-new database sets itself up, and People opens once there is a reviewer', async () => {
  const db = fake(true);
  const go = async (what, pass = '', env = {}) => {
    const request = new Request('https://x.test/api/' + what, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-pass': pass },
      body: '{}',
    });
    const r = await people(request, { PEOPLE: db, ...env });
    return { s: r.status, ...(await r.json()) };
  };
  a.equal((await go('list')).s, 403, 'closed without a reviewer');
  const key = 'ab'.repeat(16);
  a.deepEqual((await go('list', '', { REVIEW_KEY: key })).people, []);
  a.equal((await go('review/queue', key, { REVIEW_KEY: key })).s, 200);
  a.notEqual((await go('review/queue', 'cd'.repeat(16), { REVIEW_KEY: key })).s, 200);
  a.equal(db.q.prepare("SELECT count(*) AS n FROM settings WHERE key = 'salt'").get().n, 1);
});
