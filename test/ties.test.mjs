import test from 'node:test';
import a from 'node:assert/strict';
import { peopleSearch, ties } from '../public/ties.js';
import { HELPERS, helper } from '../public/helpers.js';
test('past employers and schools are found in a resume, and titles, towns and diplomas are not', () => {
  const r = ties({
    resume:
      "Maria Lopez\nDenver, CO\n\nExperience\nCustodian, Aurora Public Schools, 2019-2024\n- Cleaned classrooms, floors and restrooms\nLine Cook, Chili's, Aurora, CO, 2016-2019\nWarehouse Associate | Amazon | Jan 2015 - Mar 2016\nEducation\nHigh school diploma\nCommunity College of Aurora, Certificate, 2014",
  });
  a.deepEqual(r, { places: ['Aurora Public Schools', "Chili's", 'Amazon'], schools: ['Community College of Aurora'] });
  a.deepEqual(
    ties({
      resume:
        'High school diploma, 2010\nHigh School\nI worked with many people at a university hospital and learned a lot there.',
    }),
    { places: [], schools: [] },
  );
  a.deepEqual(
    ties({ work: [{ place: 'King Soopers' }, { place: 'king soopers' }, {}], school: 'Regis University, 2012' }),
    { places: ['King Soopers'], schools: ['Regis University'] },
  );
  a.deepEqual(ties(), { places: [], schools: [] });
});
test('names of two words or more are searched as one name', () =>
  a.ok(peopleSearch('Denver Health', 'Amazon').endsWith('%22Denver%20Health%22%20Amazon')));
test('every AI app has its price, links and steps in both languages', () => {
  a.equal(helper('nope'), HELPERS.muse);
  a.equal(Object.values(HELPERS).filter(x => x.free).length, 2);
  for (const x of Object.values(HELPERS)) {
    for (const k of ['one', 'app', 'start', 'file', 'priv', 'cost']) a.equal(x[k].length, 2);
    a.ok(x.facts.every(f => f.length === 2));
    for (const k of ['iphone', 'android', 'pc']) a.match(x.links[k], /^https:/);
    for (const f of x.file) a.match(f, /\{x\}/);
  }
});
