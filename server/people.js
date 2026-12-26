// "Neighbors who'll help": people who offered to talk with someone applying where they work.
// The rest of the site keeps everything on the visitor's own device. This part can't, so it keeps as little as it can:
// a volunteer's listing, and notes that are deleted after 30 days. Nobody sees anyone's phone or email until the volunteer says yes.
import { mailOn, send } from './mail.js';
import { readSettings } from './tables.js';
const DAY = 864e5;
const KEEP = 30 * DAY;
const OFFERS = ['chat', 'refer', 'like'];
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
export const hash = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const random = n => hex(crypto.getRandomValues(new Uint8Array(n)));
const same = (a, b) => {
  if (a?.length !== b?.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return !r;
};
const say = (o, status = 200) =>
  new Response(JSON.stringify(o), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-robots-tag': 'noindex' },
  });
class No extends Error {
  constructor(why, status = 400) {
    super(why);
    this.status = status;
  }
}
const line = (s, max) =>
  String(s ?? '')
    .normalize('NFC')
    .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
const text = (s, max) =>
  String(s ?? '')
    .normalize('NFC')
    .replace(/\r/g, '')
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, max);
// Words that show up in job scams, links, and numbers nobody should send. Returns what's wrong, or nothing.
export function wrong(s) {
  if (
    /https?:|www\.|\b[a-z0-9-]+\.(com|net|org|io|co|me|ly|info|xyz|top|site|online|link)\b(?!@)/i.test(
      s.replace(/\S+@\S+/g, ''),
    )
  )
    return 'link';
  if (
    /whats ?app|telegram|\bsignal app\b|crypto|bitcoin|gift ?card|cash ?app|\bzelle\b|\bvenmo\b|western union|money order|wire (?:me|the|transfer)|(?:training|application|processing|background check|registration|placement|referral) fee|(?:pay|send|give) (?:me|us) \$?\d|tarjeta de regalo|cuota de (?:inscripci|registro)/i.test(
      s,
    )
  )
    return 'scam';
  if (/\b\d{3}-\d{2}-\d{4}\b|\b(?:\d[ -]?){13,16}\b/.test(s)) return 'number';
}
const contact = s => {
  const x = line(s, 120);
  const d = x.replace(/\D/g, '');
  if (/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(x) || (/^[\d\s().+-]+$/.test(x) && d.length >= 10 && d.length <= 15))
    return x;
  throw new No('contact');
};
const need = (s, why) => {
  if (!s) throw new No(why);
  return s;
};
const safe = (...all) => {
  for (const s of all) {
    const w = wrong(s);
    if (w) throw new No(w);
  }
};

