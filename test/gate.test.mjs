import test from 'node:test';
import a from 'node:assert/strict';
import { manners } from '../collector/lib.mjs';
import { planWorkday, finishWorkday } from '../collector/sources/workday.mjs';
const clock = () => {
  let t = 0;
  return {
    now: () => t,
    wait: async ms => {
      if (ms > 0) t += ms;
    },
  };
};
const R = (status, h = {}) => ({ status, ok: status === 200, headers: new Headers(h) });
test('spaced out; a busy employer rests while the others go on, and is dropped for the day after a few tries', async () => {
  const c = clock();
  const g = manners({ gap: 500, hostGap: 1200, rest: 60000, most: 2, ...c });
  const at = [];
  const ok = async () => {
    at.push(c.now());
    return R(200);
  };
  const no = async () => R(429);
  await g.get('https://a.co/1', ok);
  await g.get('https://b.co/1', ok);
  await g.get('https://a.co/2', ok);
  a.deepEqual(at, [0, 500, 1200]);
  await a.rejects(g.get('https://a.co/3', no), e => e.later);
  a.ok(g.free('https://a.co/4') > 50000);
  await a.rejects(g.get('https://a.co/4', ok), /left alone/);
  a.equal(at.length, 3, 'not asked while resting');
  await g.get('https://b.co/2', ok);
  a.equal(at.length, 4);
  await c.wait(61000);
  a.equal(g.free('https://a.co/'), 0);
  await a.rejects(g.get('https://a.co/3', no), e => e.later);
  a.equal(g.free('https://a.co/'), Infinity);
  a.equal(g.busy, 2);
  const d = clock();
  const k = manners({ until: 1000, ...d });
  await d.wait(2000);
  await a.rejects(k.get('https://a.co/', ok), /left alone/, 'never past the deadline');
});
test('a Denver posting whose page has not been read yet is still listed, from its address', async () => {
  const e = { id: 'x', name: 'X Hospital', host: 'x.wd1.myworkdayjobs.com', sites: ['Jobs'], many: true };
  const u = p => `<loc>https://x.wd1.myworkdayjobs.com/Jobs/job/${p}</loc>`;
  const p = await planWorkday(e, [], {
    places: { 'x:Rose Tower': 'Aurora' },
    fetchText: async w =>
      w.endsWith('robots.txt')
        ? 'User-agent: *\nAllow: /Jobs/'
        : u('Denver-CO/Registered-Nurse--RN----Nights_R-0420245-1') +
          u('Austin-TX/Cook_R2') +
          u('Rose-Tower/Cook_R3') +
          u('Main-Clinic/Cook_R4'),
  });
  const j = finishWorkday(p);
  a.deepEqual(
    j.map(x => [x.id, x.title, x.town, x.full]),
    [
      ['x-R-0420245', 'Registered Nurse, RN - Nights', 'Denver', false],
      ['x-R3', 'Cook', 'Aurora', false],
    ],
  );
});
test('a site that asks for a person is tried once and left alone for the rest of the run', async () => {
  const g = manners({ gap: 0, hostGap: 0, ...clock() });
  let asked = 0;
  const check = async () => (asked++, R(429, { 'cf-mitigated': 'challenge' }));
  await a.rejects(g.get('https://a.co/1', check), e => e.later && /asks for a person/.test(e.message));
  a.equal(g.free('https://a.co/2'), Infinity);
  await a.rejects(g.get('https://a.co/2', check), /left alone/);
  a.equal(asked, 1);
});
