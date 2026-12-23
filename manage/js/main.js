/* Max Paving Manage — app shell: boot, sign-in, navigation, routing, event wiring. */
import { $, $$, esc, icon, initials } from './core.js';
import * as store from './store.js';
import { S, can } from './store.js';
import { actions, submits, inputs, changes, ui, act, onSubmit, onChange, confirmTwice, toast, closeDrawer, drawerOpen, openDrawer, f, fieldHtml } from './ui.js';
import { WX } from './weather.js';
import home, { todayView } from './views/home.js';
import map from './views/map.js';
import sales from './views/sales.js';
import estimates from './views/estimates.js';
import production from './views/production.js';
import jobs from './views/jobs.js';
import schedule from './views/schedule.js';
import crew from './views/crew.js';
import billing from './views/billing.js';
import office from './views/office.js';
import settings from './views/settings.js';
import { sidebar, strip, current } from './nav.js';
import { ROLES } from './roles.js';
import { fresh } from './biz.js';
import { syncTracking } from './track.js';

const VIEWS = { home, today: todayView, map, sales, estimates, production, jobs, schedule, crew, billing, office, settings };
const view = $('#view');
let cleanup = [];

export function route() {
  const [path, query] = (location.hash.slice(1) || 'home').split('?');
  const parts = path.split('/').filter(Boolean);
  return { section: parts[0] || 'home', parts: parts.slice(1), q: new URLSearchParams(query || '') };
}

let live = null; // a screen that can redraw itself in place (the live map) when teammates' changes arrive
function render() {
  const r = route(), here = current(r);
  if (!VIEWS[r.section] || !here.item) { if (r.section === 'home') return; location.hash = 'home'; return; } // not a page this role has
  cleanup.forEach(fn => { try { fn(); } catch (e) { /* ignore */ } }); cleanup = [];
  fresh();
  const v = VIEWS[r.section], label = here.item[1] === 'Overview' ? here.dept.label : here.item[1];
  $('#nav').innerHTML = sidebar(r);
  const out = v.render(r);
  view.innerHTML = strip(r) + (typeof out === 'string' ? out : out.html);
  live = (out && out.refresh) || null;
  if (out && out.after) { const c = out.after(); if (typeof c === 'function') cleanup.push(c); }
  const on = $('.strip .is-active'); if (on) on.parentElement.scrollLeft = on.offsetLeft - 60;
  document.title = `${label} · Max Paving`;
  banner(); syncTracking();
}
ui.rerender = () => { const y = window.scrollY; render(); window.scrollTo(0, y); };

function banner() {
  const b = $('#banner');
  if (store.db.meta.sample && can.settings()) b.innerHTML = `<div class="banner"><span><strong>Sample data.</strong> These customers, jobs and dollars are made up so you can see how everything works.</span><span class="btn-row">${S.oldSample ? '<button type="button" class="btn btn--ghost btn--sm" data-act="data-refresh">Load the new sample</button>' : ''}<a class="btn btn--ghost btn--sm" href="#settings/data">Clear it</a></span></div>`;
  else b.innerHTML = '';
}

function topbar() {
  const u = S.user;
  $('#top-user').innerHTML = S.mode === 'local'
    ? `<label class="viewas"><span>View as</span><select data-on-change="view-as" aria-label="View as">${Object.entries(ROLES).map(([k, r]) => `<option value="${k}"${store.viewingAs() === k ? ' selected' : ''}>${r.label}</option>`).join('')}</select></label><a class="mode-pill" href="#settings/data" title="Data is kept in this browser. Run the Max Paving server to share it with the team and connect QuickBooks.">${icon('link')}<span>Local mode</span></a>`
    : `<span class="sync-pill" id="sync-pill"></span>
       <div class="user-menu">
         <button type="button" class="user-menu__btn" data-act="user-menu" aria-expanded="false"><span class="avatar">${esc(initials(u.name))}</span><span class="user-menu__name">${esc(u.name)}<small>${esc(u.roleLabel || u.role)}</small></span></button>
         <div class="user-menu__pop" hidden>
           <button type="button" data-act="change-password">Change password</button>
           <button type="button" data-act="sign-out">${icon('logout')} Sign out</button>
         </div>
       </div>`;
  syncPill();
}
function syncPill() {
  const p = $('#sync-pill'); if (!p) return;
  const map = { ok: ['All changes saved', 'ok'], saving: ['Saving…', 'busy'], offline: ['Connection problem', 'bad'], signedout: ['Signed out — reload', 'bad'] };
  const [label, cls] = map[S.status] || map.ok;
  p.className = `sync-pill sync-pill--${cls}`; p.textContent = label; p.title = label;
}

