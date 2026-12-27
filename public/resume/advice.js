// Plain advice about a resume, worked out by simple rules on the person's own device.
import { plain } from '../find.js';

const BLANK = '___';
export const hasBlank = s => s.includes(BLANK);

/** The same line without its empty numbers, or '' if it doesn't make sense without them. */
export function withoutBlanks(s) {
  if (!hasBlank(s)) return s;
  if (
    /a shift of ___|with sales of|___ (square feet|inch|miles|years|pounds|hours|minutes|days|parts)|(up|building) ___ percent/.test(
      s,
    )
  )
    return '';
  const x = s
    // "about 12 rooms a day" only makes sense with the number, so "a day" goes too
    .replace(
      /(___.*?) (?:a|an|each) (?:day|shift|week|month|year|night|season|service|morning|hour)\b(?: at peak)?/g,
      '$1',
    )
    .replace(/,? (?:ages|from ages) ___ to ___| from ___ to ___| from ages ___ to ___/g, '')
    .replace(/ on a ___-bed unit| of a ___-room hotel/g, m => (m.includes('hotel') ? ' of a hotel' : ''))
    .replace(/ (?:by|on) ___ percent(?: of work)?(?: the first time)?/g, '')
    .replace(/ (?:worth|of|for)(?: up to)?(?: about)? \$___(?: a (?:night|year|month))?/g, '')
    .replace(/ (?:of|with|for|to|by)(?: up to)?(?: about)? ___(?=$|,| in | across | and )/g, '')
    .replace(/ of ___ (?=buildings|aircraft|people|volunteers)/g, ' of ')
    .replace(/\b(up to|about) ___ /g, '')
    .replace(/(^|\s)___ (?=\p{Ll}{4,})/gu, '$1');
  return /___|\$|\b(a|an) \p{L}+s\b/u.test(x) || /\b(than|company|under|up to|in grade|goal of|times)$/.test(x)
    ? ''
    : x;
}

const SPANISH =
  /\b(el|los|las|del|para|con|una?|y|en|de la|clientes?|trabaj[eéo]|limpi[eéo]|atend[ií]|ayud[eé]|hice|cocin[eé]|manej[eé]|cuid[eé])\b/gi;
export const isSpanish = s => (s.match(SPANISH)?.length ?? 0) >= 2 || /[¿¡]/.test(s);

const lines = me => me.work.flatMap(w => w.lines);

/** What to fix, most important first: [{ k: words key, x: detail, to: step that fixes it }]. */
export function advice(me) {
  const out = [];
  const add = (k, to, x = '') => out.push({ k, to, x });
  const all = [me.sum, me.head, ...lines(me), ...me.more.map(x => x.lines), ...me.schools.map(x => x.what)].join('\n');
  if (/\b\d{3}-\d{2}-\d{4}\b/.test(all) || /\b(social security|date of birth|born on|fecha de nacimiento)\b/i.test(all))
    add('ad_private', 'work');
  if (!me.name.trim()) add('ad_name', 'you');
  if (!me.phone.trim() && !me.email.trim()) add('ad_reach', 'you');
  else if (me.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(me.email.trim()))
    add('ad_email', 'you', me.email.trim());
  if (!me.work.some(w => w.title.trim())) add('ad_work', 'work');
  const blank = lines(me).filter(hasBlank);
  if (blank.length) add(blank.length === 1 ? 'ad_blank1' : 'ad_blank', 'work', blank.length);
  const titled = me.work.filter(w => w.title.trim());
  const bare = titled.find(w => !w.lines.some(x => x.trim()));
  if (bare) add('ad_bare', 'work', bare.title.trim());
  const undated = titled.find(w => !w.from.trim() || (!w.now && !w.to.trim()));
  if (undated) add('ad_dates', 'work', undated.title.trim());
  const es = lines(me).find(isSpanish) ?? (isSpanish(me.sum) ? me.sum : '');
  if (es) add('ad_es', 'work', es.slice(0, 60));
  if (
    titled.length &&
    lines(me).filter(x => x.trim()).length > 2 &&
    !lines(me).some(x => /\d/.test(x.replaceAll(BLANK, '')))
  )
    add('ad_number', 'work');
  const long = lines(me).find(x => x.length > 230);
  if (long) add('ad_long', 'work', long.slice(0, 50) + '…');
  if (!me.skills.length) add('ad_skills', 'skills');
  if (/references? (available|upon)/i.test(all)) add('ad_refs', 'skills');
  return out;
}

