// What a resume is made of, how old saved ones are brought up to date, and the plain outline every version is drawn from.
import { TOWNS, stateOf } from '../places.js';
import { withoutBlanks } from './advice.js';
import { OLD_HAVE, OLD_JOBS } from './old.js';

export const emptyJob = () => ({ title: '', place: '', town: '', from: '', to: '', now: false, lines: [] });
export const emptySchool = () => ({ what: '', where: '', year: '' });
export const emptyCard = () => ({ name: '', by: '', until: '' });
export const emptyMore = () => ({ head: '', lines: '' });

const text = x => (typeof x === 'string' ? x : '');
const list = x => (Array.isArray(x) ? x : []);
const like = (empty, x) =>
  Object.fromEntries(
    Object.entries(empty).map(([k, v]) => [
      k,
      typeof v === 'string' ? text(x?.[k]) : typeof v === 'boolean' ? !!x?.[k] : list(x?.[k]).map(text).filter(Boolean),
    ]),
  );

/** Checks a saved resume, and moves one from before the builder changed (December 2026) into its new shape. */
export function update(me) {
  const had = list(me.have).map(k => OLD_HAVE[k]).filter(Boolean); // prettier-ignore
  const isOld = !Array.isArray(me.schools);
  me.work = list(me.work)
    .map(w => {
      const old = OLD_JOBS[w?.role];
      const job = like(emptyJob(), w);
      if (old) {
        job.title ||= old[0];
        job.lines = [...list(w.tasks).map(i => old[1][i]).filter(Boolean), ...text(w.own).split('\n')].map(x => x.trim()).filter(Boolean); // prettier-ignore
      }
      if (/^(now|present|current|today|ahora|presente|actual)$/i.test(job.to.trim()))
        Object.assign(job, { to: '', now: true });
      return job;
    })
    .filter(w => w.title || w.place || w.lines.length);
  me.schools = isOld ? (text(me.school) ? [{ ...emptySchool(), what: me.school }] : []) : list(me.schools).map(x => like(emptySchool(), x)); // prettier-ignore
  me.cards = isOld ? had.filter(x => x[1]).map(x => ({ ...emptyCard(), name: x[0] })) : list(me.cards).map(x => like(emptyCard(), x)); // prettier-ignore
  me.skills = isOld ? had.filter(x => !x[1]).map(x => x[0]) : list(me.skills).map(text).filter(Boolean);
  me.more = list(me.more).map(x => like(emptyMore(), x));
  me.when = list(me.when);
  for (const k of ['sum', 'link', 'head']) me[k] = text(me[k]);
  me.look = LOOKS.includes(me.look) ? me.look : 'plain';
  return me;
}

/** plain: for online forms. classic and modern: dressed up, still one column. side: two columns, for handing to a person. */
export const LOOKS = ['plain', 'classic', 'modern', 'side'];

const LICENSES = {
  rn: /\bRN\b|registered nurse/i,
  lpn: /\bL[PV]N\b|practical nurse/i,
  cna: /\bCNA\b|certified nurs\w+ (aide|assistant)/i,
  cdl: /\bCDL\b|commercial driver/i,
  md: /^medical license|\bboard certifi/i,
  teach: /teach\w* licen/i,
  forklift: /forklift/i,
  foodcard: /food handler|servsafe/i,
  cpr: /\bCPR\b|life support|first aid/i,
  driver: /driver.s licen/i,
};
/** The licenses job postings ask for, found among the person's own. */
export const licenses = me =>
  Object.keys(LICENSES).filter(
    k => me.cards.some(c => LICENSES[k].test(c.name)) || me.skills.some(s => LICENSES[k].test(s)),
  );

/** "Denver" becomes "Denver, CO". Any other town is left as typed. */
const place = town => (TOWNS[town.trim()] ? `${town.trim()}, ${stateOf(town.trim())}` : town.trim());

const dates = w => [w.from.trim(), w.now ? 'Present' : w.to.trim()].filter(Boolean).join(' - ');
const filled = s => s.replace(/\s+/g, ' ').trim();

export const hasWork = me => me.work.some(w => w.title.trim());
/** Is there enough here to call it a resume? */
export const isStarted = me => hasWork(me) || me.schools.some(x => x.what || x.where) || me.skills.length > 0;

const WHEN = { day: 'Days', evening: 'Evenings', night: 'Nights', weekend: 'Weekends', now: 'Can start right away' };

/**
 * The resume as a list of blocks, top to bottom. The page, the Word file, the PDF and the plain text are all drawn from
 * this, so they always say the same thing. The headings are the ones hiring software looks for.
 */
export function outline(me) {
  const out = [];
  const add = (type, value) => out.push({ type, ...value });
  const head = title => add('head', { text: title });
  add('name', { text: filled(me.name) });
  const contact = [place(me.town), me.phone, me.email, me.link.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')]
    .map(filled)
    .filter(Boolean);
  if (me.head.trim()) add('title', { text: filled(me.head) });
  if (contact.length) add('contact', { items: contact });
  if (me.sum.trim()) {
    head('Summary');
    add('text', { text: filled(me.sum) });
  }
  const work = me.work.filter(w => w.title.trim() || w.place.trim());
  if (work.length) {
    head('Work Experience');
    for (const w of work) {
      add('entry', {
        title: filled(w.title),
        place: [w.place, w.town].map(filled).filter(Boolean).join(', '),
        dates: dates(w),
      });
      for (const line of w.lines.map(withoutBlanks).map(filled).filter(Boolean)) add('line', { text: line });
    }
  }
  const schools = me.schools.filter(x => x.what.trim() || x.where.trim());
  if (schools.length) {
    head('Education');
    for (const x of schools) add('entry', { title: filled(x.what || x.where), place: x.what ? filled(x.where) : '', dates: filled(x.year), small: true }); // prettier-ignore
  }
  const cards = me.cards.filter(c => c.name.trim());
  if (cards.length) {
    head('Licenses and Certifications');
    for (const c of cards) add('line', { text: [c.name, c.by, c.until && `expires ${c.until}`].map(x => filled(x)).filter(Boolean).join(', ') }); // prettier-ignore
  }
  if (me.skills.length) {
    head('Skills');
    add('text', { text: me.skills.map(filled).join(', '), side: true });
  }
  if (me.langs.trim()) {
    head('Languages');
    add('text', { text: filled(me.langs), side: true });
  }
  for (const x of me.more.filter(y => y.lines.trim())) {
    head(filled(x.head) || 'Additional Information');
    for (const line of x.lines.split('\n').map(filled).filter(Boolean))
      add('line', { text: line.replace(/^[-•*]\s*/, '') });
  }
  if (me.when.length) {
    head('Availability');
    add('text', { text: me.when.map(k => WHEN[k]).filter(Boolean).join(', '), side: true }); // prettier-ignore
  }
  return out;
}

/** The same thing as plain text, for copying into a form. */
export const toText = blocks =>
  blocks
    .map((b, i) => {
      if (b.type === 'contact') return b.items.join(' | ');
      if (b.type === 'head') return '\n' + b.text.toUpperCase();
      if (b.type === 'line') return '- ' + b.text;
      if (b.type === 'entry')
        return `${blocks[i - 1]?.type === 'head' ? '' : '\n'}${b.title}\n${[b.place, b.dates].filter(Boolean).join(' | ')}`.replace(
          /\n$/,
          '',
        );
      return b.text;
    })
    .filter(Boolean)
    .join('\n')
    .trim();
