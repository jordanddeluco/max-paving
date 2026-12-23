/* Who can use what. The server enforces the same table (server/server.mjs); this copy lets the
   panel hide what a role can't use, and lets the owner preview the panel as another role. */
const EVERYTHING = ['customers', 'leads', 'prospects', 'estimates', 'jobs', 'logs', 'time', 'invoices', 'staff', 'equipment', 'docs', 'bills', 'campaigns', 'timeoff', 'incidents', 'tracks'];
export const ROLES = {
  owner: { label: 'Owner', about: 'Everything, including logins.', read: EVERYTHING, write: EVERYTHING, settings: true, money: true, users: true, qbo: true, approve: true },
  manager: { label: 'General manager', about: 'Everything the owner sees and does, except managing logins.', read: EVERYTHING, write: EVERYTHING, settings: true, money: true, users: false, qbo: true, approve: true },
  office: { label: 'Office / admin', about: 'Runs the day: sales, jobs, employees, accounting and settings. No owner view.', read: EVERYTHING, write: EVERYTHING, settings: true, money: true, users: false, qbo: true, approve: true },
  estimator: { label: 'Estimator', about: 'Sales and marketing, plus jobs and the schedule. No accounting, pay or employee locations.', read: ['customers', 'leads', 'prospects', 'estimates', 'jobs', 'logs', 'staff', 'equipment', 'docs', 'invoices', 'campaigns', 'timeoff'], write: ['customers', 'leads', 'prospects', 'estimates', 'jobs', 'logs', 'campaigns', 'timeoff'], money: false },
  foreman: { label: 'Foreman', about: 'My day, crew clock, daily reports, schedule, equipment and safety. No prices.', read: ['customers', 'jobs', 'logs', 'time', 'staff', 'equipment', 'estimates', 'timeoff', 'incidents', 'tracks'], write: ['logs', 'time', 'equipment', 'timeoff', 'incidents'], money: false },
  crew: { label: 'Crew', about: 'My day, their own hours and time off, and the schedule.', read: ['jobs', 'time', 'staff', 'timeoff', 'tracks'], write: ['time', 'timeoff'], money: false },
};
export const LEADERS = ['owner', 'manager'];
export const OFFICE = ['owner', 'manager', 'office'];
export const SALES = ['owner', 'manager', 'office', 'estimator'];
export const FIELD = ['owner', 'manager', 'office', 'estimator', 'foreman'];
export const EVERYONE = ['owner', 'manager', 'office', 'estimator', 'foreman', 'crew'];
