// Reads the words of a resume into its parts: name, jobs, schools and so on. It's used twice. When someone uploads an old
// resume, it fills in the builder. When they finish, it reads their new file back, the way hiring software does.
import { groupsOf, isPerson } from '../fit.js';
import { TOWNS } from '../places.js';
import { emptyCard, emptyJob, emptySchool } from './model.js';

const MONTH =
  '(?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec|ene|abr|ago|dic|january|february|march|april|june|july|august|september|october|november|december|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre|spring|summer|fall|winter)\\.?';
const DAY = `(?:${MONTH},? ?(?:of |de )?(?:19|20)\\d\\d|\\d{1,2}[/.-](?:\\d{1,2}[/.-])?(?:19|20)\\d\\d|(?:19|20)\\d\\d)`;
const NOW = '(?:present|current(?:ly)?|now|today|ongoing|presente|actual(?:mente|idad)?|la fecha|hoy)';
const RANGE = new RegExp(
  `\\(?\\b(${DAY}|${MONTH}) ?(?:-|–|—|to|a|al|until|hasta|through) ?(${DAY}|${NOW})\\b\\)?`,
  'i',
);
const ONE = new RegExp(`\\(?\\b${DAY}\\b\\)?`, 'i');
const SINCE = new RegExp(`\\(?\\b(?:since|desde) (${DAY})\\b\\)?`, 'i');

const HEADS = [
  ['sum', /^(professional |career |executive )?(summary|profile|objective|overview|about( me)?)( statement| of qualifications)?$|^(resumen|perfil|objetivo)( profesional)?$/i],
  ['more', /^(volunteer|community|leadership|military|research|teaching|clinical|project|publication|presentation|award|honor|grant|reference|interest|hobb|membership|professional (affiliation|membership|development)|activit|patent|service|additional|availability|voluntari|referencia|premio|publicacion|proyecto|disponibilidad)/i],
  ['work', /\b(experience|employment|work history|career history|positions?|appointments|experiencia|historial|empleos?|trabajos?)\b/i],
  ['cards', /\b(licen[sc]es?|licensure|certifications?|certificates?|credentials|licencias?|certificados?|certificaci[oó]n(?:es)?)\b/i],
  ['school', /\b(education|schooling|training|academic|degrees?|educaci[oó]n|estudios|formaci[oó]n|escuela)\b/i],
  ['skills', /\b(skills?|competenc\w+|expertise|technologies|tools|proficienc\w+|strengths|habilidades|competencias|conocimientos)\b/i],
  ['langs', /^(languages?|idiomas?)\b/i],
]; // prettier-ignore
const CONTACT = /[\w.+-]+@[\w-]+\.[\w.-]+/;
const PHONE = /(?:\+?1[ .-]?)?\(?\b\d{3}\)?[ .-]{0,2}\d{3}[ .-]?\d{4}\b/;
const LINK =
  /\b(?:https?:\/\/)?(?:www\.)?(?:linkedin\.com\/in\/[\w%-]+|github\.com\/[\w-]+|[\w-]+\.(?:com|org|net|io|me|dev)(?:\/[\w./-]*)?)/i;
const STATE =
  '(?:[A-Z]{2}|Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming|México|Mexico)';
const TOWN = new RegExp(`^\\p{Lu}[\\p{L}.' -]+,\\s*${STATE}(?:\\s+\\d{5})?$`, 'u');
const TOWN_LAST = new RegExp(`^(.*?),\\s*(\\p{Lu}[\\p{L}.' ]+,\\s*${STATE})$`, 'u');
// These end like the name of someone at work ("driver", "assistant") but sit in headings.
const NOT_PEOPLE =
  /\b(volunteer|career|other|employment|statement|involvement|achievements?|management|department|center|dates?)\b/gi;
const DEGREE =
  /\b(diploma|degree|bachelor|master|doctor|associate|ph\.?d|m\.?p\.?h|m\.?b\.?a|j\.?d|m\.?d|b\.?[as]c?\.?|m\.?[as]c?\.?|a\.?a\.?s?|ged|certificate|minor|major|licenciatura|preparatoria|secundaria|bachillerato|certificado)\b/i;
const SCHOOL =
  /\b(university|college|institute|academy|school|universidad|colegio|instituto|escuela|preparatoria|conalep)\b/i;

// "Denver Health" isn't someone who denves.
const PLACE_WORDS = new RegExp(`\\b(${Object.keys(TOWNS).join('|')}|north\\w*|south\\w*|western|eastern)\\b`, 'gi');
const isTitle = x => isPerson(x.replace(PLACE_WORDS, ' ')) && !SCHOOL.test(x);

