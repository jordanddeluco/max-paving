/* Business numbers: job cost and profit, work in progress, revenue by month, cash, sales and crew results.
   Management figures built from what is entered here. QuickBooks stays the accounting book of record. */
import { num, today, addDays, addMonths, daysUntil, monthKey, monday, parse, iso } from './core.js';
import { db, S } from './store.js';
import { COST_KEYS } from './calc.js';
import { contract, budgetTotal, isOpenJob, isWorkday } from './jobflow.js';
import { invBalance, invStatus, jobInvoiced, estTotals, openEntries } from './derive.js';

/* Results are worked out once per screen; main.js clears this before each render. */
let memo = new Map();
export const fresh = () => { memo = new Map(); };
const once = (key, fn) => { if (!memo.has(key)) memo.set(key, fn()); return memo.get(key); };
const sum = (a, fn) => a.reduce((t, x) => t + num(fn(x)), 0);
const by = (list, k) => { const m = {}; list.forEach(x => { (m[x[k]] = m[x[k]] || []).push(x); }); return m; };
const index = (c, k) => once(`ix:${c}:${k}`, () => by(db[c], k));

/* ---------------------------------------------------------------- bills */
export const billBalance = b => Math.max(0, num(b.amount) - num(b.paid));
export const billStatus = b => billBalance(b) < 0.01 ? 'Paid' : b.due && daysUntil(b.due) < 0 ? 'Past due' : 'Open';
export const jobBills = jobId => index('bills', 'jobId')[jobId] || [];

/* ---------------------------------------------------------------- job cost
   For each kind of cost the panel has up to two sources: vendor bills, and what the crew reported
   (clocked hours, tons, truck hours). It uses whichever is larger, so nothing is counted twice and
   nothing is missed while a bill is still on its way. */
const avgRate = () => { const r = db.settings.crews.map(c => num(c.avgRate)).filter(Boolean); return r.length ? r.reduce((a, b) => a + b) / r.length : 25; };
export const laborCost = (staffId, hours) => {
  const p = once('staff', () => Object.fromEntries(db.staff.map(s => [s.id, s])))[staffId];
  return num(hours) * (num(p && p.rate) || avgRate()) * (1 + num(db.settings.burdenPct) / 100);
};
const item = id => num((db.settings.costBook.find(c => c.id === id) || {}).cost);
export function costEvents(j) {
  return once('ev:' + j.id, () => {
    if (num(j.finalCost)) return [{ date: j.completed || j.end || j.start || today(), type: 'Total', amount: num(j.finalCost), src: 'final' }];
    const out = [];
    (index('time', 'jobId')[j.id] || []).forEach(t => { const h = t.end ? num(t.hours) : Math.max(0, (Date.now() - new Date(t.start)) / 36e5); if (h) out.push({ date: t.date, type: 'Labor', amount: laborCost(t.staffId, h), src: 'clock' }); });
    const crew = db.settings.crews.find(c => c.id === j.crewId), days = new Set();
    const reported = { Material: [], Trucking: [], Equipment: [], Subcontract: [], Other: [] };
    (index('logs', 'jobId')[j.id] || []).forEach(g => {
      const m = num(g.hmaTons) * item('hma-surf') + num(g.baseTons) * item('ab3') + num(g.concreteCY) * item('conc4000');
      if (m) reported.Material.push({ date: g.date, type: 'Material', amount: m, src: 'report' });
      if (num(g.truckHours)) reported.Trucking.push({ date: g.date, type: 'Trucking', amount: num(g.truckHours) * item('truck'), src: 'report' });
      if (crew && !days.has(g.date)) { days.add(g.date); reported.Equipment.push({ date: g.date, type: 'Equipment', amount: num(crew.equipDayCost), src: 'report' }); }
    });
    const bills = by(jobBills(j.id).map(b => ({ date: b.date, type: COST_KEYS.includes(b.costType) ? b.costType : 'Other', amount: num(b.amount), src: 'bill' })), 'type');
    if (bills.Labor) out.push(...bills.Labor);
    Object.keys(reported).forEach(k => { const b = bills[k] || [], r = reported[k]; out.push(...(sum(b, x => x.amount) >= sum(r, x => x.amount) ? b : r)); });
    return out;
  });
}
export const jobCost = j => sum(costEvents(j), e => e.amount);
export function costByType(j) { const o = {}; costEvents(j).forEach(e => { o[e.type] = (o[e.type] || 0) + e.amount; }); return o; }
export const isDone = j => j.status === 'Complete' || !!(j.closeout && j.closeout.closedOn);

