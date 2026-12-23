/* Sales & marketing overview, campaigns, and repeat work (customers whose pavement is due for something). */
import { esc, num, money, kmoney, today, addDays, addMonths, fmtDate, shortDate, daysUntil, inWords, icon, badge, uid, telHref, monthLabel, LOST_REASONS, CAMPAIGN_CHANNELS, LEAD_STAGES } from '../core.js';
import { db, put, del, find, can } from '../store.js';
import { act, onSubmit, hero, card, btn, table, f, formDrawer, closeDrawer, collect, validate, toast, confirmTwice, custName, ui, chips, filter, bar, empty } from '../ui.js';
import { salesStats, salesBy, pipeline, campaignStats, campaignStatus, repeatWork, months, leadValue, inRange } from '../biz.js';
import { estTotals } from '../derive.js';
import { columns, hbars, C } from '../charts.js';
import { thePeriod, periodPicker, p100, change, tile, goalText, more } from './parts.js';

export function overview() {
  const p = thePeriod(), now = salesStats(p.from, p.to), was = salesStats(p.pFrom, p.pTo), pipe = pipeline(), g = db.settings.goals || {};
  const src = salesBy('source', p.from, p.to), est = salesBy('assignedTo', p.from, p.to), svc = salesBy('service', p.from, p.to);
  const lost = {}; db.leads.filter(l => l.status === 'Lost' && inRange(l.closedOn || l.created, p.from, p.to)).forEach(l => { const k = l.lostReason || 'No reason given'; lost[k] = (lost[k] || 0) + 1; });
  const stages = LEAD_STAGES.filter(s => !['Won', 'Lost'].includes(s)).map(s => [s, db.leads.filter(l => l.status === s)]), maxS = Math.max(1, ...stages.map(x => x[1].length));
  const ms = months(12).map(m => ({ k: m.key, got: db.leads.filter(l => (l.created || '').startsWith(m.key)).length, won: db.leads.filter(l => l.status === 'Won' && (l.closedOn || l.created || '').startsWith(m.key)).length }));
  const due = db.estimates.filter(e => e.status === 'Sent').sort((a, b) => (a.sentOn || a.date).localeCompare(b.sentOn || b.date));
  const rateTable = (rows, head) => `<div class="table-scroll"><table class="table table--plain table--tight"><thead><tr><th>${head}</th><th class="r">Leads</th><th class="r">Won</th><th class="r">Close rate</th>${can.money() ? '<th class="r">Won value</th>' : ''}</tr></thead><tbody>${rows.map(r => `<tr><td>${esc(r.name)}</td><td class="r">${r.leads}</td><td class="r">${r.won}</td><td class="r">${r.won + r.lost >= 3 ? p100(r.rate) : '<span class="muted" title="Fewer than 3 decisions">too few</span>'}</td>${can.money() ? `<td class="r">${kmoney(r.value)}</td>` : ''}</tr>`).join('')}</tbody></table></div>`;
  return hero({ title: 'Sales & marketing', sub: 'Where work comes from, how much of it you win, and what’s waiting on an answer.', actions: periodPicker() + btn('New lead', 'lead-new', { ic: 'plus' }) }) + `<div class="page">
    <section class="tiles">
      ${tile('New leads', now.leads, change(now.leads, was.leads, { vs: p.vs }), { href: '#sales/leads', trend: ms.map(m => m.got) })}
      ${tile('Close rate', p100(now.rate), change(now.rate, was.rate, { points: true, vs: p.vs }), { goal: goalText(now.rate, num(g.closePct) / 100, { fmt: p100 }) })}
      ${tile('Work won', kmoney(now.wonValue), change(now.wonValue, was.wonValue, { vs: p.vs }), { href: '#estimates' })}
      ${tile('Average job', kmoney(now.avg), change(now.avg, was.avg, { vs: p.vs }))}
      ${tile('Waiting on an answer', kmoney(pipe.value), `<span class="muted">${pipe.out} proposal${pipe.out === 1 ? '' : 's'} out</span>`, { href: '#estimates' })}
      ${tile('Called back in time', p100(now.quick), '<span class="muted">same or next business day, as promised on the website</span>')}
    </section>
    <div class="grid-2 grid-2--wide">
      ${card('Leads and wins by month', columns({ labels: ms.map(m => monthLabel(m.k)), long: ms.map(m => monthLabel(m.k, true)), series: [{ name: 'Leads', color: C.gold, values: ms.map(m => m.got) }, { name: 'Won', color: C.blue, values: ms.map(m => m.won) }], fmt: v => String(v), axis: v => String(Math.round(v)), height: 220, label: 'Leads received and jobs won for each of the last 12 months' }))}
      <div class="stack">
        ${card('Open leads by stage', `<div class="pipe">${stages.map(([s, ls]) => `<a class="pipe__row" href="#sales/leads"><span>${s}</span>${bar(ls.length, maxS)}<b>${ls.length}</b></a>`).join('')}</div>`, { right: more('Leads', '#sales/leads') })}
        ${card('Proposals to follow up', due.length ? `<ul class="rows">${due.slice(0, 4).map(e => `<li><a href="#estimates/${e.id}">${icon('file')}<span class="rows__main"><strong>${esc(e.title)}</strong><small>${esc(custName(e.customerId))}, sent ${inWords(daysUntil(e.sentOn || e.date))}</small></span><b class="small">${kmoney(estTotals(e).headline.price)}</b></a></li>`).join('')}</ul>` : '<p class="muted">No proposals are waiting on an answer.</p>')}
      </div>
    </div>
    <div class="grid-2">
      ${card('Where work comes from', rateTable(src, 'Source'), { right: more('Campaigns', '#sales/campaigns') })}
      ${card('By estimator', rateTable(est, 'Estimator'))}
      ${card('By service', rateTable(svc.slice(0, 7), 'Service'))}
      ${card('Why jobs were lost', hbars(Object.entries(lost).sort((a, b) => b[1] - a[1]).map(([name, value]) => ({ name, value })), { fmt: v => String(v), empty: 'No lost leads in this period.' }))}
    </div>
  </div>`;
}

