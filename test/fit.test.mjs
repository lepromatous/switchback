import test from 'node:test';
import a from 'node:assert/strict';
import { fit, know, titles } from '../public/fit.js';
const D = '2026-12-24';
const J = (title, cat, more = {}) => ({
  id: title,
  emp: 'E' + title,
  title,
  cat,
  town: 'Denver',
  lic: [],
  shifts: [],
  perks: [],
  checks: [],
  tags: [],
  full: true,
  posted: D,
  pay: { min: 20, max: 22, per: 'hour' },
  ...more,
});
const jobs = [
  J('Custodian', 'cleaning'),
  J('Line Cook', 'food'),
  J('Registered Nurse', 'nursing', { lic: ['rn'] }),
  J('Software Engineer', 'tech', { edu: 'bach' }),
  J('CDL Driver', 'driving'),
  J('Delivery Driver', 'driving'),
  J('Director of Custodial Services', 'cleaning'),
];
const names = (resume, me = {}, kinds = []) => fit(jobs, know({ resume, ...me }, kinds), D).map(x => x.j.title);
test('reads job titles, not schools or employers', () => {
  a.deepEqual(
    titles(
      'Ann\nEXPERIENCE\nCustodian, Lincoln School, 2019 to 2024\n- Cleaned rooms\nEDUCATION\nNursing, City College, 2010',
    ).map(x => x.said),
    ['Custodian'],
  );
  a.deepEqual(
    titles('Luis\nEXPERIENCIA\nCocinero, Restaurante Rosa, 2018 a presente').map(x => x.said),
    ['Cocinero'],
  );
  a.deepEqual(
    titles('Bo\nEXPERIENCE\nSenior Director, AI and Innovation\nAcme, 2020 to present').map(x => x.said),
    ['Senior Director, AI and Innovation'],
  );
});
test('nothing known, nothing shown', () => {
  a.deepEqual(names(''), []);
  a.deepEqual(names('I like fishing and long walks.'), []);
});
test('matches the work and says why', () => {
  const r = fit(jobs, know({ resume: 'Ann\nEXPERIENCE\nCustodian, 2019 to 2024' }), D);
  a.equal(r[0].j.title, 'Custodian');
  a.equal(r[0].why.said, 'Custodian');
  a.ok(!r.some(x => /Cook|Nurse|Engineer/.test(x.j.title)));
});
test('never offers a job that needs a license the person hasn’t shown', () => {
  a.ok(!names('', {}, ['nursing']).includes('Registered Nurse'));
  a.ok(names('Al, RN\nEXPERIENCE\nRegistered Nurse, 2019 to 2024').includes('Registered Nurse'));
  const w = { work: [{ title: 'Delivery driver', lines: ['Worked with physicians'] }] };
  a.deepEqual(names('', w), ['Delivery Driver']);
  a.ok(names('', { ...w, have: ['cdl'] }).includes('CDL Driver'));
});
test('kinds alone are enough', () => a.equal(names('', {}, ['food'])[0], 'Line Cook'));

test('a nursing assistant isn’t offered registered nurse jobs', () => {
  const js = [
    J('Certified Nursing Assistant', 'nursing'),
    J('Charge Nurse', 'nursing'),
    J('Nurse Practitioner', 'physician'),
  ];
  const r = fit(
    js,
    know({ resume: 'Dee, CNA\nEXPERIENCE\nCertified Nursing Assistant\nSunrise Living\n2020 to present' }),
    D,
  );
  a.deepEqual(
    r.map(x => x.j.title),
    ['Certified Nursing Assistant'],
  );
});
test('company names aren’t taken for jobs', () => {
  for (const [r, want] of [
    ['X\nEXPERIENCE\nBank of America\nTeller\n2018 - 2020', ['Teller']],
    ['X\nWORK\nOwner, Joe’s Landscaping, 2010-2020', ['Owner, Joe’s Landscaping']],
    ['X\nEXPERIENCE\nBig Pharma, Chief Medical Office, 2020 - 2024', []],
    ['X\nEXPERIENCE\nHospital Medicine Physician, MD\n2012 - Present', ['Hospital Medicine Physician']],
  ])
    a.deepEqual(
      titles(r).map(x => x.said),
      want,
    );
});
test('people can correct what was read', () => {
  const r = 'Ann\nEXPERIENCE\nCustodian, 2019 to 2024';
  a.ok(!names(r, { not: ['Custodian'] }).length);
  const x = names(r, { did: ['Line cook'] });
  a.ok(x.includes('Line Cook') && x.includes('Custodian'));
});
test('no clear job titles: falls back to what the resume talks about', () =>
  a.equal(
    names('I ran a kitchen and kitchen crew for years. I love the kitchen. Kitchen work suits me.')[0],
    'Line Cook',
  ));

test('“transmission” and “admissions” aren’t missions, and a flight attendant isn’t in aerospace engineering', () => {
  const js = ['Transmission Planning Engineer', 'Admissions Specialist', 'Mission Support Specialist', 'Flight Software Engineer'].map(x => J(x, 'engineering')); // prettier-ignore
  const seen = title => fit(js, know({ use: 'built', work: [{ title, lines: [] }] }), D).map(x => x.j.title);
  a.deepEqual(seen('Aerospace Engineer').slice(0, 1), ['Flight Software Engineer']);
  a.ok(!seen('Flight Attendant').some(x => /Transmission|Admissions|Mission/.test(x)));
});