/** Work in progress for one job: percent complete by cost, earned revenue, and over/under billing. */
export function wip(j) {
  return once('wip:' + j.id, () => {
    const value = contract(j), actual = jobCost(j), budget = budgetTotal(j), fieldPct = Math.min(1, num(j.pct) / 100), billed = jobInvoiced(j);
    let forecast, pct;
    if (isDone(j)) { forecast = actual; pct = 1; }
    else {
      // Cost to finish: the budget for the share of work still to do.
      forecast = budget ? actual + budget * (1 - fieldPct) : 0;
      pct = forecast ? Math.min(1, actual / forecast) : fieldPct;
    }
    const earned = value * pct;
    return { value, actual, budget, forecast, pct, earned, billed, overUnder: billed - earned, left: Math.max(0, value - earned), profit: value - forecast, margin: value && forecast ? (value - forecast) / value : null };
  });
}

/** On track, at risk or under budget, from the same forecast the profit pages use. */
export function budgetHealth(j) {
  const w = wip(j); if (!w.budget) return null;
  const ratio = w.forecast / w.budget;
  return ratio >= 1.1 ? { label: 'At risk', tone: 'red', ratio } : ratio <= 0.95 && w.actual > 0 ? { label: 'Under budget', tone: 'green', ratio } : { label: 'On track', tone: 'blue', ratio };
}

/* ---------------------------------------------------------------- periods */
export const PERIODS = [['month', 'This month'], ['quarter', 'Quarter'], ['ytd', 'Year to date'], ['ttm', '12 months']];
/** A date range and the matching earlier range to compare it with. */
export function period(k = 'ytd') {
  const t = today(), y = t.slice(0, 4), back = (s, n) => addMonths(s, -n);
  if (k === 'month') return { k, from: t.slice(0, 8) + '01', to: t, pFrom: back(t.slice(0, 8) + '01', 1), pTo: back(t, 1), vs: 'vs same days last month', name: 'this month' };
  if (k === 'quarter') { const m = parse(t).getMonth(), q = `${y}-${String(m - m % 3 + 1).padStart(2, '0')}-01`; return { k, from: q, to: t, pFrom: back(q, 12), pTo: back(t, 12), vs: 'vs same quarter last year', name: 'this quarter' }; }
  if (k === 'ttm') return { k, from: addDays(back(t, 12), 1), to: t, pFrom: addDays(back(t, 24), 1), pTo: back(t, 12), vs: 'vs the 12 months before', name: 'last 12 months' };
  return { k: 'ytd', from: y + '-01-01', to: t, pFrom: back(y + '-01-01', 12), pTo: back(t, 12), vs: 'vs same time last year', name: 'this year' };
}
export const inRange = (d, a, b) => !!d && d >= a && d <= b;

