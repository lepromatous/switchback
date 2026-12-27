// Reads jobs.txt and skills.txt, and finds the job a person means. The files load only when someone opens the builder.
import { plain } from '../find.js';
import { withoutBlanks } from './advice.js';

// prettier-ignore
const IRREGULAR = {
  be: 'was', bend: 'bent', bind: 'bound', break: 'broke', bring: 'brought', broadcast: 'broadcast', build: 'built', buy: 'bought', cast: 'cast', catch: 'caught', choose: 'chose', cut: 'cut', deal: 'dealt', dig: 'dug', do: 'did', draw: 'drew', drive: 'drove', feed: 'fed', feel: 'felt', fight: 'fought', find: 'found', fly: 'flew', forecast: 'forecast', freeze: 'froze', get: 'got', give: 'gave', go: 'went', grind: 'ground', grow: 'grew', hang: 'hung', hear: 'heard', hit: 'hit', hold: 'held', keep: 'kept', lay: 'laid', lead: 'led', leave: 'left', lend: 'lent', let: 'let', lie: 'lay', light: 'lit', make: 'made', meet: 'met', mislead: 'misled', oversee: 'oversaw', pay: 'paid', precast: 'precast', proofread: 'proofread', put: 'put', read: 'read', rebuild: 'rebuilt', regrind: 'reground', reset: 'reset', retell: 'retold', rewind: 'rewound', rewrite: 'rewrote', ride: 'rode', ring: 'rang', run: 'ran', see: 'saw', seek: 'sought', sell: 'sold', send: 'sent', set: 'set', shoot: 'shot', show: 'showed', shrink: 'shrank', shut: 'shut', 'sight-read': 'sight-read', sing: 'sang', slide: 'slid', slit: 'slit', speak: 'spoke', spend: 'spent', spin: 'spun', split: 'split', spread: 'spread', stand: 'stood', strike: 'struck', string: 'strung', swear: 'swore', sweep: 'swept', take: 'took', teach: 'taught', tear: 'tore', tell: 'told', troubleshoot: 'troubleshot', typeset: 'typeset', undergo: 'underwent', understand: 'understood', unwind: 'unwound', wear: 'wore', win: 'won', withdraw: 'withdrew', write: 'wrote',
};
// Longer verbs said with the weight at the end double their last letter: "refer", "referred".
const HEAVY =
  /^(admit|commit|compel|confer|control|debug|defer|dispel|embed|equip|expel|incur|infer|kidnap|occur|patrol|permit|prefer|program|propel|recap|refer|remit|retrofit|submit|transfer|transmit|unplug|rewrap|unclog)$/;
const doubles = v =>
  HEAVY.test(v) ||
  (/^[^aeiou]*(?:qu)?[aeiou][bdgklmnprt]$/.test(v) && !/^(?:[^aeiou]*)[aeiou]{2}/.test(v.replace('qu', '')));

/** "Clean" becomes "Cleaned". Knows the verbs in jobs.txt; a test checks each one. */
export function past(verb) {
  const v = verb.toLowerCase();
  const p =
    IRREGULAR[v] ??
    (/e$/.test(v)
      ? v + 'd'
      : /[^aeiou]y$/.test(v)
        ? v.slice(0, -1) + 'ied'
        : doubles(v)
          ? v + v.at(-1) + 'ed'
          : v + 'ed');
  return verb[0] === v[0] ? p : p[0].toUpperCase() + p.slice(1);
}

const cut = (s, by) =>
  s
    .split(by)
    .map(x => x.trim())
    .filter(Boolean);

