import test from 'node:test';
import a from 'node:assert/strict';
import { real, invented, miles, hourly } from '../public/score.js';

const T = '2026-12-23';
test('honest signals', () => {
  a.equal(real({ full: true, pay: { min: 20 }, posted: '2026-12-20', closes: '2027-01-01' }, T).level, 'good');
  a.deepEqual(real({ full: true, pay: null, posted: '2026-09-01', again: 1 }, T).ask, ['again', 'old', 'nopay']);
  a.equal(
    real({ full: false, pay: null, posted: T }, T).level,
    'new',
    'a job not read yet is never blamed for missing pay',
  );
});
test('rewritten resume: new numbers, names and skills are caught', () => {
  const src =
    'Office assistant at Rivera Dental, 2019 to 2024. Answered phones, scheduled 40 patients a day. Used Excel.';
  a.deepEqual(invented(src, 'Scheduled 40 patients a day at Rivera Dental.\nUsed Excel daily.'), []);
  const f = invented(src, 'Scheduled 60 patients a day at Rivera Dental, using Salesforce. Raised revenue 25%.');
  a.ok(f.includes('60') && f.includes('25%') && f.some(x => /Salesforce/.test(x)));
});
test('distance and hourly pay', () => {
  a.ok(Math.abs(miles([39.739, -104.985], [40.015, -105.271]) - 24.4) < 1);
  a.equal(Math.round(hourly({ min: 57974, per: 'year' }) * 100) / 100, 27.87);
});
