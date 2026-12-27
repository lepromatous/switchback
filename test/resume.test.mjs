// The resume builder: its library of jobs, the files it makes, and reading a resume back in.
import test from 'node:test';
import a from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const HERE = new URL('../public/resume/', import.meta.url);
const text = name => readFileSync(new URL(name, HERE), 'utf8');
const { dutyOf, findJobs, past, readLibrary } = await import('../public/resume/library.js');
const { advice, compare, draftSummary, withoutBlanks } = await import('../public/resume/advice.js');
const { licenses, outline, toText, update } = await import('../public/resume/model.js');
const { lost, toPdf } = await import('../public/resume/pdf.js');
const { toWordFile } = await import('../public/resume/word.js');
const { readParts } = await import('../public/resume/read.js');
const { fromPdf, fromWord } = await import('../public/apply.js');
const library = readLibrary(text('jobs.txt'), text('skills.txt'));

const ANA = () =>
  update({
    name: 'Ana Peña',
    phone: '(303) 555-0142',
    email: 'ana@example.com',
    town: 'Aurora, CO',
    langs: 'English, Spanish',
    schools: [{ what: 'High school diploma', where: 'Aurora Central High School' }],
    cards: [{ name: 'Certified nurse aide', by: '', until: 'May 2028' }],
    skills: ['Vital signs', 'Infection control', 'Electronic charting (Epic)'],
    work: [
      { title: 'Certified Nurse Aide', place: 'Mountain View Care', town: 'Aurora, CO', from: 'March 2021', now: true, lines: ['Care for 12 residents a shift', 'Train ___ apprentices'] },
      { title: 'Line Cook', place: 'Corner Grill', town: 'Denver, CO', from: '2015', to: '2018', lines: ['Cooked 150 orders a shift & kept “the line” (grill) clean'] },
    ],
  }); // prettier-ignore

test('every job in the library is complete, in both languages', () => {
  a.ok(library.jobs.length > 120);
  for (const j of library.jobs) {
    a.equal(j.t.length, 2, j.t[0]);
    a.ok(j.did.length >= 4 && j.skills.length >= 3 && j.also.length >= 2, j.t[0]);
    for (const d of j.did) {
      a.ok(d.es && !d.es.includes('{') && !/[{}|]/.test(d.now), d.now);
      a.equal(d.now.split('___').length, d.es.split('___').length, 'same blanks in Spanish: ' + d.now);
    }
  }
  a.equal(new Set(library.jobs.map(j => j.t[0])).size, library.jobs.length);
});

test('verbs change to the past correctly', () => {
  const pairs = { Clean: 'Cleaned', carry: 'carried', Ship: 'Shipped', plan: 'planned', Open: 'Opened', limit: 'limited', control: 'controlled', submit: 'submitted', Teach: 'Taught', choose: 'chose', Mix: 'Mixed', Mow: 'Mowed', stay: 'stayed' }; // prettier-ignore
  for (const [now, then] of Object.entries(pairs)) a.equal(past(now), then);
});

test('everyday titles find the right job', () => {
  const first = x => findJobs(library, x)[0]?.job.t[0];
  a.equal(first('janitor'), 'Custodian');
  a.equal(first('ICU Registered Nurse II'), 'Registered nurse');
  a.equal(first('cajera'), 'Cashier');
  a.equal(first('Senior Software Engineer'), 'Software engineer');
  a.equal(first('HVAC Tech'), 'Heating and cooling technician');
  a.equal(first('Flight attendant'), undefined, 'better nothing than the wrong job');
});

test('a line keeps its numbers when its tense changes, and reads well without them', () => {
  a.equal(dutyOf(library, 'Clean about 14 guest rooms each shift').then, 'Cleaned about 14 guest rooms each shift');
  a.equal(dutyOf(library, 'Something they typed'), null);
  a.equal(withoutBlanks('Cleaned about ___ guest rooms each shift'), 'Cleaned guest rooms');
  a.equal(withoutBlanks('Lifted up to ___ pounds safely'), '');
  for (const d of library.duties) a.doesNotMatch(withoutBlanks(d.then), /___|\$|  /);
});