/** Turns the two text files into { fields, jobs, spanish, duties }. */
export function readLibrary(jobsText, skillsText = '') {
  const fields = [];
  const jobs = [];
  const spanish = new Map(
    cut(skillsText, '\n')
      .filter(x => !x.startsWith('//') && x.includes(' = '))
      .map(x => x.split(' = ')),
  );
  let job;
  for (const line of cut(jobsText, '\n')) {
    if (line.startsWith('//')) continue;
    if (line.startsWith('# ')) fields.push(cut(line.slice(2), '|'));
    else if (line.startsWith('== ')) {
      job = {
        t: cut(line.slice(3), '|'),
        titles: null,
        field: fields.length - 1,
        also: [],
        did: [],
        skills: [],
        cards: [],
      };
      jobs.push(job);
    } else if (line.startsWith('titles:')) job.titles = cut(line.slice(7), ';');
    else if (line.startsWith('also:')) job.also = cut(line.slice(5), ',');
    else if (line.startsWith('skills:')) job.skills = cut(line.slice(7), ';');
    else if (line.startsWith('cards:')) job.cards = cut(line.slice(6), ';');
    else if (line.startsWith('- ')) {
      const [en, es] = cut(line.slice(2), ' | ');
      const now = en.replace(/\{(\w+)\}/g, '$1');
      const then = en.replace(/\{(\w+)\}/g, (_, v) => past(v));
      job.did.push({ now, then, es });
      spanish.set(now, es).set(then, es);
    } else throw new Error('jobs.txt has a line that isn’t a field, job, duty, skill or card: ' + line);
  }
  for (const j of jobs) {
    j.titles ??= [j.t[0].replace(/\b(?!(?:and|of|or|the)\b)[a-z]/g, c => c.toUpperCase())];
    j.names = [...j.t, ...j.also, ...j.titles].map(x => plain(x));
    j.words = new Set(j.names.flatMap(x => x.split(/[^a-z0-9&+-]+/)).filter(x => x.length > 1 && !SMALL.has(x)));
  }
  return { fields, jobs, spanish, duties: jobs.flatMap(j => j.did) };
}

/** Finds the library's duty behind a line, even once its numbers are filled in or left out: { now, then, es }. */
export function dutyOf(library, whole) {
  // what came of it, if they said so, stays the same whatever the tense
  const [line, ...rest] = whole.split(/(?=, (?:which|leading to) )/);
  const found = findDuty(library, line);
  return found && rest.length ? { ...found, now: found.now + rest.join(''), then: found.then + rest.join('') } : found;
}
function findDuty(library, line) {
  if (!library || line.length < 8) return null;
  const seen = (library.seen ??= new Map());
  if (seen.has(line)) return seen.get(line);
  let found = null;
  for (const d of library.duties) {
    for (const form of [d.now, d.then]) {
      if (form === line || (withoutBlanks(form) || form) === line)
        found = form === line ? d : { now: withoutBlanks(d.now), then: withoutBlanks(d.then), es: '' };
      else if (form.includes('___') && form.slice(0, 4) === line.slice(0, 4)) {
        const numbers = line.match(new RegExp(`^${form.split('___').map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('(.{1,40}?)')}$`))?.slice(1); // prettier-ignore
        const put = s => numbers.reduce((x, n) => x.replace('___', n), s);
        if (numbers) found = { now: put(d.now), then: put(d.then), es: put(d.es) };
      }
      if (found) {
        found = { ...found, from: d };
        break;
      }
    }
    if (found) break;
  }
  seen.set(line, found);
  return found;
}
const SMALL = new Set('or of and the de la el en un una con for to in at my del los las'.split(' '));
// Words that say how senior someone is, or how much they work, rather than what they do.
const RANK = new Set(
  'senior sr junior jr lead head chief principal staff associate assistant ii iii iv full part time i level entry certified licensed registered night day overnight seasonal temporary bilingual worker attendant tech technician manager specialist representative rep coordinator'.split(
    ' ',
  ),
);

/** The jobs that best match a title, best first: [{ job, score }]. */
export function findJobs(library, title, most = 6) {
  const said = plain(title).trim();
  const words = said.split(/[^a-z0-9&+-]+/).filter(x => x && !SMALL.has(x));
  if (!library || said.length < 2) return [];
  const main = words.filter(x => !RANK.has(x));
  return library.jobs
    .map(job => {
      let score = 0;
      for (const name of job.names) {
        const first = name === job.names[0] || name === job.names[1] ? 1 : 0;
        if (name === said) score = Math.max(score, 100 + first);
        else if (said.length > 2 && name.startsWith(said)) score = Math.max(score, 60 + first);
        else if (name.length > 2 && ` ${said} `.includes(` ${name} `))
          score = Math.max(score, 50 + name.length / 10 + first);
        else if (said.length > 2 && ` ${name}`.includes(' ' + said)) score = Math.max(score, 40 + first);
      }
      if (score < 50 && main.length) {
        const hits = main.filter(
          w => job.words.has(w) || (w.length > 3 && [...job.words].some(x => x.startsWith(w))),
        ).length;
        // the last word of a title usually names the job: "Pediatric Nurse", "Fleet Mechanic"
        const last = job.words.has(main.at(-1)) ? 6 : 0;
        score = Math.max(score, (30 * hits) / main.length + (hits ? last : 0));
      }
      return { job, score };
    })
    .filter(x => x.score >= 14)
    .sort((a, b) => b.score - a.score)
    .slice(0, most);
}

