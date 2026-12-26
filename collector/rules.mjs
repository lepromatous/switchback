// Written rules that read a posting. No paid model, so no bill, and every answer can be traced to a line here.
import { text } from './lib.mjs';
import settings from '../public/community/settings.js';
import { tagsOf } from '../public/find.js';

const states = settings.states.map(s => s.name).join('|');
const transit = (settings.transitPass ?? [])
  .map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  .concat('free (bus|transit|rail|metro) pass')
  .join('|');

// First match wins, so narrow kinds of work sit above broad ones.
const KINDS = [
  // Phrases that a single word further down would sort wrongly.
  [
    'childcare',
    /\b((assistant|vice) principal\b(?! (engineer|scientist))|principal, |principal(?= (of )?(elementary|middle|high school|secondary|k-8|ece))|dean of (students|culture|instruction)|(after|before)[- ]school|student (support|engagement|success|services)|climate and culture)\b/i,
  ],
  ['care', /\b(resident care|resident assistant|med(ication)? tech(nician)?|medication aide|qmap|caregiver)\b/i],
  ['food', /\b(dining (services?|room|aide|assistant)|dietary aide)\b/i],
  ['safety', /\b(campus safety|patrol officer)\b/i],
  ['cleaning', /^crew lead i+\b/i],
  [
    'childcare',
    /\b(special (education|needs) (para|teaching|assistant)|principal - pool|(enrichment|summer|military) instruct(or|ion)|staff aide|program leader,|extended learning$|restorative practice|school climate|curriculum)/i,
  ],
  ['social', /\bbehavior (analyst|technician)\b/i],
  ['parks', /\b(referee|gameworker|guest artist|artist, guest)\b/i],
  ['safety', /\bcrossing guard\b/i],
  [
    'trades',
    /\b(vehicle (service|maintenance)|preventive maintenance|building automation|(fire alarm|refrigeration|sheet metal|hydronic|irrigation|floor cover)\b)|^technician l\d,/i,
  ],
  [
    'trades',
    /\b(journeyman|ironworker|pipefitter|heavy equipment operator|concrete finisher|laborer (apprentice|foreman)|carpenter)\b/i,
  ],
  [
    'physician',
    /\b(physician(?! (assistant|advisor services|recruit|assist))|surgeon|hospitalist|psychiatrist|anesthesiologist|pediatrician|medical director|nurse practitioner|physician assistant|nurse anesthetist|\bCRNA\b|nurse midwife|fellow APP|(primary care|family medicine|part-time)[^,;]{0,12}\bAPP\b|WHNP|\w*neurologist|advanced practice)\b/i,
  ],
  [
    'legal',
    /\b(attorney|lawyer|paralegal|judge|magistrate|counsel|law clerk|law (student|school|fellow|intern)\w*|litigation (?!finance)|legal (assistant|secretary|receptionist|support|intern|administrat\w+|operations|specialist|services)|judicial (assistant|clerk)|court (clerk|reporter|operations|interpreter|administrat\w+|services|judicial assistant)|clerk of (the )?court|court(room)? deputy|case administrator|docket\w*)\b/i,
  ],
  ['retail', /\bguest advocate\b/i],
  [
    'tech',
    /\b(software|full[- ]stack|front[- ]end|back[- ]end|machine learning|computer vision|kubernetes|devops|site reliability|platform engineer|cloud (support |mission )?engineer|network engineer|(application|product|embedded|enterprise|infrastructure|cyber|mission|kubernetes|data) security|security (engineer|architect)|data (engineer\w*|scien\w*|analyst|architect)|decision scien\w*|database|\bAI\b)/i,
  ],
  [
    'science',
    /\b(research (associate|scientist)|(?<!forensic )(?<!data )(?<!environmental )scientist|bioprocess\w*|biolog(y|ist|ics)|microbiolog\w*|biochem\w*|chemist|chemistry|toxicolog\w*|DMPK|pharmacolog\w*|biostatist\w*|clinical (research|trial|operations|data|development|specialist|programmer|scientist)|medical (science liaison|affairs|writ\w+)|regulatory affairs|pharmacovigilance|drug safety|QA specialist|QC\b|quality control (analyst|micro\w*)|stability program|process development|cell (culture|therapy)|gene therapy|GMP|upstream|downstream|formulation|assay|genom\w*|laborator(y|ies) (scientist|automation|associate))\b/i,
  ],
  [
    'nursing',
    /\b(registered nurse|charge nurse|nurse|nursing|\bRNs?\b|\bLPNs?\b|\bLVN\b|\bCNAs?\b|certified nurs\w+ (aide|assistant))\b/i,
  ],
  [
    'cleaning',
    /\b(custodian|custodial|janitor\w*|housekeep\w*|environmental services (tech\w*|worker|aide|lead|supervisor)|\bEVS\b|cleaner|laundry|linen|(day|night) fl(oa|ao)ter|floater\b(?=.*(time|shift))|(room|house) attendant|day porter|porter\b)\b/i,
  ],
  [
    'food',
    /\b(cook|chef|kitchen|dishwasher|food service\w*|dietary|nutrition services|barista|server|bartender|restaurant|cafeteria|baker|room service|catering|culinary|concessions?|starbucks|food (and|&) beverage|deli\b|banquet|line cook|suites (runner|manager|attendant)|premium clubs|grab & go|(?<!parks )steward)\b/i,
  ],
  [
    'childcare',
    /\b(teacher|paraprofessional|paraeducator|classroom|head start|child ?care|preschool|tutor|instructional|school (aide|bus aide)|early childhood|substitute|educator|professor|faculty|interventionist|dean of students|school director)\b/i,
  ],
  [
    'safety',
    /\b(police|sheriff|deputy sheriff|firefighter|fire fighter|corrections?|correctional|detention|dispatcher|security (officer|guard|specialist)|911|ranger|patrol|lifeguard|park ranger|animal (control|protection) officer|probation officer|air traffic controller|code enforcement|security ambassador|\bPOST certified|investigator|paramedic|\bEMT\b)\b/i,
  ],
  [
    'driving',
    /\b(driver|\bCDL\b|bus operator|train operator|operator, (bus|light rail)|courier|delivery (driver|associate|helper|person)|chauffeur|street maintenance|equipment operator|snow ?plow)\b/i,
  ],
  [
    'engineering',
    /\b((mechanical|electrical|manufacturing|quality|test|process|systems?|propulsion|structures?|structural|aerospace|optical|RF|hardware|design|materials|civil|project|controls|validation|build & test|water|field|operations|operational excellence|algorithm|production|commissioning)\b[^,;]{0,34}\bengineer(ing)?|turbomachinery|avionics|spacecraft|satellite)\b/i,
  ],
  [
    'trades',
    /\b(electrician|electrical trades|traffic signals|plumber|pipefitter|hvac|mechanic|welder|carpenter|maintenance (tech\w*|worker|supervisor|specialist|operator)|facility maintenance|building (engineer|maintenance)|maintenance (attendant|engineer)|(brake|tire|vanbody)\b[^,]{0,12}specialist|property management lead|technician.*(signal|fleet|field|traffic)|(signal|fleet|field|traffic signal) (maintainer|technician)|signal maintainer|locksmith|painter|construction worker|utilities|wastewater|water treatment|stationary engineer|apprentice|roofer|mason|machinist|shop foreman|streets\b.*(worker|operations)|municipal services worker|central plant operator|rolling stock|paint and marking)\b/i,
  ],
  [
    'care',
    /\b(medical assistant|patient care|personal care|hospice|caregiver|home health|phlebotom\w*|surgical tech\w*|radiolog\w*|mammograph\w*|sonograph\w*|respiratory|pharmacy tech\w*|pharmacist|dental|therapist|therapy|patient service\w*|surgery scheduler|pharmacy intern|inpatient pharmacy|clinical|laboratory|lab (tech|scientist|assistant)\w*|sterile processing|behavioral health tech\w*|technician.*behavioral health|medical records|patient access|optometr\w*|dietitian|imaging|\w*psychologist|perfusionist|ultrasound|(CT|MRI|IR|EEG|x-?ray|mammo|nuclear med\w*|telemetry|cath lab|endoscopy)\b[^,;]{0,24}(tech\w*|multimodality|weekend|on-call)|technologist|CVOR|speech[- ]language|medical (scribe|asst)|infection preventionist|patient safety attendant|pre[- ]?(access|admission)|acute care|mental health clinician|\w+ clinician|athletic trainer|critical care|operating room|pathologists. assistant)\b/i,
  ],
  [
    'social',
    /\b(counselor|social work\w*|case manage\w*|caseworker|human services|child (support|welfare|protection)|outreach|peer (support|navigator)|navigator|eligibility|community health|chaplain|interpreter|emergency shelter|crisis|housing(?! stipend)|public health|maternal|injury prevention|pretrial|benefits specialist)\b/i,
  ],
  [
    'warehouse',
    /\b(warehouse|assembly|fabrication|\bCNC\b|press brake|quality (technician|inspector)|site acceptance|laborer|utility worker|mover|stock\w*|material handler|inbound|fulfillment|forklift|picker|packer|shipping|receiving|inventory|materials management|storekeeper|production|assembler|manufactur\w*|machine operator)\b/i,
  ],
  [
    'tech',
    /\b(software|developer|programmer|data (engineer|scientist|analyst|architect)|devops|cyber\w*|network (engineer|admin\w*)|systems? (admin\w*|engineer|analyst)|\bIT\b|information technology|\bGIS\b|applications? administrator|epic analyst|help ?desk|web)\b/i,
  ],
  [
    'parks',
    /\b(fitness|recreation|personal trainer|swim|aquatic\w*|coach|parks?|golf|horticultur\w*|gardener|landscap\w*|grounds?keeper|arborist|forestry|veterinar\w*|animal|behavior and care|zoo\w*|mosquito)\b/i,
  ],
  [
    'retail',
    /\b(cashier|retail|(customer|member) (services?|care|support|experience)|sales (associate|rep\w*)|store|call center|guest service\w*|front desk|night auditor|PBX operator|facility host|guest advocate|merchandise|store associate|shift supervisor|specialty sales|brand ambassador|welcome coordinator|market attendant|receptionist|library page|\bclerk\b|teller|motor vehicle|driver license)\b/i,
  ],
  [
    'legal',
    /\b(attorney|lawyer|paralegal|legal|judge|(?<!(basketball|tennis|food) )court|courtroom|district attorney)\b/i,
  ],
  [
    'engineering',
    /\b(engineer\w*|architect|scientist|forensic|chemist|biolog\w*|geolog\w*|surveyor|planner|environmental|planning, design|inspector|hydrolog\w*)\b/i,
  ],
  [
    'money',
    /\b(accountant|accounts (payable|receivable)|accounting|finance|financial|budget|audit\w*|payroll|tax|procurement|purchasing|buyer|contract\w*|collections|patient account|underwrit\w*|claims?|SEC reporting|fund analyst|treasury|real estate|grants?)\b/i,
  ],
  [
    'office',
    /\b(workplace experience|internships?|account (executive|manager)|sales|business development|customer success|\bAE\b|strategist|training and support|workforce|product owner|accounts? executive|administrat\w*|assistant|office|coordinator|specialist|analyst|human resources|recruiter|communications|marketing|public relations|project manager|program|client partner|vice president|\bVP\b|sourcer|account partner|advisor|consultant|social (media|&)|content creator|head of|representative|partner\b|marketer|designer|policy|director|manager|supervisor|advocate|intern(ship)?|secretary|technician)\b/i,
  ],
];
export const kind = (title, extra = '') => {
  for (const [k, re] of KINDS) if (re.test(title)) return k;
  for (const [k, re] of KINDS) if (re.test(extra)) return k;
  return 'other';
};