for (const look of ['plain', 'classic', 'modern'])
  test(`the ${look} Word file and PDF both read back with nothing lost`, async () => {
    const blocks = outline(ANA());
    const word = toWordFile(blocks, look);
    const files = [await fromWord(word.buffer)];
    files.push(await fromPdf(toPdf(blocks, look).bytes.buffer));
    for (const words of files) {
      const { me, left } = readParts(words);
      a.equal(me.name, 'Ana Peña');
      a.equal(me.phone, '(303) 555-0142');
      a.equal(me.email, 'ana@example.com');
      a.deepEqual(me.work.map(w => [w.title, w.place, w.town, w.from, w.to, w.now]), [
        ['Certified Nurse Aide', 'Mountain View Care', 'Aurora, CO', 'March 2021', '', true],
        ['Line Cook', 'Corner Grill', 'Denver, CO', '2015', '2018', false],
      ]); // prettier-ignore
      a.equal(me.work[1].lines.length, 1);
      a.deepEqual(me.skills, ['Vital signs', 'Infection control', 'Electronic charting (Epic)']);
      a.equal(me.schools[0].where, 'Aurora Central High School');
      a.deepEqual(left, []);
    }
  });

test('a line with an empty number is left out or reworded, never sent with a blank', () => {
  const words = toText(outline(ANA()));
  a.match(words, /- Train apprentices/);
  a.doesNotMatch(words, /___/);
  a.ok(advice(ANA()).some(x => x.k === 'ad_blank1'));
});

test('letters the PDF can’t show are noticed', () => {
  a.deepEqual(lost('Peña, Müller, “quoted” – fine'), []);
  a.deepEqual(lost('Nguyễn Łukasz'), ['ễ', 'Ł']);
});

test('resumes laid out in different ways are read into the right parts', () => {
  const nurse = readParts(
    `Dana Whitfield, RN\nDenver, CO • (303) 555-0110 • dana@example.com\n\nProfessional Experience\nUCHealth, Aurora, CO\nCharge Nurse, Cardiac ICU\n06/2019 – Present\n- Lead a team of 14 nurses on a busy unit with many beds and\nmany visitors\nDenver Health\nStaff Nurse\nAugust 2015 – May 2019\n- Cared for patients\nEducation\nBachelor of Science in Nursing\nRegis University\n2015`,
  ).me;
  a.deepEqual(nurse.work.map(w => [w.title, w.place]), [['Charge Nurse, Cardiac ICU', 'UCHealth'], ['Staff Nurse', 'Denver Health']]); // prettier-ignore
  a.match(nurse.work[0].lines[0], /beds and many visitors$/);
  a.deepEqual(nurse.schools, [{ what: 'Bachelor of Science in Nursing', where: 'Regis University', year: '2015' }]);
  const plain = readParts('Sam Lee\nsam@example.com\nWarehouse associate at Amazon 2021 to 2024\nPicked orders\nCashier at King Soopers 2019 to 2021').me; // prettier-ignore
  a.deepEqual(plain.work.map(w => [w.title, w.place, w.lines.length]), [['Warehouse associate', 'Amazon', 1], ['Cashier', 'King Soopers', 0]]); // prettier-ignore
  const es = readParts(
    'Rosa Hernández\nExperiencia laboral\nMesera, El Sol, 2012 a 2017\n- Atendía clientes\nIdiomas\nEspañol, inglés',
  ).me;
  a.equal(es.work[0].title, 'Mesera');
  a.equal(es.langs, 'Español, inglés');
  const jobs = readParts('Pat Kim\nWork History\nTraining Specialist\nAcme, Denver, CO\n2020 - 2022\n- Taught').me.work;
  a.equal(jobs[0].title, 'Training Specialist', 'a title that looks like a heading');
});

test('a street address, birth date or Social Security number is never carried along quietly', () => {
  const { me } = readParts('Jo Ray\n12 Elm St, Aurora, CO 80010 | 303-555-0100\nExperience\nCook, Grill, 2020 - 2022');
  a.equal(me.town, 'Aurora, CO');
  a.doesNotMatch(JSON.stringify(me), /Elm/);
  a.equal(advice(update({ ...me, sum: 'SSN 123-45-6789' }))[0].k, 'ad_private');
});

test('the summary uses only what the person said', () => {
  const me = { ...ANA(), work: [ANA().work[1]], cards: [] };
  a.equal(draftSummary(me), 'Line Cook with three years of work experience. Skilled in vital signs, infection control and electronic charting (Epic). Speaks English and Spanish.'); // prettier-ignore
  a.match(draftSummary({ ...me, cards: [{ name: 'Certified nurse aide' }] }), /Certified nurse aide\./);
});

test('comparing with a posting finds real skills and doesn’t claim missing ones', () => {
  const r = compare(
    toText(outline(ANA())),
    'You will take vital signs, chart in Epic, use a pallet jack and know SAP. EOE.',
    library,
  );
  a.ok(r.has.includes('Vital signs') && r.has.some(x => /Epic/.test(x)));
  a.ok(r.not.includes('Pallet jack') && r.not.includes('SAP') && !r.not.includes('EOE'));
});