async function owner(db, table, x) {
  const id = String(x?.id ?? '');
  const key = String(x?.key ?? '');
  if (!/^[a-f0-9]{16}$/.test(id) || !/^[a-f0-9]{32}$/.test(key)) throw new No('gone', 404);
  const r = await db.prepare(`SELECT * FROM ${table} WHERE id = ?1`).bind(id).first();
  if (!r) throw new No('gone', 404);
  const k = await hash(key);
  if (same(r.key, k)) return r;
  // A link from one of our emails works like the person's own key until it runs out.
  const l = await db.prepare('SELECT ref FROM links WHERE hash = ?1 AND until > ?2').bind(k, Date.now()).first();
  if (l?.ref !== `${table}:${id}`) throw new No('gone', 404);
  return r;
}
async function link(db, table, id, word) {
  const key = random(16);
  await db
    .prepare('INSERT INTO links (hash, ref, until) VALUES (?1, ?2, ?3)')
    .bind(await hash(key), `${table}:${id}`, Date.now() + (table === 'helpers' ? 90 : 30) * DAY)
    .run();
  return `#${word}-${id}${key}`;
}
const alertTo = s => {
  const x = line(s, 120);
  if (!x) return '';
  if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(x)) throw new No('alert');
  return x.toLowerCase();
};
const tongue = x => (x === 'es' ? 'es' : 'en');
// Nobody gets anything but one "please confirm" until they've tapped the link in it, and one address gets at most two of those a day.
async function askFirst(db, env, salt, table, id, to, lang, req) {
  if (!mailOn(env) || !to) return;
  const d = Math.floor(Date.now() / DAY);
  if (
    (await count(db, `${salt}|confirms|${d}|${net(req)}`, 2)) > 10 ||
    (await count(db, `${salt}|confirm|${to}|${d}`, 2)) > 2
  )
    return;
  await send(
    env,
    db,
    to,
    'confirm',
    lang,
    await link(db, table, id, table === 'helpers' ? 'okmine' : table === 'notes' ? 'oknote' : 'okboss'),
  );
}
// The reviewer hears about new things at most six times a day. The link opens the review page on any device for 30 days.
async function tellBoss(db, env, set) {
  if (
    set.bossmail &&
    set.bossok === 'yes' &&
    (await count(db, `${set.salt}|boss|${Math.floor(Date.now() / DAY)}`, 2)) <= 6
  )
    await send(env, db, set.bossmail, 'review', set.bosslang, await link(db, 'review', '0'.repeat(16), 'look'));
}
async function limit(db, req, salt, what, max) {
  if ((await count(db, `${salt}|${what}|${Math.floor(Date.now() / DAY)}|${net(req)}`, 2)) > max)
    throw new No('limit', 429);
}
// One home or phone can hold billions of the newer, longer addresses, so those are counted by their first half.
export const net = req => {
  const ip = req.headers.get('cf-connecting-ip') ?? '';
  if (!ip.includes(':')) return ip;
  const [a, b = ''] = ip.toLowerCase().split('::');
  const l = a.split(':').filter(Boolean);
  const t = b.split(':').filter(Boolean);
  return [...l, ...Array(Math.max(0, 8 - l.length - t.length)).fill('0'), ...t]
    .slice(0, 4)
    .map(x => x.replace(/^0+(?=.)/, ''))
    .join(':');
};
// Counts something for a few days. What it counts is scrambled first, so no address or phone number is kept.
async function count(db, what, days) {
  return (
    await db
      .prepare('INSERT INTO limits (k, n, until) VALUES (?1, 1, ?2) ON CONFLICT(k) DO UPDATE SET n = n + 1 RETURNING n')
      .bind(await hash(what), Date.now() + days * DAY)
      .first()
  ).n;
}
const week = (db, id) =>
  db
    .prepare('SELECT COUNT(*) AS n FROM notes WHERE helper = ?1 AND made > ?2')
    .bind(id, Date.now() - 7 * DAY)
    .first()
    .then(r => r.n);
const open = r => ({
  id: r.id,
  name: r.name,
  emp: r.emp,
  role: r.role,
  langs: r.langs,
  offers: r.offers.split(','),
  about: r.about,
});
export async function tidy(db) {
  const now = Date.now();
  await db.batch([
    db.prepare('DELETE FROM notes WHERE made < ?1').bind(now - KEEP),
    db.prepare('DELETE FROM limits WHERE until < ?1').bind(now),
    db.prepare('DELETE FROM links WHERE until < ?1').bind(now),
    db.prepare("DELETE FROM helpers WHERE status = 'pending' AND made < ?1").bind(now - KEEP),
  ]);
}

