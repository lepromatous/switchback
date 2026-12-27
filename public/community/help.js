// Local help and links. Anything people read is written twice: English, then Spanish.
// See examples/denver/help.js for a finished one.

// Places that help people find work in person, for free. In the United States, look yours up at
// https://www.careeronestop.org/LocalHelp/AmericanJobCenters/find-american-job-centers.aspx
// Call to check the hours. `town` must match a name in towns.js, because the site shows the center closest to each job.
export const CENTERS = [
  // {
  //   name: 'Your City Job Center',
  //   address: '100 Main St, Your City 12345',
  //   town: 'Your City',
  //   phone: '555-555-0100',
  //   hours: ['Monday to Friday, 8 to 5', 'Lunes a viernes, 8 a 5'],
  //   url: 'https://example.org',
  // },
];

// The National Labor Exchange is the free national job board run with every state's job agency. Its terms don't let
// this site copy its listings, but a link can open it already searched. Give the name in an employer's address there
// (https://usnlx.com/companies/NAME/jobs/), or nothing to search every employer.
const exchange = employer =>
  `https://usnlx.com/${employer ? `companies/${employer}/` : ''}jobs/?q={words}&location={town}&r=25`;

// Big employers and job boards the site can't collect from, shown when a search needs to go further.
// {words} becomes what the person searched for and {town} becomes their town.
//   kinds: show it only for these kinds of work (the names after "k_" in words.js)
//   health: true puts it at the top of a search for hospital or clinic jobs
//   hospitalWords: true swaps everyday words for the ones hospitals use ("janitor" becomes "environmental services")
export const SITES = [
  { name: 'National Labor Exchange', es: 'Bolsa nacional de trabajo', url: exchange() },
  // { name: 'Your state’s job board', es: 'Bolsa de trabajo estatal', url: 'https://example.gov/jobs?q={words}' },
  // { name: 'Your big hospital', url: exchange('your-big-hospital'), health: true, hospitalWords: true },
  // { name: 'Your state courts', es: 'Tribunales estatales', url: 'https://example.gov/careers', kinds: ['legal'] },
];

// More places to look, listed on the "Help in person" page.
export const MORE = [
  {
    name: 'American Job Center finder',
    url: 'https://www.careeronestop.org/LocalHelp/AmericanJobCenters/find-american-job-centers.aspx',
    says: ['Free help in person, anywhere in the country', 'Ayuda gratis en persona, en todo el país'],
  },
];

// What employers in your state can't ask, for the Help page: [English, Spanish] pairs. Leave it empty until you've
// checked with your state's labor department. `url` is where people can read the rules or report a problem.
export const RIGHTS = { url: '', list: [] };
