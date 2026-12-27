// The basics about your community. Start here.
export default {
  // What the site is called.
  name: 'Springfield Jobs',

  // Where it lives, with a slash at the end. It can be a whole site or one folder of a site you already have.
  address: 'https://example.org/',

  // The main city. Pages say "around" and then this name. It must match the one in towns.js.
  city: 'Springfield',
  // Other cities in the site title and Workday searches. Shortcuts add one-tap searches on the home page.
  featuredTowns: [],
  townShortcuts: [],

  // The state it's in. If your area crosses a state line, list both, main one first.
  states: [{ code: 'IL', name: 'Illinois' }],

  // Used to decide what day it is. Names are listed at https://en.wikipedia.org/wiki/List_of_tz_database_time_zones
  timeZone: 'America/Chicago',

  // Who emails come from. Leave this empty if you haven't set up email.
  mailFrom: '',

  // Laws that change what the site tells people. Look yours up, and say false when you aren't sure.
  law: {
    // Job postings must show the pay. (Then a posting without pay gets a warning.)
    payInPostings: false,
    // Applications can't ask for age, birth date or graduation years.
    noAgeQuestions: false,
  },

  // The website where people on unemployment report their weekly job search. Leave it empty if you don't know it.
  unemploymentSite: '',

  // What your free bus or train pass for workers is called, if there is one. Postings that name it get marked.
  transitPass: [],
};
