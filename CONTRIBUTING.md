# Changing the code

Plain JavaScript, no framework, nothing to compile. Node 22.15 or newer runs the collector, the tools and the tests. Browsers run `public/` as it is.

```
npm test          # about ten seconds
npm start         # the site at http://localhost:8080
npx wrangler dev  # the same, with People and problem reports
```

Tests always use the Denver example, so they pass or fail the same way in every community.

## Where to look

```
public/
  community/         your city: settings, towns, help, employers, picture
  app.js             starts everything, listens for taps
  router.js          which screen to show
  state.js           what's saved on this device, and the job list
  actions.js         what each button does (data-a="name" in the page runs actions.name)
  screens/           one file for each screen; each returns a string of HTML
  people/            the People part
  words.js           every sentence, English then Spanish
  places.js          which town a job is in
  find.js            search
  filters.js         filters and sorting
  fit.js             reads a resume and ranks jobs
  score.js           "check before you apply" and distances
  apply.js           the instructions handed to an AI app
  helpers.js         the AI apps: price, links, steps
collector/
  run.mjs            the whole run, start to finish
  job.mjs            what a job looks like
  rules.mjs          kind of work, pay, shifts, schooling, licenses
  history.mjs        repeats, and when postings came and went
  workday-run.mjs    reads many Workday employers within one short run
  sources/           one file for each hiring system
  health.mjs         checks the live site after each run
server/
  worker.js          the entry point
  people.js          volunteers, notes, reports, limits
  mail.js            emails
  tables.js          the database
```

## Adding a hiring system

`collector/sources/bamboohr.mjs` is a short one to copy. A source takes an employer from `employers.json` and returns jobs:

```js
export async function example(employer, old, { stop }) {
  const list = JSON.parse(await get(`https://jobs.example.com/${employer.key}.json`));
  return list.flatMap(row => {
    const town = metro(row.location);              // one of our towns, or not
    if (!town || town === HOME) return [];
    const { plain, ...facts } = read({ title: row.title, html: row.description });
    return shape({
      ...facts,                                    // kind of work, pay, shifts, schooling, summary
      id: `ex-${employer.key}-${row.id}`,          // never changes for the same posting
      src: `ex-${employer.key}`,
      emp: employer.name,
      title: row.title,
      url: row.link,
      loc: row.location,
      town,
      posted: row.date,
    });
  });
}
```

Then:

1. Add a line to `run.mjs`, next to the others.
2. Teach `tools/systems.mjs` to recognize its address.
3. Add its name to the list in `tools/check.mjs`.
4. Save one real answer in `test/fixtures/` and write a test. Tests never use the internet.

Before you write any of it, read the site's `robots.txt` and its terms. If either says to stay out, link to it instead. Use `get` from `lib.mjs`, which says who is asking. Leave at least half a second between requests, and read each posting's page once, not every time.

## Adding a language

Each sentence in `words.js` and `people/words.js` is a pair, `['English', 'Español']`, and so are the emails in `server/mail.js`. A third language means adding a third entry to each, changing `langIndex` in `format.js`, and giving people a way to pick it. Have a fluent speaker read all of it; job seekers notice.

## Adding a kind of work

Add `k_name` to `words.js`, a pattern to `KINDS` in `collector/rules.mjs`, and everyday words for it in `find.js`.

## Style

- Name things for what they are. Comments say why, not what.
- Write for someone reading on a phone, in a hurry, maybe in their second language. Short sentences, no jargon.
- Everything has to work with a keyboard, a screen reader, large type and a slow connection.
- Format with `npx prettier --write .` The settings are in `.prettierrc`.
