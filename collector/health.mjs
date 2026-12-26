// Looks at the live site the way a visitor's browser does, after every collection. If something is broken the run fails, and GitHub emails the owner.
import settings from '../public/community/settings.js';
import { UA } from './lib.mjs';

const SITE = process.env.SITE ?? settings.address;
const bad = [];
const ask = async (path, more = {}) => {
  let why;
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(SITE + path, {
        ...more,
        headers: { 'user-agent': UA, ...more.headers },
        signal: AbortSignal.timeout(15000),
      });
      if (r.ok) return r;
      why = `answered ${r.status}`;
    } catch (e) {
      why = e.message;
    }
    await new Promise(d => setTimeout(d, 6000 * (i + 1)));
  }
  throw new Error(why);
};
const check = async (name, f) => {
  try {
    const said = await f();
    console.log(`ok: ${name}${said ? `, ${said}` : ''}`);
  } catch (e) {
    bad.push(name);
    console.log(`! ${name}: ${e.message}`);
  }
};
const need = (ok, why) => {
  if (!ok) throw new Error(why);
};
await check('the page', async () => {
  const s = await (await ask('')).text();
  need(s.includes('app.js'), 'something else is there');
});
for (const f of ['app.js', 'words.js', 'style.css', 'community/settings.js'])
  await check(f, async () => {
    await ask(f);
  });
await check('the job list', async () => {
  const n = (await (await ask('data/jobs.json')).json()).length;
  need(n > 0, 'it is empty');
  return `${n} jobs`;
});
await check('how old the list is', async () => {
  const { day } = await (await ask('data/status.json')).json();
  const age = (Date.now() - new Date(day + 'T18:00:00Z')) / 864e5;
  need(age < 2.5, `last collected ${day}`);
  return day;
});
await check('People', async () => {
  const r = await (
    await ask('api/list', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })
  ).json();
  need(Array.isArray(r.people), 'no list');
  if (settings.mailFrom) need(r.mails, 'emails are off: is RESEND_KEY set?');
  return `${r.people.length} listed`;
});
if (bad.length) {
  console.log(`Broken on the live site: ${bad.join(', ')}`);
  process.exit(1);
}
