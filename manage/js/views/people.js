/* Employees: overview, profile page, time off, safety log. */
import { $$, esc, num, money, fix, today, addDays, addMonths, monday, fmtDate, shortDate, weekday, fmtTime, fmtHours, daysUntil, inWords, icon, badge, initials, uid, telHref, TIMEOFF_TYPES, SAFETY_KINDS } from '../core.js';
import { db, S, put, del, find, can, role, myStaffId } from '../store.js';
import { act, onSubmit, hero, card, btn, table, f, formDrawer, closeDrawer, collect, validate, toast, confirmTwice, staffName, crewName, crewDot, jobLabel, ui, chips, filter, bar, empty, stats, expStatus } from '../ui.js';
import { certAlerts } from '../derive.js';
import { isWorkday, isOpenJob } from '../jobflow.js';
import { onTheClock, notIn, isOff, weekHours, laborCost, inRange, agoText } from '../biz.js';
import { columns, C } from '../charts.js';
import { tile, more } from './parts.js';

const active = () => db.staff.filter(p => p.active !== 'Inactive');
const field = () => ['foreman', 'crew'].includes(role());
const dayCount = (a, b) => { let n = 0; for (let d = a, i = 0; d <= (b || a) && i < 200; d = addDays(d, 1), i++) if (isWorkday(d)) n++; return n; };
export const offUsed = (id, year = today().slice(0, 4)) => db.timeoff.filter(o => o.staffId === id && o.status === 'Approved' && ['Vacation', 'Personal'].includes(o.type) && (o.from || '').startsWith(year)).reduce((t, o) => t + num(o.days), 0);
const span = o => o.to && o.to !== o.from ? `${shortDate(o.from)} – ${shortDate(o.to)}` : `${weekday(o.from)} ${shortDate(o.from)}`;