/* ---------------------------------------------------------------- quick add */
// [label, action, needs write access to]
const QUICK = [
  ['Lead', 'lead-new', 'leads'], ['Prospect', 'p-new', 'prospects'], ['Estimate', 'est-new', 'estimates'], ['Job', 'job-new', 'jobs'],
  ['Daily report', 'log-new', 'logs'], ['Time entry', 'time-new', 'time'], ['Time off', 'off-new', 'timeoff'], ['Safety report', 'inc-new', 'incidents'],
  ['Invoice', 'inv-new', 'invoices'], ['Bill', 'bill-new', 'bills'], ['Campaign', 'camp-new', 'campaigns'],
];
onChange({ 'view-as'(el) { store.setViewAs(el.value); } });
act({
  'data-refresh'(el) { if (!confirmTwice(el, 'Click again: replaces what’s here')) return; store.resetLocal(); ui.rerender(); toast('New sample company loaded. Your old copy is kept in this browser.'); },
  'quick-add'(el) {
    const pop = el.nextElementSibling; pop.hidden = !pop.hidden; el.setAttribute('aria-expanded', String(!pop.hidden));
    pop.innerHTML = QUICK.filter(([l, a, c]) => can.write(c) && actions[a] && !(a === 'time-new' && store.role() === 'crew')).map(([l, a]) => `<button type="button" data-act="${a}">${icon('plus')}${l}</button>`).join('');
  },
  'user-menu'(el) { const pop = el.nextElementSibling; pop.hidden = !pop.hidden; el.setAttribute('aria-expanded', String(!pop.hidden)); },
  'sign-out'() { store.logout(); },
  'change-password'() {
    openDrawer(`<form class="form" data-submit="password" novalidate>
      <header class="form__head"><div><h2>Change password</h2></div><button type="button" class="x x--lg" data-act="close" aria-label="Close">×</button></header>
      <div class="form__body"><div class="fields">${fieldHtml(f('current', 'Current password', 'password', { wide: true }), '')}${fieldHtml(f('next', 'New password (10+ characters)', 'password', { wide: true }), '')}</div></div>
      <footer class="form__foot"><div class="form__actions"></div><button type="button" class="btn btn--ghost" data-act="close">Cancel</button><button type="submit" class="btn btn--yellow">Change password</button></footer></form>`);
  },
});
onSubmit({
  async password(form) {
    try { await store.api('password', { method: 'POST', body: { current: form.elements.current.value, next: form.elements.next.value } }); closeDrawer(); toast('Password changed.'); }
    catch (e) { toast(e.message, 'bad'); }
  },
});

/* ---------------------------------------------------------------- sign-in screens (server mode) */
function authScreen(kind, err = '') {
  document.body.classList.add('is-auth');
  $('#auth').hidden = false;
  $('#auth').innerHTML = `<div class="auth">
    <div class="auth__card">
      <img src="img/logo-horizontal.jpg" alt="Max Paving" class="auth__logo" width="1050" height="248">
      ${kind === 'setup' ? `
        <h1>Create the owner login</h1>
        <p class="muted">You’ll add the rest of the team in Settings → Users.</p>
        <form data-submit="setup" class="auth__form" novalidate>
          <label>Your name<input name="name" autocomplete="name" required></label>
          <label>Email<input name="email" type="email" autocomplete="username" required></label>
          <label>Password (10+ characters)<input name="password" type="password" autocomplete="new-password" required></label>
          <label>Start with<select name="start"><option value="empty">An empty company (real work only)</option><option value="sample">Sample data to try it out</option>${localStorage.getItem('maxpaving.manage.v2') || localStorage.getItem('maxpaving.manage.v1') ? '<option value="local">The data saved in this browser</option>' : ''}</select></label>
          <p class="auth__err">${esc(err)}</p>
          <button class="btn btn--yellow btn--block" type="submit">Create account</button>
        </form>` : `
        <h1>Sign in to Manage</h1>
        <form data-submit="login" class="auth__form" novalidate>
          <label>Email<input name="email" type="email" autocomplete="username" required></label>
          <label>Password<input name="password" type="password" autocomplete="current-password" required></label>
          <p class="auth__err">${esc(err)}</p>
          <button class="btn btn--yellow btn--block" type="submit">Sign in</button>
        </form>
        <p class="muted small">Forgot your password? Ask the owner to reset it in Settings → Users.</p>`}
    </div>
  </div>`;
  $('#auth input').focus();
}
onSubmit({
  async login(form) {
    try { await store.login(form.elements.email.value, form.elements.password.value); start(); }
    catch (e) { authScreen('login', e.message); }
  },
  async setup(form) {
    const v = Object.fromEntries(new FormData(form));
    if (!v.name || !v.email || (v.password || '').length < 10) { $('.auth__err').textContent = 'Fill in your name, email and a password of at least 10 characters.'; return; }
    try { await store.setup(v); start(); } catch (e) { authScreen('setup', e.message); }
  },
});