/* ---------------------------------------------------------------- campaigns */
const CAMP_FIELDS = () => [f('name', 'Campaign', 'text', { req: true, wide: true }), f('channel', 'Kind', 'select', { o: CAMPAIGN_CHANNELS, noBlank: true }), f('cost', 'Spent so far', 'money'), f('start', 'Started', 'date', { req: true, def: today }), f('end', 'Ended', 'date', { help: 'Leave empty while it’s running' }), f('notes', 'Notes', 'textarea', { wide: true })];
export function campaigns() {
  const rows = db.campaigns.slice().sort((a, b) => (b.start || '').localeCompare(a.start || '')).map(c => ({ ...c, s: campaignStats(c) })), m = can.money();
  const spent = rows.reduce((t, r) => t + num(r.cost), 0), leads = rows.reduce((t, r) => t + r.s.leads, 0), rev = rows.reduce((t, r) => t + r.s.revenue, 0), loose = db.leads.filter(l => !l.campaignId && l.created >= addMonths(today(), -12)).length;
  return hero({ title: 'Campaigns', sub: 'What each mailer, sign or ad cost and the work it brought in. Pick a campaign on a lead to count it here.', actions: btn('New campaign', 'camp-new', { ic: 'plus' }) }) + `<div class="page">
    <section class="tiles tiles--4">${tile('Spent', money(spent))}${tile('Leads brought in', leads, `<span class="muted">${loose} other leads in 12 months had no campaign</span>`)}${tile('Cost per lead', leads ? money(spent / leads) : '—')}${m ? tile('Work won from them', kmoney(rev)) : ''}</section>
    ${table([
      { l: 'Campaign', v: c => `<strong>${esc(c.name)}</strong><small class="muted block">${esc(c.channel || '')} · ${shortDate(c.start)}${c.end ? ' to ' + shortDate(c.end) : ' to now'}</small>` },
      { l: 'Status', v: c => badge(campaignStatus(c)) }, { l: 'Cost', r: true, v: c => money(c.cost) }, { l: 'Leads', r: true, v: c => c.s.leads }, { l: 'Cost per lead', r: true, v: c => c.s.perLead == null ? '—' : money(c.s.perLead) }, { l: 'Won', r: true, v: c => c.s.won },
      m && { l: 'Work won', r: true, v: c => kmoney(c.s.revenue) }, m && { l: 'Return', r: true, v: c => c.s.roi == null ? '—' : `<span class="badge badge--${c.s.roi >= 0 ? 'green' : 'red'}" title="(job profit − cost) ÷ cost">${c.s.roi >= 1 ? c.s.roi.toFixed(1) + '×' : p100(c.s.roi)}</span>` },
    ].filter(Boolean), rows, { onRow: c => `data-act="camp-edit" data-id="${c.id}"`, emptyText: 'No campaigns yet. Add the next mailer or ad before it goes out.' })}
    <p class="muted small">Return is job profit from the leads a campaign brought in, less what it cost, divided by the cost.</p></div>`;
}
act({
  'camp-new': () => formDrawer({ title: 'New campaign', fields: CAMP_FIELDS(), rec: { channel: 'Mailer' }, submit: 'camp-save' }),
  'camp-edit'(el) { const c = find('campaigns', el.dataset.id); formDrawer({ title: esc(c.name), fields: CAMP_FIELDS(), rec: c, submit: 'camp-save', del: 'camp-del' }); },
  async 'camp-del'(el) { if (!confirmTwice(el, 'Click again to delete')) return; await del('campaigns', el.closest('form').dataset.id); closeDrawer(); ui.rerender(); toast('Campaign deleted.'); },
});
onSubmit({ async 'camp-save'(form) { const fl = CAMP_FIELDS(); if (!validate(form, fl)) return; const prev = find('campaigns', form.dataset.id); await put('campaigns', { ...(prev || { id: uid() }), ...collect(form, fl) }); closeDrawer(); ui.rerender(); toast('Campaign saved.'); } });

