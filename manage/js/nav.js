/* The panel's structure in one place: five departments under the owner's overview.
   The sidebar and the strip shown on phones both come from here. */
import { today, icon, daysUntil } from './core.js';
import { db, role } from './store.js';
import { LEADERS, OFFICE, SALES, FIELD, EVERYONE } from './roles.js';
import { followDue, eqStatus, expStatus, invStatus } from './derive.js';
import { isOpenJob, nextAction } from './jobflow.js';
import { billStatus, repeatWork } from './biz.js';

// [href, label, roles, badge()]
export const NAV = [
  { key: 'top', items: [
    ['home', 'Owner view', LEADERS, null, 'trend'], ['home', 'Home', ['office', 'estimator'], null, 'home'], ['home', 'My day', ['foreman', 'crew'], null, 'sun'],
    ['today', 'Today', LEADERS, null, 'calendar'], ['map', 'Live map', OFFICE, null, 'pin'],
  ] },
  { key: 'sales', label: 'Sales & marketing', icon: 'megaphone', items: [
    ['sales/overview', 'Overview', SALES],
    ['sales/leads', 'Leads', SALES, () => db.leads.filter(l => l.status === 'New').length],
    ['estimates', 'Estimates', SALES],
    ['sales/customers', 'Customers', SALES],
    ['sales/prospects', 'Prospects map', SALES, () => db.prospects.filter(followDue).length],
    ['sales/campaigns', 'Campaigns', SALES],
    ['sales/repeat', 'Repeat work', SALES, () => repeatWork().filter(x => x.status === 'Due').length],
  ] },
  { key: 'production', label: 'Production', icon: 'hammer', items: [
    ['production', 'Overview', FIELD],
    ['jobs', 'Jobs', EVERYONE, () => db.jobs.filter(j => isOpenJob(j) && nextAction(j).tone === 'red').length],
    ['schedule', 'Schedule', EVERYONE],
    ['crew/reports', 'Daily reports', FIELD],
    ['office/equipment', 'Equipment', FIELD, () => db.equipment.filter(q => ['Service due', 'Down for repair'].includes(eqStatus(q))).length],
    ['office/warranties', 'Warranties', SALES],
  ] },
  { key: 'employees', label: 'Employees', icon: 'users', items: [
    ['crew/overview', 'Overview', OFFICE],
    ['crew/clock', 'Time clock', ['owner', 'manager', 'office', 'foreman', 'crew'], () => db.time.filter(t => !t.end && t.date < today()).length],
    ['crew/timesheets', 'Timesheets', ['owner', 'manager', 'office', 'foreman'], () => db.time.filter(t => t.status === 'submitted').length],
    ['crew/people', 'People', FIELD],
    ['crew/timeoff', 'Time off', EVERYONE, () => OFFICE.includes(role()) ? db.timeoff.filter(t => t.status === 'Requested').length : 0],
    ['crew/safety', 'Safety', ['owner', 'manager', 'office', 'foreman'], () => db.incidents.filter(i => !i.closed && i.followUp && daysUntil(i.followUp) <= 0).length],
  ] },
  { key: 'accounting', label: 'Accounting', icon: 'wallet', items: [
    ['billing/overview', 'Overview', OFFICE],
    ['billing/invoices', 'Invoices', OFFICE, () => db.invoices.filter(i => invStatus(i) === 'Overdue').length],
    ['billing/bills', 'Bills & expenses', OFFICE, () => db.bills.filter(b => billStatus(b) === 'Past due').length],
    ['billing/profit', 'Job profit', OFFICE],
    ['billing/cash', 'Cash flow', OFFICE],
    ['billing/payroll', 'Payroll', OFFICE],
  ] },
  { key: 'admin', label: 'Admin', icon: 'gear', items: [
    ['office/compliance', 'Company documents', FIELD.filter(r => r !== 'foreman'), () => db.docs.filter(d => expStatus(d.expires) === 'Expired').length],
    ['settings', 'Settings', OFFICE],
  ] },
];

const visible = () => NAV.map(d => ({ ...d, items: d.items.filter(([, , roles]) => roles.includes(role())) })).filter(d => d.items.length);
const count = it => { const n = it[3] ? it[3]() : 0; return n ? `<em class="side__count">${n}</em>` : ''; };

/** Which nav item the current address belongs to. */
export function current(r) {
  const sub = r.parts[0] || '', full = [r.section, sub].filter(Boolean).join('/');
  const aliases = { sales: 'sales/overview', crew: role() === 'crew' || role() === 'foreman' ? 'crew/clock' : 'crew/overview', billing: 'billing/overview', office: 'office/equipment', 'crew/person': 'crew/people' };
  const want = aliases[full] || full;
  for (const d of visible()) for (const it of d.items) if (it[0] === want) return { dept: d, item: it };
  for (const d of visible()) for (const it of d.items) if (it[0] === r.section) return { dept: d, item: it };
  return {};
}
export function sidebar(r) {
  const cur = current(r);
  const link = (it, cls = '') => `<a href="#${it[0]}" class="side__link${cls}${cur.item === it || (cur.item && cur.item[0] === it[0] && cur.item[1] === it[1]) ? ' is-active' : ''}"${cur.item && cur.item[1] === it[1] && cur.item[0] === it[0] ? ' aria-current="page"' : ''}>${it[4] ? icon(it[4]) : ''}<span>${it[1]}</span>${count(it)}</a>`;
  return visible().map(d => {
    if (d.key === 'top') return `<div class="side__group side__group--top">${d.items.map(it => link(it)).join('')}</div>`;
    const open = cur.dept && cur.dept.key === d.key;
    const total = d.items.reduce((n, it) => n + (it[3] ? it[3]() : 0), 0);
    return `<div class="side__group${open ? ' is-open' : ''}">
      <a class="side__dept" href="#${d.items[0][0]}" aria-expanded="${!!open}">${icon(d.icon)}<span>${d.label}</span>${!open && total ? `<em class="side__count side__count--soft">${total}</em>` : ''}${icon('chev')}</a>
      ${open ? `<div class="side__sub">${d.items.map(it => link(it, ' side__link--sub')).join('')}</div>` : ''}
    </div>`;
  }).join('');
}
/** The department's pages as a scrolling strip, for screens where the sidebar is tucked away. */
export function strip(r) {
  const cur = current(r); if (!cur.dept || cur.dept.items.length < 2) return '';
  return `<nav class="strip" aria-label="${cur.dept.label || 'Overview'}">${cur.dept.items.map(it => `<a class="strip__link${cur.item[1] === it[1] ? ' is-active' : ''}" href="#${it[0]}"${cur.item[1] === it[1] ? ' aria-current="page"' : ''}>${it[1]}${count(it)}</a>`).join('')}</nav>`;
}