const isBullet = s => /^[-•*●▪◦‣·–] ?/.test(s);
const trim = s => s.replace(/^[\s|,;:•·–—-]+|[\s|,;:•·–—-]+$/g, '').replace(/\s+/g, ' ');
const headOf = s => {
  const x = s.replace(/[:_]+$/, '').trim();
  if (!x || x.length > 46 || isBullet(s) || /[.,|@]/.test(x) || /\d{3}/.test(x) || x.split(' ').length > 6) return null;
  const kind = HEADS.find(h => h[1].test(x))?.[0];
  if (!kind || isPerson(x.replace(NOT_PEOPLE, ' '))) return null; // "Training Specialist" is a job
  // "Customer Service Experience" is a heading; "Work with skills trainers" isn't: headings are capitalized
  const words = x.split(/\s+/).filter(w => w.length > 3);
  return x === x.toUpperCase() ||
    words.every(w => /^\p{Lu}/u.test(w)) ||
    words.length < 2 ||
    (/^\p{Lu}/u.test(x) && x.split(/\s+/).length < 4)
    ? kind
    : null;
};
const nice = s => (s === s.toUpperCase() && /\p{L}{4}/u.test(s) ? s.toLowerCase().replace(/(^|[\s/(&-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/\b(Of|And|The|For|In|At)\b/g, w => w.toLowerCase()) : s); // prettier-ignore
const niceDate = s => trim(s ?? '').replace(/^\p{Ll}/u, c => c.toUpperCase());

/** Joins a line that was only broken because the page was narrow. */
function unwrap(lines) {
  const out = [];
  for (const s of lines) {
    const last = out.at(-1);
    const joins =
      last &&
      s &&
      !isBullet(s) &&
      !RANGE.test(s) &&
      !headOf(s) &&
      ((isBullet(last) &&
        last.length > 45 &&
        (/^[\p{Ll}(&]/u.test(s) || /(,|\b(and|or|of|the|to|for|with|in|a|an|by|y|de|la|el|con|para))$/i.test(last))) ||
        (!isBullet(last) && last.length > 60 && /^\p{Ll}/u.test(s)));
    if (joins) out[out.length - 1] = last + ' ' + s;
    else out.push(s);
  }
  return out;
}

const datesIn = s => {
  const r = s.match(RANGE);
  if (r) return { all: r[0], from: niceDate(r[1]), to: new RegExp(`^${NOW}$`, 'i').test(r[2]) ? '' : niceDate(r[2]), now: new RegExp(`^${NOW}$`, 'i').test(r[2]) }; // prettier-ignore
  const since = s.match(SINCE);
  return since ? { all: since[0], from: niceDate(since[1]), to: '', now: true } : null;
};

const ALONE =
  /^((senior|sr\.?|associate|assistant|executive|global|deputy|regional) )*(director|manager|vice president|vp|head|lead|professor|supervisor|president|chair)$/i;

/** Splits the lines above a job's duties into a title, an employer and a town. */
function readHeader(parts, job) {
  const bits = parts
    .flatMap((s, row) =>
      s.split(/\s*[|•·;\t]\s*|\s+[–—-]\s+|\s{3,}|\s+(?:at|@)\s+/).map((x, i) => [trim(x), row + i / 10]),
    )
    .flatMap(([x, row]) => {
      if (TOWN.test(x)) return [[x, row]];
      // "Cook, Casa Bonita, Lakewood, CO": take the town off the end, then split what's left
      const m = x.match(TOWN_LAST);
      const rest = (m ? m[1] : x).split(/,\s+(?!(?:inc|llc|ltd|jr|sr|ii|iii|m\.?d|ph\.?d|rn)\b)/i);
      return [...rest, ...(m ? [m[2]] : [])].map(y => [trim(y), row]);
    })
    .filter(x => x[0] && !/^((full|part)[- ]time|contract|temporary|seasonal|internship)$/i.test(x[0]));
  const spare = [];
  for (const [x, row] of bits) {
    if (TOWN.test(x) || /^(remote|hybrid)$/i.test(x)) job.town ||= x;
    else spare.push({ x, row });
  }
  // The title is the first part that names a person at work, or failing that, a kind of work.
  let at = spare.findIndex(y => isTitle(y.x));
  if (at < 0) at = spare.findIndex(y => groupsOf(y.x).length && !SCHOOL.test(y.x) && spare.length > 1);
  if (at < 0) at = 0;
  if (!spare.length) return;
  const { x: title, row } = spare.splice(at, 1)[0];
  job.title = title;
  // "Charge Nurse, Cardiac ICU" and "Director, Research": what follows belongs to the title if the employer is elsewhere
  while (spare[at]?.row === row && (ALONE.test(job.title) || spare.some(y => y.row !== row)))
    job.title += ', ' + spare.splice(at, 1)[0].x;
  job.title = nice(job.title);
  job.place = spare.map(y => nice(y.x)).join(', ');
}

function readJobs(lines) {
  const jobs = [];
  let head = [];
  let job = null;
  const bulleted = lines.some(isBullet);
  const startsJob = i => !isBullet(lines[i]) && lines[i].length < 150 && datesIn(lines[i]);
  for (let i = 0; i < lines.length; i++) {
    const s = lines[i];
    const when = startsJob(i);
    if (when) {
      job = { ...emptyJob(), from: when.from, to: when.to, now: when.now };
      const above = head.splice(0).slice(-3);
      const here = trim(s.replace(when.all, ' '));
      const parts = [...above, here].filter(Boolean);
      // with the date on the first line, the employer or title may be on the line after it
      while (i + 1 < lines.length && parts.length < 3 && !isBullet(lines[i + 1]) && !startsJob(i + 1) && lines[i + 1].length < 80 && !/[.!?]$/.test(lines[i + 1]) && !startsLater(i + 1) && (parts.length < 1 || needsMore(parts))) parts.push(lines[++i]); // prettier-ignore
      readHeader(parts, job);
      // two jobs in a row at one employer often name it once
      if (!job.place && !above.length && jobs.length)
        Object.assign(job, { place: jobs.at(-1).place, town: job.town || jobs.at(-1).town });
      jobs.push(job);
    } else if (isBullet(s)) {
      if (job && !head.length) job.lines.push(trim(s.replace(/^[-•*●▪◦‣·–] ?/, '')));
      else head.push(s);
    } else if (startsLater(i)) head.push(s);
    else if (job) job.lines.push(trim(s));
    else head.push(s);
  }
  // Is this short line the top of the next job? It is if a dated line comes within two lines, with no bullet between.
  function startsLater(i) {
    if (isBullet(lines[i]) || lines[i].length > 90 || /[.!?]$/.test(lines[i])) return false;
    for (let k = i + 1; k < Math.min(i + 3, lines.length); k++) {
      if (isBullet(lines[k])) return false;
      if (startsJob(k)) {
        // If duties here have no bullets and the dated line already has a title and employer, this line is a duty.
        const own = trim(lines[k].replace(datesIn(lines[k]).all, ' '));
        return bulleted || !job || needsMore([...lines.slice(i + 1, k), own]);
      }
    }
    return false;
  }
  function needsMore(parts) {
    const trial = emptyJob();
    readHeader(parts, trial);
    return !trial.title || !trial.place;
  }
  return { jobs, left: head };
}

function readSchools(lines) {
  const out = [];
  const unplaced = [];
  let now = null;
  for (const raw of lines) {
    const s = trim(raw.replace(/^[-•*] ?/, ''));
    if (!s) continue;
    const when = s.match(RANGE)?.[0] ?? s.match(ONE)?.[0] ?? '';
    const year = when.match(/(?:19|20)\d\d(?!.*(?:19|20)\d\d)/)?.[0] ?? '';
    const rest = trim(s.replace(when, ' '));
    const bits = rest.split(/\s*[|•]\s*|\s+[–—-]\s+|,\s+/).map(trim).filter(x => x && !/^[A-Z]{2}$/.test(x)); // prettier-ignore
    const where =
      bits.find(x => SCHOOL.test(x) && !/^(high school( diploma)?|preparatoria|secundaria|bachillerato)$/i.test(x)) ??
      '';
    const what = bits.filter(x => x !== where && !TOWN.test(x)).join(', ');
    const degree = DEGREE.test(what);
    if (!now || (degree && now.what && (DEGREE.test(now.what) || now.where)) || (where && now.where))
      out.push((now = emptySchool()));
    if (where) now.where ||= nice(where);
    if (what && (degree || !now.what)) now.what = trim([now.what, what].filter(Boolean).join(', '));
    else if (what) unplaced.push(what);
    if (year) now.year ||= year;
  }
  return { schools: out.filter(x => x.what || x.where).slice(0, 12), unplaced };
}

const items = lines =>
  lines
    .flatMap(s =>
      s
        .replace(/^[-•*] ?/, '')
        .replace(/^[\p{L} &/]{3,30}:\s*/u, '')
        .split(/\s*[,;|•·]\s*(?![^(]*\))/),
    ) // prettier-ignore
    .map(trim)
    .filter(x => x.length > 1);

/** Returns the parts of a resume, and in `left` any lines it couldn't place. */
export function readParts(resume) {
  const all = String(resume ?? '').split('\n').map(s => s.trim()); // prettier-ignore
  const parts = { top: [] };
  const more = [];
  let to = parts.top;
  for (const s of unwrap(all.filter(Boolean))) {
    const kind = headOf(s);
    // a job titled "Training Specialist" can look like a heading, so a heading has to stand alone and come after the name
    if (kind && parts.top.length) {
      if (kind === 'more') more.push({ head: nice(s.replace(/:$/, '')), lines: (to = []) });
      else to = parts[kind] ??= [];
    } else to.push(s);
  }
  const me = { name: '', phone: '', email: '', town: '', link: '', head: '', sum: '', langs: '', work: [], schools: [], cards: [], skills: [], more: [] }; // prettier-ignore
  const spare = [];
  // With no heading above the jobs, the work starts at the first line with dates.
  let cut = parts.work ? -1 : parts.top.findIndex(datesIn);
  if (cut > 1 && parts.top[cut].length < 30) cut--;
  if (cut > 0) parts.work = parts.top.splice(cut);
  const top = parts.top;
  top.forEach((line, i) => {
    let s = line;
    const take = (key, re) => {
      const m = s.match(re);
      if (!m) return;
      me[key] ||= m[0];
      s = s.replace(m[0], ' | ');
    };
    take('email', CONTACT);
    take('phone', PHONE);
    if (i || /linkedin|http|www/.test(s)) take('link', LINK);
    for (const x of s
      .split(/\s*[|•·]\s*|\s{3,}/)
      .map(trim)
      .filter(Boolean)) {
      if (/^(contact( info(rmation)?)?|contacto|phone|email|tel|cell|mobile|address|r[eé]sum[eé]|curriculum vitae|cv|correo|teléfono|dirección)$/i.test(x)) continue; // prettier-ignore
      if (!me.name && i < 3 && !/\d/.test(x) && x.split(' ').length < 7) me.name = nice(x);
      else if (TOWN.test(x)) me.town ||= x.replace(/\s+\d{5}$/, '');
      else if (!me.head && !/\d/.test(x) && x.length < 70 && !/[.!?]$/.test(x)) me.head = x;
      else if (/^\d+ .*\b(st|street|ave|avenue|rd|road|dr|drive|ln|lane|blvd|way|ct|court|pl|cir)\b/i.test(x)) {
        const town = x.match(/([\p{Lu}][\p{L} ]+,\s*[A-Z]{2})(\s+\d{5})?$/u)?.[1]; // the street stays off a resume
        if (town) me.town ||= trim(town.replace(/^.*\b(?:St|Street|Ave|Avenue|Rd|Road|Dr|Drive|Ln|Lane|Blvd|Way|Ct|Court|Pl|Cir)\b\.?\s*/, '')); // prettier-ignore
      } else spare.push(x);
    }
  });
  me.sum = [...(parts.sum ?? [])].map(s => s.replace(/^[-•*] ?/, '')).join(' ');
  if (!me.sum && spare.join(' ').length > 60) me.sum = spare.splice(0).join(' ');
  const { jobs, left } = readJobs(parts.work ?? []);
  me.work = jobs;
  // In a two-column resume the name can land anywhere. An email address like marcus.hill@ gives it away.
  if (!me.name && me.email) {
    const user = me.email.split('@')[0].toLowerCase();
    const found = all.find(s => /^\p{Lu}[\p{L}.' -]+$/u.test(s) && s.split(' ').length > 1 && s.split(' ').length < 5 && s.toLowerCase().split(/[ .-]+/).filter(w => w.length > 2 && user.includes(w)).length > 1); // prettier-ignore
    if (found) me.name = nice(found);
  }
  const schooling = readSchools(parts.school ?? []);
  me.schools = schooling.schools;
  me.cards = (parts.cards ?? [])
    .map(s => trim(s.replace(/^[-•*] ?/, '')))
    .filter(Boolean)
    .map(s => {
      const until = s.match(
        /,?\s*\(?\b(?:exp(?:ires|iration|\.)?|valid (?:until|through)|vence):?\s*([\w/ ]*\d{2,4})\)?/i,
      );
      return { ...emptyCard(), name: trim(until ? s.replace(until[0], '') : s), until: until?.[1] ?? '' };
    });
  me.skills = [...new Set(items(parts.skills ?? []))].slice(0, 60);
  me.langs = items(parts.langs ?? []).join(', ');
  me.more = more.filter(x => x.lines.length).map(x => ({ head: x.head, lines: x.lines.map(s => s.replace(/^[-•*] ?/, '')).join('\n') })); // prettier-ignore
  return {
    me,
    left: [...left, ...spare, ...schooling.unplaced].filter(x => x.toLowerCase() !== me.name.toLowerCase()),
  };
}
