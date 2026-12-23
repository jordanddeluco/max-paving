/* First screen by role: owner view (owner, general manager), the office's "today" screen, or My day in the field. */
import { $, esc, num, money, kmoney, today, fmtDate, greeting, icon, badge, pct, monthLabel, initials, fmtHours, LEAD_STAGES } from '../core.js';
import { db, S, role } from '../store.js';
import { hero, card, kpi, btn, linkBtn, custName, bar, printHtml, act } from '../ui.js';
import { attention, invBalance, invStatus, phaseToday, crewMembers, isClockedIn, jobInvoiced, estTotals } from '../derive.js';
import { contract, isOpenJob, stage } from '../jobflow.js';
import { weatherStrip, wxFor, wxGo } from '../weather.js';
import { LEADERS } from '../roles.js';
import { pnl, months, receivable, payable, backlog, salesStats, pipeline, production, onTheClock, notIn, isOff, wip, weekHours, isDone, agoText } from '../biz.js';
import { columns, hbars, C } from '../charts.js';
import { thePeriod, periodPicker, p100, change, tile, goalText, more } from './parts.js';
import { mount } from './map.js';
import { monday, addDays } from '../core.js';
import { myDay } from './crew.js';

export default {
  title: 'Home',
  render() {
    return ['foreman', 'crew'].includes(role()) ? myDay() : LEADERS.includes(role()) ? owner() : office();
  },
};
export const todayView = { title: 'Today', roles: LEADERS, render: () => office() };

/* ---------------------------------------------------------------- owner view */
const dept = (title, ic, href, rows, note = '') => `<a class="dept" href="${href}"><span class="dept__head">${icon(ic)}<strong>${title}</strong>${icon('chev')}</span><dl>${rows.map(([l, v, tone]) => `<div${tone ? ` class="is-${tone}"` : ''}><dt>${l}</dt><dd>${v}</dd></div>`).join('')}</dl>${note ? `<small>${note}</small>` : ''}</a>`;
function facts() {
  const p = thePeriod(), g = db.settings.goals || {}, t = today(), wk = monday(t);
  return { p, g, now: pnl(p.from, p.to), was: pnl(p.pFrom, p.pTo), ar: receivable(), ap: payable(), bl: backlog(), sales: salesStats(p.from, p.to), salesWas: salesStats(p.pFrom, p.pTo), pipe: pipeline(), prod: production(p.from, p.to), clock: onTheClock(), hours: weekHours(wk, t), wk };
}
const jobRows = () => db.jobs.filter(j => (isOpenJob(j) && !isDone(j)) || (isDone(j) && j.completed >= addDays(today(), -45))).map(j => ({ j, w: wip(j) })).filter(x => x.w.value && x.w.forecast).sort((a, b) => a.w.margin - b.w.margin);