const num = s => parseFloat(s.replace(/,/g, ''));
const M = '\\$\\s?(\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?)\\s?(k\\b)?';
const perOf = (after, v) =>
  /^\W{0,4}(usd)?\W{0,3}(per |an |\/ ?)?(hour|hr|hourly)/i.test(after)
    ? 'hour'
    : /^\W{0,4}(usd)?\W{0,3}(per |a |\/ ?)?(year|yr|annual|annually)/i.test(after)
      ? 'year'
      : /^\W{0,4}(usd)?\W{0,3}(per |a |\/ ?)?month/i.test(after)
        ? 'month'
        : v < 250
          ? 'hour'
          : v >= 15000
            ? 'year'
            : null;
const sane = (lo, hi, per) =>
  per === 'hour'
    ? lo >= 10 && hi <= 600
    : per === 'year'
      ? lo >= 15000 && hi <= 1500000
      : per === 'month'
        ? lo >= 1500 && hi <= 60000
        : false;
// Reads "$21.00 - $24.12 / hr". Bonuses and retention money are skipped: they aren't wages.
export function pay(plain) {
  const range = new RegExp(
    `${M}\\s*(?:/ ?hr|/ ?hour|hourly|per hour|/ ?year)?\\s*(?:-|–|—|to|through|and)\\s*${M}`,
    'gi',
  );
  for (const m of plain.matchAll(range)) {
    const before = plain.slice(Math.max(0, m.index - 60), m.index);
    if (/\sand\s/i.test(m[0]) && !/\bbetween\s*$/i.test(before)) continue;
    if (/(bonus|retention|sign-?on|reimburse\w*|differential|allowance)[^.\n]{0,40}$/i.test(before)) continue;
    const lo = num(m[1]) * (m[2] || m[4] ? 1000 : 1);
    const hi = num(m[3]) * (m[4] ? 1000 : 1);
    const per = perOf(plain.slice(m.index + m[0].length, m.index + m[0].length + 24), hi);
    if (hi >= lo && per && sane(lo, hi, per)) return { min: lo, max: hi, per };
  }
  const one = new RegExp(
    `${M}\\s*(?:usd\\s*)?(/ ?hr\\b|/ ?hour|per hour|an hour|hourly|per year|/ ?year|annually)`,
    'gi',
  );
  for (const m of plain.matchAll(one)) {
    if (
      /(bonus|retention|sign-?on|differential|extra|additional)[^.\n]{0,40}$/i.test(
        plain.slice(Math.max(0, m.index - 60), m.index),
      )
    )
      continue;
    const v = num(m[1]) * (m[2] ? 1000 : 1);
    const per = /year|annual/i.test(m[3]) ? 'year' : 'hour';
    if (sane(v, v, per)) return { min: v, max: v, per };
  }
  const bare = plain.match(/(?:^|\s)(\d{2}\.\d{2})\s*(?:an hour|per hour|\/ ?hr|\/ ?hour)/i); // some postings leave out the dollar sign
  if (bare && sane(+bare[1], +bare[1], 'hour')) return { min: +bare[1], max: +bare[1], per: 'hour' };
  return null;
}