// ---- The bigger list, from the U.S. Department of Labor: about 900 more kinds of work. See national/LICENSE.txt.

/** Reads "code|title;title" lines. A Spanish title comes with its English twin: "Cocinero=Cook". */
export const readTitles = text =>
  text
    .split('\n')
    .filter(Boolean)
    .flatMap(line => {
      const [code, names] = line.split('|');
      return names.split(';').map(name => {
        const [shown, english = shown] = name.split('=');
        return { code, name: english, shown, key: plain(shown) };
      });
    });

/** Titles in the bigger list that match, best first: [{ code, name, shown, score }]. */
export function findTitles(titles, typed, most = 6) {
  const said = plain(typed).replace(/[^a-z0-9&+/ -]+/g, ' ').replace(/\s+/g, ' ').trim(); // prettier-ignore
  if (!titles?.length || said.length < 3) return [];
  // "Senior Regulatory Affairs Manager II" is tried whole, then without its first or last word, and so on
  const words = said.split(' ');
  const shorter = [];
  for (let n = words.length - 1; n > 1; n--) for (let i = 0; i + n <= words.length; i++) shorter.push(words.slice(i, i + n).join(' ')); // prettier-ignore
  if (words.length === 2) shorter.push(words[1]);
  const found = new Map();
  const keep = (x, score) => {
    const id = x.name.toLowerCase();
    if (!found.has(id) || found.get(id).score < score) found.set(id, { ...x, score });
  };
  for (const x of titles) {
    if (x.key === said) keep(x, 100);
    else if (x.key.startsWith(said)) keep(x, 60);
    else if (x.key.includes(' ' + said)) keep(x, 45);
  }
  if (!found.size) {
    for (const part of shorter) {
      if (part.length < 4 || RANK.has(part) || /^(director|officer|president|owner|engineer|analyst|scientist)$/.test(part)) continue; // prettier-ignore
      for (const x of titles) if (x.key === part) keep(x, 52);
      if (found.size) break;
    }
  }
  return [...found.values()].sort((a, b) => b.score - a.score || !!b.common - !!a.common || a.name.length - b.name.length).slice(0, most);
}

const get = (name, how) => fetch(new URL('national/' + name, import.meta.url)).then(r => (r.ok ? r[how]() : Promise.reject(r.status))); // prettier-ignore
const asked = new Map();
const once = (name, how) => {
  if (!asked.has(name))
    asked.set(
      name,
      get(name, how).catch(() => (asked.delete(name), null)),
    ); // a miss is tried again later
  return asked.get(name);
};
/** The titles worth having for someone using the site in this language. */
export const loadTitles = async spanish => {
  const [common, more] = await Promise.all(
    ['titles.txt', spanish ? 'titles-es.txt' : 'titles-more.txt'].map(x => once(x, 'text')),
  );
  // the first file holds the titles people in each job most often report
  return [...readTitles(common ?? '').map(x => ({ ...x, common: true })), ...readTitles(more ?? '')];
};

/** One job from the bigger list, in the same shape as ours. Its duties are in English only. */
export async function loadJob(code) {
  const job = (await once(code.slice(0, 2) + '.json', 'json'))?.[code];
  if (!job) return null;
  return { code, t: job.t, titles: [], also: [], cards: [], skills: job.skills, zone: job.zone, did: job.did.map(([now, then = now]) => ({ now, then, es: '' })) }; // prettier-ignore
}

let loading;
/** Loads the files once. */
export const loadLibrary = () =>
  (loading ??= Promise.all(
    ['jobs.txt', 'skills.txt'].map(name =>
      fetch(new URL(name, import.meta.url)).then(r => (r.ok ? r.text() : Promise.reject(r.status))),
    ),
  )
    .then(([jobs, skills]) => readLibrary(jobs, skills))
    .catch(() => {
      loading = null; // try again next time; the builder works without it
      return null;
    }));