/** Money for a date range: billed revenue, job cost, overhead and what's left. */
export function pnl(from, to) {
  return once(`pnl:${from}:${to}`, () => {
    const revenue = sum(db.invoices.filter(i => inRange(i.issued, from, to)), i => i.amount);
    const job = {}; let jobCostTotal = 0;
    allEvents().forEach(e => { if (inRange(e.date, from, to)) { job[e.type] = (job[e.type] || 0) + e.amount; jobCostTotal += e.amount; } });
    const cats = {};
    db.bills.filter(b => b.kind === 'Overhead' && inRange(b.date, from, to)).forEach(b => { cats[b.category || 'Other'] = (cats[b.category || 'Other'] || 0) + num(b.amount); });
    const shop = sum((index('time', 'jobId')[''] || []).concat(index('time', 'jobId')[undefined] || []).filter(t => inRange(t.date, from, to)), t => laborCost(t.staffId, t.hours));
    if (shop) cats['Shop & yard labor'] = shop;
    const overhead = Object.values(cats).reduce((a, b) => a + b, 0), gross = revenue - jobCostTotal, net = gross - overhead;
    return { revenue, job, jobCost: jobCostTotal, gross, grossPct: revenue ? gross / revenue : null, cats, overhead, overheadPct: revenue ? overhead / revenue : null, net, netPct: revenue ? net / revenue : null };
  });
}
const allEvents = () => once('events', () => db.jobs.flatMap(j => costEvents(j)));
/** The last n calendar months, oldest first. */
export function months(n = 12) {
  const first = today().slice(0, 8) + '01';
  return Array.from({ length: n }, (_, i) => { const from = addMonths(first, i - n + 1), to = addDays(addMonths(from, 1), -1); return { key: monthKey(from), from, to, ...pnl(from, to) }; });
}

/* ---------------------------------------------------------------- receivables, payables, backlog, cash */
export const receivable = () => once('ar', () => {
  const b = { 'Not due': 0, '1–30': 0, '31–60': 0, '61–90': 0, '90+': 0 }; let total = 0, overdue = 0;
  db.invoices.forEach(i => { const bal = invBalance(i); if (bal < 0.01) return; const late = i.due ? -daysUntil(i.due) : 0; b[late <= 0 ? 'Not due' : late <= 30 ? '1–30' : late <= 60 ? '31–60' : late <= 90 ? '61–90' : '90+'] += bal; total += bal; if (late > 0) overdue += bal; });
  const billed90 = sum(db.invoices.filter(i => inRange(i.issued, addDays(today(), -90), today())), i => i.amount);
  return { buckets: b, total, overdue, dso: billed90 ? total / billed90 * 90 : null };
});
export const payable = () => once('ap', () => {
  const open = db.bills.filter(b => billBalance(b) > 0.01);
  return { open, total: sum(open, billBalance), overdue: sum(open.filter(b => billStatus(b) === 'Past due'), billBalance), week: sum(open.filter(b => !b.due || daysUntil(b.due) <= 7), billBalance) };
});
export const retained = () => sum(db.jobs, j => num(j.retainageHeld));
export const backlog = () => once('backlog', () => {
  const open = db.jobs.filter(j => isOpenJob(j) && !isDone(j)), left = sum(open, j => wip(j).left), p = period('ttm'), year = pnl(p.from, p.to).revenue;
  return { total: left, jobs: open.length, months: year ? left / year * 12 : null };
});
/** 13 weeks of expected cash: open invoices by due date, unbilled work by schedule, bills, pay and usual overhead. */
export function cashForecast(weeks = 13) {
  return once('cash', () => {
    const s = db.settings, start = monday(today()), out = [], terms = num(s.termsDays) || 30;
    const at = d => { const w = Math.floor(Math.round((parse(d) - parse(start)) / 864e5) / 7); return Math.max(0, w); };
    for (let i = 0; i < weeks; i++) out.push({ from: addDays(start, i * 7), in: 0, out: 0, lines: [] });
    const add = (d, k, amt, label) => { const w = at(d); if (w < weeks && amt > 0.5) { out[w][k] += amt; out[w].lines.push({ k, amt, label }); } };
    // Invoices already late are assumed to arrive three weeks from now rather than today.
    db.invoices.forEach(i => { const bal = invBalance(i); if (bal > 0.01) add(!i.due || daysUntil(i.due) >= 0 ? i.due || addDays(today(), terms) : addDays(today(), 21), 'in', bal, `${i.number}${daysUntil(i.due) < 0 ? ' (late)' : ''}`); });
    db.jobs.filter(j => isOpenJob(j)).forEach(j => { const left = Math.max(0, contract(j) - jobInvoiced(j)); if (left && j.end) add(addDays(j.end < today() ? today() : j.end, terms + 3), 'in', left, `${j.number} still to bill`); });
    db.bills.forEach(b => { if (billBalance(b) > 0.01) add(b.due && daysUntil(b.due) >= 0 ? b.due : today(), 'out', billBalance(b), `${b.vendor}`); });
    db.jobs.filter(j => isOpenJob(j) && !isDone(j)).forEach(j => { const w = wip(j), rest = Math.max(0, w.forecast - w.actual) * 0.65; if (rest && j.end) add(addDays(j.end < today() ? today() : j.end, 21), 'out', rest, `${j.number} materials & subs`); });
    const p = pnl(addDays(today(), -91), addDays(today(), -1)), overheadWeek = p.overhead / 13;
    const four = db.time.filter(t => inRange(t.date, addDays(start, -28), addDays(start, -1))), payWeek = sum(four, t => laborCost(t.staffId, t.hours)) / 4;
    out.forEach((w, i) => { if (i || new Date().getDay() < 5) { add(w.from < today() ? today() : w.from, 'out', overheadWeek, 'Usual overhead'); add(w.from < today() ? today() : w.from, 'out', payWeek, 'Crew pay'); } });
    let bal = num(s.cashOnHand);
    out.forEach(w => { bal += w.in - w.out; w.balance = bal; });
    return { weeks: out, start: num(s.cashOnHand), low: out.reduce((a, w) => w.balance < a.balance ? w : a, out[0]), overheadWeek, payWeek };
  });
}