const COUNT = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const years = me => {
  const spans = me.work
    .map(w => [
      +(w.from.match(/(?:19|20)\d\d/)?.[0] ?? 0),
      w.now ? new Date().getFullYear() : +(w.to.match(/(?:19|20)\d\d/)?.[0] ?? 0),
    ])
    .filter(x => x[0] && x[1] >= x[0]);
  const seen = new Set(spans.flatMap(([a, b]) => Array.from({ length: Math.max(1, b - a) }, (_, i) => a + i)));
  return seen.size;
};
const and = list => (list.length > 1 ? list.slice(0, -1).join(', ') + ' and ' + list.at(-1) : (list[0] ?? ''));
// Programs and brands keep their capital letter.
const NAMES =
  /^(Python|Java|React|Docker|Git|Linux|Windows|Tableau|Excel|Canva|Figma|Jira|Splunk|Terraform|Kubernetes|Workday|Procore|Salesforce|Zendesk|Mastercam|Dentrix|Westlaw|Canvas|English|Spanish)\b/;
const small = s =>
  /^[A-Z][a-z]+( |$)/.test(s) && !/^\S+ [A-Z]/.test(s) && !NAMES.test(s) ? s[0].toLowerCase() + s.slice(1) : s;

/** A first draft of the summary, made only from what the person already said. */
export function draftSummary(me) {
  const w = me.work.find(x => x.title.trim());
  const n = years(me);
  const who = w ? w.title.trim() : me.head.trim();
  const out = [];
  if (who) out.push(`${who}${n ? ` with ${n > 9 ? n : COUNT[n]} year${n === 1 ? '' : 's'} of work experience` : ''}.`);
  const card = me.cards.find(c => c.name.trim());
  if (card) out.push(`Licensed or certified: ${card.name.trim()}.`);
  if (me.skills.length) out.push(`Skilled in ${and(me.skills.slice(0, 3).map(small))}.`);
  const langs = me.langs.split(/,| and | y /).map(x => x.trim()).filter(Boolean); // prettier-ignore
  if (langs.length > 1) out.push(`Speaks ${and(langs)}.`);
  return out.join(' ');
}

const NOISE = new Set(
  'EOE EEO USA PTO LLC INC AND THE FOR YOU ARE OUR NOT ALL MUST WILL WITH COVID HR CEO FAQ PDF ADA EIN MST PST EST CST ID US CO'.split(
    ' ',
  ),
);
const flat = s => ` ${plain(s).replace(/[^a-z0-9+#]+/g, ' ')} `;
/** Compares a job posting with a resume. Only words the posting really uses are returned. */
export function compare(resume, posting, library) {
  const post = flat(posting);
  const mine = flat(resume);
  const terms = new Map();
  for (const job of library?.jobs ?? [])
    for (const x of [...job.skills, ...job.cards]) {
      const inside = x.match(/\(([^)]+)\)/)?.[1];
      terms.set(x, [x.replace(/\s*\([^)]*\)/, ''), inside].filter(Boolean).map(y => flat(y))); // prettier-ignore
    }
  for (const [x] of posting.matchAll(/\b(?:[A-Z]{3,6}|[A-Z][a-z]+[A-Z]\w+)\b/g))
    if (!NOISE.has(x) && ![...terms.values()].some(l => l.includes(flat(x)))) terms.set(x, [flat(x)]);
  const has = [];
  const not = [];
  for (const [x, ways] of terms) {
    if (!ways.some(w => w.trim().length > 1 && post.includes(w))) continue;
    (ways.some(w => mine.includes(w)) ? has : not).push(x);
  }
  // "Food safety" covers "Safety"
  const top = l => l.filter(x => !l.some(y => y !== x && flat(y).includes(flat(x)))).slice(0, 14);
  return { has: top(has), not: top(not) };
}
