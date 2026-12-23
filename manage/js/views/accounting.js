/* Accounting: overview (profit & loss, what's owed both ways), bills & expenses, job profit, cash flow, payroll. */
import { esc, num, round, money, kmoney, fix, today, addDays, monday, fmtDate, shortDate, monthLabel, fmtHours, icon, badge, uid, daysUntil, OVERHEAD_CATS } from '../core.js';
import { db, S, put, del, find, can, saveSettings } from '../store.js';
import { act, onSubmit, onChange, hero, card, btn, linkBtn, table, f, formDrawer, closeDrawer, collect, validate, toast, confirmTwice, custName, jobLabel, staffName, crewName, ui, chips, filter, download, csv, stats } from '../ui.js';
import { COST_KEYS } from '../calc.js';
import { isOpenJob } from '../jobflow.js';
import { pnl, months, receivable, payable, retained, wip, isDone, costByType, billStatus, billBalance, cashForecast, marginBy, laborCost, weekHours, inRange } from '../biz.js';
import { columns, hbars, C } from '../charts.js';
import { thePeriod, periodPicker, p100, change, tile, goalText, more } from './parts.js';

// Only the button for now: nothing is connected and nothing is sent.
const quickbooks = () => `<section class="card connect"><span class="connect__mark">${icon('link')}</span><div class="connect__text"><h2>QuickBooks</h2><p>Not connected yet. Once it is, invoices, bills and payments can stay in step with your books.</p></div>${btn('Connect to QuickBooks', 'qb-soon', { kind: 'black' })}</section>`;
act({ 'qb-soon'() { toast('QuickBooks isn’t set up yet. This button is ready for when it is.'); } });