/* ---------------------------------------------------------------- sales */
export const jobOfLead = l => { const e = db.estimates.find(x => x.leadId === l.id); return (l.jobId && db.jobs.find(j => j.id === l.jobId)) || (e && db.jobs.find(j => j.estimateId === e.id)) || null; };
export function leadValue(l) {
  const j = jobOfLead(l); if (j) return contract(j);
  const e = db.estimates.find(x => x.leadId === l.id); if (e) return estTotals(e).headline.price;
  return num(l.value);
}
/** When a lead stopped being open (won or lost), as close as the records tell us. */
const closedOn = l => l.closedOn || l.created;
export const nextWorkday = d => { let x = addDays(d, 1); while (!isWorkday(x)) x = addDays(x, 1); return x; };
export function salesStats(from, to) {
  return once(`sales:${from}:${to}`, () => {
    const got = db.leads.filter(l => inRange(l.created, from, to)), won = db.leads.filter(l => l.status === 'Won' && inRange(closedOn(l), from, to)), lost = db.leads.filter(l => l.status === 'Lost' && inRange(closedOn(l), from, to));
    const called = got.filter(l => l.contactedOn), quick = called.filter(l => l.contactedOn <= nextWorkday(l.created));
    const wonValue = sum(won, leadValue);
    return { leads: got.length, won: won.length, lost: lost.length, rate: won.length + lost.length ? won.length / (won.length + lost.length) : null, wonValue, avg: won.length ? wonValue / won.length : 0, called: called.length, quick: called.length ? quick.length / called.length : null };
  });
}
export const pipeline = () => { const open = db.leads.filter(l => !['Won', 'Lost'].includes(l.status)), out = db.estimates.filter(e => e.status === 'Sent'); return { open: open.length, out: out.length, value: sum(out, e => estTotals(e).headline.price) }; };
/** Leads, wins and value grouped by any lead field. */
export function salesBy(key, from, to) {
  const g = {};
  db.leads.forEach(l => {
    const k = (typeof key === 'function' ? key(l) : l[key]) || 'Not set', r = g[k] = g[k] || { name: k, leads: 0, won: 0, lost: 0, value: 0 };
    if (inRange(l.created, from, to)) r.leads++;
    if (inRange(closedOn(l), from, to)) { if (l.status === 'Won') { r.won++; r.value += leadValue(l); } if (l.status === 'Lost') r.lost++; }
  });
  return Object.values(g).filter(r => r.leads || r.won || r.lost).map(r => ({ ...r, rate: r.won + r.lost ? r.won / (r.won + r.lost) : null })).sort((a, b) => b.value - a.value || b.leads - a.leads);
}
export function campaignStats(c) {
  const ls = db.leads.filter(l => l.campaignId === c.id), won = ls.filter(l => l.status === 'Won'), revenue = sum(won, leadValue), cost = num(c.cost);
  const profit = sum(won, l => { const j = jobOfLead(l); if (!j) return 0; const w = wip(j); return w.forecast ? w.profit : 0; });
  return { leads: ls.length, won: won.length, revenue, profit, cost, perLead: ls.length && cost ? cost / ls.length : null, perWin: won.length && cost ? cost / won.length : null, roi: cost && ls.length ? (profit - cost) / cost : null };
}
export const campaignStatus = c => c.start > today() ? 'Planned' : c.end && c.end < today() ? 'Finished' : 'Running';