/* ---------------------------------------------------------------- overview */
export function overview() {
  const t = today(), wk = monday(t), ot = num(db.settings.otHours) || 40, clock = onTheClock(), late = notIn(), hours = weekHours(wk, t).sort((a, b) => b.hours - a.hours), people = active();
  const weeks = Array.from({ length: 8 }, (_, i) => addDays(wk, -7 * (7 - i))), reqs = db.timeoff.filter(o => o.status === 'Requested'), soon = db.timeoff.filter(o => o.status === 'Approved' && (o.to || o.from) >= t && o.from <= addDays(t, 21)).sort((a, b) => a.from.localeCompare(b.from));
  const certs = people.flatMap(p => certAlerts(p).map(c => ({ p, c }))).sort((a, b) => a.c.expires.localeCompare(b.c.expires)), submitted = db.time.filter(x => x.status === 'submitted').length, open = db.incidents.filter(i => !i.closed), hurt = db.incidents.filter(i => i.kind === 'Injury').map(i => i.date).sort().pop();
  const reviews = people.filter(p => p.reviewOn && daysUntil(p.reviewOn) <= 30);
  return hero({ title: 'Employees', sub: 'Who’s working, hours against overtime, time off, licenses and safety.', actions: btn('Add person', 'person-new', { ic: 'plus' }) }) + `<div class="page">
    <section class="tiles">
      ${tile('On the clock', clock.length, late.length ? `<span class="txt-red">${late.length} scheduled, not in</span>` : '<span class="muted">Everyone scheduled is in</span>', { href: '#crew/clock' })}
      ${tile('Hours this week', fmtHours(hours.reduce((s, h) => s + h.hours, 0)), `<span class="muted">${hours.length} people</span>`, { href: '#crew/timesheets' })}
      ${tile('Overtime', fmtHours(hours.reduce((s, h) => s + h.ot, 0)), `<span class="muted">${hours.filter(h => h.hours > ot - 8 && h.hours <= ot).length} more within 8 hours of it</span>`, { href: '#crew/timesheets' })}
      ${tile('Time to approve', submitted, '<span class="muted">entries</span>', { href: '#crew/timesheets' })}
      ${tile('Off today', people.filter(p => isOff(p.id, t)).length, `<span class="muted">${reqs.length} request${reqs.length === 1 ? '' : 's'} waiting</span>`, { href: '#crew/timeoff' })}
      ${tile('Days without an injury', hurt ? -daysUntil(hurt) : '—', `<span class="muted">${hurt ? 'since ' + fmtDate(hurt) : 'None logged'}</span>`, { href: '#crew/safety' })}
    </section>
    <div class="grid-2">
      ${card('Hours this week', hours.length ? `<ul class="hb hb--hours">${hours.map(h => `<li><a href="#crew/person/${h.id}"><span class="hb__name">${esc(staffName(h.id))}<small>${esc(crewName((find('staff', h.id) || {}).crewId))}</small></span><span class="hb__track"><i style="width:${Math.min(100, h.hours / (ot * 1.25) * 100)}%;background:${h.ot ? '#c4351f' : C.gold}"></i><u style="left:80%" title="${ot} hours"></u></span><b>${fmtHours(h.hours)}</b></a></li>`).join('')}</ul><p class="muted small">The mark is ${ot} hours, where overtime starts.</p>` : '<p class="muted">No hours yet this week.</p>', { right: more('Timesheets', '#crew/timesheets') })}
      <div class="stack">
        ${reqs.length ? card('Time off to decide', `<ul class="rows">${reqs.map(reqRow).join('')}</ul>`) : ''}
        ${card('Licenses and training to renew', certs.length ? `<ul class="rows">${certs.slice(0, 6).map(({ p, c }) => `<li><a href="#crew/person/${p.id}"><span class="avatar avatar--sm">${esc(initials(p.name))}</span><span class="rows__main"><strong>${esc(p.name)}</strong><small>${esc(c.name)}, ${daysUntil(c.expires) < 0 ? 'expired' : 'expires'} ${fmtDate(c.expires)}</small></span>${badge(expStatus(c.expires))}</a></li>`).join('')}</ul>` : '<p class="muted">Nothing expires in the next 60 days.</p>', { right: more('People', '#crew/people') })}
        ${card('Who’s off soon', soon.length ? `<ul class="rows">${soon.map(o => `<li class="rows__static"><span class="rows__main"><strong>${esc(staffName(o.staffId))}</strong><small>${span(o)} · ${esc(o.type)}</small></span></li>`).join('')}</ul>` : '<p class="muted">Nobody in the next three weeks.</p>', { right: more('Time off', '#crew/timeoff') })}
      </div>
    </div>
    <div class="grid-2">
      ${card('Crew pay by week', columns({ labels: weeks.map(shortDate), long: weeks.map(w => 'Week of ' + shortDate(w)), series: [{ name: 'Pay with burden', color: C.gold, values: weeks.map(w => db.time.filter(x => inRange(x.date, w, addDays(w, 6))).reduce((s, x) => s + laborCost(x.staffId, x.hours), 0)) }], height: 200, label: 'Crew pay including burden for the last 8 weeks', head: 'Week' }), { right: more('Payroll', '#billing/payroll') })}
      ${card('Open safety items', open.length || reviews.length ? `<ul class="rows">${open.map(i => `<li><button type="button" data-act="inc-edit" data-id="${i.id}">${icon('alert')}<span class="rows__main"><strong>${esc(i.title)}</strong><small>${esc(i.action || i.kind)}${i.followUp ? ', ' + inWords(daysUntil(i.followUp)) : ''}</small></span>${badge(i.kind)}</button></li>`).join('')}${reviews.map(p => `<li><a href="#crew/person/${p.id}">${icon('badge')}<span class="rows__main"><strong>${esc(p.name)}</strong><small>Review due ${fmtDate(p.reviewOn)}</small></span></a></li>`).join('')}</ul>` : '<p class="muted">No follow-ups open.</p>', { right: more('Safety', '#crew/safety') })}
    </div>
  </div>`;
}

