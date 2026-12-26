// Recognizes a hiring system from a web address.

/** What an address tells us, ready for employers.json: { system, key } or { system, host, sites }. Null when it's none we read. */
export function identify(address) {
  let url;
  try {
    url = new URL(address);
  } catch {
    return null;
  }
  const { hostname: host, pathname } = url;
  const parts = pathname.split('/').filter(Boolean).map(decodeURIComponent);
  const named = /^[\w.-]+$/;
  if (/\.myworkdayjobs\.com$/.test(host)) {
    const site = parts.filter(p => !/^[a-z]{2}-[A-Z]{2}$/.test(p))[0];
    return site && site !== 'wday' ? { system: 'workday', host, sites: [site] } : null;
  }
  if (/\.myworkdaysite\.com$/.test(host)) {
    // wd5.myworkdaysite.com/recruiting/acme/Careers is the same place as acme.wd5.myworkdayjobs.com/Careers
    const at = parts.indexOf('recruiting');
    const [tenant, site] = parts.slice(at + 1);
    return at >= 0 && site
      ? { system: 'workday', host: `${tenant}.${host.replace('myworkdaysite', 'myworkdayjobs')}`, sites: [site] }
      : null;
  }
  if (/(^|\.)governmentjobs\.com$/.test(host)) {
    const key = parts[0] === 'careers' ? parts[1] : url.searchParams.get('agency');
    return key && named.test(key) ? { system: 'governmentjobs', key: key.toLowerCase() } : null;
  }
  if (/(^|\.)greenhouse\.io$/.test(host)) {
    const key = url.searchParams.get('for') ?? (parts[0] === 'v1' ? parts[2] : parts[0]);
    return key && key !== 'embed' && named.test(key) ? { system: 'greenhouse', key } : null;
  }
  if (host === 'jobs.lever.co') return parts[0] ? { system: 'lever', key: parts[0] } : null;
  if (host === 'jobs.ashbyhq.com') return parts[0] ? { system: 'ashby', key: parts[0] } : null;
  if (/\.bamboohr\.com$/.test(host) && !/^(www|resources|partners|help|documentation|api)\./.test(host))
    return { system: 'bamboohr', key: host.split('.')[0] };
  if (/\.oraclecloud\.com$/.test(host)) {
    const site = pathname.match(/\/sites\/([\w-]+)/)?.[1];
    return site ? { system: 'oracle', host, site } : null;
  }
  return null;
}

// Systems that keep collectors out, or have no public list. Knowing the name saves someone an afternoon.
export const CANT = [
  [/icims\.com/i, 'iCIMS'],
  [/taleo\.net/i, 'Taleo'],
  [/smartrecruiters\.com/i, 'SmartRecruiters, whose rules ask collectors to stay out'],
  [/ultipro\.com|ukg\.com/i, 'UKG'],
  [/paycomonline\.net/i, 'Paycom'],
  [/paylocity\.com/i, 'Paylocity'],
  [/workforcenow\.adp\.com|adp\.com/i, 'ADP'],
  [/successfactors|sapsf\.com/i, 'SuccessFactors'],
  [/phenompeople|phenom\.com/i, 'Phenom'],
  [/applitrack\.com|frontlineeducation/i, 'Frontline, used by many schools'],
];
