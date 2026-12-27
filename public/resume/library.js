// Reads jobs.txt and skills.txt, and finds the job a person means. The files load only when someone opens the builder.
import { plain } from '../find.js';
import { withoutBlanks } from './advice.js';

const IRREGULAR = {
  be: 'was', break: 'broke', bring: 'brought', build: 'built', choose: 'chose', cut: 'cut', dig: 'dug', do: 'did', draw: 'drew', drive: 'drove', feed: 'fed',
  fight: 'fought', find: 'found', fit: 'fitted', get: 'got', give: 'gave', go: 'went', grind: 'ground', grow: 'grew',
  hang: 'hung', hit: 'hit', hold: 'held', keep: 'kept', lead: 'led', make: 'made', meet: 'met', pay: 'paid', proofread: 'proofread', put: 'put',
  read: 'read', ring: 'rang', run: 'ran', see: 'saw', sell: 'sold', send: 'sent', set: 'set', shoot: 'shot', show: 'showed',
  speak: 'spoke', spread: 'spread', stay: 'stayed', sweep: 'swept', take: 'took', teach: 'taught', tell: 'told', troubleshoot: 'troubleshot', win: 'won',
  write: 'wrote',
}; // prettier-ignore
const doubles = verb =>
  /^(control|patrol)$/.test(verb) ||
  (/[^aeiou][aeiou][bdgmnprt]$/.test(verb) &&
    (verb.length < 5 || verb === 'submit') &&
    !/^(open|edit|order|enter|cover|color|visit)$/.test(verb));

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
export function dutyOf(library, line) {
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
