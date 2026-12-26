// The towns your site covers. `npm run setup` can write this file for you.

// Each town and its rough center: latitude, longitude. In an area that crosses a state line, towns outside your
// main state end with their state: [39.114, -94.627, 'KS'].
export const TOWNS = {
  Denver: [39.739, -104.985],
  'Denver Airport': [39.85, -104.674],
  Aurora: [39.71, -104.81],
  Lakewood: [39.705, -105.081],
  Arvada: [39.803, -105.087],
  Westminster: [39.837, -105.037],
  Thornton: [39.868, -104.972],
  Northglenn: [39.886, -104.987],
  Broomfield: [39.921, -105.087],
  'Commerce City': [39.808, -104.934],
  Brighton: [39.985, -104.821],
  Englewood: [39.648, -104.988],
  Littleton: [39.613, -105.017],
  Centennial: [39.579, -104.877],
  'Greenwood Village': [39.617, -104.951],
  'Lone Tree': [39.537, -104.896],
  'Highlands Ranch': [39.545, -104.97],
  Parker: [39.519, -104.761],
  'Castle Rock': [39.372, -104.856],
  Golden: [39.756, -105.221],
  'Wheat Ridge': [39.766, -105.077],
  Evergreen: [39.633, -105.317],
  Louisville: [39.978, -105.132],
  Lafayette: [39.994, -105.09],
  Superior: [39.953, -105.169],
  Erie: [40.05, -105.05],
  Boulder: [40.015, -105.271],
  Longmont: [40.167, -105.102],
  'Federal Heights': [39.851, -104.999],
  Glendale: [39.705, -104.934],
  Sheridan: [39.647, -105.025],
  Edgewater: [39.753, -105.064],
  Lochbuie: [40.007, -104.716],
  Bennett: [39.759, -104.427],
  'Fort Lupton': [40.085, -104.813],
};

// Town names that other states use too. For these, a posting must also name your state.
export const SHARED = [
  'Aurora',
  'Lafayette',
  'Louisville',
  'Golden',
  'Superior',
  'Englewood',
  'Parker',
  'Brighton',
  'Littleton',
  'Westminster',
  'Glendale',
  'Sheridan',
  'Evergreen',
  'Erie',
  'Bennett',
  'Edgewater',
  'Centennial',
];

// Other things postings call a place, and the town each belongs to.
export const LANDMARKS = {
  'denver international airport': 'Denver Airport',
  DIA: 'Denver Airport',
  'pena blvd': 'Denver Airport',
  'denver tech center': 'Greenwood Village',
  DTC: 'Greenwood Village',
  anschutz: 'Aurora',
  buckley: 'Aurora',
  'denver federal center': 'Lakewood',
};

// Counties, and the town to list their jobs under when a posting names only the county.
export const COUNTIES = {
  'Adams County': 'Brighton',
  'Arapahoe County': 'Centennial',
  'Douglas County': 'Castle Rock',
  'Jefferson County': 'Golden',
  Jeffco: 'Golden',
};

// Places in your state that are too far away to include. This saves time: their postings are never opened.
export const FAR = [
  'colorado springs',
  'fort collins',
  'loveland',
  'greeley',
  'pueblo',
  'grand junction',
  'durango',
  'montrose',
  'aspen',
  'vail',
  'breckenridge',
  'steamboat',
  'schriever',
  'peterson',
  'frisco',
  'glenwood',
  'windsor',
  'berthoud',
  'platteville',
];