/* ---------------------------------------------------------------- events */
document.addEventListener('click', e => {
  // close popovers when clicking elsewhere
  $$('.user-menu__pop:not([hidden]), .quick__pop:not([hidden])').forEach(p => { if (!p.parentElement.contains(e.target)) { p.hidden = true; p.previousElementSibling.setAttribute('aria-expanded', 'false'); } });
  const el = e.target.closest('[data-act]'); if (!el) return;
  const fn = actions[el.dataset.act]; if (!fn) return;
  if (el.closest('.quick__pop, .user-menu__pop')) el.closest('.quick__pop, .user-menu__pop').hidden = true;
  if (el.tagName === 'A' && !el.getAttribute('href')) e.preventDefault();
  fn(el, e);
});
document.addEventListener('submit', e => {
  const form = e.target.closest('form[data-submit]'); if (!form) return;
  e.preventDefault();
  const fn = submits[form.dataset.submit]; if (fn) fn(form, e);
});
document.addEventListener('input', e => { const el = e.target.closest('[data-on-input]'); if (el && inputs[el.dataset.onInput]) inputs[el.dataset.onInput](el, e); });
document.addEventListener('change', e => { const el = e.target.closest('[data-on-change]'); if (el && changes[el.dataset.onChange]) changes[el.dataset.onChange](el, e); });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && drawerOpen()) closeDrawer();
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-act]:not(button):not(a):not(input):not(select)')) { e.preventDefault(); e.target.click(); }
});
window.addEventListener('hashchange', () => { closeDrawer(); render(); window.scrollTo(0, 0); });

// Mobile menu
const setMenu = open => { document.body.classList.toggle('nav-open', open); $('#menu-btn').setAttribute('aria-expanded', String(open)); };
$('#menu-btn').addEventListener('click', () => setMenu(!document.body.classList.contains('nav-open')));
$('#scrim').addEventListener('click', () => setMenu(false));
$('#side').addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });

const typing = () => view.contains(document.activeElement) && document.activeElement.matches('input:not([type=checkbox]), textarea');
store.on((type, detail) => {
  if (type === 'error') toast(detail, 'bad');
  if (type === 'status') syncPill();
  if (type === 'role') { closeDrawer(); topbar(); if (location.hash && location.hash !== '#home') location.hash = 'home'; else { render(); window.scrollTo(0, 0); } }
  if (type === 'remote') { if (live) { fresh(); live(); } else if (drawerOpen() || typing()) ui.stale = true; else ui.rerender(); }
});
WX.onLoad = () => { if (!drawerOpen() && ['home', 'today', 'schedule'].includes(route().section)) ui.rerender(); };

/* ---------------------------------------------------------------- start */
function start() {
  document.body.classList.remove('is-auth');
  $('#auth').hidden = true; $('#auth').innerHTML = '';
  topbar();
  render();
}
// The logo splash stays up for at least a second from page load, then fades once the first screen is drawn.
function hideSplash() {
  const el = $('#splash'); if (!el) return;
  setTimeout(() => { el.classList.add('is-done'); setTimeout(() => el.remove(), 450); }, Math.max(0, 1000 - performance.now()));
}
(async () => {
  try {
    const state = await store.boot();
    if (state === 'login' || state === 'setup') authScreen(state);
    else start();
  } finally { hideSplash(); }
})();