export function overview() {
  const p = thePeriod(), a = pnl(p.from, p.to), b = pnl(p.pFrom, p.pTo), ar = receivable(), ap = payable(), g = db.settings.goals || {}, ms = months(12), held = retained();
  const row = (l, x, y, cls = '') => `<tr class="${cls}"><td>${l}</td><td class="r">${money(x)}</td><td class="r muted">${a.revenue ? p100(x / a.revenue) : '—'}</td><td class="r">${money(y)}</td></tr>`;
  const keys = o => Object.keys(o), jobKeys = [...new Set([...COST_KEYS, 'Total'].filter(k => a.job[k] || b.job[k]))], ohKeys = [...new Set([...keys(a.cats), ...keys(b.cats)])];
  return hero({ title: 'Accounting', sub: S.mode === 'server' && S.qboConfigured ? 'How the business is doing, from what’s entered here. QuickBooks keeps the official books.' : 'How the business is doing, from what’s entered here. Your accounting software keeps the official books.', actions: periodPicker() + btn('New invoice', 'inv-new', { ic: 'plus' }) }) + `<div class="page">
    ${S.mode === 'server' && S.qboConfigured ? '' : quickbooks()}
    <section class="tiles">
      ${tile('Revenue billed', kmoney(a.revenue), change(a.revenue, b.revenue, { vs: p.vs }), { trend: ms.map(m => m.revenue) })}
      ${tile('Gross profit', kmoney(a.gross), change(a.gross, b.gross, { vs: p.vs }), { goal: goalText(a.grossPct, num(g.marginPct) / 100, { fmt: p100 }) })}
      ${tile('Net profit', kmoney(a.net), change(a.net, b.net, { vs: p.vs }), { goal: goalText(a.netPct, num(g.netPct) / 100, { fmt: p100 }) })}
      ${tile('Owed to us', kmoney(ar.total), `<span class="${ar.overdue ? 'txt-red' : 'muted'}">${ar.overdue ? money(ar.overdue) + ' late' : 'Nothing late'}</span>`, { href: '#billing/invoices' })}
      ${tile('We owe', kmoney(ap.total), `<span class="${ap.overdue ? 'txt-red' : 'muted'}">${ap.overdue ? money(ap.overdue) + ' past due' : `${money(ap.week)} due in 7 days`}</span>`, { href: '#billing/bills' })}
      ${tile('Retainage held', kmoney(held), '<span class="muted">Released at final acceptance</span>', { href: '#billing/profit' })}
    </section>
    <div class="grid-2 grid-2--wide">
      ${card('Profit and loss', `<div class="table-scroll"><table class="table table--plain table--tight pl"><thead><tr><th></th><th class="r">${p.name[0].toUpperCase() + p.name.slice(1)}</th><th class="r">% of revenue</th><th class="r">${p.k === 'month' ? 'Last month' : 'Year before'}</th></tr></thead><tbody>
        ${row('Revenue billed', a.revenue, b.revenue, 'pl__sum')}${jobKeys.map(k => row(k === 'Total' ? 'Finished jobs (one total)' : k, a.job[k] || 0, b.job[k] || 0, 'pl__in')).join('')}${row('Job costs', a.jobCost, b.jobCost)}${row('Gross profit', a.gross, b.gross, 'pl__sum')}
        ${ohKeys.map(k => row(esc(k), a.cats[k] || 0, b.cats[k] || 0, 'pl__in')).join('')}${row('Overhead', a.overhead, b.overhead)}${row('Net profit', a.net, b.net, 'pl__sum')}</tbody></table></div>`, { right: btn('Download', 'pl-csv', { kind: 'ghost', size: 'sm' }) })}
      <div class="stack">
        ${card('Net profit by month', columns({ labels: ms.map(m => monthLabel(m.key)), long: ms.map(m => monthLabel(m.key, true)), series: [{ name: 'Net profit', color: C.blue, values: ms.map(m => m.net) }], height: 210, label: 'Net profit for each of the last 12 months' }))}
        ${card('Who owes us', hbars(Object.entries(ar.buckets).map(([k, v]) => ({ name: k === 'Not due' ? 'Not due yet' : `${k} days late`, value: v, color: k === 'Not due' ? C.gold : '#c4351f' }))), { right: more('Invoices', '#billing/invoices') })}
      </div>
    </div>
    <p class="muted small">Revenue counts invoices by the date issued. A job paid up front looks more profitable until its costs arrive; Job profit corrects for that.</p>
  </div>`;
}
act({ 'pl-csv'() {
  const ms = months(12), ks = [...new Set(ms.flatMap(m => Object.keys(m.job)))], os = [...new Set(ms.flatMap(m => Object.keys(m.cats)))], line = (l, fn) => [l, ...ms.map(m => round(fn(m), 0))];
  download(`profit-and-loss-${today()}.csv`, csv([['', ...ms.map(m => monthLabel(m.key, true))], line('Revenue billed', m => m.revenue), ...ks.map(k => line('Job cost: ' + k, m => m.job[k] || 0)), line('Gross profit', m => m.gross), ...os.map(k => line('Overhead: ' + k, m => m.cats[k] || 0)), line('Net profit', m => m.net)]));
} });

