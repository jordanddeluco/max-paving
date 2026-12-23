/* Location sharing for the person signed in on this phone.
   Runs only while all of these are true: they agreed to share, they are clocked in, they are not on a break,
   and this page is open. A web page can't report in the background once the phone locks, so positions are
   always shown as "last seen". The server refuses positions from anyone who isn't clocked in. */
import { db, S, api, myStaffId, find } from './store.js';
import { isClockedIn } from './derive.js';
import { onBreak, M_PER } from './biz.js';

const EVERY = 2 * 60e3, MOVED = 75; // seconds between points, or metres moved
let watch = null, last = null, queue = [], entryId = '';
export const T = { state: 'off', at: null }; // off | on | denied | unavailable
export const sharing = () => !!(find('staff', myStaffId()) || {}).shareLocation;

export async function setSharing(on) {
  const r = await api('sharing', { method: 'POST', body: { on } });
  const me = find('staff', myStaffId()); if (me) { me.shareLocation = r.on; me.shareSince = r.since; }
  syncTracking();
}
/** Start or stop to match the clock. Safe to call after every screen change. */
export function syncTracking() {
  if (S.mode !== 'server' || !S.user || !S.user.staffId || !db) return stop();
  const t = isClockedIn(myStaffId());
  if (!t || !sharing() || onBreak(t)) return stop();
  entryId = t.id;
  if (watch != null) return;
  if (!navigator.geolocation || !window.isSecureContext) { T.state = 'unavailable'; return; }
  watch = navigator.geolocation.watchPosition(p => {
    T.state = 'on';
    const pt = { lat: +p.coords.latitude.toFixed(5), lng: +p.coords.longitude.toFixed(5), acc: Math.round(p.coords.accuracy), at: new Date(p.timestamp || Date.now()).toISOString() };
    if (pt.acc > 500) return;
    if (last && new Date(pt.at) - new Date(last.at) < EVERY && !(M_PER(last, pt) > MOVED && new Date(pt.at) - new Date(last.at) > 30e3)) return;
    last = pt; queue.push(pt); send();
  }, e => { T.state = e.code === 1 ? 'denied' : 'unavailable'; if (e.code === 1) stop(true); }, { enableHighAccuracy: false, maximumAge: 60e3, timeout: 30e3 });
}
function stop(keepState) { if (watch != null) navigator.geolocation.clearWatch(watch); watch = null; last = null; queue = []; if (!keepState) T.state = 'off'; }
let busy = false;
async function send() {
  if (busy || !queue.length) return; busy = true;
  const pts = queue.slice(-60);
  try { await api('ping', { method: 'POST', body: { id: entryId, pts } }); queue = queue.filter(p => !pts.includes(p)); T.at = Date.now(); }
  catch (e) { if (e.status) queue = []; } // refused (clocked out): drop. No connection: keep and retry with the next point.
  busy = false;
}
