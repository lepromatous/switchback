// Local help and links. Anything people read is written twice: English, then Spanish.

// Places that help people find work in person, for free. In the United States, look yours up at
// https://www.careeronestop.org/LocalHelp/AmericanJobCenters/find-american-job-centers.aspx
// Call to check the hours. `town` must match a name in towns.js, because the site shows the center closest to each job.
export const CENTERS = [
  {
    name: 'Denver Workforce Center at Webb',
    address: '201 W Colfax Ave, Denver 80202',
    town: 'Denver',
    hours: ['Monday to Thursday, 9 to 4. Walk-ins welcome.', 'Lunes a jueves, 9 a 4. Puede ir sin cita.'],
    url: 'https://denvergov.org/Government/Agencies-Departments-Offices/Agencies-Departments-Offices-Directory/Economic-Development-Opportunity/Jobseekers-Employers/For-Jobseekers',
  },
  {
    name: 'Denver Workforce Center at Montbello',
    address: '4685 Peoria St, Suite 251, Denver 80239',
    town: 'Commerce City',
    hours: ['Monday to Thursday, 9 to 4. Walk-ins welcome.', 'Lunes a jueves, 9 a 4. Puede ir sin cita.'],
    url: 'https://denvergov.org/Government/Agencies-Departments-Offices/Agencies-Departments-Offices-Directory/Economic-Development-Opportunity/Jobseekers-Employers/For-Jobseekers',
  },
  {
    name: 'Arapahoe/Douglas Works! at Aurora',
    address: '15400 E 14th Pl, Lower Level, Aurora 80011',
    town: 'Aurora',
    phone: '303-636-1160',
    hours: ['Monday to Thursday, 8 to 4:30', 'Lunes a jueves, 8 a 4:30'],
    url: 'https://www.adworks.org',
  },
  {
    name: 'Arapahoe/Douglas Works! at Centennial',
    address: '6974 S Lima St, Centennial 80112',
    town: 'Centennial',
    phone: '303-636-1160',
    hours: ['Tuesday to Friday, 8 to noon and 1 to 4:30', 'Martes a viernes, 8 a 12 y 1 a 4:30'],
    url: 'https://www.adworks.org',
  },
  {
    name: 'Arapahoe/Douglas Works! at Castle Rock',
    address: '4500 Limelight Ave, Castle Rock 80109',
    town: 'Castle Rock',
    phone: '303-636-1160',
    hours: ['Monday to Thursday, 8 to 4:30', 'Lunes a jueves, 8 a 4:30'],
    url: 'https://www.adworks.org',
  },
  {
    name: 'Adams County Workforce Center at Westminster',
    address: '11860 Pecos St, Suite 2200, Westminster 80234',
    town: 'Westminster',
    phone: '720-523-2400',
    hours: ['Monday to Friday, 8 to 4', 'Lunes a viernes, 8 a 4'],
    url: 'https://adamscountyco.gov/workforce-business-center',
  },
  {
    name: 'Adams County Workforce Center at Brighton',
    address: 'Brighton',
    town: 'Brighton',
    phone: '720-523-6900',
    hours: ['Closed noon to 1', 'Cierra de 12 a 1'],
    url: 'https://adamscountyco.gov/workforce-business-center',
  },
  {
    name: 'Jefferson County Workforce Center',
    address: '3500 Illinois St, Suite 1600, Golden 80401',
    town: 'Golden',
    hours: ['Monday to Thursday', 'Lunes a jueves'],
    url: 'https://www.jeffco.us/business-workforce-center',
  },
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
//             and lets people ask their AI app to look there too
//   short: a shorter name for that row of links
//   hospitalWords: true swaps everyday words for the ones hospitals use ("janitor" becomes "environmental services")
export const SITES = [
  { name: 'City of Longmont', local: 'Longmont', url: 'https://longmontcolorado.gov/careers/' },
  { name: 'St. Vrain Valley Schools', local: 'Longmont', url: 'https://jobs.svvsd.org/' },
  { name: 'Downtown Boulder', local: 'Boulder', url: 'https://boulderdowntown.com/business/job-board' },
  { name: 'Boulder Chamber', local: 'Boulder', url: 'https://business.boulderchamber.com/jobs' },
  { name: 'Boulder Valley School District', local: 'Boulder', url: 'https://www.bvsd.org/careers' },
  { name: 'Boulder Community Health', local: 'Boulder', url: 'https://pm.healthcaresource.com/CS/bch/' },
  { name: 'City of Boulder', local: 'Boulder', url: 'https://bouldercolorado.wd1.myworkdayjobs.com/External' },
  { name: 'National Labor Exchange', es: 'Bolsa nacional de trabajo', url: exchange() },
  {
    name: 'Colorado state job board',
    es: 'Bolsa de trabajo estatal',
    url: 'https://jobs.connectingcolorado.gov/careerhub/explore/jobs?query={words}',
  },
  { name: 'UCHealth', match: /\buc\s*health\b/i, url: exchange('uchealth'), health: true, hospitalWords: true },
  {
    name: 'HCA Healthcare (HealthONE)',
    match: /\b(?:hca(?:\s+health\s*care|\s+healthone)?|healthone)\b(?:\s*\(healthone\))?/i,
    url: exchange('hca-healthcare'),
    health: true,
    hospitalWords: true,
  },
  {
    name: 'Children’s Hospital Colorado',
    short: 'Children’s',
    url: exchange('childrens-hospital-colorado'),
    health: true,
    hospitalWords: true,
  },
  { name: 'CommonSpirit', url: exchange('commonspirit-health'), health: true, hospitalWords: true },
  { name: 'Kaiser Permanente', short: 'Kaiser', url: exchange('kaiser-permanente'), health: true, hospitalWords: true },
  { name: 'Quest Diagnostics', url: 'https://careers.questdiagnostics.com/', kinds: ['care', 'science'] },
  {
    name: 'UnitedHealth Group and Optum',
    url: 'https://careers.unitedhealthgroup.com/location/denver-colorado-united-states-jobs/34088/6252001-5417618-5419384/4',
    kinds: ['care', 'nursing', 'office'],
  },
  {
    name: 'Colorado state courts',
    es: 'Tribunales del estado de Colorado',
    url: 'https://www.coloradojudicial.gov/careers',
    kinds: ['legal'],
  },
  { name: 'Built In Colorado', url: 'https://www.builtincolorado.com/jobs/biotech', kinds: ['science'] },
  { name: 'Built In Colorado', url: 'https://www.builtincolorado.com/jobs', kinds: ['tech', 'engineering'] },
  { name: 'King Soopers', url: 'https://www.krogerfamilycareers.com/', kinds: ['retail', 'food', 'warehouse'] },
  { name: 'McKesson', url: 'https://careers.mckesson.com/en', kinds: ['warehouse', 'driving'] },
  { name: 'Chipotle', url: 'https://jobs.chipotle.com/', kinds: ['food'] },
  { name: 'Allied Universal', url: 'https://jobs.aus.com/', kinds: ['safety'] },
  { name: 'Aon', url: 'https://jobs.aon.com/', kinds: ['money', 'office'] },
  { name: 'Vizient', url: 'https://careers.vizientinc.com/careers', kinds: ['money', 'office'] },
  {
    name: 'Boeing',
    url: 'https://jobs.boeing.com/location/aurora-colorado-united-states-jobs/185/6252001-5417618-5412347/4',
    kinds: ['engineering', 'tech'],
  },
  {
    name: 'L3Harris',
    url: 'https://careers.l3harris.com/en/location/aurora-colorado-united-states-jobs/4832/6252001-5417618-5412347/4',
    kinds: ['engineering', 'tech'],
  },
];

// More places to look, listed on the "Help in person" page.
export const MORE = [
  {
    name: 'FlexJobs',
    url: 'https://www.flexjobs.com/remote-jobs/usa/co/denver',
    says: [
      'Remote and flexible jobs. It charges a subscription to see who is hiring and apply',
      'Trabajos remotos y flexibles. Cobra suscripción para ver quién contrata y aplicar',
    ],
  },
  {
    name: 'Connecting Colorado',
    url: 'https://www.connectingcolorado.com',
    says: ['The state’s own job board', 'La bolsa de trabajo del estado'],
  },
  {
    name: 'Denver Public Schools',
    url: 'https://careers.dpsk12.org',
    says: ['Custodians, food service, bus, teachers', 'Limpieza, cocina, autobuses, maestros'],
  },
  {
    name: 'Children’s Hospital Colorado',
    url: 'https://www.childrenscolorado.org/careers/job-search/',
    says: ['Clinical and support jobs', 'Trabajos clínicos y de apoyo'],
  },
  {
    name: 'Kaiser Permanente',
    url: 'https://www.kaiserpermanentejobs.org',
    says: ['Clinics across the metro', 'Clínicas en toda el área'],
  },
  { name: 'Arapahoe County', url: 'https://jobs.arapahoeco.gov', says: ['County jobs', 'Trabajos del condado'] },
  {
    name: 'Denver airport employers',
    url: 'https://www.flydenver.com',
    says: ['City, airline and shop jobs', 'Ciudad, aerolíneas y tiendas'],
  },
  { name: 'City of Arvada', url: 'https://www.arvadaco.gov/690/Jobs', says: ['City jobs', 'Trabajos de la ciudad'] },
];

// What employers here can't ask, for the Help page. Leave the list empty if you haven't checked your state's rules.
// Colorado: https://cdle.colorado.gov/sites/cdle/files/info_%239_hiring_%26_screening_laws_summary_12.08.23.pdf (checked December 27, 2026)
export const RIGHTS = {
  url: 'https://www.coloradolaborlaw.gov',
  list: [
    [
      'Colorado employers can’t ask your age, birth date or the years you went to school on a first application.',
      'En Colorado no pueden preguntar su edad, fecha de nacimiento ni los años en que estudió en la primera solicitud.',
    ],
    [
      'They can’t ask what you were paid before.',
      'No pueden preguntar cuánto ganaba antes.',
    ],
    [
      'They can’t ask about a criminal record on the first application, or say people with one can’t apply. They can ask or check later. Some jobs have exceptions.',
      'No pueden preguntar sobre antecedentes penales en la primera solicitud ni decir que quienes los tienen no pueden postularse. Sí pueden preguntar o revisar después. Algunos trabajos tienen excepciones.',
    ],
    [
      'Most can’t ask for your credit history.',
      'La mayoría no puede pedir su historial de crédito.',
    ],
  ],
};