test('a resume saved before the builder changed keeps everything', () => {
  const me = update({
    name: 'Al', phone: '', email: '', town: '', langs: '', link: '', head: '', sum: '', when: [],
    school: 'GED', have: ['forklift', 'tools'],
    work: [{ role: 'warehouse', title: '', place: 'Depot', from: '2020', to: 'now', tasks: [0, 2], own: 'Trained two people' }],
  }); // prettier-ignore
  a.deepEqual(me.work[0], { title: 'Warehouse worker', place: 'Depot', town: '', from: '2020', to: '', now: true, lines: ['Picked, packed and shipped orders', 'Drove a forklift or pallet jack', 'Trained two people'] }); // prettier-ignore
  a.equal(me.schools[0].what, 'GED');
  a.deepEqual(licenses(me), ['forklift']);
  a.deepEqual(update(structuredClone(me)), me, 'doing it twice changes nothing');
});

test('spoken words are tidied for the box they go in', async () => {
  const { duty, written } = await import('../public/speak.js');
  a.equal(written('ana dot torres at example dot com', 'email'), 'ana.torres@example.com');
  a.equal(duty('um and I trained three new people.'), 'Trained three new people');
  a.equal(written('okay line cook'), 'Line cook');
});

test('a two-column resume: the name is found, and nothing is dropped without saying so', () => {
  const { me, left } = readParts('CONTACT\n720-555-0188\nmarcus.hill@example.com\nEDUCATION\nGED, Emily Griffith, 2014\nMARCUS HILL\nTop performer award\nEXPERIENCE\nWarehouse Lead | Foods | Denver, CO\n2019 - Present\n- Lead 9 people'); // prettier-ignore
  a.equal(me.name, 'Marcus Hill');
  a.equal(me.work[0].title, 'Warehouse Lead');
  a.deepEqual(left, ['Top performer award']);
});

const { ENDINGS, RESULTS, SENIOR_RESULTS, isResult, withResult } = await import('../public/resume/advice.js');
test('what came of the work is joined on, and told apart from a duty', () => {
  const line = 'Rewrote the night schedule';
  a.equal(withResult(line, 'It cut overtime by 20 percent.'), 'Rewrote the night schedule, which cut overtime by 20 percent');
  a.equal(withResult(line, 'fewer complaints'), 'Rewrote the night schedule, leading to fewer complaints');
  a.equal(withResult(line, '  '), line);
  a.ok(isResult('Cut costs by 5 percent') && isResult(withResult(line, 'fewer complaints')));
  a.ok(!isResult(line) && !isResult('Cut and filed parts') && !isResult('Rotated food to cut waste'));
  a.equal(dutyOf(library, 'Change linens, make beds and restock towels, which cut complaints').then, 'Changed linens, made beds and restocked towels, which cut complaints');
}); // prettier-ignore

test('a result with an empty blank never reaches the resume', () => {
  for (const [x] of ENDINGS) a.equal(withoutBlanks('Taught classes, which ' + x), 'Taught classes');
  for (const [x] of [...RESULTS, ...SENIOR_RESULTS]) a.equal(withoutBlanks(x), '');
});

test('people are asked for results, and more so in senior jobs', () => {
  const ask = (title, ...lines) => advice({ ...ANA(), work: [{ title, place: 'X', town: '', from: '2020', to: '', now: true, lines }] }).map(x => x.k); // prettier-ignore
  a.ok(ask('Line Cook', 'Cook meals').includes('ad_result'));
  a.ok(!ask('Line Cook', 'Cook meals', 'Cut waste by 10 percent').some(x => /ad_result/.test(x)));
  a.ok(ask('Senior Director', 'Led a team of 8').includes('ad_resultS'));
  a.ok(ask('Senior Director', 'Cut costs by 10 percent').includes('ad_result2'));
});

test('titles outside our own library are found in the national list', async () => {
  const { findTitles, readTitles } = await import('../public/resume/library.js');
  const titles = readTitles(text('national/titles.txt'));
  a.equal(findTitles(titles, 'Flight Attendant')[0].name, 'Flight Attendant');
  a.equal(findTitles(titles, 'Lead Actuary')[0].name, 'Actuary');
  a.equal(findTitles(titles, 'zz').length, 0);
  const rare = { code: '1', name: 'Flight Man', shown: 'Flight Man', key: 'flight man' };
  a.notEqual(findTitles([rare, ...titles.map(x => ({ ...x, common: true }))], 'flight')[0].name, 'Flight Man');
  a.equal(findTitles(readTitles(text('national/titles-es.txt')), 'auxiliar de vuelo')[0].name, 'Flight Attendant');
});