/* ---------------------------------------------------------------- profile */
export function person(r) {
  const p = find('staff', r.parts[1]); if (!p) return hero({ title: 'Person not found', back: '#crew/people' });
  const t = today(), wk = monday(t), year = t.slice(0, 4), m = can.money(), mine = db.time.filter(x => x.staffId === p.id), now = onTheClock().find(x => x.person.id === p.id), yr = mine.filter(x => (x.date || '').startsWith(year));
  const week = weekHours(wk, t).find(h => h.id === p.id) || { hours: 0, ot: 0 }, off = db.timeoff.filter(o => o.staffId === p.id).sort((a, b) => b.from.localeCompare(a.from)), inc = db.incidents.filter(i => (i.who || []).includes(p.id)), talks = inc.filter(i => i.kind === 'Toolbox talk').length;
  const byJob = {}; yr.forEach(x => { const k = x.jobId || ''; byJob[k] = (byJob[k] || 0) + num(x.hours); });
  const dl = rows => `<dl class="packet">${rows.filter(Boolean).map(([l, v]) => `<dt>${l}</dt><dd>${v || '<span class="muted">Not set</span>'}</dd>`).join('')}</dl>`, tenure = p.hired ? (() => { const mo = Math.max(0, Math.floor(-daysUntil(p.hired) / 30.44)); return `${fmtDate(p.hired)} (${mo >= 12 ? Math.floor(mo / 12) + ' yr ' : ''}${mo % 12} mo)`; })() : '';
  const allow = num(p.timeOffDays), used = offUsed(p.id), paper = p.paperwork || {};
  return hero({
    back: '#crew/people', title: `<span class="who-title"><span class="avatar avatar--lg">${esc(initials(p.name))}</span><span>${esc(p.name)}</span></span>`,
    meta: `<span>${esc(p.title || 'No title')}</span>${p.crewId ? `<span>${crewDot(p.crewId)}${esc(crewName(p.crewId))}</span>` : ''}${p.phone ? `<a href="${telHref(p.phone)}">${icon('phone')}${esc(p.phone)}</a>` : ''}${p.email ? `<a href="mailto:${esc(p.email)}">${icon('mail')}${esc(p.email)}</a>` : ''}${p.active === 'Inactive' ? badge('Inactive') : ''}`,
    actions: can.write('staff') ? btn('Edit', 'person-edit', { kind: 'ghost', attrs: `data-id="${p.id}"` }) + btn('Add time off', 'off-new', { kind: 'ghost', ic: 'calendar', attrs: `data-id="${p.id}"` }) : '',
  }) + `<div class="page">
    ${can.read('time') ? `<section class="tiles tiles--4">
      ${tile('Right now', now ? 'On the clock' : isOff(p.id, t) ? 'Off today' : 'Off the clock', now ? `<span class="muted">${esc(now.job ? now.job.name : now.t.costCode || '')}, since ${fmtTime(now.t.start)}${now.last && role() !== 'foreman' ? ` · seen ${agoText(now.age)}` : ''}</span>` : '')}
      ${tile('This week', fmtHours(week.hours), week.ot ? `<span class="txt-red">${fmtHours(week.ot)} overtime</span>` : '<span class="muted">No overtime</span>')}
      ${tile(`Hours in ${year}`, fix(yr.reduce((s, x) => s + num(x.hours), 0), 0), `<span class="muted">${new Set(yr.map(x => x.date)).size} days worked</span>`)}
      ${tile('Time off left', allow ? `${fix(allow - used, 1)} days` : '—', `<span class="muted">${allow ? `${fix(used, 1)} of ${fix(allow, 1)} used` : 'Set days per year in Edit'}</span>`)}
    </section>` : ''}
    <div class="grid-2">
      <div class="stack">
        ${card('Job', dl([['Status', esc(p.employment || '')], ['Hired', tenure], m && ['Pay', num(p.rate) ? `${money(p.rate, true)} an hour` : ''], ['Emergency contact', esc(p.emergency || '')], m && ['Next review', p.reviewOn ? fmtDate(p.reviewOn) : '']]))}
        ${card('Licenses and training', (p.certs || []).length ? `<ul class="rows">${p.certs.map(c => `<li class="rows__static">${icon('badge')}<span class="rows__main"><strong>${esc(c.name)}</strong><small>${c.expires ? `Expires ${fmtDate(c.expires)} (${inWords(daysUntil(c.expires))})` : 'No expiry date'}</small></span>${badge(expStatus(c.expires))}</li>`).join('')}</ul>` : '<p class="muted">None on file. Add CDL, medical card, OSHA 10 and flagger cards in Edit.</p>')}
        ${card('Gear and vehicle', dl([['Shirt / vest', esc(p.shirt || '')], ['Boots / gloves', esc(p.boots || '')], ['Safety gear issued', p.ppeOn ? fmtDate(p.ppeOn) : ''], ['Vehicle', esc(p.vehicle || '')], ['Keys, cards, tools', esc(p.issued || '')]]))}
      </div>
      <div class="stack">
        ${can.read('time') ? card('Recent time', mine.length ? `<ul class="rows">${mine.slice().sort((a, b) => (b.start || '').localeCompare(a.start || '')).slice(0, 6).map(x => `<li><button type="button" data-act="time-edit" data-id="${x.id}"><span class="rows__main"><strong>${weekday(x.date)} ${shortDate(x.date)}</strong><small>${esc(x.jobId ? jobLabel(find('jobs', x.jobId)) : x.costCode || 'Shop / yard')}</small></span><b class="small">${x.end ? fmtHours(x.hours) : 'In now'}</b></button></li>`).join('')}</ul>` : '<p class="muted">No time recorded.</p>') : ''}
        ${can.read('time') && Object.keys(byJob).length ? card(`Where the hours went in ${year}`, `<ul class="hb">${Object.entries(byJob).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, h]) => `<li><div><span class="hb__name">${esc(k ? (find('jobs', k) || {}).name || 'Deleted job' : 'Shop / yard')}</span><span class="hb__track"><i style="width:${h / Math.max(...Object.values(byJob)) * 100}%;background:${C.gold}"></i></span><b>${fix(h, 0)} h</b></div></li>`).join('')}</ul>`) : ''}
        ${card('Time off', off.length ? `<ul class="rows">${off.slice(0, 6).map(o => `<li class="rows__static"><span class="rows__main"><strong>${span(o)}</strong><small>${esc(o.type)}, ${fix(o.days, 1)} day${num(o.days) === 1 ? '' : 's'}</small></span>${badge(o.status)}</li>`).join('')}</ul>` : '<p class="muted">None on record.</p>')}
        ${can.read('incidents') ? card('Safety', `<p class="muted">${talks} toolbox talk${talks === 1 ? '' : 's'} attended.</p>${inc.filter(i => i.kind !== 'Toolbox talk').length ? `<ul class="rows">${inc.filter(i => i.kind !== 'Toolbox talk').map(i => `<li><button type="button" data-act="inc-edit" data-id="${i.id}"><span class="rows__main"><strong>${esc(i.title)}</strong><small>${fmtDate(i.date)}</small></span>${badge(i.kind)}</button></li>`).join('')}</ul>` : ''}`) : ''}
        ${m ? card('Paperwork and notes', `<ul class="ticks">${PAPER.map(([k, l]) => `<li class="${paper[k] ? 'is-on' : ''}">${icon(paper[k] ? 'check' : 'file')}${l}</li>`).join('')}</ul>${p.notes ? `<p class="pre">${esc(p.notes)}</p>` : ''}<p class="muted small">Tick what’s on file; keep the forms themselves in a locked cabinet or your payroll system. Location sharing: ${p.shareLocation ? `on since ${fmtDate((p.shareSince || '').slice(0, 10))}` : 'off'}.</p>`) : ''}
      </div>
    </div>
  </div>`;
}
export const PAPER = [['i9', 'I-9'], ['w4', 'W-4 and state form'], ['handbook', 'Handbook signed'], ['driver', 'Driver file (CDL drivers)'], ['locationNotice', 'Location notice signed']];