const label = (plain, name) => plain.match(new RegExp(`(?:^|\\n)${name}\\s*:?\\s*\\n?([^\\n]{1,60})`, 'i'))?.[1] ?? '';
export function shifts(title, plain = '') {
  const said = `${title} ${label(plain, 'Shift')}`;
  const out = new Set();
  const read = s => {
    if (/\b(nights?|overnight|graveyard|NOC|3rd shift|third shift)\b/i.test(s)) out.add('night');
    if (/\b(evenings?|swing|2nd shift|second shift)\b/i.test(s)) out.add('evening');
    if (/\b(days?(?! ago| of| per)|1st shift|first shift)\b/i.test(s)) out.add('day');
    if (/\bweekends?\b/i.test(s)) out.add('weekend');
  };
  read(said);
  if (!out.size)
    for (const m of plain.matchAll(/[^\n.]*\b(schedule|shift|hours)\b[^\n.]*/gi))
      if (!/differential/i.test(m[0])) read(m[0].replace(/\d+[- ]day/gi, ''));
  return [...out];
}

export function hours(title, given = '', plain = '') {
  const s = `${title} | ${given} | ${label(plain, 'Work Type')}`;
  if (/\b(PRN|on[- ]?call|per diem|as needed|intermittent)\b/i.test(s)) return 'oncall';
  if (/^\W*(full|part)[- ]?time/i.test(given))
    return /^\W*full/i.test(given) && !/\b(temporary|seasonal|temp|intern(ship)?)\b/i.test(title)
      ? 'full'
      : /^\W*part/i.test(given)
        ? 'part'
        : 'temp';
  if (/\bpool(ed)?\b/i.test(s)) return 'oncall';
  if (/\b(temporary|seasonal|temp|intern(ship)?|limited)\b/i.test(s)) return 'temp';
  if (/\bpart[- ]?time\b|\bP\/T\b/i.test(s)) return 'part';
  if (/\bfull[- ]?time\b|\bF\/T\b/i.test(s)) return 'full';
  return null;
}

