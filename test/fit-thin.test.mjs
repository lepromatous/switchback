import test from 'node:test';
import assert from 'node:assert/strict';
import { fit, know } from '../public/fit.js';

const job = (title, more = {}) => ({
  id: title,
  title,
  emp: 'Acme',
  cat: 'warehouse',
  town: 'Denver',
  loc: 'Denver',
  shifts: [],
  hours: null,
  edu: null,
  entry: false,
  pay: { min: 25, max: 30, per: 'hour' },
  posted: '2026-12-20',
  closes: null,
  field: null,
  lic: [],
  tags: [],
  perks: [],
  sum: '',
  full: true,
  ...more,
});
const titlesFor = (resume, jobs) => fit(jobs, know({ resume }), '2026-12-25').map(x => x.j.title);

test('a shared word like "manufacturing" doesn’t make a lawyer’s or a salesperson’s job fit a warehouse worker', () => {
  const jobs = [
    job('Warehouse Associate'),
    job('Senior Counsel, Manufacturing', { cat: 'legal' }),
    job('Enterprise Account Executive - Manufacturing'),
    job('Technical Architect, Manufacturing', { cat: 'tech' }),
    job('Staff PLM Administrator, Manufacturing Systems'),
  ];
  const worker = 'Warehouse Associate, Acme, 2018 to 2025\nProduction Worker, Plant, 2015 to 2018';
  assert.deepEqual(titlesFor(worker, jobs), ['Warehouse Associate']);
  const seller = 'Account Executive, Acme, 2018 to 2025\nSales Representative, Shop, 2015 to 2018';
  assert.ok(titlesFor(seller, [job('Enterprise Account Executive', { cat: 'office' })]).length);
});