/* ---------------------------------------------------------------- bills & expenses */
const BILL_FIELDS = b => [
  f('vendor', 'Vendor', 'text', { req: true }), f('ref', 'Bill or receipt #'),
  f('kind', 'This is for', 'select', { o: [['Job', 'A job'], ['Overhead', 'Running the business']], noBlank: true }), f('amount', 'Amount', 'money', { req: true }),
  f('jobId', 'Job', 'select', { o: () => db.jobs.filter(j => isOpenJob(j) || (b && b.jobId === j.id) || (j.completed || '') > addDays(today(), -90)).map(j => [j.id, jobLabel(j)]), blank: 'No job' }), f('costType', 'Kind of cost', 'select', { o: COST_KEYS }),
  f('category', 'Overhead category', 'select', { o: OVERHEAD_CATS }), f('tons', 'Tons on the ticket total', 'number', { help: 'For asphalt: checked against what the crew reported.' }),
  f('date', 'Bill date', 'date', { req: true }), f('due', 'Due', 'date'), f('paid', 'Paid so far', 'money'), f('paidOn', 'Paid on', 'date'), f('notes', 'Notes', 'textarea', { wide: true }),
];
export function bills() {
  const st = filter('bills', 'To pay'), all = db.bills.slice().sort((a, b) => (b.date || '').localeCompare(a.date || '')), states = ['To pay', 'Past due', 'Jobs', 'Overhead', 'All'];
  const is = { 'To pay': b => billBalance(b) > .01, 'Past due': b => billStatus(b) === 'Past due', Jobs: b => b.kind === 'Job', Overhead: b => b.kind === 'Overhead', All: () => true }, rows = all.filter(is[st.s]);
  if (st.s === 'To pay') rows.sort((a, b) => (a.due || '9').localeCompare(b.due || '9'));
  const ap = payable(), mo = today().slice(0, 7);
  return hero({ title: 'Bills & expenses', sub: 'Plant tickets, subs, trucking and overhead. Job bills go straight into that job’s cost.', actions: btn('Add bill', 'bill-new', { ic: 'plus' }) + btn('Download', 'bill-csv', { kind: 'ghost' }) }) + `<div class="page">
    <section class="tiles tiles--4">${tile('To pay', money(ap.total), `<span class="muted">${ap.open.length} bills</span>`)}${tile('Past due', money(ap.overdue), ap.overdue ? '<span class="txt-red">Pay or call the vendor</span>' : '<span class="muted">None</span>')}${tile('Due in 7 days', money(ap.week))}${tile('Entered this month', money(db.bills.filter(b => (b.date || '').startsWith(mo)).reduce((t, b) => t + num(b.amount), 0)))}</section>
    <div class="toolbar"><input class="search" type="search" placeholder="Search bills…" value="${esc(st.q)}" data-on-input="search" data-key="bills" aria-label="Search bills">${chips('bills', states, st.s, Object.fromEntries(states.map(s => [s, all.filter(is[s]).length])))}</div>
    ${table([
      { l: 'Vendor', v: b => `<strong>${esc(b.vendor)}</strong>${b.ref ? `<small class="muted block">#${esc(b.ref)}</small>` : ''}` },
      { l: 'For', v: b => b.kind === 'Job' ? `${esc(jobLabel(find('jobs', b.jobId)) || 'Job not set')}<small class="muted block">${esc(b.costType || '')}${num(b.tons) ? ` · ${fix(b.tons, 1)} t` : ''}</small>` : `${esc(b.category || 'Overhead')}<small class="muted block">Overhead</small>` },
      { l: 'Date', v: b => fmtDate(b.date) }, { l: 'Due', v: b => b.due ? fmtDate(b.due) : '' }, { l: 'Amount', r: true, v: b => money(b.amount) }, { l: 'Balance', r: true, v: b => `<strong>${money(billBalance(b))}</strong>` },
      { l: 'Status', v: b => badge(billStatus(b)) }, { l: '', v: b => billBalance(b) > .01 ? btn('Mark paid', 'bill-paid', { kind: 'ghost', size: 'sm', attrs: `data-id="${b.id}"` }) : '' },
    ], rows.slice(0, 150), { onRow: b => `data-act="bill-edit" data-id="${b.id}"`, emptyText: 'No bills here.' })}
    <p class="muted small">“Mark paid” records that you paid it. This panel never sends money.</p></div>`;
}
export const openBill = (id, preset = {}) => { const b = id ? find('bills', id) : { kind: 'Job', costType: 'Material', date: today(), due: addDays(today(), 30), ...preset }; formDrawer({ eyebrow: 'Bill', title: id ? esc(b.vendor) : 'Add bill', fields: BILL_FIELDS(b), rec: b, submit: 'bill-save', id, del: id ? 'bill-del' : '' }); };
act({
  'bill-new': el => openBill(null, el && el.dataset.job ? { jobId: el.dataset.job } : {}), 'bill-edit': el => openBill(el.dataset.id),
  async 'bill-paid'(el, e) { e.stopPropagation(); const b = find('bills', el.dataset.id); await put('bills', { ...b, paid: num(b.amount), paidOn: today() }); ui.rerender(); toast(`${b.vendor} marked paid.`); },
  async 'bill-del'(el) { if (!confirmTwice(el, 'Click again to delete')) return; await del('bills', el.closest('form').dataset.id); closeDrawer(); ui.rerender(); toast('Bill deleted.'); },
  'bill-csv'() { download(`bills-${today()}.csv`, csv([['Vendor', 'Bill #', 'Date', 'Due', 'For', 'Job', 'Kind', 'Amount', 'Paid', 'Paid on', 'Notes'], ...db.bills.map(b => [b.vendor, b.ref, b.date, b.due, b.kind, jobLabel(find('jobs', b.jobId)), b.kind === 'Job' ? b.costType : b.category, b.amount, b.paid, b.paidOn, b.notes])])); },
});
onSubmit({ async 'bill-save'(form) {
  const prev = find('bills', form.dataset.id), fl = BILL_FIELDS(prev); if (!validate(form, fl)) return; const v = collect(form, fl);
  if (v.kind === 'Job' && !v.jobId) return toast('Pick the job this bill is for.', 'bad');
  if (v.kind === 'Overhead') { v.jobId = ''; v.costType = ''; v.category = v.category || 'Other'; } else v.category = '';
  if (num(v.paid) > num(v.amount)) return toast('Paid is more than the bill.', 'bad');
  await put('bills', { ...(prev || { id: uid() }), ...v }); closeDrawer(); ui.rerender(); toast('Bill saved.');
} });

