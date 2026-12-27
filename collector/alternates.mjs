// A public career page may cover only part of an employer's hiring. It can confirm individual
// postings, but it cannot tell us when the other postings closed.
import { daysBetween, sleep } from './lib.mjs';
import { boardJobs, careerJobs, featuredJobs, targetJobs } from './sources/employer-pages.mjs';
import { hospitalJobs } from './sources/hospitals.mjs';

export function retained(old, day, today, days = 14) {
  return old.filter(j => {
    const seen = j.lastConfirmed ?? day;
    return seen && daysBetween(seen, today) <= days && !(j.closes && j.closes < today);
  });
}

export function supplement(old, day, today, lists) {
  const kept = new Map(retained(old, day, today).map(j => [j.id, { ...j, lastConfirmed: j.lastConfirmed ?? day }]));
  const confirmed = new Set();
  for (const job of lists.flat()) {
    if (confirmed.has(job.id)) continue;
    const prior = kept.get(job.id);
    // Keep pay, requirements and dates from a detailed posting when the feed supplies only a title.
    const merged = prior?.full && !job.full
      ? { ...prior, title: job.title, town: job.town, url: job.url, posted: job.posted ?? prior.posted }
      : { ...job };
    delete merged.lastConfirmed;
    kept.set(job.id, merged);
    confirmed.add(job.id);
  }
  return { jobs: [...kept.values()], confirmed: confirmed.size };
}

// Start independent sources in parallel with Workday. Serialize all Waypoint queries behind
// the daily HCA and UCHealth imports, which share the same 60 requests/minute allowance.
export function alternateFeeds(employers, { hospitals, last, oldBy, today, stop }) {
  const pending = new Map();
  let queue = hospitals;
  for (const e of employers) {
    const was = last(e.id);
    if ((!was?.problem && !was?.backup) || was.attempted === today || (was.backup && was.day === today)) continue;
    const feeds = [];
    const start = async (name, load) => {
      try {
        const jobs = await load();
        if (jobs.length) return { name, jobs };
      } catch (error) {
        console.warn('Alternate feed', e.name, name, error.message);
      }
    };
    if (e.featured) feeds.push(start('careers', () => featuredJobs(e, { stop })));
    if (e.board) feeds.push(start('careers', () => boardJobs(e, { stop })));
    if (e.careers) feeds.push(start('careers', () => careerJobs(e, { stop })));
    if (e.targetState) feeds.push(start('careers', () => targetJobs(e, oldBy(e.id), { stop })));
    if (e.waypoint) {
      queue = queue.then(async () => {
        if (Date.now() + 15000 >= stop) return;
        const result = await start('Waypoint', () => hospitalJobs(e, { stop, today }));
        await sleep(1100);
        return result;
      });
      feeds.push(queue);
    }
    if (feeds.length) pending.set(e.id, Promise.all(feeds).then(results => results.filter(Boolean)));
  }
  return pending;
}