// The lowest schooling the posting accepts. Unknown stays unknown rather than guessing.
export function school(plain) {
  if (
    /no (high school|experience or education|education|formal education)[^\n.]{0,50}(required|requirement|needed|diploma)|education:?\s*\n?\s*none\b|no experience or education/i.test(
      plain,
    )
  )
    return 'none';
  const found = [];
  for (const line of plain.split(/\n|(?<=[.;])\s/)) {
    if (/prefer|reimburse|tuition|refund|assistance program|a plus/i.test(line) && !/required/i.test(line)) continue;
    if (/high school|\bGED\b|\bHSED\b/i.test(line)) found.push(1);
    if (/associate('|’)?s?('|’)?s? degree/i.test(line)) found.push(2);
    if (/bachelor|baccalaureate|four[- ]year degree|\bBSN\b/i.test(line)) found.push(3);
    if (
      /master('|’)?s? degree|\bMSN\b|\bMSW\b|\bMPH\b|juris doctor|\bJ\.?D\.?\b|\bPh\.?D|\bM\.?D\.?\b|\bD\.?O\.? degree|doctorate|doctoral/i.test(
        line,
      ) &&
      /degree|graduat|required|law school/i.test(line)
    )
      found.push(4);
  }
  return found.length ? [null, 'hs', 'assoc', 'bach', 'adv'][Math.min(...found)] : null;
}
export const entry = (title, plain) =>
  /\b(no (prior |previous )?experience|less than (1|one) year|not required to have (directly )?related work experience|entry[- ]level|will train|training provided|paid training|trainee|apprentice)\b/i.test(
    `${title}\n${plain}`,
  ) && !/\b(senior|sr\.?|director|manager|supervisor|lead)\b/i.test(title);

