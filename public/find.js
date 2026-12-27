// Search that understands what people mean. Used by the page and, for skills buried in a posting, by the collector.
// Each line: id | what people type (English and Spanish) | what employers write in the title | same kind of work | closest kinds if there are none
import settings from './community/settings.js';
import { remote } from './places.js';
const LIST = `
ai | artificial intelligence, ai, machine learning, ml, deep learning, generative ai, genai, gen ai, llm, large language model, chatgpt, agentic, prompt engineer, computer vision, nlp, natural language processing, neural network, inteligencia artificial | \\bai\\b|\\bml\\b|\\ba\\.i\\.|artificial intelligence|machine learning|deep learning|computer vision|\\bllms?\\b|gen ?ai|generative|agentic|inference|data scien|decision scien|autonomy|neural|natural language | | tech
data | data science, data scientist, data analyst, data analytics, data analysis, data engineer, data engineering, analytics, business intelligence, bi, big data, datos | \\bdata (scien|anal|eng|manage|arch|gov)|analytics|decision scien|business intelligence|database|\\bbi\\b|machine learning | | tech, money
software | software developer, software engineer, software engineering, software, programmer, programming, coding, coder, developer, web developer, front end, frontend, back end, backend, full stack, fullstack, devops, app developer, computer science, programador | software|developer|programmer|full ?stack|front ?end engineer|back ?end|devops|platform engineer|site reliability|firmware|web design|\\bqa engineer|machine learning engineer|\\bai engineer | | tech
python | python | \\bpython\\b | | tech
sql | sql | \\bsql\\b|database | | tech
java | java, javascript, typescript, react | \\bjava|typescript|react | | tech
robotics | robotics, robot, robots, automation | robot|automation|mechatron|controls engineer | | engineering, tech
itsupport | help desk, helpdesk, it support, tech support, technical support, desktop support, computer support, information technology, it, system administrator, sysadmin, network engineer, computer, computers, computadoras, soporte tecnico | help ?desk|\\bit\\b|information technology|desktop|technical support|support engineer|systems? (admin|eng)|network (eng|admin|tech)|application\\w* (admin|support|analyst)|cloud engineer | | tech
cloud | cloud, aws, azure, kubernetes, infrastructure engineer | cloud|\\baws\\b|azure|kubernetes|infrastructure|platform engineer|site reliability | | tech
cyber | cybersecurity, cyber security, cyber, information security, infosec, security analyst, security engineer | cyber|information security|(product|data|network|offensive|cloud|enterprise) security|security (analyst|engineer|architect|partner)|threat|vulnerab | | tech
product | product manager, product management, product owner, scrum master, gerente de producto | product (manager|owner|management|lead)|product designer|scrum | | tech, office
project | project manager, project management, program manager, project coordinator, pmp | (project|program|programme) (manager|management|coordinator|lead|director)|scrum | | office
design | graphic designer, graphic design, ux, ui, ux designer, designer, web designer, artist, disenador | designer|\\bux\\b|\\bui\\b|graphic|creative|\\bartist | | office, tech
stats | statistics, statistician, biostatistics, biostatistician, sas, r programming, estadistica | statistic|biostat|data scien|decision scien|quantitative|actuar|epidemiolog | | tech, science
epi | epidemiologist, epidemiology, real world evidence, real-world evidence, health outcomes, outcomes research, health economics, public health, disease investigator, infection prevention, salud publica | epidemiolog|real.world (evidence|data)|outcomes research|health (outcomes|economics)|public health|infection (prev|cont)|maternal child health|health (educator|program|specialist)|disease (inv|interv)|mosquito control | | science, social, care
bio | biotechnology, biotech, pharma, pharmaceutical, pharmaceuticals, life sciences, bioscience, biology, biologist, biotecnologia | biotech|biolog|pharmaceut|biopharm|bioprocess|\\bcell (cult|ther)|gmp|scientist|manufacturing associate | science | engineering
lab | lab, laboratory, lab technician, lab tech, laboratory technician, medical laboratory, phlebotomist, phlebotomy, laboratorio | \\blab\\b|laborator|phlebotom|histo|cytotech|specimen|(?<!clinical )research (assoc|assist|tech)|forensic | | science, care
research | research, researcher, clinical research, clinical trials, clinical research coordinator, scientist, chemist, chemistry, investigacion | research|scientist|clinical (trial|study|studies)|chemist | science |
quantum | quantum, quantum computing, physics, physicist, optics, laser | quantum|physics|physicist|optic|laser|photonic|atom | | engineering, tech
engineer | engineer, engineering, mechanical engineer, electrical engineer, civil engineer, ingeniero, ingeniera | engineer | engineering | tech
space | aerospace, space, satellite, rocket, aviation, defense, aeroespacial | aerospace|\\bspace(craft|flight)?\\b|satellite|propulsion|avionics|\\borbital|\\bflight (soft|hard|test|control|dynam|system|engineer)|\\bmission (soft|oper|control|system|assur|integr|design) | engineering | tech
nurse | nurse, nursing, registered nurse, rn, lpn, enfermera, enfermero, enfermeria | nurse|\\brn\\b|\\blpn\\b|\\blvn\\b | nursing | care
cna | cna, certified nursing assistant, nursing assistant, nurse aide, nurses aide, nursing aide, patient care technician, pct, asistente de enfermeria | \\bcna\\b|nurs\\w* (assistant|aide)|(patient|resident) care tech|behavioral health tech | | care, nursing
caregiver | caregiver, care giver, home health aide, home health, home care, hha, personal care, personal care aide, elder care, senior care, companion, cuidadora, cuidador, cuidado de ancianos | care ?giver|home health|home care|personal care|\\bhha\\b|companion|direct support|hospice|resident(ial)? (care|assist|aide)|\\bcna\\b|nursing assistant|in-home | | care, nursing
doctor | doctor, doctors, physician, md, surgeon, hospitalist, psychiatrist, pediatrician, nurse practitioner, np, physician assistant, pa, medico, medica | physician|\\bm\\.?d\\.?\\b|surgeon|hospitalist|psychiatr(ist|y fellow)|pediatrician|nurse practitioner|\\bnp\\b|\\bcrna\\b|anesthetist|\\bapp\\b|provider | physician | nursing
medassist | medical assistant, ma, medical office, medical receptionist, patient service representative, medical scheduler, asistente medico | medical (assistant|office|records|recep|secretary)|patient (service|access|care coord|rep)|scheduler|clinic(al)? (assist|coord) | | care, retail
dental | dental, dentist, dental assistant, dental hygienist, dentista | dental|dentist|hygienist|orthodont | | care
pharmacy | pharmacy, pharmacist, pharmacy technician, pharmacy tech, farmacia, farmaceutico | pharmac(y|ist) | | care, science
therapy | physical therapist, physical therapy, occupational therapist, speech therapist, pt, ot, therapist, terapeuta | therapist|therapy|\\bcota\\b|\\bslp\\b|rehab | | care
mental | mental health, counselor, therapist mental health, behavioral health, psychologist, psychology, addiction counselor, salud mental, consejero | behavioral health|mental health|counsel(or|ing)|psycholog|psychiatr|substance|clinician|social worker | | social, care
emt | emt, paramedic, ambulance, emergency medical, paramedico | \\bemt\\b|paramedic|ambulance|emergency medical | | care, safety
surgtech | surgical tech, surgical technologist, sterile processing, radiology, x-ray, xray, mri, ultrasound, sonographer, imaging | surg\\w* tech|sterile proc|radiolog|x-?ray|\\bmri\\b|sonograph|ultrasound|imaging tech|\\bct tech | | care, nursing
hospital | hospital, clinic, healthcare, health care, medical, health, salud, clinica | hospital|clinic|medical|health|patient | care, nursing, physician |
vet | veterinary, veterinarian, vet tech, vet, animal, animals, animal care, dog, dogs, kennel, zoo, zookeeper, animales, veterinaria | veterinar|vet(erinary)? tech|animal|kennel|zoo|\\bpet\\b|groom | | parks, care
social | social worker, social work, case manager, caseworker, case worker, msw, lcsw, human services, nonprofit, non profit, trabajadora social, trabajador social | social work|case (manage|work|aide)|caseworker|human services|navigator|advocate|child support|family (serv|supp) | | social, childcare
janitor | janitor, janitorial, cleaner, cleaning, custodian, custodial, housekeeper, housekeeping, house cleaner, maid, porter, limpieza, conserje, limpiar | janitor|custod|clean(er|ing)|housekeep|house attendant|room attendant|\\bfloater\\b|day porter|environmental services|\\bevs\\b|laundry | cleaning | trades
laundry | laundry, dry cleaning, linen, lavanderia | laundry|linen | | cleaning
cook | cook, line cook, prep cook, chef, sous chef, kitchen, culinary, cocinero, cocinera, cocina, chef de cocina | \\bcook\\b|chef|kitchen|culinary|\\bgrill|food prep | | food
baker | baker, bakery, deli, panadero, panaderia | bak(er|ery)|\\bdeli\\b|pastry | | food
server | server, waiter, waitress, waitstaff, host, hostess, busser, restaurant, restaurants, mesero, mesera, restaurante | \\bservers?\\b(?! (eng|admin))|wait(er|ress|staff)|\\bhost(ess)?\\b|\\bbusser|restaurant|banquet|food (runner|service)|suites runner|concession | | food
bartender | bartender, bar, barback, cantinero | bartender|barback|\\bbar\\b|cocktail | | food
barista | barista, coffee, coffee shop, starbucks, cafe | barista|coffee|starbucks|\\bcafe | | food
dishwasher | dishwasher, steward, dish washer, lavaplatos | dish ?wash|(?<!parks )steward(?!ship) | | food
food | food service, food, fast food, catering, cafeteria, crew member, comida | food|cater|cafeteria|concession|kitchen|\\bcook\\b|restaurant|\\bdeli\\b | food | retail
hotel | hotel, hotels, hospitality, front desk agent, guest services, concierge, bellhop, night auditor, hosteleria | hotel|front desk|guest serv|concierge|\\bbell|night audit|room attendant|hospitality|housekeep | | retail, food, cleaning
driver | driver, driving, delivery driver, delivery, courier, van driver, shuttle driver, chofer, conductor, repartidor, manejar | driver|(?<!labor (&|and) )delivery|courier|chauffeur | driving | warehouse
truck | truck driver, trucking, trucker, cdl, cdl driver, cdl a, cdl b, semi, tractor trailer, camionero, camion | \\bcdl\\b|truck|tractor|\\bdriver | driving | warehouse
bus | bus driver, bus operator, transit, train, train operator, light rail | bus (driver|oper)|transit|operator.*(bus|rail)|light rail|train oper|\\brail\\b | | driving
warehouse | warehouse, warehouse worker, stocker, stocking, picker, packer, material handler, shipping, receiving, inventory, logistics, amazon, almacen, bodega, almacenista | warehouse|stock(er|ing|room)|picker|pack(er|ing)|material handler|shipping|receiving|inventory|logistics|inbound|fulfillment|order select|storage clerk | warehouse | driving
forklift | forklift, fork lift, forklift operator, montacargas | fork ?lift|material handler|warehouse|equipment oper | | warehouse
factory | factory, manufacturing, assembly, assembler, production, production worker, machine operator, machinist, cnc, fabricator, fabrica, produccion, operador de maquina | manufactur|assembl|production|machin|\\bcnc\\b|fabricat|press brake|operator | warehouse | trades
construction | construction, laborer, labor, general labor, carpenter, roofer, concrete, framing, drywall, painter, construccion, carpintero, pintor, obrero, albanil | construct|labor(er)?\\b(?! (&|and))|carpent|roof|concrete|drywall|paint|utility worker|equipment oper | | trades
electrician | electrician, electrical, electricista | electric(ian|al) | | trades
plumber | plumber, plumbing, pipefitter, plomero, plomeria | plumb|pipe ?fit|steamfit | | trades
welder | welder, welding, soldador, soldadura | weld|fabricat|sheet metal | | trades, warehouse
hvac | hvac, heating and cooling, refrigeration, boiler, aire acondicionado, calefaccion | hvac|refrigerat|boiler|heating|building (engineer|maint) | | trades
mechanic | mechanic, auto mechanic, diesel mechanic, automotive, auto technician, body shop, mecanico | mechanic|automotive|\\bauto\\b|diesel|fleet|body (shop|repair|tech)|brake|vehicle|vanbody|rolling stock | | trades
maintenance | maintenance, handyman, maintenance technician, facilities, building maintenance, repair, mantenimiento | maintenance|handy|facilit(y|ies)|building (eng|serv)|repair|craftsman|maintainer | trades |
trades | trades, apprentice, apprenticeship, skilled trades, oficios, aprendiz | apprentic|electric|plumb|hvac|mechanic|weld|carpent | trades |
landscape | landscaping, landscaper, gardener, gardening, groundskeeper, grounds, lawn, snow removal, parks, jardinero, jardineria | landscap|garden|grounds|\\bparks?\\b|forest|arbor|horticult|snow|\\btree | | parks, trades
retail | retail, cashier, store, stores, sales associate, grocery, grocery store, clerk, cajero, cajera, tienda | retail|cashier|store|merchandise|sales associate|guest advocate|grocery|grab & go|\\bclerk\\b|shift supervisor|specialty sales | retail | food
custserv | customer service, customer service representative, csr, call center, customer support, customer care, client services, servicio al cliente | customer|call center|contact center|patient service|guest (serv|adv)|member (serv|rep)|client (serv|supp)|support technician|advice line | | retail, office
reception | receptionist, front desk, reception, front office, recepcionista | reception|front desk|front office|patient service|guest serv|welcome coord | | retail, office
admin | administrative assistant, admin assistant, admin, secretary, office assistant, office manager, clerical, data entry, executive assistant, office, asistente administrativa, secretaria, oficina | administrative|\\badmin\\b|secretar|office (assist|manag|coord|admin)|clerical|\\bclerk\\b|data entry|executive assistant|document control|coordinator | | office
hr | human resources, hr, recruiter, recruiting, talent acquisition, benefits, payroll, people operations, recursos humanos, reclutador | human resources|\\bhr\\b|recruit|talent|people (oper|anal|part)|compensation|payroll|benefits | | office, money
marketing | marketing, social media, communications, public relations, pr, content, copywriter, writer, writing, journalist, seo, mercadotecnia, comunicaciones | market(ing|er)\\b|communicat|public relations|social media|content|copywrit|writer|brand|campaign|engagement and recruit | | office
sales | sales, sales representative, account executive, account manager, business development, ventas, vendedor | \\bsales|account (exec|manag|coord)|business develop|client partner | | office, retail
accounting | accountant, accounting, bookkeeper, bookkeeping, accounts payable, accounts receivable, cpa, auditor, audit, tax, contador, contabilidad | account(ant|ing|s (pay|rec))|bookkeep|\\baudit|\\btax\\b|\\bsec reporting|payroll|cash and collect|equity admin | | money
finance | finance, financial analyst, banking, bank, teller, financial, investment, treasury, credit, loan, insurance, underwriter, finanzas, banco, cajero de banco | financ|\\bbank|teller|treasur|invest|credit|loan|insur|underwrit|\\bfund\\b|budget|revenue | money | office
legal | lawyer, attorney, legal, legal jobs, counsel, law, law firm, law office, abogado, abogada, leyes | lawyer|attorney|legal|counsel\\b|law clerk|paralegal|judge|litigation | legal |
paralegal | paralegal, legal assistant, legal secretary, law clerk, judicial assistant, court, courthouse, court clerk, court reporter, asistente legal, corte, juzgado | paralegal|legal (assist|secret|recept|support)|court|law clerk|judicial|docket|case administrator|pretrial|probation | | legal
teacher | teacher, teaching, teachers, tutor, substitute teacher, educator, education, professor, school, instructor, maestra, maestro, profesor, escuela | teach|tutor|substitute|educat|professor|instruct|school|interventionist | childcare |
parapro | paraprofessional, teacher aide, teachers aide, classroom aide, teacher assistant, special education | para(pro|ed)|aide|teach\\w* assist|special ed | | childcare
childcare | daycare, day care, child care, childcare, preschool, nanny, babysitter, early childhood, ninera, guarderia, cuidado de ninos | child ?care|day ?care|preschool|early (child|head)|head start|nanny|infant|toddler|youth|before and after | | childcare
library | library, librarian, biblioteca | librar | | childcare, social
security | security guard, security officer, security, guard, loss prevention, asset protection, guardia, seguridad | security (spec|off|guard|tech|agent|oper|super)|\\bguard\\b|loss prev|asset prot|target security | | safety
police | police, police officer, sheriff, deputy, corrections, correctional officer, law enforcement, detective, 911, dispatcher, dispatch, policia | police|sheriff|deputy|correction|detention|law enforce|detective|probation|dispatch|911|public safety|forensic | safety |
fire | firefighter, fire fighter, fire department, fire, wildland, bombero | fire ?fight|\\bfire\\b|wildland | | safety
fitness | fitness, personal trainer, gym, coach, yoga, lifeguard, swim, recreation, sports, entrenador | fitness|trainer\\b|coach|yoga|lifeguard|swim|\\bpool\\b|recreation|aquatic|sport | | parks
airport | airport, airline, airlines, flight attendant, dia, den, baggage, aeropuerto | airport|airline|flight|aviation|baggage|ramp agent | | driving, trades, safety
arts | arts, music, musician, theater, theatre, museum, events, event, entertainment, musica, eventos | \\barts?\\b|music|theat|museum|event|entertain|arena|suites|producer | | parks, food, office
property | property manager, real estate, leasing agent, leasing, apartment, bienes raices | property|real estate|leasing|apartment|resident manager|transaction coord | | office, trades
manager | manager, management, supervisor, director, leadership, gerente, supervisora | manager|supervisor|director|\\blead\\b|leader|chief|\\bhead of|vice president | |
spanish | spanish, bilingual, bilingue, espanol, interpreter, translator, interprete, traductor | spanish|bilingual|interpret|translat | |
government | government, city jobs, county jobs, state jobs, public sector, federal, gobierno, ciudad, condado | \\bcity\\b|county|state of|public sector|federal|government | |
usps | post office, usps, postal, mail carrier, mail, correo | postal|\\bmail\\b|courier | | driving, warehouse
energy | energy, solar, wind, oil, gas, oil and gas, renewable, energia | energy|solar|\\bwind\\b|\\boil\\b|\\bgas\\b|utility|grid | | trades, engineering
environment | environmental, environment, sustainability, conservation, climate, water, medio ambiente | environment(?!al services)|sustainab|conserv|climate|water|natural resource | | parks, science
beauty | hair stylist, cosmetology, cosmetologist, barber, nail tech, salon, esthetician, massage, estilista, barbero | styl(ist|e)|cosmet|barber|nail|salon|esthetic|massage|beauty | | retail`;
// Asks that are about how the work fits, not what it is.
const WAYS = [
  [
    [
      'work from home',
      'remote',
      'remote work',
      'wfh',
      'from home',
      'work at home',
      'telework',
      'trabajo en casa',
      'desde casa',
      'remoto',
      'online',
    ],
    'home',
  ],
  [
    [
      'entry level',
      'entry-level',
      'no experience',
      'no experience needed',
      'first job',
      'trainee',
      'beginner',
      'sin experiencia',
      'primer empleo',
    ],
    'noexp',
  ],
  [['no degree', 'no diploma', 'no high school', 'sin diploma', 'without degree'], 'nodip'],
  [['part time', 'part-time', 'pt job', 'medio tiempo', 'tiempo parcial'], 'part'],
  [['full time', 'full-time', 'tiempo completo'], 'full'],
  [
    [
      'temporary',
      'temp',
      'seasonal',
      'summer',
      'summer job',
      'internship',
      'intern',
      'interns',
      'temporal',
      'pasantia',
      'verano',
    ],
    'temp',
  ],
  [['night shift', 'nights', 'overnight', 'night', 'graveyard', 'turno de noche', 'noche'], 'night'],
  [['evening', 'evenings', 'second shift'], 'evening'],
  [['weekend', 'weekends', 'fin de semana'], 'weekend'],
  [['day shift', 'days'], 'day'],
];
// Everything here is local, so naming the city or state doesn't narrow anything.
const LOCAL = [settings.city, ...settings.states.flatMap(x => [x.name, x.code])].join(' ').toLowerCase().split(' ');
const SKIP = new Set(
  'a an the and or of in at for to near me with my jobs job work works working hiring position positions career careers opening openings wanted needed any some metro area trabajo trabajos empleo empleos de en la el los las para y un una cerca'
    .split(' ')
    .concat(LOCAL),
);

