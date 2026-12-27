// `npm run page`: puts your community's name, address and picture into the parts of the page that search engines and
// link previews read before any code runs. Run it after changing settings.js or picture.svg.
import settings from '../public/community/settings.js';
import { load, save, exists, PLACE } from './files.mjs';

const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const area = [settings.city, ...(settings.featuredTowns ?? [])].join('/');
const title = settings.featuredTowns?.length
  ? `${settings.name} · ${area} Area Jobs`
  : `${settings.name}: jobs around ${settings.city}`;
const long = `Find work in the ${area} area. Search by job, employer or town in English or Spanish. Save jobs for free without an account or résumé.`;
const short = 'Find work near you. Browse local and remote jobs, save your favorites and apply on your own terms. Free to search, no account or résumé needed.';

const head = [
  `<title>${esc(title)}</title>`,
  `<meta name="description" content="${esc(long)}">`,
  `<link rel="canonical" href="${esc(settings.address)}">`,
  `<meta property="og:title" content="${esc(title)}">`,
  `<meta property="og:description" content="${esc(short)}">`,
  '<meta property="og:type" content="website">',
  `<meta property="og:url" content="${esc(settings.address)}">`,
];
// A picture for link previews, 1200 by 630, is optional.
if (exists(`${PLACE}share.png`))
  head.push(
    `<meta property="og:image" content="${esc(settings.address)}community/share.png?v=2">`,
    `<meta property="og:image:alt" content="${esc(settings.name)} · Find work near you. ${esc(area)} Area Jobs">`,
    '<meta name="twitter:card" content="summary_large_image">',
  );

const between = (page, name, inside) => {
  const pattern = new RegExp(`(<!-- ${name}[^>]*-->)[\\s\\S]*?(<!-- end ${name} -->)`);
  if (!pattern.test(page)) throw new Error(`index.html has lost its "${name}" markers`);
  return page.replace(pattern, (_, open, close) => `${open}\n${inside}\n${close}`);
};
let page = load('public/index.html');
page = between(page, 'community head', head.join('\n'));
page = between(page, 'community picture', load(`${PLACE}picture.svg`).trim());
page = page.replace(/(id="logo">[\s\S]*?<span>)[^<]*/, (_, before) => before + esc(settings.name));
save('public/index.html', page);

// When the job site has a web address to itself, it also needs these two files. As a folder of a bigger site, it doesn't.
if (exists('public/robots.txt')) {
  save('public/robots.txt', `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${settings.address}sitemap.xml\n`);
  save(
    'public/sitemap.xml',
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${esc(settings.address)}</loc><changefreq>daily</changefreq></url>\n</urlset>\n`,
  );
}
console.log(`The page now says "${title}" at ${settings.address}`);
