// Short emails that say "come and look", sent through Resend's free plan. Without a RESEND_KEY this whole part stays off.
// The emails never carry a note, a phone number or anything a stranger typed, so nobody can use them to reach people with a message of their own.
import settings from '../public/community/settings.js';

const SITE = settings.address;
const NAME = settings.name;
const MOST = 90; // the free plan stops at 100 a day; this stops first
const T = {
  confirm: {
    s: [`Confirm your email for ${NAME}`, `Confirme su correo para ${NAME}`],
    b: [
      `Tap the button to get an email when there’s something new for you on ${NAME}, the ${settings.city} job site. If you didn’t ask for this, ignore it and you won’t hear from us again.`,
      `Toque el botón para recibir un correo cuando haya algo nuevo para usted en ${NAME}, el sitio de trabajos de ${settings.city}. Si no lo pidió, ignórelo y no volveremos a escribirle.`,
    ],
    a: ['Confirm my email', 'Confirmar mi correo'],
  },
  note: {
    s: [`Someone wrote to you on ${NAME}`, `Alguien le escribió en ${NAME}`],
    b: [
      'A neighbor who’s applying where you work sent you a note. Read it and decide. They won’t see your phone or email unless you say yes.',
      'Un vecino que solicita trabajo donde usted trabaja le mandó un mensaje. Léalo y decida. No verá su teléfono ni correo a menos que usted acepte.',
    ],
    a: ['Read the note', 'Leer el mensaje'],
  },
  answer: {
    s: [`You have an answer on ${NAME}`, `Tiene una respuesta en ${NAME}`],
    b: ['The person you wrote to has answered your note.', 'La persona a quien escribió contestó su mensaje.'],
    a: ['See the answer', 'Ver la respuesta'],
  },
  live: {
    s: [`Your ${NAME} listing is up`, `Su anuncio en ${NAME} está publicado`],
    b: [
      'Thank you for offering to help. People applying where you work can now write to you. We’ll email you when someone does.',
      'Gracias por ofrecer su ayuda. Quienes solicitan trabajo donde usted trabaja ya pueden escribirle. Le avisaremos cuando alguien lo haga.',
    ],
    a: ['See my listing', 'Ver mi anuncio'],
  },
  review: {
    s: [`Something to review on ${NAME}`, `Algo que revisar en ${NAME}`],
    b: [
      'There’s a new listing or a report waiting for you. This link opens the review page, so don’t forward it.',
      'Hay un anuncio nuevo o un reporte esperándolo. Este enlace abre la página de revisión, así que no lo reenvíe.',
    ],
    a: ['Review it', 'Revisarlo'],
  },
};
const STOP = [
  'To stop these emails, open the link above and clear your alert email. Replies to this address aren’t read.',
  'Para dejar de recibir estos correos, abra el enlace y borre su correo de avisos. Nadie lee las respuestas a esta dirección.',
];
const h = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const mailOn = env => !!(env.RESEND_KEY && settings.mailFrom);
export function letter(kind, lang, hash) {
  const i = lang === 'es' ? 1 : 0;
  const x = T[kind];
  const url = SITE + hash;
  const stop = kind === 'confirm' || kind === 'answer' ? '' : STOP[i];
  return {
    subject: x.s[i],
    text: `${x.b[i]}\n\n${x.a[i]}:\n${url}\n${stop && '\n' + stop + '\n'}`,
    html: `<div style="font:17px/1.5 Arial,sans-serif;color:#10203d;max-width:520px;padding:8px"><p>${h(x.b[i])}</p><p style="margin:26px 0"><a href="${h(url)}" style="background:#1449b8;color:#fff;padding:14px 22px;border-radius:10px;text-decoration:none;font-weight:bold">${h(x.a[i])}</a></p>${stop && `<p style="font-size:14px;color:#51617f">${h(stop)}</p>`}</div>`,
  };
}
export async function send(env, db, to, kind, lang, hash) {
  if (!mailOn(env) || !to) return false;
  try {
    const day = 'mail ' + new Date().toISOString().slice(0, 10);
    const r = await db
      .prepare('INSERT INTO limits (k, n, until) VALUES (?1, 1, ?2) ON CONFLICT(k) DO UPDATE SET n = n + 1 RETURNING n')
      .bind(day, Date.now() + 2 * 864e5)
      .first();
    if (r.n > MOST) {
      console.warn('daily email limit reached');
      return false;
    }
    const a = await fetch(env.MAIL_URL ?? 'https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${env.RESEND_KEY}`,
        'content-type': 'application/json',
        'user-agent': 'Switchback/1.0',
      },
      body: JSON.stringify({ from: settings.mailFrom, to: [to], ...letter(kind, lang, hash) }),
      signal: AbortSignal.timeout(8000),
    });
    const body = a.ok ? '' : await a.text();
    const why = body.match(/"message"\s*:\s*"([^"]+)"/)?.[1] ?? body;
    const said = a.ok ? 'ok' : `${a.status} ${why.replace(/[^\s@"]+@[^\s@"]+/g, '…').slice(0, 200)}`;
    if (!a.ok) console.error('email not sent', said);
    // Kept so a problem with the mail service can be seen on the review page. No addresses are kept here.
    await db
      .prepare("INSERT OR REPLACE INTO settings VALUES ('maillast', ?1)")
      .bind(`${new Date().toISOString().slice(0, 16)} ${said}`)
      .run();
    return a.ok;
  } catch (e) {
    console.error('email not sent', String(e));
    return false;
  } // the page still has everything, so a lost email loses nothing
}