/* ---------------------------------------------------------------- job profit / work in progress */
export function profit() {
  const p = thePeriod(), open = db.jobs.filter(j => isOpenJob(j) && !isDone(j)).map(j => ({ j, w: wip(j) })), done = db.jobs.filter(j => isDone(j) && inRange(j.completed, p.from, p.to)).map(j => ({ j, w: wip(j) })).sort((a, b) => b.j.completed.localeCompare(a.j.completed));
  const over = open.reduce((t, x) => t + Math.max(0, x.w.overUnder), 0), under = open.reduce((t, x) => t + Math.max(0, -x.w.overUnder), 0), blank = done.filter(x => !x.w.actual), fl = num(db.settings.marginFloorPct) / 100, gm = num((db.settings.goals || {}).marginPct) / 100;
  const mb = m => m == null ? '<span class="muted">—</span>' : `<span class="badge badge--${m < fl ? 'red' : m < gm ? 'yellow' : 'green'}">${p100(m)}</span>`;
  const custType = j => (find('customers', j.customerId) || {}).type;
  const group = (title, key) => card(title, hbars(marginBy(key, p.from, p.to).map(r => ({ name: r.name, value: r.margin * 100, sub: `${r.jobs} jobs, ${kmoney(r.value)}` })), { fmt: v => Math.round(v) + '%', max: 40, empty: 'No finished jobs in this period.' }));
  return hero({ title: 'Job profit', sub: 'What each job is earning, and whether you’ve billed ahead of the work or behind it.', actions: periodPicker() }) + `<div class="page">
    <section class="tiles tiles--4">${tile('Billed ahead of work', money(over), '<span class="muted">Money you still have to earn</span>')}${tile('Work not billed yet', money(under), under ? `<span class="txt-red">Send these invoices</span>` : '<span class="muted">All caught up</span>')}${tile('Open contracts', money(open.reduce((t, x) => t + x.w.value, 0)), `<span class="muted">${open.length} jobs</span>`)}${tile('Finished jobs', done.length, `<span class="muted">${p.name}</span>`)}</section>
    <h2 class="block-h">Jobs under way</h2>
    ${table([
      { l: 'Job', v: x => `<strong>${esc(x.j.name)}</strong><small class="muted block">${esc(x.j.number)} · ${esc(custName(x.j.customerId))}</small>` },
      { l: 'Contract', r: true, v: x => money(x.w.value) }, { l: 'Cost so far', r: true, v: x => money(x.w.actual) }, { l: 'Forecast cost', r: true, v: x => x.w.forecast ? money(x.w.forecast) : '<span class="muted" title="Add a budget or build it from an estimate">No budget</span>' },
      { l: 'Done, by cost', r: true, v: x => p100(x.w.pct) }, { l: 'Earned', r: true, v: x => money(x.w.earned) }, { l: 'Billed', r: true, v: x => money(x.w.billed) },
      { l: 'Ahead / behind', r: true, v: x => Math.abs(x.w.overUnder) < 100 ? '—' : `<span class="badge badge--${x.w.overUnder > 0 ? 'blue' : 'yellow'}">${x.w.overUnder > 0 ? 'Ahead' : 'Behind'} ${money(Math.abs(x.w.overUnder))}</span>` }, { l: 'Margin', r: true, v: x => mb(x.w.margin) },
    ], open, { onRow: x => `data-act="job-open" data-id="${x.j.id}"`, emptyText: 'No open jobs.' })}
    <div class="grid-2">${group('Margin by kind of work', j => j.type)}${group('Margin by customer type', custType)}</div>
    ${blank.length ? `<p class="alert">${icon('alert')}${blank.length} finished job${blank.length === 1 ? ' has' : 's have'} no costs recorded, so ${blank.length === 1 ? 'it isn’t' : 'they aren’t'} counted in the margins: ${blank.slice(0, 4).map(x => esc(x.j.name)).join(', ')}.</p>` : ''}
    <h2 class="block-h">Finished ${p.name}</h2>
    ${table([
      { l: 'Job', v: x => `<strong>${esc(x.j.name)}</strong><small class="muted block">${esc(x.j.number)} · finished ${fmtDate(x.j.completed)}</small>` }, { l: 'Contract', r: true, v: x => money(x.w.value) }, { l: 'Budget', r: true, v: x => x.w.budget ? money(x.w.budget) : '—' }, { l: 'Actual cost', r: true, v: x => x.w.actual ? money(x.w.actual) : '—' },
      { l: 'Against budget', r: true, v: x => x.w.budget && x.w.actual ? Math.abs(x.w.actual - x.w.budget) < 1 ? 'On budget' : `<span class="${x.w.actual > x.w.budget * 1.02 ? 'txt-red' : 'txt-green'}">${x.w.actual > x.w.budget ? '+' : '−'}${money(Math.abs(x.w.actual - x.w.budget))}</span>` : '—' }, { l: 'Profit', r: true, v: x => x.w.actual ? money(x.w.profit) : '—' }, { l: 'Margin', r: true, v: x => mb(x.w.margin) }, { l: 'Retainage', r: true, v: x => num(x.j.retainageHeld) ? `${money(x.j.retainageHeld)} ${btn('Released', 'ret-done', { kind: 'ghost', size: 'sm', attrs: `data-id="${x.j.id}"` })}` : '' },
    ], done, { onRow: x => `data-act="job-open" data-id="${x.j.id}"`, emptyText: 'No jobs finished in this period.' })}
    <p class="muted small">Done by cost = cost so far ÷ (cost so far + budget for the work left). Earned = that share of the contract. For each kind of cost the panel uses the larger of vendor bills and what the crew reported.</p></div>`;
}
act({ async 'ret-done'(el, e) { e.stopPropagation(); if (!confirmTwice(el, 'Sure?')) return; const j = find('jobs', el.dataset.id); await put('jobs', { ...j, retainageHeld: 0, retainageReleased: today() }); ui.rerender(); toast('Retainage marked released. Invoice it if you haven’t.'); } });

