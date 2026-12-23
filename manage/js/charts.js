/* Small SVG charts: columns, lines and bars, each with a hover readout and a table behind it.
   Series colors were checked for color-blind separation; text always uses ink, never the series color. */
import { esc, kmoney, money } from './core.js';

export const C = { gold: '#d19a00', blue: '#2f6fd0', green: '#168a63', violet: '#8a55c7' };
let seq = 0;
const nice = v => { if (v <= 0) return 1; const p = 10 ** Math.floor(Math.log10(v)), n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p; };
const legend = series => series.length > 1 ? `<div class="ch__legend">${series.map(s => `<span><i class="${s.line ? 'is-line' : ''}" style="--c:${s.color}"></i>${esc(s.name)}</span>`).join('')}</div>` : '';
const asTable = (labels, series, fmt, head = 'Month') => `<details class="ch__data"><summary>Show as table</summary><div class="table-scroll"><table class="table table--plain table--tight"><thead><tr><th>${head}</th>${series.map(s => `<th class="r">${esc(s.name)}</th>`).join('')}</tr></thead><tbody>${labels.map((l, i) => `<tr><td>${esc(l)}</td>${series.map(s => `<td class="r">${s.values[i] == null ? '—' : fmt(s.values[i])}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
const cap = (x, y0, y1, w) => { // column with a rounded data end, square on the baseline
  const h = Math.abs(y1 - y0), r = Math.min(4, w / 2, h), up = y1 < y0;
  if (h < .5) return '';
  return up ? `M${x},${y0}V${y1 + r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 + r}V${y0}Z` : `M${x},${y0}V${y1 - r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 - r}V${y0}Z`;
};

/**
 * Columns (and lines) over time on one axis.
 * series: [{ name, color, values, line }] · ref: { value, name } draws a dashed target line
 */
export function columns(o) {
  const id = 'ch' + ++seq, { labels, long = labels, series, fmt = money, head = 'Month' } = o;
  if (!later) later = requestAnimationFrame(() => { later = 0; fit(); });
  drawn.set(id, o);
  return `<figure class="ch" data-ch="${id}">${legend(series)}<div class="ch__plot">${plot(o, 720)}<div class="ch__tip" hidden></div></div>${asTable(long, series, fmt, head)}</figure>`;
}
const drawn = new Map(); let later = 0;
// Redraw when a chart's own box changes size, whatever the reason (window, menu, zoom, a card reflowing).
const watch = window.ResizeObserver ? new ResizeObserver(() => { if (!later) later = requestAnimationFrame(() => { later = 0; fit(); }); }) : null;
/** Redraw each chart on the page at the width it really has. */
function fit() {
  drawn.forEach((o, id) => {
    const f = document.querySelector(`[data-ch="${id}"]`); if (!f) return drawn.delete(id);
    if (watch && !f._seen) { f._seen = true; watch.observe(f); }
    const w = Math.floor(f.clientWidth); if (w < 60 || w === f._w) return;
    f._w = w; f.querySelector('svg').outerHTML = plot(o, w);
  });
}
addEventListener('resize', () => { if (!later) later = requestAnimationFrame(() => { later = 0; fit(); }); });
function plot(o, W) {
  const { labels, series, axis = kmoney, height = 240, ref = null, label = '' } = o, H = height, R = 12, T = 18, B = 26;
  const all = series.flatMap(s => s.values).filter(v => v != null).concat(ref ? [ref.value] : []);
  const hi = Math.max(0, ...all), lo = Math.min(0, ...all), step = nice((hi - lo || 1) / 4), top = Math.ceil(hi / step) * step || step, bot = Math.floor(lo / step) * step;
  const ticks = []; for (let v = bot; v <= top + step / 2; v += step) ticks.push(v);
  const L = Math.max(34, Math.max(...ticks.map(v => String(axis(v)).length)) * 7.4 + 12); // room for the longest number on the left
  o._L = L; o._band = (W - L - R) / labels.length;
  const y = v => T + (H - T - B) * (1 - (v - bot) / (top - bot)), band = (W - L - R) / labels.length, x = i => L + band * i;
  const cols = series.filter(s => !s.line), w = Math.max(2, Math.min(24, (band - 8 - 2 * (cols.length - 1)) / Math.max(1, cols.length))), full = cols.length * w + 2 * (cols.length - 1);
  const every = Math.max(1, Math.ceil(labels.length * (labels.some(l => l.length > 3) ? 50 : 32) / (W - L - R)));
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">
      ${ticks.map(v => `<line class="ch__grid${Math.abs(v) < step / 1e6 ? ' is-zero' : ''}" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="ch__tick" x="${L - 8}" y="${y(v) + 3.5}" text-anchor="end">${axis(v)}</text>`).join('')}
      <rect class="ch__band" x="0" y="${T}" width="${band}" height="${H - T - B}" hidden/>
      ${cols.map((s, si) => s.values.map((v, i) => v == null ? '' : `<path d="${cap(x(i) + (band - full) / 2 + si * (w + 2), y(0), y(v), w)}" fill="${s.color}"/>`).join('')).join('')}
      ${ref ? `<line class="ch__ref" x1="${L}" x2="${W - R}" y1="${y(ref.value)}" y2="${y(ref.value)}"/><text class="ch__reflabel" x="${W - R}" y="${y(ref.value) - 5}" text-anchor="end">${esc(ref.name)} ${axis(ref.value)}</text>` : ''}
      ${series.filter(s => s.line).map(s => { const p = s.values.map((v, i) => v == null ? null : [x(i) + band / 2, y(v)]).filter(Boolean), e = p[p.length - 1]; return `<polyline points="${p.map(q => q.join(',')).join(' ')}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>${e ? `<circle cx="${e[0]}" cy="${e[1]}" r="4.5" fill="${s.color}" stroke="#fff" stroke-width="2"/>` : ''}`; }).join('')}
      ${labels.map((l, i) => i % every ? '' : `<text class="ch__tick" x="${x(i) + band / 2}" y="${H - 7}" text-anchor="middle">${esc(l)}</text>`).join('')}
    </svg>`;
}

/** Ranked horizontal bars. rows: [{ name, value, sub, href, color }] */
export function hbars(rows, { fmt = money, color = C.gold, max = 0, empty = 'Nothing to show yet.' } = {}) {
  if (!rows.length) return `<p class="muted">${empty}</p>`;
  const top = max || Math.max(1, ...rows.map(r => Math.abs(r.value)));
  return `<ul class="hb">${rows.map(r => `<li title="${esc(`${r.name}: ${fmt(r.value)}${r.sub ? ' · ' + r.sub : ''}`)}">${r.href ? `<a href="${r.href}">` : '<div>'}<span class="hb__name">${esc(r.name)}${r.sub ? `<small>${esc(r.sub)}</small>` : ''}</span><span class="hb__track"><i style="width:${Math.max(0, Math.abs(r.value) / top * 100)}%;background:${r.color || color}"></i></span><b>${fmt(r.value)}</b>${r.href ? '</a>' : '</div>'}</li>`).join('')}</ul>`;
}
/** Tiny trend line for a tile. Decorative: the tile's number and change carry the meaning. */
export function spark(values, color = C.gold) {
  if (values.length < 2) return '';
  const hi = Math.max(...values), lo = Math.min(...values), s = hi - lo || 1, p = values.map((v, i) => [2 + i / (values.length - 1) * 80, 22 - (v - lo) / s * 18]), e = p[p.length - 1];
  return `<svg class="spark" viewBox="0 0 88 26" aria-hidden="true"><polyline points="${p.map(q => q.map(n => n.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${e[0]}" cy="${e[1]}" r="3" fill="${color}"/></svg>`;
}

/* One listener serves every chart: find the column under the pointer and show its values. */
const hide = f => { const t = f.querySelector('.ch__tip'), b = f.querySelector('.ch__band'); if (t) t.hidden = true; if (b) b.setAttribute('hidden', ''); };
document.addEventListener('pointermove', e => {
  const plot = e.target.closest && e.target.closest('.ch__plot');
  document.querySelectorAll('.ch.is-hover').forEach(f => { if (!plot || !f.contains(plot)) { f.classList.remove('is-hover'); hide(f); } });
  if (!plot) return;
  const fig = plot.closest('.ch'), o = drawn.get(fig.dataset.ch); if (!o) return;
  const W = fig._w || 720, d = { L: o._L, band: o._band }, names = o.long || o.labels, fmt = o.fmt || money, box = plot.getBoundingClientRect(), k = box.width / W;
  const i = Math.floor(((e.clientX - box.left) / k - d.L) / d.band);
  if (i < 0 || i >= names.length) return hide(fig);
  fig.classList.add('is-hover');
  const tip = plot.querySelector('.ch__tip'), band = plot.querySelector('.ch__band');
  band.removeAttribute('hidden'); band.setAttribute('x', d.L + d.band * i);
  tip.innerHTML = `<strong>${esc(names[i])}</strong>${o.series.map(s => `<span><i style="--c:${s.color}"></i>${esc(s.name)}<b>${s.values[i] == null ? '—' : esc(fmt(s.values[i]))}</b></span>`).join('')}${o.ref ? `<small>${esc(o.ref.name)} ${esc(fmt(o.ref.value))}</small>` : ''}`;
  tip.hidden = false;
  const mid = (d.L + d.band * (i + .5)) * k, tw = tip.offsetWidth;
  tip.style.left = `${Math.max(0, Math.min(box.width - tw, mid - tw / 2))}px`;
}, { passive: true });