const LIC = [
  ['driver', /driver(’|')?s?(’|')? licen[sc]e|valid license to drive/i],
  ['cdl', /commercial driver|\bCDL\b/i],
  ['rn', /\bRN\b[^\n]{0,40}(licen|DORA|required)|registered nurse licen/i],
  ['lpn', /\bLPN\b/],
  ['cna', /\bCNA\b|certified nurs\w+ (aide|assistant)/i],
  ['md', /board (certified|eligible)|medical licen[sc]e/i],
  ['cpr', /\bCPR\b|\bBLS\b|basic life support/i],
  ['teach', /teaching licen[sc]e|teacher licen[sc]e/i],
];
const CHECK = [
  ['background', /background (check|investigation|screen)|criminal history|fingerprint/i],
  ['drug', /drug (test|screen)|drug and alcohol/i],
  ['physical', /physical exam|physical ability|lift (up to )?(\w+ )?\(?[4-9]\d\)? ?(pounds|lbs)/i],
  ['resident', new RegExp(`only (open )?to (${states}) (state )?residents|(${states}) residency|residents only`, 'i')],
  ['english', /command of english/i],
];
const SKILL = [
  ['spanish', /\b(bilingual|spanish)\b/i],
  ['forklift', /forklift/i],
  ['customers', /customer service|customers and/i],
  ['computer', /microsoft office|excel\b|computer skills|basic workplace technology/i],
  ['tools', /hand tools|power tools/i],
  ['floors', /floor care|buffer|strip, seal/i],
  ['chemicals', /cleaning solutions|chemical cleaners|safe use of chemicals/i],
  ['lifting', /lifting|lift /i],
  ['driving', /operating a .{0,30}vehicle|driving record/i],
  ['weld', /weld/i],
  ['epic', /\bEPIC\b/],
  ['records', /accurate records|record keeping|data entry/i],
  ['team', /team/i],
];
const PERK = [
  ['bus', new RegExp(transit, 'i')],
  ['pension', /pension|\bPERA\b|retirement/i],
  ['health', /medical, dental|health insurance|medical plans?/i],
  ['tuition', /tuition (reimbursement|assistance)|education refund/i],
  ['leave', /paid (time off|parental|holidays)|\bPTO\b/i],
  ['forgive', /loan forgiveness/i],
];
const hits = (list, s) => list.filter(([, re]) => re.test(s)).map(([k]) => k);