function owner() {
  const x = facts(), { p, g, now, was, ar, ap, bl, sales, salesWas, pipe, prod, clock, hours } = x;
  const first = S.user ? S.user.name.split(' ')[0] : '', items = attention(), ms = months(12), year = months(12).slice(0, 12);
  const hist = ms.map(m => m.revenue), late = notIn(), off = db.staff.filter(s => s.active !== 'Inactive' && isOff(s.id, today()));
  const ot = hours.reduce((t, h) => t + h.ot, 0), crewNow = {}; clock.forEach(c => { const k = c.job ? c.job.id : ''; (crewNow[k] = crewNow[k] || { job: c.job, who: [] }).who.push(c); });
  const dayOfYear = (new Date() - new Date(today().slice(0, 4) + '-01-01T00:00:00')) / 864e5, yearGoal = num(g.revenue), paceGoal = p.k === 'ytd' ? yearGoal * dayOfYear / 365 : p.k === 'ttm' ? yearGoal : 0;
  const rows = jobRows(), down = db.equipment.filter(q => q.status === 'Down for repair').length, open = db.jobs.filter(j => isOpenJob(j) && !isDone(j));
  return {
    html: hero({
      title: `${greeting()}${first ? ', ' + esc(first) : ''}`,
      sub: `${fmtDate(today())} · ${clock.length} on the clock, ${open.filter(j => stage(j) === 'In progress').length} jobs under way${items.length ? `, ${items.length} things need attention` : ''}.`,
      actions: periodPicker() + btn('Print summary', 'owner-print', { kind: 'ghost', size: 'sm', ic: 'print' }),
    }) + `<div class="page">
      <section class="tiles">
        ${tile('Revenue billed', kmoney(now.revenue), change(now.revenue, was.revenue, { vs: p.vs }), { href: '#billing/overview', trend: hist, goal: goalText(now.revenue, paceGoal, { fmt: v => kmoney(v) + (p.k === 'ytd' ? ' by now' : '') }) })}
        ${tile('Gross margin', p100(now.grossPct), change(now.grossPct, was.grossPct, { points: true, vs: p.vs }), { href: '#billing/profit', goal: goalText(now.grossPct, num(g.marginPct) / 100, { fmt: p100 }) })}
        ${tile('Net profit', kmoney(now.net), change(now.net, was.net, { vs: p.vs }), { href: '#billing/overview', goal: goalText(now.netPct, num(g.netPct) / 100, { fmt: v => `${p100(v)} (now ${p100(now.netPct)})` }) })}
        ${tile('Signed work left', kmoney(bl.total), `<span class="muted">${bl.jobs} jobs${bl.months ? ` · ${bl.months < 1 ? 'under a month' : `about ${bl.months.toFixed(1)} months`} of work` : ''}</span>`, { href: '#production' })}
        ${tile('Owed to us', kmoney(ar.total), `<span class="${ar.overdue ? 'txt-red' : 'muted'}">${ar.overdue ? `${money(ar.overdue)} is late` : 'Nothing late'}</span>`, { href: '#billing/invoices', goal: goalText(ar.dso, g.dso, { up: false, fmt: v => v + ' days' }) })}
        ${tile('Cash on hand', num(db.settings.cashOnHand) ? kmoney(db.settings.cashOnHand) : '—', num(db.settings.cashOnHand) ? `<span class="muted">as of ${fmtDate(db.settings.cashAsOf)} · ${kmoney(ap.total)} in bills</span>` : '<span class="muted">Enter it under Cash flow</span>', { href: '#billing/cash' })}
      </section>
      <div class="grid-map">
        <section class="card card--map"><div class="card__head"><div><h2>Where everyone is</h2></div>${more('Open live map', '#map')}</div><div class="map map--mini" id="own-map" role="region" aria-label="Small map of crews and jobs"></div></section>
        ${card('On the clock now', `<div class="big-count"><strong>${clock.length}</strong><span>of ${db.staff.filter(s => s.active !== 'Inactive' && s.crewId).length} crew</span></div>
          <ul class="sites">${Object.values(crewNow).map(c => `<li><a href="${c.job ? '#jobs/' + c.job.id : '#crew/clock'}"><span class="rows__main"><strong>${esc(c.job ? c.job.name : 'Shop / yard')}</strong><small>${c.job ? num(c.job.pct) + '% complete' : 'No job'}</small></span><span class="faces">${c.who.slice(0, 4).map(w => `<span class="avatar avatar--xs" title="${esc(w.person.name)}, ${w.last ? 'last seen ' + agoText(w.age) : 'not sharing location'}">${esc(initials(w.person.name))}</span>`).join('')}${c.who.length > 4 ? `<em>+${c.who.length - 4}</em>` : ''}</span></a></li>`).join('') || '<li class="muted">Nobody is clocked in.</li>'}</ul>
          ${late.length ? `<p class="alert alert--bad">${icon('clock')}${late.length} scheduled but not clocked in: ${late.slice(0, 3).map(s => esc(s.name)).join(', ')}</p>` : ''}
          ${off.length ? `<p class="muted small">Off today: ${off.map(s => esc(s.name)).join(', ')}</p>` : ''}`, { right: more('Time clock', '#crew/clock') })}
      </div>
      <div class="grid-2 grid-2--wide">
        ${card('Revenue and gross profit', columns({ labels: year.map(m => monthLabel(m.key)), long: year.map(m => monthLabel(m.key, true)), series: [{ name: 'Revenue billed', color: C.gold, values: year.map(m => m.revenue) }, { name: 'Gross profit', color: C.blue, values: year.map(m => m.gross) }], ref: yearGoal ? { value: yearGoal / 12, name: 'Monthly goal' } : null, height: 330, label: 'Revenue billed and gross profit for each of the last 12 months' }), { right: more('Accounting', '#billing/overview') })}
        ${card('Needs attention', items.length ? `<ul class="todo todo--short">${items.slice(0, 6).map(i => `<li><a href="${i.href}"><span class="todo__dot todo__dot--${i.tone}"></span><span><strong>${esc(i.title)}</strong><small>${esc(i.sub)}</small></span>${icon('chev')}</a></li>`).join('')}</ul>${items.length > 6 ? more(`All ${items.length}`, '#today') : ''}` : `<div class="all-clear">${icon('check')}<strong>All caught up.</strong></div>`)}
      </div>
      <section class="depts">
        ${dept('Sales & marketing', 'megaphone', '#sales/overview', [['New leads', sales.leads], ['Close rate', p100(sales.rate), sales.rate != null && num(g.closePct) && sales.rate < num(g.closePct) / 100 ? 'warn' : ''], ['Proposals out', `${pipe.out} · ${kmoney(pipe.value)}`]], salesWas.leads ? `${salesWas.leads} leads in the earlier period` : '')}
        ${dept('Production', 'hammer', '#production', [['Open jobs', open.length], ['Tons per crew-hour', prod.tonsPerHour ? prod.tonsPerHour.toFixed(1) : '—'], ['Equipment down', down, down ? 'warn' : '']], `${Math.round(prod.tons).toLocaleString()} tons placed ${p.name}`)}
        ${dept('Employees', 'users', '#crew/overview', [['Hours this week', fmtHours(hours.reduce((t, h) => t + h.hours, 0))], ['Overtime', fmtHours(ot), ot > 0 ? 'warn' : ''], ['To approve', db.time.filter(e => e.status === 'submitted').length]], `${db.staff.filter(s => s.active !== 'Inactive').length} people on the team`)}
        ${dept('Accounting', 'wallet', '#billing/overview', [['Bills due in 7 days', kmoney(ap.week), ap.overdue ? 'warn' : ''], ['Average days to get paid', ar.dso ? Math.round(ar.dso) : '—'], ['Overhead', p100(now.overheadPct)]], 'Overhead as a share of revenue')}
      </section>
      <div class="grid-2 grid-2--wide">
        ${card('Job profit, lowest first', rows.length ? `<div class="table-scroll"><table class="table table--plain table--tight"><thead><tr><th>Job</th><th class="r">Contract</th><th class="r">Forecast cost</th><th class="r">Margin</th></tr></thead><tbody>${rows.slice(0, 5).map(({ j, w }) => `<tr data-act="job-open" data-id="${j.id}" tabindex="0"><td><strong>${esc(j.name)}</strong><small class="muted block">${isDone(j) ? 'Finished' : pct(w.pct) + ' complete by cost'}</small></td><td class="r">${money(w.value)}</td><td class="r">${money(w.forecast)}</td><td class="r"><span class="badge badge--${w.margin < num(db.settings.marginFloorPct) / 100 ? 'red' : w.margin < num(g.marginPct) / 100 ? 'yellow' : 'green'}">${p100(w.margin)}</span></td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">Jobs show here once they have a contract and a budget.</p>', { right: more('All jobs', '#billing/profit') })}
        ${card('Who owes us', hbars(Object.entries(ar.buckets).map(([k, v]) => ({ name: k === 'Not due' ? 'Not due yet' : `${k} days late`, value: v, color: k === 'Not due' ? C.gold : '#c4351f' }))), { right: more('Invoices', '#billing/invoices') })}
      </div>
      ${card('Paving weather', weatherStrip(), { cls: 'card--wx', right: more('Schedule', '#schedule') })}
      <p class="muted small">Revenue is what was billed in the period. Costs come from bills, clocked hours and daily reports. QuickBooks stays the official books. Goals are set in Settings → Company.</p>
    </div>`,
    after() { const m = mount($('#own-map'), { small: true }); return () => m && m.stop(); },
  };
}
act({
  'owner-print'() {
    const x = facts(), { p, now, was, ar, ap, bl, sales } = x, co = db.settings.company;
    const row = (l, a, b) => `<tr><td>${l}</td><td class="r">${a}</td><td class="r">${b}</td></tr>`;
    printHtml(`<article class="pr"><header class="pr__head"><img src="img/logo-horizontal.jpg" alt="Max Paving"><div class="pr__co">${esc(co.address)}<br>Printed ${fmtDate(today())}</div></header>
      <h1>Owner summary, ${p.name}</h1><p>${fmtDate(p.from)} to ${fmtDate(p.to)}, next to ${fmtDate(p.pFrom)} to ${fmtDate(p.pTo)}</p>
      <table class="pr__table"><thead><tr><th></th><th class="r">This period</th><th class="r">Earlier period</th></tr></thead><tbody>
        ${row('Revenue billed', money(now.revenue), money(was.revenue))}${row('Job costs', money(now.jobCost), money(was.jobCost))}${row('Gross profit', `${money(now.gross)} (${p100(now.grossPct)})`, `${money(was.gross)} (${p100(was.grossPct)})`)}${row('Overhead', money(now.overhead), money(was.overhead))}${row('Net profit', `${money(now.net)} (${p100(now.netPct)})`, `${money(was.net)} (${p100(was.netPct)})`)}
        ${row('Leads / won', `${sales.leads} / ${sales.won}`, `${x.salesWas.leads} / ${x.salesWas.won}`)}</tbody></table>
      <h2>Today</h2><table class="pr__table"><tbody><tr><td>Signed work left</td><td class="r">${money(bl.total)} on ${bl.jobs} jobs</td></tr><tr><td>Owed to us</td><td class="r">${money(ar.total)}, ${money(ar.overdue)} late</td></tr><tr><td>Bills we owe</td><td class="r">${money(ap.total)}</td></tr><tr><td>Cash on hand</td><td class="r">${num(db.settings.cashOnHand) ? money(db.settings.cashOnHand) : 'not entered'}</td></tr></tbody></table>
      <h2>Jobs under way or just finished</h2><table class="pr__table"><thead><tr><th>Job</th><th class="r">Contract</th><th class="r">Forecast cost</th><th class="r">Margin</th></tr></thead><tbody>${jobRows().map(({ j, w }) => `<tr><td>${esc(j.number)} ${esc(j.name)}</td><td class="r">${money(w.value)}</td><td class="r">${money(w.forecast)}</td><td class="r">${p100(w.margin)}</td></tr>`).join('')}</tbody></table>
      <p>Management figures from Max Paving Manage. QuickBooks is the official record.</p></article>`);
  },
});

/* ---------------------------------------------------------------- today (office) */
function office() {
  const t = today(), year = t.slice(0, 4), first = S.user ? S.user.name.split(' ')[0] : '';
  const sent = db.estimates.filter(e => e.status === 'Sent');
  const out = sent.reduce((s, e) => s + estTotals(e).headline.price, 0);
  const decided = db.estimates.filter(e => ['Accepted', 'Declined'].includes(e.status) && (e.date || '').startsWith(year));
  const won = decided.filter(e => e.status === 'Accepted');
  const wonValue = won.reduce((s, e) => s + estTotals(e).contract.price, 0);
  const bl = backlog();
  const ar = db.invoices.reduce((s, i) => s + Math.max(0, invBalance(i)), 0);
  const overdue = db.invoices.filter(i => invStatus(i) === 'Overdue').reduce((s, i) => s + invBalance(i), 0);
  const items = attention();
  const stages = LEAD_STAGES.filter(s => !['Won', 'Lost'].includes(s)).map(s => [s, db.leads.filter(l => l.status === s).length]);
  const maxStage = Math.max(1, ...stages.map(x => x[1]));

  const crews = db.settings.crews.map(c => {
    const today_ = phaseToday(c.id, t), j = today_ && today_.j, p = today_ && today_.p;
    const people = crewMembers(c.id), inNow = people.filter(x => isClockedIn(x.id)).length;
    const go = p ? wxGo(wxFor(t), /concrete|curb/i.test(p.type) ? 'Concrete' : /asphalt|patch|mill/i.test(p.type) ? 'Asphalt' : '') : null;
    const order = p && p.order;
    return `<a class="crew-card" style="--c:${c.color}" href="${j ? `#jobs/${j.id}` : '#schedule'}">
      <div class="crew-card__head"><span class="crew-card__name">${esc(c.name)}</span><span class="crew-card__count${inNow ? ' is-on' : ''}">${inNow}/${people.length || c.size} clocked in</span></div>
      ${j ? `<strong class="crew-card__job">${esc(j.name)}</strong><small>${esc(p.name)} · ${esc(custName(j.customerId))}</small>
        <div class="crew-card__foot">${go ? `<span class="small muted">Weather</span> ${badge(go)}` : ''}${order ? `<span class="small muted">Material</span> ${badge(order.status === 'Confirmed' || order.status === 'Delivered' ? 'Go' : 'Watch', order.status)}` : ''}</div>`
        : `<strong class="crew-card__job muted">Not scheduled today</strong><small>Open the schedule to place sold work</small>`}
    </a>`;
  }).join('');

  return hero({
    title: LEADERS.includes(role()) ? 'Today' : `${greeting()}${first ? ', ' + esc(first) : ''}`,
    sub: `${fmtDate(t)} · ${items.length ? `${items.length} thing${items.length === 1 ? '' : 's'} need${items.length === 1 ? 's' : ''} attention.` : 'Everything is caught up.'}`,
    actions: btn('New estimate', 'est-new', { ic: 'plus' }) + (role() === 'estimator' ? '' : linkBtn('Crew clock', '#crew/clock', { kind: 'ghost', ic: 'clock' })),
  }) + `
  <div class="page">
    <section class="crews">${crews}</section>
    <section class="kpis">
      ${kpi('Proposals out', money(out), `${sent.length} waiting on an answer`, { href: '#estimates' })}
      ${kpi(`Estimates won in ${year}`, money(wonValue), decided.length ? `${Math.round(won.length / decided.length * 100)}% win rate` : 'No decisions yet', { href: '#estimates' })}
      ${kpi('Signed work left', money(bl.total), `${bl.jobs} open job${bl.jobs === 1 ? '' : 's'}`, { href: '#jobs' })}
      ${kpi('Owed to us', money(ar), overdue > 0 ? `${money(overdue)} overdue` : 'Nothing overdue', { href: '#billing', tone: overdue > 0 ? 'alert' : '' })}
    </section>
    <div class="grid-2">
      ${card('Needs attention', items.length ? `<ul class="todo">${items.map(i => `<li><a href="${i.href}"><span class="todo__dot todo__dot--${i.tone}"></span><span><strong>${esc(i.title)}</strong><small>${esc(i.sub)}</small></span>${icon('arrow')}</a></li>`).join('')}</ul>` : `<div class="all-clear">${icon('check')}<strong>All caught up.</strong><span>New leads, approvals and alerts show up here.</span></div>`, { right: items.length ? `<span class="count">${items.length}</span>` : '' })}
      <div class="stack">
        ${card('Paving weather', weatherStrip(), { cls: 'card--wx', right: `<a class="small" href="#settings/company">Rules</a>` })}
        ${card('Sales pipeline', `<div class="pipe">${stages.map(([s, n]) => `<a class="pipe__row" href="#sales/leads"><span>${s}</span>${bar(n, maxStage)}<b>${n}</b></a>`).join('')}</div>`, { right: '<a class="small" href="#sales/leads">All leads →</a>' })}
      </div>
    </div>
  </div>`;
}