// A volunteer's own private link is enough for their own listing, on any device.
const OWN = new Set([
  'tell',
  'mine',
  'answer',
  'edit',
  'pause',
  'leave',
  'check',
  'undo',
  'report',
  'confirm',
  'quiet',
]);
const DO = {
  async list(db) {
    const { results } = await db
      .prepare(
        "SELECT h.*, (SELECT COUNT(*) FROM notes n WHERE n.helper = h.id AND n.made > ?1) AS used FROM helpers h WHERE status = 'ok' ORDER BY emp, made LIMIT 1000",
      )
      .bind(Date.now() - 7 * DAY)
      .all();
    return { people: results.map(r => ({ ...open(r), full: r.used >= r.weekly })) };
  },
  async join(db, x, req, set, env, later) {
    if (x.trap) return { id: random(8), key: random(16) };
    const name = need(line(x.name, 30), 'name');
    const emp = need(line(x.emp, 80), 'emp');
    const role = need(line(x.role, 60), 'role');
    const langs = line(x.langs, 60) || 'English';
    const about = line(x.about, 200);
    const offers = OFFERS.filter(o => Array.isArray(x.offers) && x.offers.includes(o));
    const weekly = Math.min(10, Math.max(1, Math.round(+x.weekly) || 3));
    if (!offers.length) throw new No('offers');
    const to = contact(x.contact);
    const alert = alertTo(x.alert);
    const lang = tongue(x.lang);
    if (x.adult !== true) throw new No('adult');
    safe(name, emp, role, langs, about);
    await limit(db, req, set.salt, 'join', 10);
    const id = random(8);
    const key = random(16);
    await db
      .prepare(
        "INSERT INTO helpers (id, key, status, name, emp, role, langs, offers, about, contact, weekly, made, alert, lang) VALUES (?1, ?2, 'pending', ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)",
      )
      .bind(id, await hash(key), name, emp, role, langs, offers.join(','), about, to, weekly, Date.now(), alert, lang)
      .run();
    later(askFirst(db, env, set.salt, 'helpers', id, alert, lang, req));
    later(tellBoss(db, env, set));
    return { id, key };
  },
  async mine(db, x) {
    const r = await owner(db, 'helpers', x);
    const { results } = await db
      .prepare(
        "SELECT * FROM notes WHERE helper = ?1 AND made > ?2 AND status != 'hidden' ORDER BY made DESC LIMIT 100",
      )
      .bind(r.id, Date.now() - KEEP)
      .all();
    return {
      me: { ...open(r), status: r.status, contact: r.contact, weekly: r.weekly, alert: r.alert, alertOk: !!r.alert_ok },
      notes: results.map(n => ({
        id: n.id,
        name: n.name,
        job: n.job,
        kind: n.kind,
        body: n.body,
        status: n.status,
        made: n.made,
        contact: n.status === 'yes' ? n.contact : '',
      })),
    };
  },
  async answer(db, x, req, set, env, later) {
    const r = await owner(db, 'helpers', x);
    const n = await db
      .prepare('SELECT * FROM notes WHERE id = ?1 AND helper = ?2')
      .bind(String(x.note ?? ''), r.id)
      .first();
    if (!n) throw new No('gone', 404);
    if (x.say === 'report') {
      await db.prepare("UPDATE notes SET status = 'hidden', report = 'by helper' WHERE id = ?1").bind(n.id).run();
      return DO.mine(db, x);
    }
    if (!['yes', 'no'].includes(x.say) || n.status !== 'sent') throw new No('gone', 409);
    const reply = text(x.reply, 600);
    safe(reply);
    if (x.say === 'yes' && !r.contact) throw new No('contact');
    await db
      .prepare("UPDATE notes SET status = ?1, reply = ?2, answered = ?3 WHERE id = ?4 AND status = 'sent'")
      .bind(x.say, reply, Date.now(), n.id)
      .run();
    if (n.alert && n.alert_ok)
      later(link(db, 'notes', n.id, 'note').then(l => send(env, db, n.alert, 'answer', n.lang, l)));
    return DO.mine(db, x);
  },
  // The parts someone can change without a new review. A new name, employer or job means a new listing.
  async edit(db, x, req, set, env, later) {
    const r = await owner(db, 'helpers', x);
    const langs = line(x.langs, 60) || 'English';
    const offers = OFFERS.filter(o => Array.isArray(x.offers) && x.offers.includes(o));
    const weekly = Math.min(10, Math.max(1, Math.round(+x.weekly) || 3));
    if (!offers.length) throw new No('offers');
    const to = contact(x.contact);
    const alert = x.alert === undefined ? r.alert : alertTo(x.alert);
    const fresh = alert !== r.alert;
    safe(langs);
    await db
      .prepare(
        'UPDATE helpers SET langs = ?1, offers = ?2, contact = ?3, weekly = ?4, alert = ?5, alert_ok = ?6, lang = ?7 WHERE id = ?8',
      )
      .bind(langs, offers.join(','), to, weekly, alert, fresh ? 0 : r.alert_ok, tongue(x.lang), r.id)
      .run();
    if (alert && (fresh || !r.alert_ok))
      later(askFirst(db, env, set.salt, 'helpers', r.id, alert, tongue(x.lang), req));
    return DO.mine(db, x);
  },
  // The link in a "please confirm" email.
  async confirm(db, x) {
    const t = x.what === 'notes' ? 'notes' : 'helpers';
    const r = await owner(db, t, x);
    if (!r.alert) throw new No('gone', 404);
    await db.prepare(`UPDATE ${t} SET alert_ok = 1 WHERE id = ?1`).bind(r.id).run();
    return { ok: 1 };
  },
  async quiet(db, x) {
    const n = await owner(db, 'notes', x);
    await db.prepare("UPDATE notes SET alert = '', alert_ok = 0 WHERE id = ?1").bind(n.id).run();
    return { ok: 1 };
  },
  async pause(db, x) {
    const r = await owner(db, 'helpers', x);
    if (['ok', 'paused'].includes(r.status))
      await db
        .prepare('UPDATE helpers SET status = ?1 WHERE id = ?2')
        .bind(r.status === 'ok' ? 'paused' : 'ok', r.id)
        .run();
    return DO.mine(db, x);
  },
  async leave(db, x) {
    const r = await owner(db, 'helpers', x);
    await db.batch([
      db
        .prepare("DELETE FROM links WHERE ref = ?1 OR ref IN (SELECT 'notes:' || id FROM notes WHERE helper = ?2)")
        .bind('helpers:' + r.id, r.id),
      db.prepare('DELETE FROM notes WHERE helper = ?1').bind(r.id),
      db.prepare('DELETE FROM helpers WHERE id = ?1').bind(r.id),
    ]);
    return { ok: 1 };
  },
  async send(db, x, req, set, env, later) {
    if (x.trap) return { id: random(8), key: random(16) };
    const to = await db
      .prepare("SELECT * FROM helpers WHERE id = ?1 AND status = 'ok'")
      .bind(String(x.to ?? ''))
      .first();
    if (!to) throw new No('gone', 404);
    const name = need(line(x.name, 60), 'name');
    const job = line(x.job, 140);
    const body = text(x.body, 900);
    const kind = to.offers.split(',').includes(x.kind) ? x.kind : to.offers.split(',')[0];
    if (body.length < 40) throw new No('short');
    const from = contact(x.contact);
    const alert = alertTo(x.alert);
    const lang = tongue(x.lang);
    if (x.adult !== true) throw new No('adult');
    safe(name, job, body);
    if ((await week(db, to.id)) >= to.weekly) throw new No('full', 409);
    await limit(db, req, set.salt, 'send', 30);
    // Libraries and workforce centers share one connection, so the tighter limits go by the phone or email someone gives.
    const who = from.includes('@') ? from.toLowerCase() : from.replace(/\D/g, '').slice(-10);
    const wk = Math.floor(Date.now() / (7 * DAY));
    if ((await count(db, `${set.salt}|again|${to.id}|${who}|${wk}`, 8)) > 1) throw new No('again', 409);
    if ((await count(db, `${set.salt}|from|${who}|${Math.floor(Date.now() / DAY)}`, 2)) > 5) throw new No('limit', 429);
    const id = random(8);
    const key = random(16);
    await db
      .prepare(
        "INSERT INTO notes (id, key, helper, status, name, job, kind, body, contact, made, alert, lang) VALUES (?1, ?2, ?3, 'sent', ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)",
      )
      .bind(id, await hash(key), to.id, name, job, kind, body, from, Date.now(), alert, lang)
      .run();
    later(askFirst(db, env, set.salt, 'notes', id, alert, lang, req));
    if (to.alert && to.alert_ok)
      later(link(db, 'helpers', to.id, 'mine').then(l => send(env, db, to.alert, 'note', to.lang, l)));
    return { id, key };
  },
  async check(db, x) {
    const asked = (Array.isArray(x.notes) ? x.notes : []).slice(0, 20);
    const ok = asked.filter(y => /^[a-f0-9]{16}$/.test(y?.id ?? '') && /^[a-f0-9]{32}$/.test(y?.key ?? ''));
    const keys = new Map();
    for (const y of ok) keys.set(y, await hash(y.key));
    const got = ok.length
      ? await db.batch(
          ok.map(y =>
            db
              .prepare(
                "SELECT n.*, h.name AS hname, h.emp AS hemp, h.contact AS hcontact FROM notes n LEFT JOIN helpers h ON h.id = n.helper WHERE n.id = ?1 AND (n.key = ?2 OR EXISTS (SELECT 1 FROM links WHERE hash = ?2 AND until > ?3 AND ref = 'notes:' || n.id))",
              )
              .bind(y.id, keys.get(y), Date.now()),
          ),
        )
      : [];
    return {
      notes: asked.map(y => {
        const n = got[ok.indexOf(y)]?.results?.[0];
        return n
          ? {
              id: n.id,
              status: n.status === 'hidden' ? 'sent' : n.status,
              reply: n.reply,
              contact: n.status === 'yes' ? (n.hcontact ?? '') : '',
              name: n.hname ?? '',
              emp: n.hemp ?? '',
              job: n.job,
              alert: n.alert,
              alertOk: !!n.alert_ok,
            }
          : { id: String(y?.id ?? '').slice(0, 16), status: 'gone' };
      }),
    };
  },
  async undo(db, x) {
    const n = await owner(db, 'notes', x);
    await db.batch([
      db.prepare('DELETE FROM links WHERE ref = ?1').bind('notes:' + n.id),
      db.prepare('DELETE FROM notes WHERE id = ?1').bind(n.id),
    ]);
    return { ok: 1 };
  },
  // "Tell us about a problem": anyone can, and only the reviewer reads it. Kept with the notes, so it's gone after 30 days too.
  async tell(db, x, req, set, env, later) {
    if (x.trap) return { ok: 1 };
    const body = text(x.body, 900);
    const about = line(x.about, 200);
    if (body.length < 10) throw new No('few');
    const back = line(x.contact, 120) && contact(x.contact);
    await limit(db, req, set.salt, 'tell', 10);
    if ((await count(db, `${set.salt}|tells|${Math.floor(Date.now() / DAY)}`, 2)) > 200) throw new No('limit', 429);
    await db
      .prepare(
        "INSERT INTO notes (id, key, helper, status, name, job, kind, body, contact, report, made) VALUES (?1, '', 'site', 'hidden', '', ?2, 'tell', ?3, ?4, 'site', ?5)",
      )
      .bind(random(8), about, body, back, Date.now())
      .run();
    later(tellBoss(db, env, set));
    return { ok: 1 };
  },
  // Only someone who wrote to a volunteer can report them. The listing hides right away, until it's looked at.
  async report(db, x, req, set, env, later) {
    const n = await owner(db, 'notes', x);
    const why = text(x.why, 400);
    await db.batch([
      db.prepare('UPDATE notes SET report = ?1 WHERE id = ?2').bind('by sender: ' + why, n.id),
      db.prepare("UPDATE helpers SET status = 'held' WHERE id = ?1 AND status IN ('ok', 'paused')").bind(n.helper),
    ]);
    later(tellBoss(db, env, set));
    return { ok: 1 };
  },
};
const REVIEW = {
  async queue(db, x, req, set) {
    const { results: h } = await db.prepare('SELECT * FROM helpers ORDER BY made DESC LIMIT 500').all();
    const { results: n } = await db
      .prepare(
        "SELECT id, helper, name, job, body, reply, report, made, CASE WHEN helper = 'site' THEN contact ELSE '' END AS back FROM notes WHERE report != '' ORDER BY made DESC LIMIT 100",
      )
      .all();
    return {
      all: h.map(r => ({ ...open(r), status: r.status, contact: r.contact, made: r.made })),
      reports: n,
      mail: set?.bossmail ?? '',
      mailOk: set?.bossok === 'yes',
      mailBad: set?.maillast && !/ ok$/.test(set.maillast) ? set.maillast : '',
    };
  },
  async set(db, x, req, set, env, later) {
    const id = String(x.id ?? '');
    if (x.to === 'remove')
      await db.batch([
        db.prepare('DELETE FROM notes WHERE helper = ?1').bind(id),
        db.prepare('DELETE FROM helpers WHERE id = ?1').bind(id),
        db.prepare('DELETE FROM links WHERE ref = ?1').bind('helpers:' + id),
      ]);
    else if (['ok', 'held'].includes(x.to)) {
      const was = await db.prepare('SELECT * FROM helpers WHERE id = ?1').bind(id).first();
      await db.prepare('UPDATE helpers SET status = ?1 WHERE id = ?2').bind(x.to, id).run();
      if (x.to === 'ok' && was?.status === 'pending' && was.alert && was.alert_ok)
        later(link(db, 'helpers', id, 'mine').then(l => send(env, db, was.alert, 'live', was.lang, l)));
    } else throw new No('gone');
    return REVIEW.queue(db, x, req, set);
  },
  async mail(db, x, req, set, env, later) {
    const to = alertTo(x.alert);
    const lang = tongue(x.lang);
    const put = (k, v) => db.prepare('INSERT OR REPLACE INTO settings VALUES (?1, ?2)').bind(k, v);
    await db.batch([
      put('bossmail', to),
      put('bosslang', lang),
      put('bossok', to && to === set.bossmail ? (set.bossok ?? '') : ''),
    ]);
    if (to && !(to === set.bossmail && set.bossok === 'yes'))
      later(askFirst(db, env, set.salt, 'boss', '0'.repeat(16), to, lang, req));
    return REVIEW.queue(db, x, req, { ...set, bossmail: to, bossok: to === set.bossmail ? set.bossok : '' });
  },
  async mailok(db, x, req, set) {
    const l = await db
      .prepare("SELECT ref FROM links WHERE hash = ?1 AND until > ?2 AND ref LIKE 'boss:%'")
      .bind(await hash(String(x.key ?? '')), Date.now())
      .first();
    if (!l || !set.bossmail) throw new No('gone', 404);
    await db.prepare("INSERT OR REPLACE INTO settings VALUES ('bossok', 'yes')").run();
    return REVIEW.queue(db, x, req, { ...set, bossok: 'yes' });
  },
  async cleared(db, x, req, set) {
    await db
      .prepare("DELETE FROM notes WHERE id = ?1 AND report != ''")
      .bind(String(x.id ?? ''))
      .run();
    return REVIEW.queue(db, x, req, set);
  },
};
export async function people(req, env, ctx) {
  const later = p => {
    p = p.catch(e => console.error(e));
    ctx?.waitUntil?.(p);
  };
  const what = new URL(req.url).pathname.split('/api/')[1] ?? '';
  const db = env.PEOPLE;
  try {
    if (req.method !== 'POST' || !/^application\/json/.test(req.headers.get('content-type') ?? ''))
      throw new No('gone', 405);
    const from = req.headers.get('origin');
    if (from && new URL(from).host !== new URL(req.url).host) throw new No('gone', 403);
    if (+req.headers.get('content-length') > 12000) throw new No('long', 413);
    const raw = await req.text();
    if (raw.length > 12000) throw new No('long', 413);
    let x;
    try {
      x = JSON.parse(raw);
    } catch {
      throw new No('gone');
    }
    if (!x || typeof x !== 'object') throw new No('gone');
    const set = await readSettings(db);
    // The reviewer's key is a secret on the Worker. Without a reviewer nobody can approve volunteers, so People stays closed.
    if (env.REVIEW_KEY) set.review = await hash(env.REVIEW_KEY.trim());
    set.open ??= env.REVIEW_KEY ? 'yes' : 'no';
    const pass = String(req.headers.get('x-pass') ?? '');
    const code = await hash(pass);
    const boss =
      same(code, set.review) ||
      (what.startsWith('review/') &&
        /^[a-f0-9]{32}$/.test(pass) &&
        !!(await db
          .prepare("SELECT 1 AS y FROM links WHERE hash = ?1 AND until > ?2 AND ref LIKE 'review:%'")
          .bind(code, Date.now())
          .first()));
    if (!boss && !OWN.has(what) && set.open !== 'yes' && !same(code, set.preview)) throw new No('pass', 403);
    const act = Object.hasOwn(DO, what)
      ? DO[what]
      : boss && what.startsWith('review/') && Object.hasOwn(REVIEW, what.slice(7))
        ? REVIEW[what.slice(7)]
        : null;
    if (!act) throw new No('gone', 404);
    return say({ ...(await act(db, x, req, set, env, later)), mails: mailOn(env) });
  } catch (e) {
    if (e instanceof No) return say({ no: e.message }, e.status);
    console.error(e);
    return say({ no: 'down' }, 503);
  }
}