// The recruiter or hiring contact an employer printed in its own posting.
// Lines about disability or language help are skipped: those desks can't talk about the job.
export function contact(plain) {
  const out = {};
  for (const line of plain.split('\n')) {
    if (/accommodat|disabilit|sign language|language assistance|\bADA\b|interpret|\bEEO\b|discriminat/i.test(line))
      continue;
    const e = line.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/)?.[0].replace(/\.$/, '');
    const p = line.match(/(?:\+?1[ .-]?)?\(?\b[2-9]\d{2}\)?[ .-]\d{3}[ .-]\d{4}\b/)?.[0];
    const about = /question|contact|recruit|human resources|call|email|apply|department/i.test(line);
    if (e && !out.email && (about || line.length < 60)) out.email = e;
    if (p && !out.phone && about && !/fax/i.test(line)) out.phone = p;
  }
  return out;
}

export function summary(plain) {
  const at = plain.search(
    /(?:^|\n)(job summary|description|about our position|summary|about this job|job description|position summary|what you('|’)ll do)\s*:?\s*\n/i,
  );
  const from = at >= 0 ? plain.slice(at).replace(/^\n?[^\n]*\n/, '') : plain;
  const s =
    from
      .split('\n')
      .find(
        l =>
          l.length > 60 &&
          !/equal opportunity|resume should|application in its entirety|purpose isn|recruiting for/i.test(l),
      ) ?? '';
  return s.length <= 210
    ? s
    : s
        .slice(0, 210)
        .replace(/\s+\S*$/, '')
        .replace(/[.,;: ]+$/, '') + '…';
}

export function read({ title, html, given, extra }) {
  const plain = text(html);
  return {
    plain,
    cat: kind(title, extra),
    pay: pay(plain),
    shifts: shifts(title, plain),
    hours: hours(title, given, plain),
    edu: school(plain),
    entry: entry(title, plain),
    lic: hits(LIC, plain),
    checks: hits(CHECK, plain),
    skills: hits(SKILL, plain),
    perks: hits(PERK, plain),
    tags: tagsOf(`${title}\n${plain}`),
    contact: contact(plain),
    sum: summary(plain),
    staged: /transparency posting/i.test(title),
  };
}
