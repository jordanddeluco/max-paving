/* Live map: who is on the clock and where, next to the jobs that are open.
   Positions are the last ones a phone sent while its owner was clocked in, so everything says when it was "last seen". */
import { $, $$, esc, num, today, fmtTime, fmtHours, hoursBetween, icon, initials, shortDate, weekday, badge } from '../core.js';
import { db, S, put, find, can, on } from '../store.js';
import { act, onChange, hero, linkBtn, toast, ui, custName, crewOf, crewName } from '../ui.js';
import { isOpenJob, phaseOn, nextAction, stage } from '../jobflow.js';
import { onTheClock, notIn, isOff, pinned, agoText } from '../biz.js';
import { OFFICE } from '../roles.js';

const STREET = ['https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }];
const AERIAL = ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics' }];
const st = { crew: true, jobs: true, trails: false, aerial: false, view: null, tab: 'people', placing: '' };
const FOLD = 15; // below this zoom, people at their job site are counted on the job's marker

const jobWhen = j => {
  const t = today(), here = onTheClock().filter(x => x.t.jobId === j.id).length, now = (j.phases || []).find(p => p.status !== 'Done' && phaseOn(p, t));
  if (here || now) return { k: 'now', label: 'Working today', phase: now, here };
  const next = (j.phases || []).filter(p => p.status !== 'Done' && p.start > t).sort((a, b) => a.start.localeCompare(b.start))[0];
  return next ? { k: 'next', label: `Starts ${weekday(next.start)} ${shortDate(next.start)}`, phase: next, here } : { k: 'wait', label: stage(j), here };
};
export const mapJobs = () => db.jobs.filter(j => isOpenJob(j) && stage(j) !== 'Invoiced' && j.status !== 'Complete');

export default {
  title: 'Live map', roles: OFFICE,
  render() {
    return {
      html: hero({ title: 'Live map', sub: 'Everyone on the clock and every open job. Phones report only while someone is clocked in and has agreed to share.', actions: linkBtn('Time clock', '#crew/clock', { kind: 'ghost', ic: 'clock' }) })
        + `<div class="page"><div class="lm">
        <div class="lm__map">
          <div class="lm__tools" role="group" aria-label="Map layers">
            ${[['crew', 'People'], ['jobs', 'Jobs'], ['trails', 'Today’s trails'], ['aerial', 'Aerial']].map(([k, l]) => `<button type="button" class="chip${st[k] ? ' is-on' : ''}" data-act="lm-layer" data-k="${k}" aria-pressed="${st[k]}">${l}</button>`).join('')}
            <button type="button" class="chip" data-act="lm-fit">Show all</button>
          </div>
          <div class="map" id="lm-map" role="region" aria-label="Map of people on the clock and open jobs"></div>
          <div class="lm__key"><span><i class="k k--now"></i>Working today</span><span><i class="k k--next"></i>Scheduled</span><span><i class="k k--wait"></i>Waiting</span><span><i class="k k--who"></i>Person, last seen</span></div>
        </div>
        <aside class="card lm__side" id="lm-side"></aside>
      </div></div>`,
      after() { const m = mount($('#lm-map')); paintSide(); return () => { if (m) m.stop(); live = null; }; },
      refresh() { if (live) { live.draw(); paintSide(); } },
    };
  },
};

/* ---------------------------------------------------------------- the map itself (also used small on the owner view) */
let live = null;
export function mount(el, { small = false } = {}) {
  if (!el) return null;
  if (!window.L) { el.innerHTML = '<div class="map__off">The map needs an internet connection.</div>'; return null; }
  const L = window.L, map = L.map(el, { scrollWheelZoom: !small, zoomControl: !small, attributionControl: true });
  let tiles = null; const g = L.layerGroup().addTo(map);
  const base = () => { if (tiles) tiles.remove(); tiles = L.tileLayer(...(st.aerial && !small ? AERIAL : STREET)).addTo(map); };
  const points = () => [...mapJobs().filter(pinned).map(j => [+j.lat, +j.lng]), ...onTheClock().filter(x => x.last).map(x => [x.last.lat, x.last.lng])];
  const fit = () => { const p = points(); p.length ? map.fitBounds(L.latLngBounds(p).pad(.12), { maxZoom: small ? 13 : 14, animate: false }) : map.setView([num(db.settings.lat) || 39.01, num(db.settings.lon) || -94.29], 11); };
  function draw() {
    g.clearLayers();
    const people = onTheClock(), zoom = map.getZoom() ?? 11, fold = zoom < FOLD, showCrew = small || st.crew, showJobs = small || st.jobs;
    if (showJobs) mapJobs().filter(pinned).forEach(j => {
      const w = jobWhen(j), here = people.filter(x => x.job && x.job.id === j.id && x.where === 'On site').length;
      if (!small && w.k === 'now') L.circle([+j.lat, +j.lng], { radius: num(db.settings.geofenceM) || 200, color: '#1d1d1f', weight: 1, opacity: .35, fillColor: '#fecf0e', fillOpacity: .14, interactive: false }).addTo(g);
      const m = L.marker([+j.lat, +j.lng], { icon: L.divIcon({ className: '', iconSize: [36, 36], iconAnchor: [18, 18], html: `<span class="jm jm--${w.k}">${icon('hammer')}${showCrew && fold && here ? `<b>${here}</b>` : ''}</span>` }), title: j.name, zIndexOffset: 200 }).addTo(g);
      if (small) m.on('click', () => { location.hash = 'map'; }); else m.bindPopup(jobPop(j, w, people));
      m._id = j.id;
    });
    if (showCrew) people.filter(x => x.last && !(fold && showJobs && x.where === 'On site')).forEach(x => {
      const c = crewOf(x.person.crewId);
      if (st.trails && !small && x.pts.length > 1) L.polyline(x.pts.map(p => [p.lat, p.lng]), { color: '#2f6fd0', weight: 3, opacity: .75, dashArray: '1 7', lineCap: 'round', interactive: false }).addTo(g);
      const m = L.marker([x.last.lat, x.last.lng], { icon: L.divIcon({ className: '', iconSize: [34, 34], iconAnchor: [17, 17], html: `<span class="wm${x.stale ? ' is-stale' : ''}" style="--c:${c ? c.color : '#1d1d1f'}">${esc(initials(x.person.name))}</span>` }), title: `${x.person.name}, last seen ${agoText(x.age)}`, zIndexOffset: 500 }).addTo(g);
      if (small) m.on('click', () => { location.hash = 'map'; }); else m.bindPopup(whoPop(x));
      m._id = x.t.id;
    });
  }
  base();
  if (!small && st.view) map.setView(st.view.c, st.view.z, { animate: false }); else fit();
  draw();
  let lastFold = map.getZoom() < FOLD;
  map.on('zoomend', () => { const f = map.getZoom() < FOLD; if (f !== lastFold) { lastFold = f; draw(); } });
  if (!small) {
    map.on('moveend', () => { st.view = { c: map.getCenter(), z: map.getZoom() }; });
    map.on('click', async e => {
      if (!st.placing) return;
      const j = find('jobs', st.placing); st.placing = ''; el.classList.remove('is-placing');
      if (j) { await put('jobs', { ...j, lat: +e.latlng.lat.toFixed(5), lng: +e.latlng.lng.toFixed(5) }); toast(`${j.name} is on the map.`); ui.rerender(); }
    });
  }
  const timer = setInterval(draw, 60e3), size = new ResizeObserver(() => map.invalidateSize()); size.observe(el);
  const api = { map, draw, fit, base, stop() { clearInterval(timer); size.disconnect(); map.remove(); }, open(id) { g.eachLayer(l => { if (l._id === id && l.openPopup) l.openPopup(); }); } };
  if (!small) live = api;
  return api;
}
const hoursIn = t => Math.max(0, hoursBetween(t.start, t.end || new Date().toISOString()) - num(t.breakMin) / 60);
const drive = r => `<a class="btn btn--ghost btn--sm" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${r.lat},${r.lng}">${icon('map')}<span>Directions</span></a>`;
const jobPop = (j, w, people) => { const p = people.filter(x => x.t.jobId === j.id); return `<div class="pop"><strong class="pop__name">${esc(j.name)}</strong><span>${esc(custName(j.customerId))} · ${esc(w.label)}</span>${w.phase ? `<span>${esc(w.phase.name)} · ${esc(crewName(w.phase.crewId))}</span>` : ''}<span>${num(j.pct)}% complete${p.length ? ` · ${p.length} on the clock` : ''}</span><div class="pop__btns"><a class="btn btn--black btn--sm" href="#jobs/${j.id}"><span>Open job</span></a>${drive(j)}</div></div>`; };
const whoPop = x => `<div class="pop"><strong class="pop__name">${esc(x.person.name)}</strong><span>${esc(x.person.title || '')}</span><span>${x.job ? esc(x.job.name) : 'No job'} · in since ${fmtTime(x.t.start)}</span><span>Last seen ${agoText(x.age)}${x.away != null ? ` · ${x.away < 160 ? 'at the job' : (x.away / 1609).toFixed(1) + ' mi from the job'}` : ''}</span><div class="pop__btns"><a class="btn btn--black btn--sm" href="#crew/person/${x.person.id}"><span>Open profile</span></a></div></div>`;

/* ---------------------------------------------------------------- list beside the map */
function paintSide() {
  const el = $('#lm-side'); if (!el) return;
  const people = onTheClock(), jobs = mapJobs(), late = notIn(), off = db.staff.filter(p => p.active !== 'Inactive' && isOff(p.id, today())), noPin = jobs.filter(j => !pinned(j));
  const rank = { 'Off site': 0, 'Not sharing': 1, 'On break': 2, Located: 3, 'On site': 4 }, order = { now: 0, next: 1, wait: 2 };
  el.innerHTML = `<div class="segc segc--full" role="group"><button type="button" data-act="lm-tab" data-v="people" aria-pressed="${st.tab === 'people'}">People ${people.length}</button><button type="button" data-act="lm-tab" data-v="jobs" aria-pressed="${st.tab === 'jobs'}">Jobs ${jobs.length}</button></div>
  <div class="lm__list">${st.tab === 'people' ? `
    <ul class="rows">${people.sort((a, b) => rank[a.where] - rank[b.where]).map(x => `<li><button type="button" data-act="lm-go" data-id="${x.t.id}" ${x.last ? `data-lat="${x.last.lat}" data-lng="${x.last.lng}"` : ''}>
      <span class="avatar avatar--sm">${esc(initials(x.person.name))}</span><span class="rows__main"><strong>${esc(x.person.name)}</strong><small>${esc(x.job ? x.job.name : x.t.costCode || 'No job')} · ${fmtHours(hoursIn(x.t))}</small><small>${x.last ? `Last seen ${agoText(x.age)}` : 'No location from this phone'}</small></span>${badge(x.where === 'Located' ? 'On site' : x.where, x.where === 'Off site' && x.stale === false && /Travel/.test(x.t.costCode || '') ? 'On the road' : x.where)}</button></li>`).join('') || '<li class="muted">Nobody is on the clock.</li>'}</ul>
    ${late.length ? `<h3 class="sub-h">Scheduled, not clocked in</h3><ul class="rows">${late.map(p => `<li><a href="tel:${esc((p.phone || '').replace(/[^\d+]/g, ''))}"><span class="avatar avatar--sm">${esc(initials(p.name))}</span><span class="rows__main"><strong>${esc(p.name)}</strong><small>${esc(crewName(p.crewId))}</small></span>${icon('phone')}</a></li>`).join('')}</ul>` : ''}
    ${off.length ? `<h3 class="sub-h">Off today</h3><p class="muted small">${off.map(p => esc(p.name)).join(', ')}</p>` : ''}`
    : `<ul class="rows">${jobs.map(j => [j, jobWhen(j)]).sort((a, b) => order[a[1].k] - order[b[1].k]).map(([j, w]) => `<li><button type="button" data-act="lm-go" data-id="${j.id}" ${pinned(j) ? `data-lat="${j.lat}" data-lng="${j.lng}"` : ''}><i class="k k--${w.k}"></i><span class="rows__main"><strong>${esc(j.name)}</strong><small>${esc(w.label)}${w.here ? ` · ${w.here} on the clock` : ''}</small>${nextAction(j).tone === 'red' ? `<small class="txt-red">${esc(nextAction(j).text)}</small>` : ''}</span><b class="small">${num(j.pct)}%</b></button></li>`).join('') || '<li class="muted">No open jobs.</li>'}</ul>
    ${noPin.length ? `<h3 class="sub-h">Not on the map yet</h3><ul class="rows">${noPin.map(j => `<li class="rows__static"><span class="rows__main"><strong>${esc(j.name)}</strong><small>${esc(j.address || 'No address')}</small></span>${can.write('jobs') ? `${j.address ? `<button type="button" class="linkish" data-act="lm-find" data-id="${j.id}">Find address</button>` : ''}<button type="button" class="linkish" data-act="lm-place" data-id="${j.id}">Place by hand</button>` : ''}</li>`).join('')}</ul>` : ''}`}</div>`;
}
act({
  'lm-layer'(el) { const k = el.dataset.k; st[k] = !st[k]; el.classList.toggle('is-on', st[k]); el.setAttribute('aria-pressed', st[k]); if (!live) return; if (k === 'aerial') live.base(); live.draw(); },
  'lm-fit'() { if (live) live.fit(); },
  'lm-tab'(el) { st.tab = el.dataset.v; paintSide(); },
  'lm-go'(el) { if (!live) return; if (!el.dataset.lat) return toast('No location to show yet.'); live.map.setView([+el.dataset.lat, +el.dataset.lng], 16, { animate: false }); live.draw(); live.open(el.dataset.id); $('#lm-map').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); },
  'lm-place'(el) { st.placing = el.dataset.id; $('#lm-map').classList.add('is-placing'); toast('Click the map where the job is.'); },
  async 'lm-find'(el) { el.disabled = true; const ok = await locateJob(find('jobs', el.dataset.id)); toast(ok ? 'Found it.' : 'That address wasn’t found. Place it by hand.', ok ? '' : 'bad'); ui.rerender(); },
});
/** Look up a job's address and save the spot. */
export async function locateJob(j) {
  if (!j || !j.address) return false;
  try { const { geocode } = await import('./sales.js'); const h = await geocode(j.address); if (!h) return false; await put('jobs', { ...find('jobs', j.id), lat: +(+h.lat).toFixed(5), lng: +(+h.lng).toFixed(5) }); return true; } catch (e) { return false; }
}