/* ---------------------------------------------------------------- cash flow */
export function cash() {
  const c = cashForecast(), has = num(db.settings.cashOnHand) > 0, inn = c.weeks.reduce((t, w) => t + w.in, 0), out = c.weeks.reduce((t, w) => t + w.out, 0);
  return hero({ title: 'Cash flow', sub: 'The next 13 weeks, from open invoices, work on the schedule, bills, crew pay and your usual overhead.' }) + `<div class="page">
    <section class="tiles tiles--4">
      <form class="tile cash-form" data-submit="cash-save"><label class="tile__label" for="cash-in">Cash on hand today</label><span class="input-money"><input id="cash-in" name="cash" type="number" step="1" min="0" value="${esc(db.settings.cashOnHand || '')}" placeholder="Bank balance"></span><button class="btn btn--ghost btn--sm" type="submit">Update</button><span class="muted">${db.settings.cashAsOf ? 'Entered ' + fmtDate(db.settings.cashAsOf) : 'Type the bank balance to start'}</span></form>
      ${tile('Lowest point', has ? kmoney(c.low.balance) : '—', has ? `<span class="${c.low.balance < c.payWeek * 2 ? 'txt-red' : 'muted'}">week of ${shortDate(c.low.from)}</span>` : '')}${tile('Expected in', kmoney(inn), '<span class="muted">13 weeks</span>')}${tile('Expected out', kmoney(out), '<span class="muted">13 weeks</span>')}
    </section>
    ${card('Money in and out by week', columns({ labels: c.weeks.map(w => shortDate(w.from)), long: c.weeks.map(w => 'Week of ' + shortDate(w.from)), series: [{ name: 'In', color: C.blue, values: c.weeks.map(w => w.in) }, { name: 'Out', color: C.gold, values: c.weeks.map(w => w.out) }], height: 230, label: 'Expected cash in and out for the next 13 weeks', head: 'Week' }))}
    ${has ? card('Balance at the end of each week', columns({ labels: c.weeks.map(w => shortDate(w.from)), long: c.weeks.map(w => 'Week of ' + shortDate(w.from)), series: [{ name: 'Balance', color: C.green, values: c.weeks.map(w => w.balance), line: true }], height: 200, label: 'Expected bank balance at the end of each week', head: 'Week' })) : ''}
    ${card('What’s behind it', `<div class="weeks">${c.weeks.map(w => `<details><summary><span>Week of ${shortDate(w.from)}</span><span class="txt-blue">+${money(w.in)}</span><span>−${money(w.out)}</span><b>${has ? money(w.balance) : money(w.in - w.out)}</b></summary><ul>${w.lines.map(l => `<li><span>${esc(l.label)}</span><b>${l.k === 'in' ? '+' : '−'}${money(l.amt)}</b></li>`).join('') || '<li class="muted">Nothing expected</li>'}</ul></details>`).join('')}</div>`)}
    <p class="muted small">Late invoices are assumed to arrive in three weeks, unbilled work about ${num(db.settings.termsDays) || 30} days after it’s scheduled to finish. New work you haven’t sold yet isn’t counted.</p></div>`;
}
onSubmit({ async 'cash-save'(form) { db.settings.cashOnHand = num(form.elements.cash.value) || ''; db.settings.cashAsOf = today(); await saveSettings(); ui.rerender(); toast('Cash updated.'); } });

