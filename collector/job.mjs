// What a job looks like once it's collected. Every source returns jobs in this shape, and the website reads the same fields.
import { metro, inOurState, HOME } from '../public/places.js';

/** Fills in the fields a source couldn't. */
export const shape = facts => ({
  id: '',
  src: '',
  emp: '',
  title: '',
  url: '',
  loc: '',
  town: null,
  posted: null,
  closes: null,
  open: false,
  pay: null,
  hours: null,
  shifts: [],
  cat: 'other',
  edu: null,
  entry: false,
  lic: [],
  checks: [],
  skills: [],
  perks: [],
  contact: {},
  sum: '',
  staged: false,
  full: true,
  field: null,
  ...facts,
});
// Employers' titles, without codes, stars and doubled spaces.
export const tidy = t =>
  t
    .replace(/^[A-Z]{2,5}: US - /, '')
    .replace(/\s+/g, ' ')
    .replace(/\*+/g, '')
    .replace(/\)\)$/, ')')
    .trim();

/** The nearby town a posting is in, HOME for work from home, or something false when it's elsewhere. */
// Work-from-home jobs count when the employer names our state, or when we've chosen to list its nationwide ones.
export const nearby = (place, employer) => {
  const where = metro(place);
  return where === HOME ? (employer.home || inOurState(place) ? HOME : false) : where;
};
