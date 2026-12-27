// The basics about your community. Start here.
export default {
  // What the site is called.
  name: 'Switchback',

  // Where it lives, with a slash at the end. It can be a whole site or one folder of a site you already have.
  address: 'https://example.org/',

  // The main city. Pages say "around" and then this name. It must match the one in towns.js.
  city: 'Denver',
  // Other cities in the site title and Workday searches. Shortcuts add one-tap searches on the home page.
  featuredTowns: ['Boulder'],
  townShortcuts: ['Denver', 'Boulder', 'Longmont'],

  // The state it's in. If your area crosses a state line, list both, main one first.
  states: [{ code: 'CO', name: 'Colorado' }],

  // Used to decide what day it is. Names are listed at https://en.wikipedia.org/wiki/List_of_tz_database_time_zones
  timeZone: 'America/Denver',

  // Who emails come from. Leave this empty if you haven't set up email.
  mailFrom: 'Switchback <people@example.org>',

  // Laws that change what the site tells people. Look yours up, and say false when you aren't sure.
  law: {
    // Job postings must show the pay. (Then a posting without pay gets a warning.)
    payInPostings: true,
    // Applications can't ask for age, birth date or graduation years.
    noAgeQuestions: true,
  },

  // The website where people on unemployment report their weekly job search. Leave it empty if you don't know it.
  unemploymentSite: 'MyUI+',

  // What your free bus or train pass for workers is called, if there is one. Postings that name it get marked.
  transitPass: ['EcoPass', 'Eco Pass', 'free RTD'],

  // "My progress" is a climb. These are the heights people pass, lowest first. Remove this part to use a plain climb.
  climb: {
    start: 5280,
    marks: [
      [7377, 'Lookout Mountain'],
      [9708, 'Bergen Peak'],
      [11990, 'Loveland Pass'],
      [14278, 'Grays Peak'],
    ],
  },
};
