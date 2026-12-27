// Reads every Workday employer inside one short run.
//
// Workday counts requests from GitHub's shared computers together, so one run rarely reaches everyone. The order matters:
//   1. List employers, starting with whoever has waited longest and the local ones (the city, the counties, the schools).
//   2. Read postings, nearby ones first, taking one from each employer in turn.
// Whatever is left when time runs out waits for the next run. An employer that says "too many" is left alone for a while,
// and one whose site asks for a person is left alone until the next run.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { daysBetween, sleep, manners, UA } from './lib.mjs';
import { planWorkday, readWorkday, finishWorkday, due } from './sources/workday.mjs';

const RULES = 'history/robots.json';

/** The same list, starting with a different one each day, so none is always the one that runs out of time. */
export const turn = (list, day) => {
  const n = (Math.floor(Date.parse(day) / 864e5) * 7) % list.length;
  return [...list.slice(n), ...list.slice(0, n)];
};

/** Polite requests: `read` gets a page, `search` asks a Workday search. Both give up when `stop` comes. */
function politely(stop) {
  const { env } = process; // tests set these to go faster
  const polite = manners({
    gap: +(env.GAP ?? 450),
    hostGap: +(env.GAP ?? 1200),
    rest: +(env.REST ?? 150000),
    until: stop,
    log: message => console.log(new Date().toISOString().slice(11, 19), message),
  });
  const request = async (url, options) => {
    const answer = await polite.get(url, u =>
      fetch(u, {
        ...options,
        headers: { 'user-agent': UA, ...options.headers },
        signal: AbortSignal.timeout(45000),
      }),
    );
    if (answer.ok) return answer;
    throw Object.assign(new Error(`${answer.status} from ${new URL(url).host}`), { status: answer.status });
  };
  const heard = new Map(); // the same question is never asked twice in a run
  return {
    polite,
    read: async url => (await request(url, {})).text(),
    async search(url, question) {
      const body = JSON.stringify(question);
      if (!heard.has(url + body)) {
        const headers = { 'content-type': 'application/json', accept: 'application/json' };
        heard.set(url + body, await (await request(url, { method: 'POST', headers, body })).json());
      }
      return heard.get(url + body);
    },
  };
}

/** Reads lists of postings. An employer's robots.txt changes rarely, so it's kept for a week. */
async function listReader({ employers, read, today }) {
  const rules = await readFile(RULES, 'utf8').then(JSON.parse, () => ({}));
  const sites = employers.flatMap(e => e.sites);
  const seen = new Map();
  const list = async url => {
    if (seen.has(url)) return seen.get(url);
    const isRules = url.endsWith('/robots.txt');
    if (isRules && rules[url] && daysBetween(rules[url].day, today) < 7) return rules[url].text;
    const text = await read(url);
    seen.set(url, text);
    if (isRules) {
      const useful = l => !/^\s*sitemap/i.test(l) || sites.some(site => l.includes(`/${site}/`));
      rules[url] = { day: today, text: text.split(/\r?\n/).filter(useful).join('\n') };
    }
    return text;
  };
  return { list, saveRules: () => writeFile(RULES, JSON.stringify(rules, null, 1)) };
}

/**
 * @param employers the "workday" list in employers.json
 * @param lastRead  (employer id) => the last day its list was read, or ''
 * @param oldBy     (employer id) => the jobs we already had from it
 * @param places    what we've learned about branches whose names don't say where they are
 * @param step      records one employer's result (see run.mjs)
 * @param stop      the time to finish by
 */
export async function allWorkday({ employers, lastRead, oldBy, places, step, stop, today }) {
  if (!employers.length) return;
  const { polite, read, search } = politely(stop);
  const { list, saveRules } = await listReader({ employers, read, today });
  const homepage = e => `https://${e.host}/`;
  const readToday = e => lastRead(e.id) === today;
  const waiting = turn(employers, today).sort(
    (a, b) => readToday(a) - readToday(b) || !!a.many - !!b.many || lastRead(a.id).localeCompare(lastRead(b.id)),
  );
  const plans = new Map(); // employer id: its plan, or the error it gave
  const postings = [];
  let done = 0;
  let working = 0;

  // The next thing to do whose employer may be asked right now.
  const next = () => {
    const i = waiting.findIndex(e => polite.free(homepage(e)) === 0);
    if (i >= 0) return { employer: waiting.splice(i, 1)[0] };
    const k = postings.findIndex(p => polite.free(p.x.url) === 0);
    return k >= 0 ? postings.splice(k, 1)[0] : null;
  };
  const anythingLeft = () => {
    const urls = [...waiting.map(homepage), ...new Set(postings.map(p => p.x.url))];
    return urls.some(url => polite.free(url) < stop - Date.now());
  };

  const listEmployer = async employer => {
    try {
      const plan = await planWorkday(employer, oldBy(employer.id), { fetchText: list, places, ask: search, today });
      plans.set(employer.id, plan);
      const count = {};
      for (const x of plan.todo.values())
        if (due(x, today)) postings.push({ plan, x, n: (count[x.rank] = (count[x.rank] ?? 0) + 1) });
      postings.sort((a, b) => a.x.rank - b.x.rank || a.n - b.n);
      const near = [...plan.todo.values()].filter(x => x.rank === 0).length;
      console.log(`  ${employer.name}: ${plan.seen} listed, ${plan.found} from its search, ${near} nearby`);
    } catch (error) {
      plans.set(employer.id, error);
      const worthAnotherTry = (error.later || error.status >= 500) && polite.free(homepage(employer)) < Infinity;
      if (worthAnotherTry && (employer.tries = (employer.tries ?? 0) + 1) < 8) waiting.push(employer);
    }
  };
  const readPosting = async posting => {
    const { plan, x } = posting;
    if (x.key && places[x.key] === 0) return; // another posting showed this branch is elsewhere
    done++;
    await readWorkday(plan, x, today, { fetchText: read, places });
    if (plan.todo.has(x.url) && (x.tries = (x.tries ?? 0) + 1) < 3) postings.push(posting);
  };

  const worker = async () => {
    while (Date.now() < stop) {
      const job = next();
      if (!job) {
        if (!working && !anythingLeft()) return;
        await sleep(Math.min(1000, +(process.env.REST ?? 1000)));
        continue;
      }
      working++;
      try {
        await (job.employer ? listEmployer(job.employer) : readPosting(job));
      } finally {
        working--;
      }
    }
  };
  await Promise.all([1, 2, 3, 4].map(worker));

  await mkdir('history', { recursive: true });
  await saveRules();
  const listed = [...plans.values()].filter(p => p.todo).length;
  console.log(
    `Workday: listed ${listed} of ${employers.length} employers and read ${done} postings in ${polite.asked} requests; ` +
      `${postings.length} left for later; turned away ${polite.busy} times`,
  );
  for (const e of employers)
    await step(e.id, e.name, async () => {
      const plan = plans.get(e.id);
      if (!plan?.todo) throw plan ?? new Error('not reached this time');
      return finishWorkday(plan);
    });
}
