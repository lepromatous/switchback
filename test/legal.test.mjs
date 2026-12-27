import test from 'node:test';
import assert from 'node:assert/strict';
import { fromCourtList, fromCourtRow, withCourtPage, courts } from '../collector/sources/courts.mjs';
import { fromBambooRow, bamboohr } from '../collector/sources/bamboohr.mjs';
import { kind } from '../collector/rules.mjs';

const row = (n, ...cells) =>
  `<tr><td><a href="/careers/current-job-openings/${n}">${cells[0]}</a></td>${cells
    .slice(1)
    .map(c => `<td>${c}</td>`)
    .join('')}</tr>`;
const TABLE = `<table><thead><tr><th>Job Title</th></tr></thead><tbody>
${row(1, 'Term Law Clerk', 'Colorado District Court', '$82,440', 'Denver', 'CO', 'Open Until Filled')}
${row(2, 'Courtroom Deputy Clerk', 'Colorado District Court', '$49,840', 'Denver', 'CO', '01/06/2027')}
${row(3, 'Law Clerk', 'Colorado District Court', '$76,650', 'Colorado Springs', 'CO', 'Open Until Filled')}
${row(4, 'Paralegal', 'Washington Western Federal Public Defender', '$83,935', 'Seattle', 'WA', 'Open Until Filled')}
</tbody></table>`;
const PAGE = `<title>Job Details</title><main><nav>U.S. Probation menu</nav><h1>Job Details for Term Law Clerk</h1><p>Overview of the Position</p><p>${'Research and write for a federal judge. '.repeat(12)}</p>
<p>Location</p><p>Denver, CO</p><p>Opening and Closing Dates</p><p>10/02/2026 - Open Until Filled</p><p>Salary</p><p>$82,440 - $98,527</p></main><footer>x</footer>`;

test('federal courts: only nearby jobs, with pay and dates', () => {
  const rows = fromCourtList(TABLE);
  assert.equal(rows.length, 4);
  const jobs = rows.map(fromCourtRow).filter(Boolean);
  assert.deepEqual(
    jobs.map(j => j.id),
    ['court-1', 'court-2'],
  );
  assert.ok(jobs.every(j => j.cat === 'legal' && j.town === 'Denver'));
  assert.equal(jobs[0].open, true);
  assert.equal(jobs[1].closes, '2027-01-06');
  const full = withCourtPage(jobs[0], PAGE);
  assert.deepEqual(full.pay, { min: 82440, max: 98527, per: 'year' });
  assert.equal(full.posted, '2026-10-02');
  assert.doesNotMatch(full.sum, /menu/);
  assert.equal(withCourtPage(jobs[0], '<main>error</main>').full, false, 'a page that didn’t load changes nothing');
});

test('federal courts: reads page after page and stops at the end', async () => {
  const asked = [];
  const ask = async url => (
    asked.push(url),
    url.includes('?page=0') ? TABLE : url.includes('?page=') ? '<table></table>' : PAGE
  );
  const jobs = await courts([], { wait: 0, ask });
  assert.equal(jobs.length, 2);
  assert.equal(asked.filter(u => u.includes('?page=')).length, 2);
  asked.length = 0;
  await courts(jobs, { wait: 0, ask });
  assert.ok(!asked.some(u => /openings/.test(u)), 'a job’s own page is read only once');
  await assert.rejects(courts([], { wait: 0, ask: async () => '<p>new design</p>' }), e => e.later && /empty or has changed/.test(e.message));
});

test('BambooHR: nearby jobs only, internal ones left out', async () => {
  const employer = { key: 'legalaid', name: 'Legal Aid', town: 'Denver' };
  const opening = (id, name, city) => ({
    id,
    jobOpeningName: name,
    employmentStatusLabel: 'Full-Time',
    location: { city, state: 'Colorado' },
  });
  assert.equal(fromBambooRow(opening('1', '[INTERNAL ONLY] Supervising Attorney', 'Denver'), employer), null);
  assert.equal(fromBambooRow(opening('2', 'Housing Attorney', 'Greeley'), employer), null);
  const ask = async url =>
    url.endsWith('/list')
      ? JSON.stringify({ result: [opening('3', 'Bilingual Grant Paralegal', 'Denver')] })
      : JSON.stringify({
          result: {
            jobOpening: {
              description: '<p>Help farm workers with their cases.</p>',
              compensation: '$71,050 - $92,030',
              datePosted: '2026-10-28',
              employmentStatusLabel: 'Full-Time',
            },
          },
        });
  const [job] = await bamboohr(employer, [], { wait: 0, ask });
  assert.equal(job.cat, 'legal');
  assert.equal(job.hours, 'full');
  assert.deepEqual(job.pay, { min: 71050, max: 92030, per: 'year' });
  assert.equal(job.url, 'https://legalaid.bamboohr.com/careers/3');
});

test('legal work is sorted as legal', () => {
  for (const title of [
    'Legal Secretary',
    'Law Clerk',
    'Courtroom Deputy',
    'Court Clerk',
    'Official Court Reporter',
    'Litigation Associate',
    'Judicial Assistant',
    'Bilingual Legal Receptionist',
    'Case Administrator',
    'Docketing Specialist',
    'Paralegal II',
    'Associate Attorney',
    'Summer Law Student Internship',
  ])
    assert.equal(kind(title), 'legal', title);
  for (const title of [
    'Medical Records Clerk',
    'Records Technician',
    'Basketball Court Attendant',
    'Case Manager',
    'File Clerk',
  ])
    assert.notEqual(kind(title), 'legal', title);
});