export const plain = s =>
  String(s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[’‘`]/g, "'");
export const GROUPS = Object.fromEntries(
  LIST.trim()
    .split('\n')
    .map(l => {
      // The title pattern has its own "|" marks, so split on the spaced ones only.
      const [id, say, re, same = '', close = ''] = l.split(/ \|(?= |$)/).map(s => s.trim());
      const list = s =>
        s
          .split(',')
          .map(x => x.trim())
          .filter(Boolean);
      return [id, { id, say: list(say).map(plain), re: new RegExp(re, 'i'), same: list(same), close: list(close) }];
    }),
);
const PHRASE = new Map();
for (const g of Object.values(GROUPS)) for (const p of g.say) if (!PHRASE.has(p)) PHRASE.set(p, g);
const WAY = new Map(WAYS.flatMap(([ps, w]) => ps.map(p => [plain(p), w])));
const KNOWN = [...new Set([...PHRASE.keys(), ...WAY.keys()].flatMap(p => p.split(' ')).filter(w => w.length > 3))];
const stem = w =>
  w.length > 4
    ? w
        .replace(/(ies)$/, 'y')
        .replace(/(sses|shes|ches)$/, m => m.slice(0, -2))
        .replace(/([^s])s$/, '$1')
    : w;
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const inside = (a, b) => {
  let i = 0;
  for (const c of b) if (c === a[i]) i++;
  return i === a.length;
}; // every typed letter is there, in order
const off = (a, b, max) => {
  // letters different between two words
  if (Math.abs(a.length - b.length) > max) return 9;
  let two = null;
  let prev = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let k = 1; k <= b.length; k++) {
      row[k] = Math.min(prev[k] + 1, row[k - 1] + 1, prev[k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1));
      if (i > 1 && k > 1 && a[i - 1] === b[k - 2] && a[i - 2] === b[k - 1]) row[k] = Math.min(row[k], two[k - 2] + 1);
    }
    two = prev;
    prev = row;
  }
  return prev[b.length];
};

// Turns what someone typed into things to look for. `vocab` holds words seen in today's jobs, for typos.
export function ask(q, vocab = new Set(), names = [], again = true) {
  const words = plain(q)
    .replace(/[^\p{L}\p{N}+#.'&/-]+/gu, ' ')
    .split(/[\s/]+/)
    .map(w => w.replace(/^[.'-]+|[.'-]+$/g, ''))
    .filter(Boolean);
  const terms = [];
  const ways = [];
  let fixed = null;
  const get = p => PHRASE.get(p) ?? PHRASE.get(p.split(' ').map(stem).join(' ')) ?? null;
  for (let i = 0; i < words.length;) {
    let hit = 0;
    for (let n = Math.min(5, words.length - i); n > 0 && !hit; n--) {
      const p = words.slice(i, i + n).join(' ');
      if ((n > 1 || n === words.length) && names.includes(p) && !PHRASE.has(p)) {
        terms.push({ word: p });
        hit = n;
      } else if (WAY.has(p)) {
        ways.push(WAY.get(p));
        hit = n;
      } else if (get(p)) {
        terms.push({ group: get(p), said: p });
        hit = n;
      }
    }
    if (hit) {
      i += hit;
      continue;
    }
    const w = words[i++];
    const s = stem(w);
    if (SKIP.has(w)) continue;
    if (w.length > 4 && !vocab.has(s) && ![...vocab].some(v => v.startsWith(s))) {
      // a likely typo
      let best = null;
      let d = w.length > 7 ? 2 : 1;
      for (const v of [...KNOWN, ...vocab]) {
        const x = off(w, v, d);
        if (x > d) continue;
        const keeps = inside(w, v);
        if (!best || x < best.x || (x === best.x && keeps && !best.keeps)) best = { v, x, keeps };
      }
      if (best && again) fixed = (fixed ?? [...words]).map(x => (x === w ? best.v : x));
    }
    terms.push({ word: s });
  }
  if (fixed) return { ...ask(fixed.join(' '), vocab, names, false), fixed: fixed.join(' ') };
  return { terms, ways, fixed: null, empty: !terms.length && !ways.length };
}
const fits = (j, w) =>
  w === 'home'
    ? remote(j)
    : w === 'noexp'
      ? j.entry
      : w === 'nodip'
        ? j.edu === 'none'
        : w === 'part'
          ? ['part', 'oncall'].includes(j.hours)
          : w === 'full'
            ? j.hours === 'full'
            : w === 'temp'
              ? j.hours === 'temp' || /\bintern(s|ships?)?\b|season|summer|temporary/i.test(j.title)
              : j.shifts.includes(w);
const GOV = /\b(city|county|state of|district|authority|department)\b/i;
const wordRe = new Map();
const whole = (w, s) => new RegExp(`(^|[^\\p{L}\\p{N}])${esc(w)}(e?s)?($|[^\\p{L}\\p{N}])`, 'u').test(s);
const has = (w, s) => {
  let r = wordRe.get(w);
  if (!r)
    wordRe.set(w, (r = new RegExp(`(^|[^\\p{L}\\p{N}])${esc(w)}${w.length < 4 ? '($|[^\\p{L}\\p{N}])' : ''}`, 'u')));
  return r.test(s);
};

// How well one job answers one thing: 4 the title says it outright, 3 the title means it, 2 the same kind of work or the employer, 1 the posting mentions it, 0 no.
const real = s => String(s ?? '').replace(/\bAI\s?&\s?T\b/g, 'assembly and test'); // in aerospace, "AI&T" is assembly, integration and test
export function rate(j, term, kindWords = '') {
  if (term.group) {
    const g = term.group;
    const said = real(j.title);
    const title = plain(said);
    if (whole(term.said, title) || (DEEP[g.id] && said.match(DEEP[g.id]))) return 4;
    if (g.re.test(title)) return 3;
    if (
      g.same.includes(j.cat) ||
      (g.id === 'government' && GOV.test(j.emp)) ||
      (g.id === 'bio' && j.field === 'bio') ||
      (g.id === 'space' && j.field === 'space') ||
      (g.id === 'airport' && /airport/i.test(j.town)) ||
      whole(term.said, plain(j.emp))
    )
      return 2;
    return j.tags?.includes(g.id) ? 1 : 0;
  }
  if (has(term.word, plain(j.title))) return 4;
  if (has(term.word, plain(`${j.emp} ${j.town} ${kindWords}`))) return 2;
  return has(term.word, plain(`${j.loc} ${j.sum}`)) ? 1 : 0;
}
// { list: answers with a score, close: the nearest thing when there are none, fixed: spelling used, why: 'exact' | 'close' }
export function search(jobs, q, { vocab, names = [], kindWords = () => '' } = {}) {
  const a = ask(q, vocab ?? wordsIn(jobs), names);
  if (a.empty) return { list: jobs.map(j => ({ j, s: 0 })), close: [], ...a };
  const list = [];
  const some = [];
  for (const j of jobs) {
    const r = a.terms.map(x => rate(j, x, kindWords(j)));
    const w = a.ways.map(x => fits(j, x));
    const s = r.reduce((n, x) => n + x, 0);
    if (r.every(Boolean) && w.every(Boolean)) list.push({ j, s: r.length ? Math.min(...r) : 4 });
    else {
      const near = a.terms.some(x => x.group?.close.includes(j.cat)) ? 1 : 0;
      const got = r.filter(Boolean).length * 3 + s + w.filter(Boolean).length + near;
      if (r.some(Boolean) || near || (!r.length && w.some(Boolean))) some.push({ j, s: got });
    }
  }
  return { list, close: list.length ? [] : some.sort((x, y) => y.s - x.s), ...a };
}
export function wordsIn(jobs) {
  const v = new Set();
  for (const j of jobs)
    for (const w of plain(`${j.title} ${j.emp} ${j.town} ${j.loc}`).split(/[^\p{L}\p{N}]+/u))
      if (w.length > 2) v.add(stem(w));
  return v;
}

// Skills worth finding inside a posting even when the title is silent. Two mentions, outside the legal small print, so
// "we use artificial intelligence to sort applications" doesn't count as an artificial intelligence job.
const DEEP = {
  ai: /\b(AI|ML|LLMs?)\b|artificial intelligence|machine learning|computer vision/g,
  data: /data (scien|analy|engineer|pipeline|warehous)\w*|\bSQL\b|Tableau|Power ?BI/gi,
  software: /software (develop|engineer)\w*|\bPython\b|\bJava(Script)?\b|TypeScript|\bC\+\+/g,
  cloud: /\b(AWS|Azure|GCP|Kubernetes|Terraform)\b/g,
  python: /\bPython\b/g,
  sql: /\bSQL\b/g,
  java: /\bJava(Script)?\b|TypeScript|\bReact\b/g,
  robotics: /robot\w*/gi,
  cyber: /cyber ?security|information security|vulnerabilit/gi,
  stats: /statistic\w*|biostatistic\w*|\bSAS\b/g,
  epi: /epidemiolog\w*|public health/gi,
  research: /clinical (trial|research|stud)\w*/gi,
  forklift: /fork ?lift/gi,
  truck: /\bCDL\b|commercial driver/g,
  spanish: /\b(Spanish|bilingual)\b/gi,
  welder: /\bweld\w*/gi,
  hvac: /\bHVAC\b/g,
  custserv: /customer service/gi,
  warehouse: /warehous\w*|inventory/gi,
  accounting: /accounts (pay|receiv)able|bookkeep\w*|general ledger/gi,
  marketing: /marketing|social media/gi,
  project: /project management|\bPMP\b/gi,
  childcare: /child ?care|preschool/gi,
  landscape: /landscap\w*|snow removal|\bmowing/gi,
  retail: /cash register|point of sale|\bcashier/gi,
  bio: /\bGMP\b|biolog(y|ic)\w*|biotech\w*|pharmaceutic\w*/gi,
  quantum: /quantum/gi,
  janitor: /janitorial|custodial|housekeeping/gi,
  driver: /driver('|’)?s?('|’)? licen[sc]e required|deliver(y|ies) (route|driver|truck)/gi,
};
const ONCE = new Set(['python', 'sql', 'java', 'forklift', 'truck', 'spanish', 'quantum', 'welder', 'hvac']);
export const tagsOf = text => {
  const body = real(text)
    .split(/\n|(?<=[.;])\s/)
    .filter(
      l =>
        !/employment decision|screening process|applicant|candidate[s ].{0,60}(AI|automat)|equal opportunity|(use|using) (of )?AI (tools )?(to|in|during|for) (the )?(your )?(hiring|recruit|application|interview|screen)|accommodation|discriminat/i.test(
          l,
        ),
    )
    .join('\n');
  return Object.entries(DEEP)
    .filter(([id, re]) => (body.match(re) ?? []).length >= (ONCE.has(id) ? 1 : 2))
    .map(([id]) => id);
};
