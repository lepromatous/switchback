// What we remember from one run to the next.
import { daysBetween } from './lib.mjs';

const norm = s =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
/** Two postings with the same likeness are the same job, even under different numbers. */
export const likeness = j => [norm(j.emp), norm(j.title), j.town].join('|');

/** One list out of many: no repeats, nothing closed, nothing without a link. */
export function merge(lists, today) {
  const byId = new Map();
  // "Future opportunities" and "general application" postings collect names. There is no job behind them today.
  for (const j of lists.flat())
    if (
      j.title &&
      !/future opportunit|general (application|interest)|talent (pool|community|network)|expression of interest/i.test(
        j.title,
      ) &&
      /^https:\/\//.test(j.url) &&
      !(j.closes && j.closes < today) &&
      !byId.has(j.id)
    )
      byId.set(j.id, j);
  return [...byId.values()];
}

/**
 * Notes when each posting was first seen and when it went away. This is what makes the "is this real?" check possible,
 * and it can't be rebuilt later. Returns the postings that closed, for history/closed.csv.
 */
export function remember(jobs, hist, today, okSources) {
  const live = new Set(jobs.map(j => j.id));
  const closed = [];
  for (const [id, h] of Object.entries(hist)) {
    if (!h.gone && !live.has(id) && okSources.has(h.src)) {
      // A remote job that left our search of a board hasn't necessarily closed.
      if (h.src.startsWith('rb-')) {
        delete hist[id];
        continue;
      }
      h.gone = today;
      closed.push([id, h.src, h.like, h.cat, h.posted ?? '', h.first, today, daysBetween(h.posted ?? h.first, today)]);
    }
    if (h.gone && daysBetween(h.gone, today) > 400) delete hist[id];
  }
  const past = {};
  for (const [id, h] of Object.entries(hist)) if (h.gone) (past[h.like] ??= []).push(h.gone);
  for (const j of jobs) {
    const h = (hist[j.id] ??= { src: j.src, like: likeness(j), cat: j.cat, posted: j.posted, first: today });
    delete h.gone;
    h.last = today;
    j.first = h.first;
    // Taken down and put up again within four months, under a new number.
    j.again = j.via ? 0 : (past[h.like] ?? []).filter(g => g <= j.first && daysBetween(g, j.first) <= 120).length;
  }
  return closed;
}
