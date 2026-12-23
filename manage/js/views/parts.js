/* Pieces the department overviews share: period picker, tiles with a change, percent text. */
import { esc, icon, num, pct } from '../core.js';
import { act, ui } from '../ui.js';
import { PERIODS, period } from '../biz.js';
import { spark } from '../charts.js';

export const thePeriod = () => period(ui.period || 'ytd');
export const periodPicker = () => `<div class="segc" role="group" aria-label="Time period">${PERIODS.map(([k, l]) => `<button type="button" data-act="period" data-v="${k}" aria-pressed="${(ui.period || 'ytd') === k}">${l}</button>`).join('')}</div>`;
act({ period(el) { ui.period = el.dataset.v; ui.rerender(); } });

export const p100 = v => v == null || !isFinite(v) ? '—' : `${Math.round(v * 100)}%`;
/** Change against an earlier value. up = is more better? */
export function change(cur, prev, { up = true, points = false, vs = '' } = {}) {
  if (cur == null || prev == null || !isFinite(prev) || (!points && !num(prev))) return vs ? `<span class="delta muted">Nothing to compare yet</span>` : '';
  const d = points ? (cur - prev) * 100 : (cur - prev) / Math.abs(prev) * 100, flat = Math.abs(d) < .5, good = d > 0 === up;
  return `<span class="delta${flat ? '' : good ? ' is-good' : ' is-bad'}">${flat ? 'No change' : `${d > 0 ? '▲' : '▼'} ${Math.abs(d) > 999 ? '999+' : Math.abs(Math.round(d))}${points ? ' pts' : '%'}`}${vs ? ` <small>${esc(vs)}</small>` : ''}</span>`;
}
export const tile = (label, value, sub = '', { href = '', trend = null, tone = '', goal = '' } = {}) =>
  `<${href ? `a href="${href}"` : 'div'} class="tile${tone ? ' tile--' + tone : ''}"><span class="tile__label">${label}</span><strong>${value}</strong>${sub}${goal ? `<span class="tile__goal">${goal}</span>` : ''}${trend ? spark(trend) : ''}</${href ? 'a' : 'div'}>`;
export const goalText = (cur, goal, { up = true, fmt = v => v } = {}) => {
  if (!num(goal) || cur == null) return '';
  const ok = up ? cur >= goal : cur <= goal;
  return `<span class="goal ${ok ? 'is-on' : 'is-off'}">${icon(ok ? 'check' : 'target')}${ok ? 'On track' : 'Off target'} · goal ${fmt(goal)}</span>`;
};
export const section = (title, right = '') => `<div class="sec-title"><h2>${title}</h2>${right}</div>`;
export const more = (label, href) => `<a class="more" href="${href}">${label}${icon('chev')}</a>`;
export { pct };
