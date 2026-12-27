// "My progress": a climb that counts what people do, not what employers decide.
import { deadline } from '../cards.js';
import settings from '../community/settings.js';
import { esc, formatDate, number, section, slug, t } from '../format.js';
import { peopleOpen } from '../people/state.js';
import { gap } from '../score.js';
import { app } from '../state.js';

export const backupControls = () => /* HTML */ `
  <p>${esc(t('saveLimits'))}</p>
  <p>${esc(t('saveTransfer'))}</p>
  <div class="row">
    <button class="btn line" data-a="backup">${esc(t('dataSave'))}</button>
    <label class="btn line" for="restore">${esc(t('dataOpen'))}</label>
    <input class="sr" type="file" id="restore" accept="application/json,.json" />
  </div>
`;

export const plainClimb = () => ({
  start: 0,
  marks: [
    [2000, t('mk_1')],
    [4500, t('mk_2')],
    [7000, t('mk_3')],
    [9000, t('mk_4')],
  ],
});

export const climbPlan = () => settings.climb ?? plainClimb();

export const summit = () => climbPlan().marks.at(-1)[0];

export const FEET = { saved: 60, contacted: 300, applied: 300, followed: 250, interview: 600, no: 200, offer: 1200 };

export const height = () =>
  climbPlan().start +
  (app.saved.me.work.some(w => w.title && w.lines.length) ? 500 : 0) +
  Object.values(app.saved.jobs).reduce(
    (a, x) => a + Object.keys(FEET).reduce((b, f) => b + (x[f] ? FEET[f] : 0), 0),
    0,
  ) +
  (app.saved.extra || 0);

