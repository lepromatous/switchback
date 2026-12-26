// Finds the things a person might share with someone at an employer: a place they both worked, or a school.
// Everything runs on the person's own device. It only builds a search for them to open in their own LinkedIn.
import settings from './community/settings.js';
import { TOWNS, FAR } from './community/towns.js';

const clean = s =>
  String(s ?? '')
    .replace(/^[\s•*\-–—|,]+|[\s|,.;:\-–—]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
const DATE =
  /\b(19|20)\d\d\b|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.? ?(19|20)?\d*\b|\b(present|current|now)\b/i;
const states = settings.states.flatMap(x => [x.code, x.name]).join('|');
const towns = [...Object.keys(TOWNS), ...FAR].join('|') + '|' + states;
const SCHOOL = /\b(university|college|institute|academy|high school|school of|universidad|colegio)\b/i;
const NOTPLACE = new RegExp(
  `^((remote|full.?time|part.?time|temporary|seasonal|contract|experience|education|skills|summary|references?|work|employment|professional)\\b.*|(${towns}|usa)( (${states}))?)$`,
  'i',
);
const PAPER = /\b(diploma|degree|ged|graduate|certificate|bachelor|master|associate)\b/i;
const TITLE =
  /\b(associate|assistant|manager|supervisor|cook|driver|custodian|janitor|nurse|aide|teacher|cashier|clerk|technician|engineer|director|analyst|specialist|lead|representative|coordinator|worker|server|guard|officer|intern|scientist|developer|therapist|owner|operator|mechanic|housekeeper|professor|consultant|administrator)\b/i;
export function ties({ resume = '', work = [], school = '' } = {}) {
  const places = work.map(w => clean(w.place));
  const schools = school ? [clean(school.split(/[,;\n]/).find(x => SCHOOL.test(x)) ?? '')] : [];
  for (const raw of String(resume).split('\n')) {
    const line = clean(raw);
    if (!line || line.length > 140 || (/[.!?]$/.test(raw.trim()) && line.split(' ').length > 9)) continue;
    const parts = line
      .split(/\s*[|,•·\t]\s*|\s+[-–—]\s+|\s{2,}|\s+at\s+/)
      .map(clean)
      .filter(x => x.length > 2);
    const s = parts.find(
      x =>
        SCHOOL.test(x) &&
        x.split(' ').length > 1 &&
        x.split(' ').length < 9 &&
        !TITLE.test(x) &&
        !PAPER.test(x) &&
        !/^high school$/i.test(x),
    );
    if (s) {
      schools.push(s.replace(DATE, '').trim());
      continue;
    }
    // "Custodian, Aurora Public Schools, 2019-2024": the part that isn't the title, the date or the town.
    if (parts.length > 1 && DATE.test(line) && TITLE.test(line)) {
      const p = parts.find(
        x =>
          !TITLE.test(x) &&
          !DATE.test(x) &&
          !NOTPLACE.test(x) &&
          !/\d{3}/.test(x) &&
          /^[A-Z]/.test(x) &&
          x.split(' ').length < 7,
      );
      if (p) places.push(p);
    }
  }
  const once = l => {
    const seen = new Set();
    return l.filter(x => x && x.length > 2 && !seen.has(x.toLowerCase()) && seen.add(x.toLowerCase()));
  };
  return { places: once(places).slice(0, 4), schools: once(schools).slice(0, 2) };
}
export const peopleSearch = (...words) =>
  'https://www.linkedin.com/search/results/people/?keywords=' +
  encodeURIComponent(
    words
      .filter(Boolean)
      .map(w => (/\s/.test(w) ? `"${w}"` : w))
      .join(' '),
  );