/* Work that comes back: what a finished job usually needs next, and when. Months are typical, not promises. */
const CARE = {
  Asphalt: [['Crack fill', 12], ['Restripe', 18], ['Sealcoat', 30]],
  Concrete: [['Joint reseal & panel check', 36]],
  Excavation: [],
};
export function repeatWork() {
  return once('repeat', () => {
    const out = [];
    db.jobs.filter(j => isDone(j) && j.completed).forEach(j => {
      const care = CARE[j.type] || CARE.Asphalt, done = (j.care || {});
      if (care === CARE.Concrete && /driveway/i.test(j.name) && !care.length) return;
      const next = care.filter(([k]) => !(done[k] && done[k].done)).map(([k, m]) => ({ k, due: (done[k] && done[k].later) || addMonths(j.completed, m) })).sort((a, b) => a.due.localeCompare(b.due))[0];
      if (!next) return;
      const lead = db.leads.find(l => l.fromJobId === j.id && l.careItem === next.k && !['Lost'].includes(l.status));
      const d = daysUntil(next.due);
      out.push({ job: j, item: next.k, due: next.due, lead, status: lead ? 'In progress' : d <= 30 ? 'Due' : d <= 120 ? 'Coming up' : 'Later' });
    });
    return out.sort((a, b) => a.due.localeCompare(b.due));
  });
}

/* ---------------------------------------------------------------- production */
export function production(from, to) {
  return once(`prod:${from}:${to}`, () => {
    const logs = db.logs.filter(g => inRange(g.date, from, to)), pave = logs.filter(g => num(g.hmaTons) > 0), conc = logs.filter(g => num(g.concreteCY) > 0);
    const tons = sum(pave, g => g.hmaTons), paveHours = sum(pave, g => g.manHours), cy = sum(conc, g => g.concreteCY);
    const sy = logs.filter(g => g.qtyUnit === 'SY' && num(g.qtyDone));
    return { reports: logs.length, tons, tonsPerHour: paveHours ? tons / paveHours : null, tonsPerDay: pave.length ? tons / pave.length : null, cy, cyPerDay: conc.length ? cy / conc.length : null, syPerDay: sy.length ? sum(sy, g => g.qtyDone) / sy.length : null, hours: sum(logs, g => g.manHours), delays: logs.filter(g => g.delay).length };
  });
}
/** Tons the plant billed against tons the crew reported, by job. */
export function tonCheck() {
  return db.jobs.map(j => {
    const billed = sum(jobBills(j.id), b => b.tons), placed = sum(index('logs', 'jobId')[j.id] || [], g => g.hmaTons);
    return { job: j, billed, placed, diff: billed - placed, off: placed ? Math.abs(billed - placed) / placed : billed ? 1 : 0 };
  }).filter(x => x.billed);
}
/** Results for finished jobs, grouped (by work type, customer type…). */
export function marginBy(key, from, to) {
  const g = {};
  db.jobs.filter(j => isDone(j) && inRange(j.completed, from, to)).forEach(j => { const w = wip(j); if (!w.actual) return; const k = key(j) || 'Other', r = g[k] = g[k] || { name: k, jobs: 0, value: 0, cost: 0 }; r.jobs++; r.value += w.value; r.cost += w.actual; });
  return Object.values(g).map(r => ({ ...r, profit: r.value - r.cost, margin: r.value ? (r.value - r.cost) / r.value : null })).sort((a, b) => b.value - a.value);
}

