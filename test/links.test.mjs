// Links to other sites open the search the person already made here.
import { test } from 'node:test';
import a from 'node:assert/strict';
import { SITES } from '../public/community/help.js';

test('hospital links carry the person’s words and town', () => {
  const hospitals = SITES.filter(x => x.health);
  a.ok(hospitals.length);
  for (const x of hospitals) {
    a.match(x.url, /\{words\}/, x.name);
    a.match(x.url, /\{town\}/, x.name);
  }
});
