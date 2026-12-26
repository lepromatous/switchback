// Jobs that fit one person, worked out on their own device from their resume, the work they tapped, or the kinds they chose.
// Every match can say why. With nothing to go on it returns nothing, because a list for nobody in particular helps nobody.
import { GROUPS, plain, rate, tagsOf } from './find.js';
import { gap, hourly, miles, real } from './score.js';
import { TOWNS as PLACES } from './places.js';
import settings from './community/settings.js';

// What each kind of work on the "build a resume" page is called in the search engine.
const ROLE = {
  cleaning: ['janitor'],
  food: ['cook', 'server', 'food'],
  care: ['caregiver', 'cna'],
  warehouse: ['warehouse', 'forklift'],
  construction: ['construction'],
  repair: ['maintenance', 'mechanic'],
  driving: ['driver'],
  store: ['retail', 'custserv', 'reception'],
  office: ['admin', 'reception'],
  health: ['medassist', 'cna'],
  home: ['childcare', 'janitor'],
};
const LOOSE = new Set(['manager', 'government', 'spanish', 'hospital', 'environment', 'energy', 'trades', 'arts']); // too broad to say what someone does
const ours = [settings.city, ...Object.keys(PLACES), ...settings.states.map(x => x.name)].join('|').toLowerCase();
const WHERE = new RegExp(
  `\\b(school|university|college|hospital|health|clinic|inc|llc|corp|company|co|district|department|dept|center|centre|church|restaurant|hotel|bank|group|services|systems|solutions|partners|association|foundation|institute|agency|city|county|state|usa|${ours}|s\\.?a\\.?)\\b\\.?$|^(restaurante?|escuela|colegio|universidad|hospital|hotel|iglesia|transportes|empresa|tienda|university|school|city|county|state) `,
  'i',
);
const SCHOOL =
  /\b(diploma|degree|bachelor|master|doctorate|associate'?s? (of|in|degree)|ph\.?d|m\.?p\.?h|b\.?[as]\.?|m\.?[as]\.?|ged|coursework|gpa|graduated|university of|college of)\b/i;
const YEAR = /\b(19|20)\d\d\b|\bpresent\b|\bcurrent\b|\btoday\b|\bpresente\b|\bactual\b/i;
const HEADS = [
  ['school', /^(education|school|training|academic|educaci|escuela|estudios|formaci)/i],
  [
    'other',
    /^(publications?|references|awards|honors|languages|hobbies|interests|volunteer|presentations|grants|idiomas|referencias)/i,
  ],
  [
    'work',
    /^(work|experience|employment|professional|career|history|positions?|jobs|experiencia|trabajo|historial|empleo)/i,
  ],
];

// Words that name a person at work ("cook", "manager", "cajera"), so a company name isn't taken for a job.
const PERSON =
  /\b(\p{L}*(er|or|ist|ian|yst|eer|ier|ant|ent|man|woman|person|ero|era|ora|ista|ante|ente)|mecanic[oa]|medic[oa]|nurse|chef|cook|clerk|aide|tech|guard|crew|hand|rep|lead|leader|chief|head|associate|executive|representative|mechanic|medic|paramedic|apprentice|trainee|intern|staff|host|hostess|waitress|steward|cashier|maid|porter|custodian|professor|faculty|fellow|specialist|operative|supervisor|rn|lpn|cna|md|emt|chofer|maestr[oa]|enfermer[oa]|limpieza)s?\b/iu;
const NOT =
  /\b(center|centre|supply|supplier|water|power|summer|winter|department|management|government|entertainment|equipment|development|investment|restaurante?|chief \w+ office|september|october|november|december)\b/giu;
const isPerson = x => PERSON.test(plain(x).replace(NOT, ' '));
const groupsOf = x => {
  const p = plain(x);
  const g = Object.values(GROUPS)
    .filter(g => !LOOSE.has(g.id) && (g.re.test(p) || g.say.some(y => y.length > 3 && ` ${p} `.includes(` ${y} `))))
    .map(y => y.id)
    .filter(y => y !== 'parapro' || /teach|para|class|school|educat/.test(p));
  const sure = g.filter(y => !VAGUE.has(y));
  return sure.length ? sure : g;
};
// When a resume has no clear job titles, the kinds of work it talks about most.
function talk(text) {
  const p = ` ${plain(text).replace(/[^a-z0-9]+/g, ' ')} `;
  const all = Object.values(GROUPS)
    .filter(g => !LOOSE.has(g.id) && !VAGUE.has(g.id))
    .map(g => {
      const hits = g.say
        .filter(y => y.length > 5)
        .map(y => [y, p.split(` ${y} `).length - 1])
        .filter(x => x[1])
        .sort((a, b) => b[1] - a[1]);
      return { id: g.id, said: hits[0]?.[0], n: hits.reduce((a, x) => a + x[1], 0) };
    });
  return all
    .filter(x => x.n > 1)
    .sort((a, b) => b.n - a.n)
    .slice(0, 3)
    .map(x => ({ said: x.said[0].toUpperCase() + x.said.slice(1), groups: [x.id], w: 0.65 }));
}
// The job titles someone has held, newest first, as they wrote them.
export function titles(resume) {
  const lines = String(resume ?? '')
    .split('\n')
    .map(s => s.trim());
  const out = [];
  let part = 'work';
  let full = [];
  lines.forEach((s, i) => {
    const head = s.length < 45 && !YEAR.test(s) && !/[,|]/.test(s) && HEADS.find(x => x[1].test(s));
    if (head) part = head[0];
    else if (s) full.push({ s, part, dated: YEAR.test(s) });
  });
  full.forEach(({ s, part, dated }, i) => {
    if (
      part !== 'work' ||
      s.length > 130 ||
      /^[-•]/.test(s) ||
      (/[.!?]$/.test(s) && !dated) ||
      (SCHOOL.test(s) && !/^(assistant|associate|adjunct|full)? ?(professor|teacher|instructor)/i.test(s))
    )
      return;
    const by =
      dated || full[i + 1]?.dated || full[i - 1]?.dated || (full[i + 2]?.dated && !/^[-•]/.test(full[i + 1].s));
    const intro = i > 0 && i < 4;
    if (!by && !intro) return;
    let up = '';
    let soft = null;
    for (const bit of s.split(/\s*[|•·,;–—()]\s*|\s+-\s+|\s+(?:at|en|@)\s+/)) {
      const x = bit.trim();
      if (
        x.length < 2 ||
        x.length > 60 ||
        x.split(' ').length > 7 ||
        YEAR.test(x) ||
        /@|\d{3}/.test(x) ||
        (WHERE.test(x) && !isPerson(x))
      )
        continue;
      const g = groupsOf(x);
      const said = up ? `${up}, ${x}` : x;
      if (!g.length) {
        up =
          LEAD.test(x) || /^(owner|co-?owner|founder|self[- ]employed|independent contractor|due[nñ][oa])$/i.test(x)
            ? x
            : up;
        continue;
      }
      if (!isPerson(said) && !soft) continue;
      if (!soft && g.every(y => VAGUE.has(y))) {
        soft = { said, groups: g, line: s };
        continue;
      } // "Associate Professor" alone says little: look at what comes next
      if (soft) {
        if (!g.some(y => VAGUE.has(y))) soft = { said: `${soft.said}, ${x}`, groups: g, line: s };
        break;
      }
      if (!out.some(o => plain(o.said) === plain(said))) out.push({ said, groups: g, line: s });
      break;
    }
    if (soft && !out.some(o => plain(o.said) === plain(soft.said))) out.push(soft);
  });
  return out.slice(0, 8);
}
const NURSE = /\b(nurs(e|es|ing)|RNs?|CNA|LPN|LVN)\b/i;
// Work that takes its own license or training: what the title says, and what the resume has to show.
const NEED = [
  [
    /\b(COTA|occupational therap|speech|SLP|physical therap|PTA)\b/i,
    /occupational|speech|physical therap|\b(COTA|SLP|PTA|DPT|OTR)\b/i,
  ],
  [
    /\b([Mm]id-?[Ll]evel [Pp]rov\w*|[Aa]dvanced [Pp]ractice|[Nn]urse [Pp]ractitioner|[Pp]hysician [Aa]ssistant|NP|PA|APP|CRNA)\b/,
    /nurse practitioner|physician assistant|\b(NP|PA-?C|APRN|CRNA|FNP)\b/i,
  ],
  [/pharmacist/i, /pharmacist|pharm\.?d/i],
  [/\b(attorney|lawyer|judge|magistrate|counsel)\b/i, /attorney|lawyer|counsel\b|\bJ\.?D\b|juris/i],
  [
    /\baccount (executive|manage(r|ment))|\bsales (executive|engineer|director|manager)|\bbusiness development/i,
    /\bsales\b|account (executive|manager)|business development|\bventas\b/i,
  ],
  [/\barchitect\b/i, /architect|engineer|developer|programmer/i],
  [
    /\b(PLM|systems?|network|database|salesforce) administrator/i,
    /administrator|information technology|\bIT\b|help ?desk/,
  ],
  [/\b(dentist|hygienist)\b/i, /dentist|hygienist/i],
  [/\bengineer(ing)?\b/i, /engineer|developer|programmer/i],
  [/veterinarian\b/i, /veterinarian|\bDVM\b/i],
];
const HELD = {
  rn: /\bRN\b|registered nurse/i,
  lpn: /\bLPN\b|licensed practical nurse/i,
  cna: /\bCNA\b|certified nurs\w+ (aide|assistant)/i,
  cdl: /\bCDL\b|commercial driver/i,
  md: /\bM\.?D\.?\b|\bD\.O\.\b|physician/,
  teach: /teach(ing|er'?s?) (licen|certif)|licensed teacher/i,
};
const VAGUE = new Set(['teacher', 'engineer', 'data', 'food', 'medassist', 'trades']);
const LEAD =
  /\bstaff (software|machine|data|engineer|decision|flight|product)|\b(director|manager|supervisor|senior|sr|lead|principal|chief|head|vice president|vp|executive)\b/i;
const TOP = /\b(director|chief|head of|vice president|vp|president)\b/i;

export function know(me = {}, kinds = []) {
  const text = me.resume ?? '';
  const off = new Set((me.not ?? []).map(plain));
  const read = titles(text);
  const kept = [
    ...(me.did ?? []).map(said => ({ said, groups: groupsOf(said) })),
    ...(read.length ? read : talk(text)),
  ].filter(x => !off.has(plain(x.said)));
  const from = kept;
  const roles = (me.work ?? []).filter(w => w.role && ROLE[w.role]);
  const all = text + '\n' + (me.work ?? []).map(w => `${w.title} ${w.own}`).join('\n') + '\n' + (me.school ?? '');
  const work = [
    ...from.map((x, i) => ({ said: x.said, groups: x.groups, w: x.w ?? Math.max(0.45, 1 - i * 0.15) })),
    ...roles.flatMap((r, i) => {
      const x = r.title && titles(`${r.title}, 2020`)[0];
      return [
        { said: r.title || null, role: r.role, groups: x ? x.groups : ROLE[r.role], w: Math.max(0.45, 1 - i * 0.15) },
      ];
    }),
  ];
  return {
    work,
    kinds,
    tags: new Set(tagsOf(all)),
    any: !!(work.length || kinds.length),
    held: k => (me.have ?? []).includes(k) || !!HELD[k]?.test(all),
    degree: /\b(bachelor|master|doctor|ph\.?\s?d|m\.?p\.?h|m\.?b\.?a|m\.?d|b\.?[as]\.?|m\.?[as])\b/i.test(all),
    leads: LEAD.test(from.map(x => x.line ?? x.said).join(' ')),
    top: TOP.test(from.map(x => x.line ?? x.said).join(' ')),
    said: new Set(
      from
        .slice(0, 5)
        .flatMap(x => plain(x.said).split(/[^a-z0-9]+/))
        .filter(w => w.length > 3 && !LEAD.test(w)),
    ),
    text: all,
  };
}
// Returns [{ j, why: { said } | { role } | { kind } }], best first.
export function fit(jobs, k, today, { town = '', inKind = (j, x) => j.cat === x, done = () => false } = {}) {
  if (!k.any) return [];
  const here = PLACES[town];
  const found = [];
  for (const j of jobs) {
    if (done(j)) continue;
    const left = j.closes ? gap(today, j.closes) : 9;
    if (left < 0) continue;
    if (k.work.length && NEED.some(([a, b]) => a.test(j.title) && !b.test(k.text))) continue;
    if (/\bCDL\b/.test(j.title) && !k.held('cdl')) continue;
    if (
      (j.lic ?? []).some(l => HELD[l] && !k.held(l)) ||
      (NURSE.test(j.title) &&
        !(/\b(CNA|LPN|LVN)\b|practical nurse|nurs\w* (assistant|aide)/i.test(j.title)
          ? /\bCNA\b|nurs\w* (assistant|aide)/i.test(j.title)
            ? k.held('cna') || k.held('rn')
            : k.held('lpn') || k.held('rn')
          : k.held('rn'))) ||
      (j.cat === 'physician' &&
        !k.held('md') &&
        !k.kinds.includes('physician') &&
        !/nurse practitioner|physician assistant/i.test(k.text))
    )
      continue;
    if (k.work.length && ['bach', 'adv'].includes(j.edu) && !k.degree) continue;
    let s = 0;
    let why = null;
    for (const x of k.work) {
      const r = x.groups.length
        ? Math.max(...x.groups.map(id => rate({ ...j, tags: [] }, { group: GROUPS[id], said: GROUPS[id].say[0] })))
        : plain(x.said)
              .split(/[^a-z0-9]+/)
              .filter(w => w.length > 2)
              .every(w => plain(j.title).includes(w))
          ? 4
          : 0;
      const v = x.w * (r >= 3 ? 10 : r === 2 ? 5 : 0);
      if (v > s) {
        s = v;
        why = x.said ? { said: x.said } : { role: x.role };
      }
    }
    const kind = k.kinds.find(x => inKind(j, x));
    if (kind) {
      s += 6;
      why ??= { kind };
    }
    if (!why) continue;
    const words = new Set(plain(j.title).split(/[^a-z0-9]+/));
    s += Math.min(4, [...k.said].filter(w => words.has(w)).length * 3);
    if (k.work.length) s += Math.min(2.4, (j.tags ?? []).filter(x => k.tags.has(x)).length * 0.8);
    if (k.work.length) {
      if (TOP.test(j.title) !== k.top) s -= TOP.test(j.title) ? 6 : 1.5;
      else if (LEAD.test(j.title) && !k.leads) s -= 3;
    } else s += LEAD.test(j.title) ? -3 : j.entry ? 1.5 : 0;
    const r = real(j, today);
    s +=
      (r.level === 'good' ? 1 : 0) +
      (j.pay ? 1 : 0) -
      r.ask.length * 0.7 +
      (r.good.includes('fresh') ? 0.5 : 0) +
      (j.full ? 0.5 : 0);
    if (here && PLACES[j.town]) {
      const d = miles(here, PLACES[j.town]);
      s += d <= 6 ? 2 : d <= 12 ? 1 : d > 25 ? -2 : 0;
    }
    // A senior job has to fit better than others when the resume shows no one led. People can sort by pay, which would
    // otherwise put these thin matches first.
    const enough = k.work.length && LEAD.test(j.title) && !k.leads ? 7 : 5.5;
    if (s >= enough) found.push({ j, why, s });
  }
  const used = {};
  const seen = new Set();
  const out = [];
  const rest = [];
  for (const x of found.sort(
    (a, b) => b.s - a.s || (hourly(b.j.pay) || 0) - (hourly(a.j.pay) || 0) || a.j.id.localeCompare(b.j.id),
  )) {
    const same = x.j.emp + plain(x.j.title);
    if (seen.has(same)) continue;
    seen.add(same);
    const n = (used[x.j.emp] = (used[x.j.emp] ?? 0) + 1);
    (n > 2 ? rest : out).push(x);
  }
  return [...out, ...rest]; // no more than two from one employer until everyone has had a turn
}
