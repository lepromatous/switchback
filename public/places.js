// Works out where a job is. Everything local comes from the community folder; this file is the same for every city.
import settings from './community/settings.js';
import { TOWNS, SHARED, LANDMARKS, COUNTIES, FAR } from './community/towns.js';

export { TOWNS };

// The "town" of a job that can be done from home, or anywhere in the country.
export const HOME = 'US-wide or remote';

const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const word = s => new RegExp(`\\b${escape(s)}\\b`, 'i');
const codes = settings.states.map(s => s.code).join('|');
const names = settings.states.map(s => escape(s.name)).join('|');

// "CO" has to be in capitals, because "co" is also short for company.
const OUR_STATE = new RegExp(`\\b(${codes}|${names})\\b`);
const BEFORE_STATE = new RegExp(`([A-Za-z .'-]+?),?\\s+(?:${codes}|${names})\\b`);
const NOT_US = new RegExp(`\\bnon-[A-Z]{2} or (${codes})\\b`, 'i'); // "remote, except California or Colorado"
const CITY = word(settings.city);

/** Does this text name one of our states? */
export const inOurState = text => OUR_STATE.test(String(text ?? ''));

/** The state a town is in, as two letters. */
export const stateOf = name => TOWNS[name]?.[2] ?? settings.states[0].code;

/** "Lakewood, CO", ready for a map or a search. An airport isn't a city, so it becomes the main city. */
export const cityState = name => {
  const real = TOWNS[name] && !/airport/i.test(name) ? name : settings.city;
  return `${real}, ${stateOf(real)}`;
};

// Longer names first, so "North Kansas City" isn't read as "Kansas City". The main city comes last, because its
// name turns up in the names of employers, streets and airports all over the area.
const TOWN_NAMES = Object.keys(TOWNS)
  .filter(name => name !== settings.city)
  .sort((a, b) => b.length - a.length)
  .map(name => [word(name), name]);
const LANDMARK_NAMES = Object.entries(LANDMARKS).map(([says, name]) => [word(says), name]);
const COUNTY_NAMES = Object.entries(COUNTIES).map(([says, name]) => [word(says), name]);
const FAR_NAMES = FAR.length ? new RegExp(`\\b(${FAR.map(escape).join('|')})`, 'i') : /(?!)/;

const unglue = s => String(s ?? '').replace(/([a-z])([A-Z]{2})(?=[ -]\d{5})/g, '$1, $2'); // "DenverCO 80231"
const find = (list, text) => list.find(([pattern]) => pattern.test(text))?.[1];

/** One of our towns, or `fallback` when the text doesn't name one. Use this when the job is known to be in our state. */
export function town(place, fallback = null) {
  const text = unglue(place);
  const landmark = find(LANDMARK_NAMES, text);
  if (landmark) return landmark;
  // Street names can hold town names ("Broomfield Way"), so the piece right before the state is tried first.
  const beforeState = text.match(BEFORE_STATE)?.[1];
  const early = beforeState && find(TOWN_NAMES, beforeState);
  if (early) return early;
  if (!(beforeState && CITY.test(text))) {
    const anywhere = find(TOWN_NAMES, text);
    if (anywhere) return anywhere;
  }
  return find(COUNTY_NAMES, text) ?? (CITY.test(text) ? settings.city : fallback);
}

const STATE_NAMES =
  'Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming|Puerto Rico';
const STATE_CODES =
  'AL|AK|AZ|AR|CA|CO|CT|DE|DC|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY';
export { STATE_NAMES, STATE_CODES };

const COUNTRIES =
  'Canada|Mexico|India|Germany|Ireland|United Kingdom|England|Israel|China|Japan|Costa Rica|Netherlands|Switzerland|Singapore|Poland|Spain|France|Australia';
// A city can hold a state's name ("Kansas City", "Indianapolis"), so our own towns are taken out before looking.
const ELSEWHERE = new RegExp(`\\b(${STATE_NAMES}|${COUNTRIES})\\b`, 'i');
const ELSEWHERE_CODE = new RegExp(`(?:^|[,\\s-])(${STATE_CODES})(?=$|[,\\s\\d-])`);

/**
 * For employers that hire in many states.
 * Returns one of our towns; HOME for jobs that are remote or open nationwide; false when the job is clearly somewhere
 * else; or null when the text doesn't say enough and the posting has to be opened.
 */
export function metro(place) {
  let unclear = false;
  let home = false;
  const whole = unglue(place);
  for (const raw of whole.split(/\s*(?:;|\||(?<![Nn]on-[A-Z]{2} )\bor\b|\s\/\s)\s*/)) {
    const part = raw
      .replace(/\b(USA?|United States( of America)?)\b/gi, ' ')
      .replace(/[\s,()-]+$/, '')
      .trim();
    const ours = OUR_STATE.test(part);
    if (NOT_US.test(part)) continue;
    const at = town(part, null);
    const withoutTown = at ? part.replace(word(at), ' ') : part;
    if (!ours && (ELSEWHERE.test(withoutTown) || ELSEWHERE_CODE.test(withoutTown))) continue;
    if (at && (ours || !SHARED.includes(at))) return at;
    if (/^\W*(remote|anywhere|nationwide|field[- ]based|location flexible)?\W*$/i.test(part) && raw.trim()) home = true;
    else if (ours && /remote|statewide/i.test(part)) home = true;
    else if (!FAR_NAMES.test(part)) unclear = true;
  }
  if (/\b(EU|UK|Europe|EMEA|APAC|LATAM)\b/.test(whole)) return false; // open to people elsewhere in the world
  return home ? HOME : unclear ? null : false;
}

const ABROAD =
  /\b(India|China|Israel|Japan|Korea|Taiwan|Germany|France|Spain|Italy|Poland|Ireland|England|United Kingdom|UK|Canada|Ontario|Mexico|Brazil|Argentina|Colombia|Costa Rica|Netherlands|Belgium|Switzerland|Austria|Sweden|Finland|Denmark|Norway|Czech|Hungary|Romania|Portugal|Greece|Turkey|Singapore|Malaysia|Vietnam|Thailand|Philippines|Indonesia|Hong Kong|Australia|New Zealand|South Africa|Egypt|Dubai|Saudi)\b/i;
/** Clearly another country, going by the words in the address. */
export const abroad = place => ABROAD.test(String(place ?? ''));

const REMOTE_TITLE = /\b(remote|work from home|telework|telecommute|virtual)\b(?! sensing)/i; // "remote sensing" is satellites
const REMOTE_HERE = new RegExp(
  `\\bremote[\\s,(-]*(in )?(the )?(united states|usa?\\b|${names}|(${codes})\\b)|(united states|\\busa?|${names}|\\b(${codes}))[\\s,(-]+remote\\b`,
  'i',
);
/** Can someone here do this job from home? */
export const remote = job =>
  !!job.via ||
  (REMOTE_TITLE.test(job.title) && !/hybrid|virtual (reality|design|desk)/i.test(job.title)) ||
  (job.town === HOME && /remote|home|virtual|anywhere/i.test(job.loc)) ||
  REMOTE_HERE.test(job.loc ?? '');