export function progressScreen() {
  const ft = height();
  const from = climbPlan().start;
  const next = climbPlan().marks.find(p => p[0] > ft);
  const all = Object.entries(app.saved.jobs);
  // The trail: eight turns, each a little shorter, from the plains to the summit.
  const pts = Array.from({ length: 13 }, (_, i) => {
    const y = 268 - (i / 12) * 222;
    const half = (1 - i / 12) * 250 + 14;
    return [380 + (i % 2 ? half : -half) * 0.82, y];
  });
  const pos = Math.min(1, (ft - from) / (summit() - from)) * 12;
  const a = Math.min(11, Math.floor(pos));
  const u = pos - a;
  const at = [pts[a][0] + (pts[a + 1][0] - pts[a][0]) * u, pts[a][1] + (pts[a + 1][1] - pts[a][1]) * u];
  const path = p => 'M' + p.map(q => q.map(z => z.toFixed(1)).join(' ')).join('L');
  const dueNow = all.filter(
    ([, x]) => x.applied && !x.followed && !x.interview && !x.no && !x.offer && gap(x.applied, app.today) >= 7,
  );
  const row = ([id, x]) => {
    const live = app.jobs.some(j => j.id === id);
    const last = ['offer', 'interview', 'no', 'followed', 'applied', 'contacted'].find(f => x[f]);
    const nm = {
      offer: 'st_offer',
      interview: 'st_interview',
      no: 'st_no',
      followed: 'st_follow',
      applied: 'st_apply',
      contacted: 'st_contact',
    };
    return /* HTML */ `<li>
      <div>
        <a href="#job-${slug(id)}">${esc(x.job?.title)}</a>
        <p class="emp">
          ${esc(x.job?.emp)}.
          ${esc(last ? t(nm[last]) + ', ' + formatDate(x[last], { month: 'short', day: 'numeric' }) : t('saved'))}${live ? (x.job?.closes ? '. ' + esc(deadline(x.job)) : '') : '. ' + esc(t('goneJob'))}
        </p>
      </div>
      <button class="star" data-a="drop" data-id="${esc(id)}">${esc(t('remove'))}</button>
    </li>`;
  };
  const log = logRows();
  return (
    section(
      /* HTML */ `<h2>${esc(t('climbT'))}</h2>
        <p class="lead">${esc(t('climb2'))}</p>
        <div class="peak">
          <div class="stat">
            <b>${esc(t('feet', { n: number(ft) }))}</b>
            <p>
              ${esc(ft === from ? t('start', { n: number(ft) }) : next ? t('nextUp', { n: number(next[0] - ft), p: next[1] }) : t('top'))}
            </p>
          </div>
          <svg viewBox="0 0 760 300" role="img" aria-label="${esc(t('feet', { n: number(ft) }))}">
            <circle cx="655" cy="58" r="34" class="sun" />
            <path d="M20 300 380 26 740 300Z" class="m2" />
            <path d="M380 26 318 73 352 68 380 86 410 66 442 73Z" class="snow" />
            <path
              d="${path(pts)}"
              fill="none"
              stroke="#8db8ff"
              stroke-width="4"
              stroke-linejoin="round"
              opacity=".75"
            />
            <path
              d="${path([...pts.slice(0, a + 1), at])}"
              fill="none"
              stroke="#ffc83d"
              stroke-width="7"
              stroke-linejoin="round"
              stroke-linecap="round"
            />
            <circle
              cx="${at[0].toFixed(1)}"
              cy="${at[1].toFixed(1)}"
              r="10"
              fill="#fff"
              stroke="#c1272d"
              stroke-width="5"
            />
          </svg>
        </div>`,
    ) +
    (dueNow.length
      ? section(
          /* HTML */ `<h2>${esc(t('dueT'))}</h2>
            <p class="lead">${esc(t('due2'))}</p>
            <ul class="follow">
              ${dueNow.map(row).join('')}
            </ul>`,
        )
      : '') +
    (all.length && all.length === dueNow.length
      ? ''
      : section(
          /* HTML */ `<h2>${esc(t('myJobs'))}</h2>
            ${
              all.length
                ? /* HTML */ `<ul class="follow">
                    ${all
                      .filter(x => !dueNow.includes(x))
                      .map(row)
                      .join('')}
                  </ul>`
                : /* HTML */ `<p class="lead">${esc(t('noJobs'))}</p>
                    <div class="row"><a class="btn" href="#jobs">${esc(t('find'))}</a></div>`
            }`,
        )) +
    section(
      /* HTML */ `<h2>${esc(t('logT'))}</h2>
        <p class="lead">${esc(t('log2'))}</p>
        ${
          log.length
            ? /* HTML */ `<table>
                  <tbody>
                    ${log
                      .map(
                        r =>
                          /* HTML */ `<tr>
                            <td>${esc(formatDate(r[0], { month: 'short', day: 'numeric' }))}</td>
                            <td><b>${esc(r[1])}</b><br />${esc(r[2])}, ${esc(r[3])}</td>
                          </tr>`,
                      )
                      .join('')}
                  </tbody>
                </table>
                <div class="row">
                  <button class="btn line" data-a="logcopy">${esc(t('logCopy'))}</button
                  ><button class="btn line" data-a="logdown">${esc(t('logDown'))}</button>
                </div>`
            : /* HTML */ `<p class="note">${esc(t('logNone'))}</p>`
        }`,
    ) +
    section(
      /* HTML */ `<h2>${esc(t('dataT'))}</h2>
        ${app.saveFailed ? '' : `<p class="lead">${esc(t('data2'))}</p>`}
        ${backupControls()}
        ${peopleOpen() ? /* HTML */ `<p class="lead">${esc(t('pp_data'))}</p>` : ''}
        <p class="lead">${esc(t('shared'))}</p>
        <div class="row">
          <button
            class="btn red"
            data-a="wipe"
          >
            ${esc(t(app.confirmErase ? 'dataSure' : 'dataWipe'))}
          </button>
        </div>`,
    )
  );
}

export const logRows = () =>
  Object.values(app.saved.jobs)
    .flatMap(x =>
      [
        ['contacted', 'st_contact'],
        ['applied', 'st_apply'],
        ['followed', 'st_follow'],
        ['interview', 'st_interview'],
      ]
        .filter(([f]) => x[f])
        .map(([f, l]) => [x[f], t(l), x.job?.title, x.job?.emp, x.job?.url]),
    )
    .sort((a, b) => b[0].localeCompare(a[0]));