/* ---------------------------------------------------------------- time off */
const OFF_FIELDS = () => [
  !field() && f('staffId', 'Person', 'select', { o: () => active().map(p => [p.id, p.name]), req: true, noBlank: true, wide: true }),
  f('type', 'Kind', 'select', { o: TIMEOFF_TYPES, noBlank: true }), f('days', 'Work days', 'number', { step: '0.5', help: 'Leave empty to count weekdays' }),
  f('from', 'First day off', 'date', { req: true }), f('to', 'Last day off', 'date'),
  can.approve() && f('status', 'Status', 'select', { o: ['Requested', 'Approved', 'Denied'], noBlank: true }), f('note', 'Note', 'textarea', { wide: true }),
].filter(Boolean);
const reqRow = o => { const clash = db.timeoff.filter(x => x.id !== o.id && x.status === 'Approved' && x.from <= (o.to || o.from) && (x.to || x.from) >= o.from).length, p = find('staff', o.staffId) || {}, busy = db.jobs.filter(isOpenJob).some(j => (j.phases || []).some(ph => ph.crewId === p.crewId && ph.status !== 'Done' && ph.start && ph.start <= (o.to || o.from) && (ph.end || ph.start) >= o.from)); return `<li class="rows__static"><span class="avatar avatar--sm">${esc(initials(p.name))}</span><span class="rows__main"><strong>${esc(p.name || 'Unknown')}</strong><small>${span(o)} · ${esc(o.type)}${o.note ? ' · ' + esc(o.note) : ''}</small>${busy ? '<small class="txt-red">Their crew has work scheduled then</small>' : ''}${clash ? `<small>${clash} other${clash === 1 ? '' : 's'} off</small>` : ''}</span>${can.approve() ? `<span class="btn-row">${btn('Approve', 'off-set', { size: 'sm', kind: 'black', attrs: `data-id="${o.id}" data-v="Approved"` })}${btn('Deny', 'off-set', { size: 'sm', kind: 'ghost', attrs: `data-id="${o.id}" data-v="Denied"` })}</span>` : badge(o.status)}</li>`; };
export function timeoff() {
  const me = myStaffId(), rows = db.timeoff.filter(o => role() !== 'crew' || o.staffId === me), reqs = rows.filter(o => o.status === 'Requested'), t = today(), start = monday(t), days = Array.from({ length: 28 }, (_, i) => addDays(start, i)).filter(d => ![0, 6].includes(new Date(d + 'T00:00:00').getDay()));
  const list = rows.filter(o => o.status !== 'Requested').sort((a, b) => b.from.localeCompare(a.from)), who = active().filter(p => p.crewId && rows.some(o => o.staffId === p.id && (o.to || o.from) >= start && o.from <= days[days.length - 1] && o.status !== 'Denied'));
  return hero({ title: 'Time off', sub: field() ? 'Ask for days off and see what’s been approved.' : 'Requests, approvals and who’s out over the next four weeks.', actions: btn(field() ? 'Ask for time off' : 'Add time off', 'off-new', { ic: 'plus' }) }) + `<div class="page">
    ${reqs.length ? card(can.approve() ? 'Waiting for an answer' : 'Your requests', `<ul class="rows">${reqs.map(reqRow).join('')}</ul>`) : ''}
    ${role() !== 'crew' ? card('Next four weeks', who.length ? `<div class="table-scroll"><table class="offcal"><thead><tr><th></th>${days.map(d => `<th class="${d === t ? 'is-today' : ''}">${weekday(d)[0]}<small>${+d.slice(8)}</small></th>`).join('')}</tr></thead><tbody>${who.map(p => `<tr><th>${esc(p.name)}</th>${days.map(d => { const o = rows.find(x => x.staffId === p.id && x.status !== 'Denied' && x.from <= d && (x.to || x.from) >= d); return `<td class="${o ? (o.status === 'Approved' ? 'is-off' : 'is-ask') : ''}"${o ? ` title="${esc(o.type)}, ${o.status.toLowerCase()}"` : ''}>${o ? `<span class="sr">${o.status}</span>` : ''}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div><div class="ch__legend"><span><i style="--c:#1d1d1f"></i>Approved</span><span><i style="--c:#fecf0e"></i>Requested</span></div>` : '<p class="muted">Nobody on a crew is off in the next four weeks.</p>') : ''}
    <h2 class="block-h">History</h2>
    ${table([{ l: 'Person', v: o => `<strong>${esc(staffName(o.staffId))}</strong>` }, { l: 'Dates', v: span }, { l: 'Kind', v: o => esc(o.type) }, { l: 'Days', r: true, v: o => fix(o.days, 1) }, { l: 'Status', v: o => badge(o.status) }], list, { onRow: o => can.approve() ? `data-act="off-edit" data-id="${o.id}"` : '', emptyText: 'No time off on record.' })}
  </div>`;
}
act({
  'off-new': el => formDrawer({ title: field() ? 'Ask for time off' : 'Add time off', fields: OFF_FIELDS(), rec: { staffId: el.dataset.id || myStaffId(), type: 'Vacation', from: today(), status: field() ? 'Requested' : 'Approved' }, submit: 'off-save', saveLabel: field() ? 'Send request' : 'Save' }),
  'off-edit'(el) { formDrawer({ title: 'Time off', fields: OFF_FIELDS(), rec: find('timeoff', el.dataset.id), submit: 'off-save', del: 'off-del' }); },
  async 'off-set'(el) { const o = find('timeoff', el.dataset.id); await put('timeoff', { ...o, status: el.dataset.v, decidedBy: S.user ? S.user.name : 'Office', decidedOn: today() }); ui.rerender(); toast(`${staffName(o.staffId)}: ${el.dataset.v.toLowerCase()}.`); },
  async 'off-del'(el) { if (!confirmTwice(el, 'Click again to delete')) return; await del('timeoff', el.closest('form').dataset.id); closeDrawer(); ui.rerender(); toast('Deleted.'); },
});
onSubmit({ async 'off-save'(form) {
  const fl = OFF_FIELDS(); if (!validate(form, fl)) return; const v = collect(form, fl), prev = find('timeoff', form.dataset.id);
  if (v.to && v.to < v.from) return toast('The last day is before the first day.', 'bad'); v.to = v.to || v.from; v.days = num(v.days) || dayCount(v.from, v.to);
  const rec = { ...(prev || { id: uid(), requested: today() }), ...v }; if (field()) { rec.staffId = myStaffId(); rec.status = 'Requested'; } if (!rec.staffId) return toast('Your login isn’t linked to a person yet. Ask the office.', 'bad');
  await put('timeoff', rec); closeDrawer(); ui.rerender(); toast(field() ? 'Request sent to the office.' : 'Time off saved.');
} });

/* ---------------------------------------------------------------- safety */
const INC_FIELDS = i => [
  f('kind', 'Kind', 'select', { o: SAFETY_KINDS, noBlank: true }), f('date', 'Date', 'date', { req: true }), f('title', 'What happened, or the topic', 'text', { req: true, wide: true }),
  f('jobId', 'Job', 'select', { o: () => db.jobs.filter(j => isOpenJob(j) || j.id === (i && i.jobId)).map(j => [j.id, jobLabel(j)]), blank: 'No job', wide: true }),
  f('who', 'Who was there or involved', 'html', { wide: true, html: v => `<div class="checks checks--cols">${active().filter(p => p.crewId || (v || []).includes(p.id)).map(p => `<label><input type="checkbox" name="who" value="${p.id}"${(v || []).includes(p.id) ? ' checked' : ''}> ${esc(p.name)}</label>`).join('')}</div>` }),
  f('details', 'Details', 'textarea', { wide: true }), f('action', 'What needs doing', 'text', { wide: true }), f('followUp', 'By when', 'date'), can.money() && f('cost', 'Cost', 'money'),
  f('recordable', 'Needed more than first aid (check OSHA recording rules)', 'check', { wide: true }), f('closed', 'Nothing left to do', 'check', { wide: true }),
].filter(Boolean);
export function safety() {
  const st = filter('safety'), all = db.incidents.slice().sort((a, b) => b.date.localeCompare(a.date)), states = ['All', 'Open', ...SAFETY_KINDS.filter(k => all.some(i => i.kind === k))], rows = st.s === 'All' ? all : st.s === 'Open' ? all.filter(i => !i.closed) : all.filter(i => i.kind === st.s);
  const yr = today().slice(0, 4), hurt = all.filter(i => i.kind === 'Injury'), talks = all.filter(i => i.kind === 'Toolbox talk' && i.date >= addMonths(today(), -1)), near = all.filter(i => i.kind === 'Near miss' && i.date.startsWith(yr));
  return hero({ title: 'Safety', sub: 'Toolbox talks, near misses, injuries and damage in one log, each with a follow-up.', actions: btn('Log a talk', 'inc-new', { kind: 'ghost', ic: 'users', attrs: 'data-kind="Toolbox talk"' }) + btn('Report something', 'inc-new', { ic: 'plus', attrs: 'data-kind="Near miss"' }) }) + `<div class="page">
    <section class="tiles tiles--4">${tile('Days without an injury', hurt.length ? -daysUntil(hurt[0].date) : '—', hurt.length ? '' : '<span class="muted">None logged</span>')}${tile('Toolbox talks', talks.length, '<span class="muted">last 30 days</span>')}${tile('Near misses', near.length, `<span class="muted">reported in ${yr}</span>`)}${tile('Open follow-ups', all.filter(i => !i.closed).length)}</section>
    <div class="toolbar">${chips('safety', states, st.s, Object.fromEntries(states.map(s => [s, s === 'All' ? all.length : s === 'Open' ? all.filter(i => !i.closed).length : all.filter(i => i.kind === s).length])))}</div>
    ${table([{ l: 'Date', v: i => fmtDate(i.date) }, { l: 'Kind', v: i => badge(i.kind) }, { l: 'What', v: i => `<strong>${esc(i.title)}</strong><small class="muted block">${esc(i.jobId ? jobLabel(find('jobs', i.jobId)) : 'No job')}</small>` }, { l: 'People', v: i => (i.who || []).length ? `${(i.who || []).length}` : '' }, { l: 'Follow-up', v: i => i.closed ? '<span class="muted">Done</span>' : i.followUp ? `<span class="${daysUntil(i.followUp) < 0 ? 'txt-red' : ''}">${fmtDate(i.followUp)}</span>` : 'No date' }], rows, { onRow: i => `data-act="inc-edit" data-id="${i.id}"`, emptyText: 'Nothing logged here.' })}
    <p class="muted small">OSHA must be told within 8 hours of a death and within 24 hours of a hospital stay, amputation or loss of an eye: 1-800-321-6742.</p></div>`;
}
act({
  'inc-new': el => formDrawer({ title: el.dataset.kind === 'Toolbox talk' ? 'Log a toolbox talk' : 'Report something', fields: INC_FIELDS(), rec: { kind: el.dataset.kind || 'Near miss', date: today(), who: el.dataset.kind === 'Toolbox talk' ? onTheClock().map(x => x.person.id) : [], closed: el.dataset.kind === 'Toolbox talk' }, submit: 'inc-save', wide: true }),
  'inc-edit'(el) { const i = find('incidents', el.dataset.id); formDrawer({ title: esc(i.title), fields: INC_FIELDS(i), rec: i, submit: 'inc-save', wide: true, del: can.approve() ? 'inc-del' : '' }); },
  async 'inc-del'(el) { if (!confirmTwice(el, 'Click again to delete')) return; await del('incidents', el.closest('form').dataset.id); closeDrawer(); ui.rerender(); toast('Deleted.'); },
});
onSubmit({ async 'inc-save'(form) { const prev = find('incidents', form.dataset.id), fl = INC_FIELDS(prev); if (!validate(form, fl)) return; const v = collect(form, fl); v.who = $$('input[name=who]:checked', form).map(x => x.value); await put('incidents', { ...(prev || { id: uid(), by: S.user ? S.user.name : '' }), ...v }); closeDrawer(); ui.rerender(); toast(v.kind === 'Injury' && !prev ? 'Injury logged. Call the office now if anyone needs care.' : 'Saved.'); } });