/* ---------------------------------------------------------------- repeat work */
export function repeat() {
  const st = filter('repeat', 'Due'), all = repeatWork(), states = ['Due', 'Coming up', 'In progress', 'Later', 'All'];
  const rows = st.s === 'All' ? all : all.filter(x => x.status === st.s), n = s => all.filter(x => x.status === s).length;
  const gone = db.customers.map(c => ({ c, last: db.jobs.filter(j => j.customerId === c.id && j.completed).map(j => j.completed).sort().pop() })).filter(x => x.last && x.last < addMonths(today(), -12) && !db.leads.some(l => (l.company || l.name) === x.c.name && !['Won', 'Lost'].includes(l.status))).sort((a, b) => b.last.localeCompare(a.last));
  return hero({ title: 'Repeat work', sub: 'Finished jobs that are about due for upkeep, and customers you haven’t heard from in a year.' }) + `<div class="page">
    <section class="tiles tiles--4">${tile('Due now', n('Due'), '<span class="muted">Call these first</span>')}${tile('Coming up', n('Coming up'), '<span class="muted">Next four months</span>')}${tile('In progress', n('In progress'), '<span class="muted">Already a lead</span>')}${tile('Quiet over a year', gone.length, '<span class="muted">Past customers</span>')}</section>
    <div class="toolbar">${chips('repeat', states, st.s, Object.fromEntries(states.map(s => [s, s === 'All' ? all.length : n(s)])))}</div>
    ${table([
      { l: 'Job', v: x => `<strong>${esc(x.job.name)}</strong><small class="muted block">${esc(custName(x.job.customerId))} · finished ${fmtDate(x.job.completed)}</small>` },
      { l: 'What’s next', v: x => esc(x.item) }, { l: 'Due', v: x => `${fmtDate(x.due)} <small class="muted">(${inWords(daysUntil(x.due))})</small>` }, { l: 'Status', v: x => badge(x.status === 'Later' ? 'Inactive' : x.status, x.status) },
      { l: '', v: x => x.lead ? `<a class="btn btn--ghost btn--sm" href="#sales/leads?open=${x.lead.id}">Open lead</a>` : `<span class="btn-row btn-row--end">${phoneOf(x.job) ? `<a class="btn btn--ghost btn--sm" href="${telHref(phoneOf(x.job))}">${icon('phone')}<span>Call</span></a>` : ''}${btn('Start a lead', 'care-lead', { size: 'sm', kind: 'black', attrs: `data-id="${x.job.id}" data-item="${esc(x.item)}"` })}${btn('6 months later', 'care-later', { size: 'sm', kind: 'ghost', attrs: `data-id="${x.job.id}" data-item="${esc(x.item)}"` })}</span>` },
    ], rows, { emptyText: 'Nothing here right now.' })}
    ${gone.length ? card('Quiet for over a year', `<ul class="rows rows--cols">${gone.slice(0, 12).map(x => `<li><button type="button" data-act="cust-edit" data-id="${x.c.id}"><span class="rows__main"><strong>${esc(x.c.name)}</strong><small>Last job ${fmtDate(x.last)}</small></span>${icon('chev')}</button></li>`).join('')}</ul>`) : ''}
    <p class="muted small">Typical timing used here: crack fill after a year, restriping after 18 months, sealcoat after 2½ years, concrete joints after 3 years. Traffic and weather change it, so look before you quote.</p></div>`;
}
const phoneOf = j => (find('customers', j.customerId) || {}).phone || '';
act({
  async 'care-lead'(el) {
    const j = find('jobs', el.dataset.id), c = find('customers', j.customerId) || {};
    const l = { id: uid(), created: today(), name: c.contact || c.name || '', company: c.type === 'Residential' ? '' : c.name || '', phone: c.phone || '', email: c.email || '', service: j.type === 'Concrete' ? 'Concrete Repair & Replacement' : 'Asphalt Patch Repair', propertyType: c.type || '', address: j.address || '', source: 'Repeat customer', status: 'New', fromJobId: j.id, careItem: el.dataset.item, notes: `${el.dataset.item}: ${j.number} was finished ${fmtDate(j.completed)}.` };
    await put('leads', l); ui.rerender(); toast(`${c.name || 'Customer'} added to leads.`);
  },
  async 'care-later'(el) { const j = find('jobs', el.dataset.id); await put('jobs', { ...j, care: { ...(j.care || {}), [el.dataset.item]: { later: addDays(today(), 182) } } }); ui.rerender(); toast('We’ll bring it back in six months.'); },
});
