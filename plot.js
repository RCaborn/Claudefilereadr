/* Max27 drawing: the year dial, the six-stat hexagon and the charts.
   Colours come from the s-<stat> classes in styles.css, so day, night and the blue field each get their own set. */
'use strict';
(() => {
const M = window.Max, { STATS, YEAR, Y1, Y2, S, all, esc, plural, p2, up, today, add, addMonth, diff, monday, fmt, nice, lower, gbp, late, recLog, recVal } = M;
const at = (r, a) => [r * Math.cos(a * Math.PI / 180), r * Math.sin(a * Math.PI / 180)], n1 = v => +v.toFixed(1);
const P = (r, a) => at(r, a).map(n1).join(' ');
const arc = (r, a0, a1) => `A${n1(r)} ${n1(r)} 0 ${Math.abs(a1 - a0) > 180 ? 1 : 0} ${a1 > a0 ? 1 : 0} ${P(r, a1)}`;
const band = (r0, r1, a0, a1) => `M${P(r1, a0)}${arc(r1, a0, a1)}L${P(r0, a1)}${arc(r0, a1, a0)}Z`;
const hexa = (x, y, r) => 'M' + [0, 1, 2, 3, 4, 5].map(i => at(r, -90 + 60 * i)).map(([a, b]) => `${n1(x + a)} ${n1(y + b)}`).join('L') + 'Z';
const month = (m, o = { month: 'short' }) => fmt(m.slice(0, 7) + '-01', o);

/* six wedges: pale for the whole stat, solid for what is filled, dashed for an on-track year */
function wedges(sc, r) {
  const w = (q, i) => `M0 0L${P(q, -90 + 60 * i)}L${P(q, -30 + 60 * i)}Z`, pace = M.yearPace() * r;
  return STATS.map(([k], i) => `<path class="bg s-${k}" d="${w(r, i)}"/>`).join('') + `<g class="fill">${STATS.map(([k], i) => `<path class="s-${k}" d="${w(r * M.pct(sc[k]) / 100, i)}"/>`).join('')}</g>`
    + (pace > 3 ? `<path class="pace" d="${hexa(0, 0, pace)}"/>` : '');
}
const statLine = sc => STATS.map(([k, n]) => `${n} ${M.pct(sc[k])}`).join(', ');
const hexagon = sc => `<svg class="hex" viewBox="-205 -138 410 276" role="img" aria-label="Your six stats out of 100. ${statLine(sc)}">${wedges(sc, 118)}${STATS.map(([k, n], i) => {
  const x = [80, 114, 80, -80, -114, -80][i], y = [-108, -6, 104, 104, -6, -108][i], an = i < 3 ? 'start' : 'end';
  return `<text class="n" x="${x}" y="${y}" text-anchor="${an}">${M.pct(sc[k])}</text><text x="${x}" y="${y + 18}" text-anchor="${an}">${n}</text>` }).join('')}</svg>`;

/* ---------- the year dial ----------
   Clockwise from twelve. One ring per project, an arc per task: hollow is planned, solid is done.
   A dotted ring means nothing is planned from there on. k scales the lettering when the dial is drawn small. */
function dial(sc, { k = 1, names = true, move = '' } = {}) {
  const T = today(), a = monday(T < Y1 ? T : Y1), n = diff(a, Y2) + 1, sweep = names ? 300 : 346;
  const ang = d => -90 + Math.max(0, Math.min(n, diff(a, d))) * sweep / n, end = -90 + sweep, now = ang(T) + sweep / n / 2;
  const own = t => S.projects[t.project] ? t.project : '', live = all('tasks').filter(t => t.due && t.status !== 'ideas' && t.due >= a && (t.start || t.due) <= Y2);
  const rings = [...all('projects').sort((x, y) => (x.order || 0) - (y.order || 0)), { id: '', title: 'No project' }]
    .map(p => ({ p, ts: live.filter(t => own(t) === p.id).sort((x, y) => (x.start || x.due) < (y.start || y.due) ? -1 : 1) })).filter(r => r.p.id || r.ts.length).slice(0, 7);
  const bw = Math.min(38, 116 / Math.max(1, rings.length)), pos = {}, arcs = [];
  const base = rings.map((r, i) => {
    const mid = 236 - bw * (i + .5), lanes = []; r.mid = mid;
    for (const t of r.ts) { const s = ang(t.start || t.due), e = Math.max(ang(add(t.due, 1)), s + 9 * k / mid * 57.3); let l = lanes.findIndex(x => x <= s); if (l < 0) l = lanes.length < 3 ? lanes.length : lanes.indexOf(Math.min(...lanes)); lanes[l] = e + .8; pos[t.id] = { t, s, e, l } }
    const m = Math.max(1, lanes.length), th = Math.min(12, (bw - 4) / m - 3), off = l => mid + ((m - 1) / 2 - l) * (th + 3);
    for (const t of r.ts) { const q = pos[t.id]; q.r = off(q.l); q.h = th / 2; arcs.push(q) }
    const last = M.planEnd(r.p.id), stop = r.p.id && last && last > a ? ang(add(last, 1)) : r.ts.length ? Math.max(...r.ts.map(t => pos[t.id].e)) : -90;
    return (stop > -90 ? `<path class="ring" d="M${P(mid, -90)}${arc(mid, -90, stop)}"/>` : '') + (stop < end - 1 ? `<path class="ring blank" d="M${P(mid, stop)}${arc(mid, stop, end)}"/>` : '');
  }).join('');
  const label = names ? rings.map(r => `<text class="name" x="-12" y="${n1(-r.mid + 4.5 * k)}" text-anchor="end">${esc(M.cutText(r.p.title, 27))}</text>`).join('') : '';
  const say = t => `${t.title}. ${t.start && t.start !== t.due ? `${fmt(t.start)} to ${fmt(t.due)}` : fmt(t.due)}${late(t) ? ', late' : t.status === 'done' ? ', done' : t.status === 'waiting' ? ', waiting' : ''}`;
  const first = arcs.some(q => q.t.id === move) ? move : arcs[0]?.t.id;
  const marks = arcs.sort((x, y) => x.s - y.s || x.e - y.e).map(({ t, s, e, r, h }) => { const pad = Math.max(0, (16 * k / r * 57.3 - (e - s)) / 2);
    return `<g class="arc s-${t.stat || 'growth'} is-${t.status}${late(t) ? ' late' : ''}${t.id === move ? ' aim' : ''}" data-task="${t.id}" data-act="edit:tasks:${t.id}" role="button" tabindex="${t.id === first ? 0 : -1}" aria-label="${esc(say(t))}" data-tip="${esc(say(t))}"><path class="hit" d="${band(r - Math.max(h, bw / 2 - 1), r + Math.max(h, bw / 2 - 1), s - pad, e + pad)}"/>${late(t) && now > e ? `<path class="tail" d="M${P(r, e)}${arc(r, e, now)}"/>` : ''}<path class="body" d="${band(r - h, r + h, s, e)}"/></g>` }).join('');
  const links = arcs.filter(({ t }) => pos[t.after]).map(q => { const p = pos[q.t.after]; if (p.r === q.r && q.s - p.e < 2) return ''; return `<path class="wire" data-wire="${p.t.id} ${q.t.id}" d="M${P(p.r, p.e)}Q${P((p.r + q.r) / 2, (p.e + q.s) / 2)} ${P(q.r, q.s)}"/>` }).join('');
  const ms = []; for (let m = a.slice(0, 7) + '-01'; m <= Y2; m = addMonth(m, 1)) ms.push(m);
  const ticks = Array.from({ length: Math.ceil(n / 7) }, (_, i) => { const x = ang(add(a, i * 7)); return `M${P(245, x)}L${P(249, x)}` }).join('') + ms.filter(m => m >= a).map(m => `M${P(241, ang(m))}L${P(256, ang(m))}`).join('');
  const months = ms.map(m => { const s = m < a ? a : m, e = addMonth(m, 1); return diff(s, e) < 14 ? '' : `<text x="${n1(at(275, (ang(s) + ang(e)) / 2)[0])}" y="${n1(at(275, (ang(s) + ang(e)) / 2)[1] + 4.5 * k)}" text-anchor="middle">${month(m)}</text>` }).join('');
  const by = {}; for (const g of all('goals')) if (g.deadline >= a && g.deadline <= Y2) (by[g.deadline] ||= []).push(g);
  const goals = Object.entries(by).map(([d, l]) => { const [x, y] = at(251, ang(d)), one = l.length === 1, tip = `${one ? 'Goal' : plural(l.length, 'goal')} for ${fmt(d)}: ${l.map(g => g.title + (g.doneAt ? ' (hit)' : '')).join(', ')}`;
    return `<g class="goalmark ${one ? 's-' + l[0].stat : ''} ${l.every(g => g.doneAt) ? 'hit' : ''}" data-act="${one ? `edit:goals:${l[0].id}` : 'go:goals'}" role="button" tabindex="-1" aria-label="${esc(tip)}" data-tip="${esc(tip)}"><circle class="hitc" cx="${n1(x)}" cy="${n1(y)}" r="${n1(16 * k)}"/><path d="${hexa(x, y, (one ? 7 : 10.5) * k)}"/>${one ? '' : `<text x="${n1(x)}" y="${n1(y + 4.6 * k)}" text-anchor="middle">${l.length}</text>`}</g>` }).join('');
  const xp = {}; for (const e of M.xpEvents()) xp[e.d] = (xp[e.d] || 0) + e.n;
  const hi = Math.max(60, ...Object.values(xp)), days = Object.entries(xp).filter(([d]) => d >= a && d <= T).map(([d, v]) => `M${P(97, ang(d) + sweep / n / 2)}L${P(99 + 13 * v / hi, ang(d) + sweep / n / 2)}`).join('');
  const sum = `Your year as a dial, clockwise from ${fmt(a)}. ${plural(live.length, 'dated task')} across ${plural(rings.length, 'project')}. Arrow keys move between tasks, Enter opens one.`;
  return `<svg class="dial" viewBox="-300 -300 600 600" role="group" aria-label="${esc(sum)}" data-rove style="--fs:${n1(13.2 * k)}px">${LENS}<path class="datum" d="M0 -92V-262"/><circle class="xpr" r="96"/><path class="xp" d="${days}"/><path class="ticks" d="${ticks}"/>${base}${label}${months}<g class="wires">${links}</g>${marks}${goals}
  <g class="hand"><path d="M${P(82, now)}L${P(252, now)}"/><path class="tip" d="M${P(249, now)}L${P(262, now - 2.4)}L${P(262, now + 2.4)}Z"/></g><a href="#stats" aria-label="All stats. ${statLine(sc)}" class="core">${wedges(sc, 76)}</a></svg>`;
}

/* ---------- the dial is a lens lying on the drawing ----------
   The page's own grid is redrawn bent, as it would look through a dome of glass: a point r from the middle shows the
   paper at r(1 - a(1 - r2/R2)), so lines swell in the centre, crowd at the edge and meet the flat grid outside. */
const R = 239, LENS = `<defs><radialGradient id="lens-shade"><stop offset=".8" stop-color="#040a5c" stop-opacity=".62"/><stop offset="1" stop-color="#040a5c" stop-opacity="0"/></radialGradient>
  <radialGradient id="lens-bulge"><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset=".86" stop-color="#fff" stop-opacity=".07"/><stop offset=".97" stop-color="#fff" stop-opacity=".2"/><stop offset="1" stop-color="#fff" stop-opacity=".34"/></radialGradient>
  <linearGradient id="lens-rim" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff"/><stop offset=".42" stop-color="#fff" stop-opacity=".34"/><stop offset=".62" stop-color="#fff" stop-opacity=".2"/><stop offset="1" stop-color="#fff" stop-opacity=".85"/></linearGradient>
  <linearGradient id="lens-shine" gradientUnits="userSpaceOnUse" x1="-216" y1="79" x2="-129" y2="-191"><stop stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".72"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
  <g class="lens" aria-hidden="true"><circle class="shade" cx="7" cy="13" r="272"/><circle class="pane0" r="${R}"/><path class="bent"/><path class="bent big"/><circle class="bulge" r="${R}"/><g class="shine"><path d="M${P(R - 9, 160)}${arc(R - 9, 160, 236)}"/></g><circle class="rim2" r="${R - 4}"/><circle class="rim" r="${R}"/></g>`;
function lens() {
  const g = document.querySelector('.dial .lens'), f = g?.closest('.field')?.getBoundingClientRect(), b = g?.ownerSVGElement.getBoundingClientRect(), u = b?.width / 600; if (!u) return;
  const cx = b.left + b.width / 2 - f.left, cy = b.top + b.height / 2 - f.top, a = .34, at = q => { let r = q / (1 - a); for (let i = 0; i < 7; i++) r -= (r * (1 - a * (1 - r * r / R / R)) - q) / (1 - a + 3 * a * r * r / R / R); return r };
  const line = (c, turn) => { const h = Math.sqrt(R * R - c * c); return 'M' + Array.from({ length: 25 }, (_, i) => { const t = -h * Math.cos(Math.PI * i / 24), q = Math.hypot(c, t), k = q < .5 ? 1 / (1 - a) : at(q) / q; return turn ? `${n1(t * k)} ${n1(c * k)}` : `${n1(c * k)} ${n1(t * k)}` }).join('L') };
  const grid = (step, skip) => { let d = ''; for (const [o, turn] of [[cx, 0], [cy, 1]]) for (let i = Math.ceil((o - R * u) / step); i * step < o + R * u; i++) { const c = (i * step - .5 - o) / u; if (Math.abs(c) < R - 1 && !(skip && i % skip === 0)) d += line(c, turn) } return d };
  const [thin, big] = g.querySelectorAll('.bent'); thin.setAttribute('d', grid(24, 5)); big.setAttribute('d', grid(120));
}

/* ---------- charts drawn to the width they are given ---------- */
const nicest = raw => { const e = 10 ** Math.floor(Math.log10(raw / 4)); return [1, 2, 2.5, 5, 10].map(k => k * e).find(k => k * 4 >= raw) };
const empty = (el, msg) => { el.classList.add('blank'); el.setAttribute('viewBox', `0 0 ${el.clientWidth || 300} ${el.clientHeight || 60}`); el.innerHTML = `<text x="0" y="24">${esc(msg)}</text>` };
function frame(el, top, lo = 0) {
  const W = el.clientWidth || 300, H = el.clientHeight || 230, L = 58, B = 26, st = nicest(Math.max(top - lo, 40)), mn = lo < 0 ? -Math.ceil(-lo / st) * st : 0, mx = mn + st * Math.max(4, Math.ceil((top - mn) / st));
  const x = i => L + i * (W - L - 10) / 12, y = v => 12 + (H - B - 12) * (1 - (v - mn) / (mx - mn)); let g = '';
  for (let v = mn; v <= mx + .001; v += st) g += `<path class="grid${v === 0 ? ' zero' : ''}" d="M${L} ${n1(y(v))}H${W - 10}"/><text x="${L - 8}" y="${n1(y(v) + 4.5)}" text-anchor="end">${gbp(v)}</text>`;
  el.setAttribute('viewBox', `0 0 ${W} ${H}`); return { W, H, x, y, g };
}
const mkeys = Array.from({ length: 12 }, (_, i) => `${YEAR}-${p2(i + 1)}`), mnames = (x, H, W, at) => mkeys.map((m, i) => W > 520 || i % 3 === 0 || i === 11 ? `<text x="${n1(x(i + at))}" y="${H - 6}" text-anchor="middle">${month(m)}</text>` : '').join('');
const line = (pts, x, y, cls, tip) => `<path class="ln ${cls}" d="M${pts.map(([i, v]) => `${n1(x(i))} ${n1(y(v))}`).join('L')}"/>` + pts.map(([i, v]) => `<circle class="pt ${cls}" cx="${n1(x(i))}" cy="${n1(y(v))}" r="5" data-tip="${esc(tip(i, v))}"/>`).join('');
const CH = {
  savings(el) {
    const T = today(), g = all('goals').find(g => g.source === 'saved'), ms = all('money').filter(m => m.kind === 'saving' && M.inYear(m.date)), last = T < Y1 ? 0 : T > Y2 ? 12 : +T.slice(5, 7);
    let run = M.sum(ms.filter(m => m.date < Y1), m => m.amount); const pts = [[0, run]];
    for (let i = 1; i <= last; i++) { run += M.sum(ms.filter(m => m.date.startsWith(mkeys[i - 1])), m => m.amount); pts.push([i, run]) }
    const goal = g ? +g.target : 0, { W, H, x, y, g: grid } = frame(el, Math.max(goal, run, 100));
    el.innerHTML = grid + mnames(x, H, W, .5) + (goal ? `<path class="plan" d="M${x(0)} ${y(0)}L${x(12)} ${y(goal)}"/><text class="ink" x="${n1(x(12))}" y="${n1(y(goal * .3))}" text-anchor="end">Pace for ${gbp(goal)}</text>` : '') + line(pts, x, y, 's-money', (i, v) => `${i ? 'End of ' + month(mkeys[i - 1], { month: 'long' }) : 'Before January'}: ${gbp(v)} saved`);
  },
  income(el) {
    const v = mkeys.map(M.incomeOf), first = v.findIndex(Boolean), step = M.cfg().incomeStep; if (first < 0) return empty(el, 'No income logged in ' + YEAR + ' yet.');
    const aim = i => v[first] + step * (i - first), { W, H, x, y, g } = frame(el, Math.max(...v, step ? aim(11) : 0)), w = (x(1) - x(0)) * .62;
    el.innerHTML = g + mnames(x, H, W, .5) + v.map((n, i) => n ? `<path class="bar s-money" d="M${n1(x(i + .5) - w / 2)} ${n1(y(0))}V${n1(y(n))}h${n1(w)}V${n1(y(0))}Z" data-tip="${month(mkeys[i], { month: 'long' })}: ${gbp(n)} came in"/>` : '').join('') + (step ? `<path class="plan" d="M${mkeys.map((_, i) => i < first ? '' : `${n1(x(i))} ${n1(y(aim(i)))}H${n1(x(i + 1))}`).filter(Boolean).join('V').replace(/V[\d.]+ /g, 'V')}"/>` : '');
  },
  worth(el) {
    const T = today(), acc = all('accounts'), pts = mkeys.map((m, i) => [i + .5, m > T.slice(0, 7) && !acc.some(a => a.hist?.[m] !== undefined) ? null : worthAt(m)]).filter(p => p[1] !== null); if (!pts.length) return empty(el, 'Add a balance to start the line.');
    const v = pts.map(p => p[1]), { W, H, x, y, g } = frame(el, Math.max(...v, 100), Math.min(0, ...v)); el.innerHTML = g + mnames(x, H, W, .5) + line(pts, x, y, 's-money', (i, n) => `${month(mkeys[Math.floor(i)], { month: 'long' })}: ${gbp(n)}`);
  },
  record(el) {
    const r = S.records[el.dataset.id], l = recLog(r).slice(-24); if (!l.length) return; const W = el.clientWidth || 260, H = el.clientHeight || 90, v = l.map(x => x.v), lo = Math.min(...v), hi = Math.max(...v), x = i => l.length < 2 ? W / 2 : 8 + i * (W - 16) / (l.length - 1), y = n => hi === lo ? H / 2 : 10 + (H - 20) * (r.better === 'low' ? (n - lo) / (hi - lo) : 1 - (n - lo) / (hi - lo));
    el.setAttribute('viewBox', `0 0 ${W} ${H}`); el.innerHTML = `<path class="ln s-${r.stat || 'health'}" d="M${l.map((q, i) => `${n1(x(i))} ${n1(y(q.v))}`).join('L')}"/>` + l.map((q, i) => `<circle class="pt s-${r.stat || 'health'} ${q.isBest ? '' : 'off'}" cx="${n1(x(i))}" cy="${n1(y(q.v))}" r="5" data-tip="${esc(`${fmt(q.d)}: ${recVal(r, q.v)}${q.isBest ? ', a best' : ''}`)}"/>`).join('');
  }
};
/* balances carry forward until you update them */
const balAt = (a, m) => { const k = Object.keys(a.hist || {}).filter(x => x <= m).sort().pop(); return k ? +a.hist[k] : null };
const worthAt = m => { const v = all('accounts').map(a => [balAt(a, m), a.kind]).filter(x => x[0] !== null); return v.length ? v.reduce((t, [n, k]) => t + (k === 'owe' ? -n : n), 0) : null };
const draw = () => { lens(); document.querySelectorAll('[data-chart]').forEach(el => CH[el.dataset.chart]?.(el)) };

/* 28 days of one number as thin bars */
function spark(k, max, stat, title, unit = '') {
  const T = today(), ds = Array.from({ length: 28 }, (_, i) => add(T, i - 27)), v = ds.map(d => +M.dayOf(d)[k] || 0), got = v.filter(Boolean), top = Math.max(max, ...v);
  return `<section class="sparkbox s-${stat}"><h3>${title}</h3><p class="soft">${got.length ? `Average ${(got.reduce((a, b) => a + b) / got.length).toLocaleString('en-GB', { maximumFractionDigits: 1 })}${unit}, last 28 days` : 'Nothing logged in the last 28 days'}</p>${!got.length ? '' : `<div class="spark">${v.map((n, i) => `<i class="${n ? '' : 'z'}" ${n ? `style="height:${n1(Math.min(100, n / top * 100))}%"` : ''} data-tip="${fmt(ds[i])}: ${n ? n.toLocaleString('en-GB') + unit : 'not logged'}"></i>`).join('')}</div>`}</section>`;
}
/* every day of the year, darker for more XP */
function heat() {
  const by = {}; for (const e of M.xpEvents()) by[e.d] = (by[e.d] || 0) + e.n; const s = monday(Y1), hi = Math.max(60, ...Object.values(by)), T = today();
  return `<div tabindex="0" role="region" aria-label="Your year, scrolls sideways on a small screen" class="scroll"><div class="heat" role="img" aria-label="XP for each day of ${YEAR}">${Array.from({ length: 53 * 7 }, (_, i) => { const d = add(s, i), n = by[d] || 0; return `<i class="${d < Y1 || d > Y2 ? 'x' : n ? 'h' + Math.min(4, Math.ceil(n / hi * 4)) : ''}${d === T ? ' t' : ''}" ${d >= Y1 && d <= Y2 ? `data-tip="${fmt(d)}: ${n} XP"` : ''}></i>` }).join('')}</div></div>`;
}

Object.assign(M, { dial, hexagon, spark, heat, draw, worthAt, balAt, monthName: month });
})();