/* ---------------------------------------------------------------- payroll */
export function payroll(r) {
  const wk = r.q.get('week') || addDays(monday(today()), -7), end = addDays(wk, 6), ts = db.time.filter(t => inRange(t.date, wk, end)), burden = num(db.settings.burdenPct) / 100;
  const rows = weekHours(wk, end).map(h => { const p = find('staff', h.id) || { name: 'Unknown' }, rate = num(p.rate), reg = h.hours - h.ot, mine = ts.filter(t => t.staffId === h.id); return { p, ...h, reg, rate, gross: reg * rate + h.ot * rate * 1.5, ok: mine.length && mine.every(t => t.status === 'approved'), noRate: !rate }; }).sort((a, b) => a.p.name.localeCompare(b.p.name));
  const tot = k => rows.reduce((t, x) => t + num(x[k]), 0), weeks = Array.from({ length: 8 }, (_, i) => addDays(monday(today()), -7 * (8 - i)));
  return hero({ title: 'Payroll', sub: 'Approved hours and an estimate of gross pay. Run the actual payroll in QuickBooks or with your payroll company.', actions: btn('Download for payroll', 'pay-csv', { ic: 'file', kind: 'ghost', attrs: `data-week="${wk}"` }) + linkBtn('Timesheets', `#crew/timesheets?week=${wk}`, { kind: 'ghost', ic: 'clock' }) }) + `<div class="page">
    <div class="toolbar"><div class="week-nav"><a class="btn btn--ghost btn--sm" href="#billing/payroll?week=${addDays(wk, -7)}" aria-label="Previous week">‹</a><a class="btn btn--ghost btn--sm" href="#billing/payroll">Last week</a><a class="btn btn--ghost btn--sm" href="#billing/payroll?week=${addDays(wk, 7)}" aria-label="Next week">›</a><strong>${shortDate(wk)} – ${shortDate(end)}</strong></div></div>
    <section class="tiles tiles--4">${tile('Gross pay, estimated', money(tot('gross')), `<span class="muted">${money(tot('gross') * (1 + burden))} with ${db.settings.burdenPct}% burden</span>`)}${tile('Hours', fmtHours(tot('hours')))}${tile('Overtime', fmtHours(tot('ot')), tot('ot') ? `<span class="txt-red">${money(rows.reduce((t, x) => t + x.ot * x.rate * 1.5, 0))}</span>` : '<span class="muted">None</span>')}${tile('Ready', `${rows.filter(x => x.ok).length} of ${rows.length}`, '<span class="muted">people fully approved</span>')}</section>
    ${table([
      { l: 'Person', v: x => `<strong>${esc(x.p.name)}</strong><small class="muted block">${esc(crewName(x.p.crewId))}</small>` }, { l: 'Regular', r: true, v: x => fmtHours(x.reg) }, { l: 'Overtime', r: true, v: x => x.ot ? fmtHours(x.ot) : '—' }, { l: 'Rate', r: true, v: x => x.noRate ? '<span class="badge badge--yellow">No rate</span>' : money(x.rate, true) }, { l: 'Gross, estimated', r: true, v: x => money(x.gross) }, { l: 'Hours', v: x => badge(x.ok ? 'approved' : 'submitted', x.ok ? 'Approved' : 'Not approved') },
    ], rows, { onRow: x => `data-act="go" data-href="#crew/person/${x.id}"`, emptyText: 'No hours that week.' })}
    ${card('Crew pay, last 8 weeks', columns({ labels: weeks.map(shortDate), long: weeks.map(w => 'Week of ' + shortDate(w)), series: [{ name: 'Pay with burden', color: C.gold, values: weeks.map(w => db.time.filter(t => inRange(t.date, w, addDays(w, 6))).reduce((s, t) => s + laborCost(t.staffId, t.hours), 0)) }], height: 190, label: 'Crew pay including burden for the last 8 weeks', head: 'Week' }))}
    <p class="muted small">Missouri public works over $75,000 need certified payroll at prevailing wage. Keep time and pay records at least three years. Never enter Social Security or bank numbers here.</p></div>`;
}
act({
  go: el => { location.hash = el.dataset.href; },
  'pay-csv'(el) { const wk = el.dataset.week, end = addDays(wk, 6); download(`payroll-${wk}.csv`, csv([['Employee', 'Week starting', 'Regular hours', 'Overtime hours', 'Rate', 'Gross (estimate)', 'All approved'], ...weekHours(wk, end).map(h => { const p = find('staff', h.id) || {}, r = num(p.rate); return [p.name, wk, round(h.hours - h.ot, 2), round(h.ot, 2), r || '', round((h.hours - h.ot) * r + h.ot * r * 1.5, 2), db.time.filter(t => t.staffId === h.id && inRange(t.date, wk, end)).every(t => t.status === 'approved') ? 'Yes' : 'No']; })])); },
});
