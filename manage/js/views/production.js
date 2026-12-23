/* Production overview: today's jobs against target, the job board by stage, crew output, equipment, what's missing. */
import { esc, num, money, kmoney, fix, today, addDays, parse, fmtDate, shortDate, weekday, icon, badge } from '../core.js';
import { db, can } from '../store.js';
import { hero, card, btn, linkBtn, crewName, crewDot, custName, bar, empty } from '../ui.js';
import { FIELD } from '../roles.js';
import { STAGES, stage, isOpenJob, phaseOn, phaseDays, phaseOrderKind, nextAction, isWorkday } from '../jobflow.js';
import { eqStatus } from '../derive.js';
import { production, marginBy, tonCheck, onTheClock, isDone, wip, backlog, inRange } from '../biz.js';
import { columns, hbars, C } from '../charts.js';
import { thePeriod, periodPicker, p100, change, tile, goalText, more } from './parts.js';

export default {
  title: 'Production', roles: FIELD,
  render() {
    const p = thePeriod(), now = production(p.from, p.to), was = production(p.pFrom, p.pTo), t = today(), g = db.settings.goals || {}, m = can.money();
    const open = db.jobs.filter(j => isOpenJob(j) && !isDone(j)), clock = can.read('time') ? onTheClock() : [];
    const todayWork = open.flatMap(j => (j.phases || []).filter(ph => ph.status !== 'Done' && phaseOn(ph, t)).map(ph => ({ j, ph })));
    const paving = db.logs.filter(x => num(x.hmaTons) > 0 && x.date >= addDays(t, -90)).sort((a, b) => a.date.localeCompare(b.date)).slice(-10);
    const stages = STAGES.slice(0, 5), all = db.jobs.filter(j => isOpenJob(j)), tons = m ? tonCheck().filter(x => x.placed || x.billed) : [];
    const noReport = []; for (let i = 1, n = 0; i < 14 && n < 5; i++) { const d = addDays(t, -i); if (!isWorkday(d)) continue; n++; open.forEach(j => { if (db.time.some(x => x.jobId === j.id && x.date === d) && !db.logs.some(x => x.jobId === j.id && x.date === d)) noReport.push({ j, d }); }); }
    const down = db.equipment.filter(q => ['Service due', 'Down for repair'].includes(eqStatus(q))), bl = m ? backlog() : null;
    return hero({
      title: 'Production', sub: 'What the crews are building today, how fast it’s going, and what could hold it up.',
      actions: periodPicker() + (can.write('jobs') ? btn('New job', 'job-new', { ic: 'plus' }) : ''),
    }) + `<div class="page">
      <section class="tiles">
        ${tile('Open jobs', open.length, `<span class="muted">${todayWork.length} scheduled today</span>`, { href: '#jobs' })}
        ${m ? tile('Signed work left', kmoney(bl.total), `<span class="muted">${bl.months ? `about ${bl.months.toFixed(1)} months` : 'at today’s contracts'}</span>`, { href: '#billing/profit' }) : ''}
        ${tile('Tons per crew-hour', now.tonsPerHour ? now.tonsPerHour.toFixed(1) : '—', change(now.tonsPerHour, was.tonsPerHour, { vs: p.vs }), { href: '#crew/reports', goal: goalText(now.tonsPerHour, g.tonsPerHour) })}
        ${tile('Asphalt placed', `${fix(now.tons, 0)} t`, `<span class="muted">${now.tonsPerDay ? fix(now.tonsPerDay, 0) + ' t on an average paving day' : 'From daily reports'}</span>`, { href: '#crew/reports' })}
        ${tile('Concrete placed', `${fix(now.cy, 0)} CY`, `<span class="muted">${now.cyPerDay ? fix(now.cyPerDay, 0) + ' CY on an average pour day' : 'From daily reports'}</span>`, { href: '#crew/reports' })}
        ${tile('Days with a delay', now.delays, `<span class="muted">of ${now.reports} daily reports</span>`, { href: '#crew/reports' })}
      </section>
      ${card('Today’s scoreboard', todayWork.length ? `<div class="score">${todayWork.map(({ j, ph }) => scoreCard(j, ph, clock)).join('')}</div>` : empty('No crews are scheduled today.', 'Place sold work on the schedule and it shows here.', linkBtn('Open schedule', '#schedule', { kind: 'ghost', size: 'sm' })), { right: more('Schedule', '#schedule') })}
      <section class="card"><div class="card__head"><div><h2>Jobs by stage</h2></div>${more('All jobs', '#jobs')}</div>
        <div class="lanes">${stages.map(s => { const js = all.filter(j => stage(j) === s); return `<div class="lane"><header><span>${s}</span><em>${js.length}</em></header>${js.slice(0, 5).map(j => { const n = nextAction(j); return `<a class="lane__card" href="#jobs/${j.id}"><strong>${esc(j.name)}</strong><small>${esc(custName(j.customerId))}${m ? ' · ' + kmoney(wip(j).value) : ''}</small><span class="next next--${n.tone}">${esc(n.text)}</span></a>`; }).join('') || '<p class="muted small">None</p>'}${js.length > 5 ? `<a class="more" href="#jobs">+${js.length - 5} more</a>` : ''}</div>`; }).join('')}</div></section>
      <div class="grid-2">
        ${card('Tons per crew-hour, last paving days', paving.length > 1 ? columns({ labels: paving.map(x => shortDate(x.date)), long: paving.map(x => `${fmtDate(x.date)}: ${fix(x.hmaTons, 0)} t`), series: [{ name: 'Tons per crew-hour', color: C.gold, values: paving.map(x => num(x.manHours) ? num(x.hmaTons) / num(x.manHours) : null) }], fmt: v => v.toFixed(1), axis: v => String(+v.toFixed(1)), height: 210, ref: num(g.tonsPerHour) ? { value: num(g.tonsPerHour), name: 'Goal' } : null, label: 'Tons of asphalt placed per crew-hour on recent paving days', head: 'Day' }) : '<p class="muted">Daily reports with tons and hours build this chart.</p>')}
        <div class="stack">
          ${m ? card('Margin by kind of work', hbars(marginBy(j => j.type, p.from, p.to).map(r => ({ name: r.name, value: r.margin * 100, sub: `${r.jobs} finished, ${kmoney(r.value)}` })), { fmt: v => Math.round(v) + '%', max: 40, empty: 'Finished jobs show here.' }), { right: more('Job profit', '#billing/profit') }) : ''}
          ${card('Equipment to deal with', down.length ? `<ul class="rows">${down.map(q => `<li><button type="button" data-act="eq-edit" data-id="${q.id}">${icon('truck')}<span class="rows__main"><strong>${esc(q.unit)} ${esc(q.name)}</strong><small>${esc(q.notes || (q.serviceDue ? 'Service due ' + shortDate(q.serviceDue) : ''))}</small></span>${badge(eqStatus(q))}</button></li>`).join('')}</ul>` : '<p class="muted">Everything is up and serviced.</p>', { right: more('Equipment', '#office/equipment') })}
        </div>
      </div>
      <div class="grid-2">
        ${card('Daily reports still missing', noReport.length ? `<ul class="rows">${noReport.map(({ j, d }) => `<li><button type="button" data-act="log-new" data-job="${j.id}">${icon('clipboard')}<span class="rows__main"><strong>${esc(j.name)}</strong><small>${weekday(d)} ${shortDate(d)}, hours were clocked but nothing was reported</small></span>${icon('plus')}</button></li>`).join('')}</ul>` : `<div class="all-clear">${icon('check')}<strong>Every worked day has a report.</strong></div>`, { right: more('Daily reports', '#crew/reports') })}
        ${m ? card('Plant tons against placed tons', tons.length ? `<table class="table table--plain table--tight"><thead><tr><th>Job</th><th class="r">Billed</th><th class="r">Reported</th><th class="r">Gap</th></tr></thead><tbody>${tons.map(x => `<tr data-act="job-open" data-id="${x.job.id}" tabindex="0"><td>${esc(x.job.name)}</td><td class="r">${fix(x.billed, 1)} t</td><td class="r">${fix(x.placed, 1)} t</td><td class="r">${x.off > .03 ? `<span class="badge badge--red">${x.diff > 0 ? '+' : ''}${fix(x.diff, 1)} t</span>` : '<span class="badge badge--green">Match</span>'}</td></tr>`).join('')}</tbody></table><p class="muted small">Enter tons on the plant’s bill. A gap over 3% is worth a call before paying.</p>` : '<p class="muted">Put the tons on a plant’s bill and the panel checks it against the daily reports.</p>', { right: more('Bills', '#billing/bills') }) : ''}
      </div>
    </div>`;
  },
};
function scoreCard(j, ph, clock) {
  const t = today(), logs = db.logs.filter(x => x.jobId === j.id && inRange(x.date, ph.start, t)), end = ph.end || ph.start;
  let days = 0, day = 0; // working days; a phase set on a weekend counts the days it has
  for (let d = ph.start; d <= end; d = addDays(d, 1)) if (isWorkday(d)) { days++; if (d <= t) day++; }
  if (!days) { days = phaseDays(ph); day = Math.min(days, Math.round((parse(t) - parse(ph.start)) / 864e5) + 1); }
  day = Math.max(1, day);
  const kind = num(ph.order && ph.order.qty) ? [num(ph.order.qty), ph.order.unit === 'CY' ? 'CY' : 't', ph.order.unit === 'CY' ? 'concreteCY' : (ph.order.kind || phaseOrderKind(ph)) === 'rock' ? 'baseTons' : 'hmaTons'] : num(ph.qty) ? [num(ph.qty), ph.unit, 'qtyDone'] : null;
  const done = kind ? logs.reduce((s, x) => s + num(x[kind[2]]), 0) : 0, target = kind ? kind[0] / days : 0, todayDone = kind ? logs.filter(x => x.date === t).reduce((s, x) => s + num(x[kind[2]]), 0) : 0;
  const here = clock.filter(c => c.t.jobId === j.id).length;
  return `<a class="score__card" href="#jobs/${j.id}"><span class="score__crew">${crewDot(ph.crewId)}${esc(crewName(ph.crewId))} · day ${day} of ${days}</span><strong>${esc(j.name)}</strong><small>${esc(ph.name)}${here ? ` · ${here} on the clock` : ''}</small>
    ${kind ? `<div class="score__nums"><b>${fix(todayDone, 0)}</b><span>of ${fix(target, 0)} ${esc(kind[1])} today</span></div>${bar(todayDone, target)}<small>${fix(done, 0)} of ${fix(kind[0], 0)} ${esc(kind[1])} for the phase</small>` : `<div class="score__nums"><b>${num(j.pct)}%</b><span>of the job</span></div>${bar(num(j.pct), 100)}`}
    ${!todayDone && kind ? '<small class="muted">Updates when the foreman files today’s report.</small>' : ''}</a>`;
}