/* ---------------------------------------------------------------- people on the clock, locations */
export const M_PER = (a, b) => { const r = Math.PI / 180, x = (b.lng - a.lng) * r * Math.cos((a.lat + b.lat) / 2 * r), y = (b.lat - a.lat) * r; return Math.sqrt(x * x + y * y) * 6371000; };
export const onBreak = t => !!(t && t.breakStart && !t.end);
export const pinned = r => r && r.lat !== '' && r.lat != null && isFinite(r.lat) && isFinite(r.lng);
/** Everyone clocked in, with their last known place (if they share it) and how far that is from the job. */
export function onTheClock() {
  return openEntries().filter(t => t.date >= addDays(today(), -1)).map(t => {
    const person = db.staff.find(p => p.id === t.staffId) || { id: t.staffId, name: 'Unknown' }, job = db.jobs.find(j => j.id === t.jobId), track = db.tracks.find(x => x.id === t.id);
    const pts = (track && track.pts) || [], last = pts[pts.length - 1] || (t.gps && t.gps.lat ? { ...t.gps, at: t.start } : null);
    const age = last ? Math.max(0, (Date.now() - new Date(last.at)) / 60e3) : null, away = last && pinned(job) ? M_PER(last, job) : null;
    const where = onBreak(t) ? 'On break' : !last ? 'Not sharing' : away == null ? 'Located' : away <= (num(db.settings.geofenceM) || 200) ? 'On site' : 'Off site';
    return { t, person, job, last, pts, age, away, where, stale: age != null && age > 30 };
  });
}
export const agoText = min => min == null ? '' : min < 2 ? 'just now' : min < 60 ? `${Math.round(min)} min ago` : min < 1440 ? `${Math.floor(min / 60)} h ${Math.round(min % 60)} min ago` : `${Math.floor(min / 1440)} d ago`;
/** People who should be working today (crew has a job) but haven't clocked in. */
export function notIn() {
  const t = today(), inNow = new Set(openEntries().map(x => x.staffId)), worked = new Set(db.time.filter(x => x.date === t).map(x => x.staffId));
  const crews = new Set(db.jobs.filter(isOpenJob).flatMap(j => (j.phases || []).filter(p => p.status !== 'Done' && p.crewId && p.start && p.start <= t && (p.end || p.start) >= t).map(p => p.crewId)));
  return db.staff.filter(p => p.active !== 'Inactive' && crews.has(p.crewId) && !inNow.has(p.id) && !worked.has(p.id) && !isOff(p.id, t));
}
export const isOff = (staffId, day) => db.timeoff.some(o => o.staffId === staffId && o.status === 'Approved' && o.from <= day && (o.to || o.from) >= day);
export const weekHours = (from, to) => { const g = by(db.time.filter(t => inRange(t.date, from, to)), 'staffId'), ot = num(db.settings.otHours) || 40; return Object.entries(g).map(([id, ts]) => { const h = sum(ts, t => t.end ? t.hours : Math.max(0, (Date.now() - new Date(t.start)) / 36e5)); return { id, hours: h, ot: Math.max(0, h - ot) }; }); };
