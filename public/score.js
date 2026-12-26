// "Is this real?" Plain signals only, each one shown to the reader. No signal is proof.
export const gap = (a, b) => Math.round((Date.parse(b + 'T12:00:00Z') - Date.parse(a + 'T12:00:00Z')) / 864e5);
export const hourly = p => p && (p.per === 'hour' ? p.min : p.per === 'year' ? p.min / 2080 : (p.min * 12) / 2080);
export function real(j, today) {
  const good = [];
  const ask = [];
  const age = j.posted ? gap(j.posted, today) : null;
  if (j.staged) ask.push('staged');
  if (j.again) ask.push('again');
  if (age !== null && age > 45) ask.push('old');
  if (j.full && !j.pay) ask.push('nopay');
  if (age !== null && age <= 14) good.push('fresh');
  if (j.closes) good.push('dated');
  if (j.pay) good.push('paid');
  if (j.contact?.phone || j.contact?.email) good.push('person');
  return { level: ask.length ? 'ask' : j.full ? 'good' : 'new', good, ask };
}
export const miles = (a, b) => {
  const r = x => (x * Math.PI) / 180;
  const d =
    Math.sin(r(b[0] - a[0]) / 2) ** 2 + Math.cos(r(a[0])) * Math.cos(r(b[0])) * Math.sin(r(b[1] - a[1]) / 2) ** 2;
  return 7918 * Math.asin(Math.sqrt(d));
};
// Checks a rewritten resume against what the person actually wrote: anything new gets flagged.
export function invented(source, draft) {
  const n = s => s.toLowerCase().replace(/[^\p{L}\p{N}%$+#. ]/gu, ' ');
  const have = new Set(
    n(source)
      .split(/\s+/)
      .map(w => w.replace(/\.$/, '')),
  );
  const src = n(source).replace(/\s+/g, ' ');
  const out = new Set();
  for (const m of draft.matchAll(/[$]?\d[\d,.]*\+?%?/g)) {
    const w = m[0].replace(/[.,]+$/, '');
    if (!have.has(w.toLowerCase()) && !src.includes(w.replace(/,/g, ' ').toLowerCase())) out.add(w);
  }
  for (const line of draft.split(/\n|(?<=[.!?:•])\s+/))
    for (const m of line.matchAll(/\b\p{Lu}[\p{L}\p{N}+#.&-]*(?:\s+\p{Lu}[\p{L}\p{N}+#.&-]*)*/gu)) {
      const words = m[0].split(/\s+/).filter((w, i) => !(m.index === line.search(/\S/) && i === 0) && w.length > 1);
      const fresh = words.filter(w => !have.has(n(w).trim().replace(/\.$/, '')));
      if (fresh.length) out.add(fresh.join(' '));
    }
  return [...out]
    .filter(
      x =>
        !/^(I|A|The|Summary|Experience|Education|Skills|Work|History|Licenses?|Certifications?|Professional|References?|Languages?|Resume|Contact|Availability)( (Summary|Experience|Education|History|Skills))?$/i.test(
          x,
        ),
    )
    .slice(0, 40);
}
