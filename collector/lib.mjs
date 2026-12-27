// Small helpers. No packages to install, so nothing to update or break.
import settings from '../public/community/settings.js';

// Says honestly who is asking, so an employer can look us up.
export const UA = `Switchback/1.0 (free community job site; ${settings.address})`;
export const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function get(url, { headers = {}, tries = 3, timeout = 45000 } = {}) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': UA, ...headers }, signal: AbortSignal.timeout(timeout) });
      if (r.ok) return await r.text();
      last = new Error(`${r.status} from ${new URL(url).host}`);
      last.status = r.status;
      if ([400, 401, 403, 404, 410].includes(r.status)) throw last; // asking again won't help
    } catch (e) {
      last = e;
      if (e.status && e.status < 429) throw e;
    }
    await sleep(2000 * (i + 1));
  }
  throw last;
}

const NAMED = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  rsquo: '’',
  lsquo: '‘',
  ldquo: '“',
  rdquo: '”',
  ndash: '–',
  mdash: '—',
  bull: '•',
  middot: '·',
  eacute: 'é',
  ntilde: 'ñ',
};
export const decode = s =>
  String(s ?? '')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&([a-z]+);/gi, (m, n) => NAMED[n.toLowerCase()] ?? m);

// Markup to plain lines. Block endings become line breaks so labels stay apart from their values.
export const text = html =>
  decode(
    String(html ?? '')
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<\s*(br|\/p|\/li|\/div|\/h\d|\/tr|h\d|li|p|div)\b[^>]*>/gi, '\n')
      .replace(/<[^>]+>/g, ''),
  )
    .replace(/[ \t\u00a0]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{2,}/g, '\n')
    .trim();

export const tag = (xml, name) => {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'));
  if (!m) return '';
  const c = m[1].match(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/);
  return c ? c[1] : decode(m[1]);
};

// Workday hosts most big employers, each at its own address. Requests are spaced out overall and per employer.
// An employer that answers "too many" is left alone for a few minutes while the others go on, then asked again,
// and after `most` such answers it's left alone until tomorrow.
export function manners({
  gap = 450,
  hostGap = 1200,
  rest = 150000,
  most = 6,
  wait = sleep,
  now = Date.now,
  until = Infinity,
  log = () => {},
} = {}) {
  let next = 0;
  let asked = 0;
  let busy = 0;
  const hosts = new Map();
  const of = url => {
    const h = new URL(url).host;
    if (!hosts.has(h)) hosts.set(h, { at: 0, no: 0, last: -Infinity });
    return hosts.get(h);
  };
  return {
    get asked() {
      return asked;
    },
    get busy() {
      return busy;
    },
    // Milliseconds until this employer may be asked again. Infinity: not today.
    free(url) {
      const h = of(url);
      return h.no >= most ? Infinity : Math.max(0, h.at - now());
    },
    async get(url, fetchOnce) {
      const h = of(url);
      const t = Math.max(now(), next, h.last + hostGap);
      if (h.no >= most || h.at > now() || t > until)
        throw Object.assign(new Error('left alone for now'), { later: true });
      next = t + gap;
      h.last = t;
      await wait(t - now());
      asked++;
      const r = await fetchOnce(url);
      if (r.status !== 429 && r.status !== 503) return r;
      busy++;
      // A "prove you're a person" check isn't ours to pass, and asking again won't change it. Try once more next run.
      const check = r.headers?.get?.('cf-mitigated') === 'challenge';
      h.no = check ? most : h.no + 1;
      const ask = +(r.headers?.get?.('retry-after') ?? 0) * 1000;
      h.at = now() + Math.max(ask, rest);
      if (!check && (h.no === 1 || h.no === most))
        log(
          `${r.status} from ${new URL(url).host} (answer ${h.no}, server ${r.headers?.get?.('server') ?? '?'}, retry-after ${ask / 1000 || 'none'}): ${String(
            (await r.text?.().catch(() => '')) ?? '',
          )
            .replace(/<[^>]+>|\s+/g, ' ')
            .trim()
            .slice(0, 120)}`,
        );
      throw Object.assign(new Error(check ? 'asks for a person' : `too busy (${r.status})`), {
        status: r.status,
        later: true,
      });
    },
  };
}

// Today's date where the community is, not where the computer is.
export const localDay = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: settings.timeZone }).format(d);
export const addDays = (day, n) => {
  const d = new Date(day + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
export const daysBetween = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
const MON = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
// "Fri, 22 Jan 2027 17:00:00:0" keeps its own calendar day: no time zone shifting.
export const feedDay = s => {
  const m = String(s).match(/(\d{1,2}) (\w{3})\w* (\d{4})/);
  if (!m) return null;
  const k = MON.indexOf(m[2].toLowerCase());
  return k < 0 ? null : `${m[3]}-${String(k + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
};

export function robotsAllows(robots, path) {
  // Longest matching rule wins, in the group that applies to everyone.
  let on = false;
  let group = false;
  let best = { len: -1, ok: true };
  for (const line of robots.split(/\r?\n/)) {
    const m = line.replace(/#.*/, '').match(/^\s*(user-agent|allow|disallow)\s*:\s*(.*?)\s*$/i);
    if (!m) continue;
    const k = m[1].toLowerCase();
    if (k === 'user-agent') {
      on = group ? on || m[2] === '*' : m[2] === '*';
      group = true;
      continue;
    }
    group = false;
    if (!on || !m[2]) continue;
    const re = new RegExp(
      '^' +
        m[2]
          .replace(/[.+?^{}()|[\]\\]/g, '\\$&')
          .replace(/\*/g, '.*')
          .replace(/\\?\$$/, '$'),
    );
    if (re.test(path) && m[2].length > best.len) best = { len: m[2].length, ok: k === 'allow' };
  }
  return best.ok;
}

/** Whether a site's robots.txt lets a collector read this address. A site without one allows everything. */
export async function mayRead(url, ask = get) {
  const { origin, pathname } = new URL(url);
  const robots = await ask(`${origin}/robots.txt`).catch(e => {
    if (e.status === 404) return '';
    throw e;
  });
  return robotsAllows(robots, pathname);
}
