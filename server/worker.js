// Cloudflare runs this only for addresses under api/. Every other page is a plain file.
import { keep } from './alerts.js';
import { people, tidy } from './people.js';
import { readSettings } from './tables.js';

export default {
  fetch: (request, env, ctx) =>
    new URL(request.url).pathname.includes('/api/') ? people(request, env, ctx) : env.ASSETS.fetch(request),
  // Job alerts that employers email out.
  email: (message, env) => keep(message, env.PEOPLE),
  // Once a day: delete notes and reports older than 30 days.
  async scheduled(event, env) {
    await readSettings(env.PEOPLE); // makes the tables if nobody has visited yet
    await tidy(env.PEOPLE);
  },
};
