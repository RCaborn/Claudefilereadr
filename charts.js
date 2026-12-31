/* Max27 charts. Colours come from the s-<pillar> and h-<colour> classes in styles.css, so day and night each get their own set. */
'use strict';
(() => {
const M = window.Max, { STATS, YEAR, Y1, Y2, S, all, esc, p2, today, add, diff, monday, fmt, gbp, one, recLog, recVal } = M;
const n1 = v => +v.toFixed(1), month = (m, o = { month: 'short' }) => fmt(m.slice(0, 7) + '-01', o);

/* ---------- drawn to the width they are given ---------- */
const nicest = raw => { const e = 10 ** Math.floor(Math.log10(raw / 4)); return [1, 2, 2.5, 5, 10].map(k => k * e).find(k => k * 4 >= raw) };
const empty = (el, msg) => { el.classList.add('blank'); el.setAttribute('viewBox', `0 0 ${el.clientWidth || 300} ${el.clientHeight || 60}`); el.innerHTML = `<text x="0" y="24">${esc(msg)}</text>` };
function frame(el, top, lo = 0) {
  const W = el.clientWidth || 300, H = el.clientHeight || 210, L = 52, B = 26, st = nicest(Math.max(top - lo, 40)), mn = lo < 0 ? -Math.ceil(-lo / st) * st : 0, mx = mn + st * Math.max(4, Math.ceil((top - mn) / st));
  const x = i => L + i * (W - L - 10) / 12, y = v => 12 + (H - B - 12) * (1 - (v - mn) / (mx - mn)); let g = '';
  for (let v = mn; v <= mx + .001; v += st) g += `<path class="grid${v === 0 ? ' zero' : ''}" d="M${L} ${n1(y(v))}H${W - 10}"/><text x="${L - 8}" y="${n1(y(v) + 4.5)}" text-anchor="end">${gbp(v)}</text>`;
  el.setAttribute('viewBox', `0 0 ${W} ${H}`); return { W, H, x, y, g };
}
const mkeys = Array.from({ length: 12 }, (_, i) => `${YEAR}-${p2(i + 1)}`), mnames = (x, H, W, at) => mkeys.map((m, i) => W > 520 || i % 3 === 0 || i === 11 ? `<text x="${n1(x(i + at))}" y="${H - 6}" text-anchor="middle">${month(m)}</text>` : '').join('');
const line = (pts, x, y, cls, tip) => `<path class="ln ${cls}" d="M${pts.map(([i, v]) => `${n1(x(i))} ${n1(y(v))}`).join('L')}"/>` + pts.map(([i, v]) => `<circle class="pt ${cls}" cx="${n1(x(i))}" cy="${n1(y(v))}" r="4.5" data-tip="${esc(tip(i, v))}"/>`).join('');
/* what the savings goals add up to, wherever the money is counted from */
const saveAim = () => { const g = all('goals').find(g => g.source === 'saved') || all('goals').find(g => g.parts?.length && g.stat === 'wealth'); return g ? M.goalNow(g).target : 0 };
const CH = {
  savings(el) {
    const T = today(), ms = all('money').filter(m => m.kind === 'saving' && M.inYear(m.date)), last = T < Y1 ? 0 : T > Y2 ? 12 : +T.slice(5, 7);
    let run = M.sum(ms.filter(m => m.date < Y1), m => m.amount); const pts = [[0, run]];
    for (let i = 1; i <= last; i++) { run += M.sum(ms.filter(m => m.date.startsWith(mkeys[i - 1])), m => m.amount); pts.push([i, run]) }
    const goal = saveAim(), { W, H, x, y, g: grid } = frame(el, Math.max(goal, run, 100));
    el.innerHTML = grid + mnames(x, H, W, .5) + (goal ? `<path class="plan" d="M${x(0)} ${y(0)}L${x(12)} ${y(goal)}"/><text class="ink" x="${n1(x(12))}" y="${n1(y(goal * .3))}" text-anchor="end">Pace for ${gbp(goal)}</text>` : '') + line(pts, x, y, 's-wealth', (i, v) => `${i ? 'End of ' + month(mkeys[i - 1], { month: 'long' }) : 'Before January'}: ${gbp(v)} saved`);
  },
  income(el) {
    const v = mkeys.map(M.incomeOf), first = v.findIndex(Boolean), step = M.cfg().incomeStep; if (first < 0) return empty(el, 'No income logged in ' + YEAR + ' yet.');
    const aim = i => v[first] + step * (i - first), { W, H, x, y, g } = frame(el, Math.max(...v, step ? aim(11) : 0)), w = Math.min(24, (x(1) - x(0)) * .62), r = Math.min(4, w / 2);
    el.innerHTML = g + mnames(x, H, W, .5) + v.map((n, i) => { const a = n1(x(i + .5) - w / 2), b = n1(y(n)); return n ? `<path class="bar s-wealth" d="M${a} ${n1(y(0))}V${n1(b + r)}q0 ${-r} ${r} ${-r}h${n1(w - 2 * r)}q${r} 0 ${r} ${r}V${n1(y(0))}Z" data-tip="${month(mkeys[i], { month: 'long' })}: ${gbp(n)} came in"/>` : '' }).join('') + (step ? `<path class="plan" d="M${mkeys.map((_, i) => i < first ? '' : `${n1(x(i))} ${n1(y(aim(i)))}H${n1(x(i + 1))}`).filter(Boolean).join('V').replace(/V[\d.]+ /g, 'V')}"/>` : '');
  },
  worth(el) {
    const T = today(), acc = all('accounts'), pts = mkeys.map((m, i) => [i + .5, m > T.slice(0, 7) && !acc.some(a => a.hist?.[m] !== undefined) ? null : worthAt(m)]).filter(p => p[1] !== null); if (!pts.length) return empty(el, 'The line starts in January.');
    const v = pts.map(p => p[1]), { W, H, x, y, g } = frame(el, Math.max(...v, 100), Math.min(0, ...v)); el.innerHTML = g + mnames(x, H, W, .5) + line(pts, x, y, 's-wealth', (i, n) => `${month(mkeys[Math.floor(i)], { month: 'long' })}: ${gbp(n)}`);
  },
  record(el) {
    const r = S.records[el.dataset.id], l = r ? recLog(r).slice(-24) : []; if (!l.length) return; const W = el.clientWidth || 260, H = el.clientHeight || 90, v = l.map(x => x.v), lo = Math.min(...v), hi = Math.max(...v), x = i => l.length < 2 ? W / 2 : 8 + i * (W - 16) / (l.length - 1), y = n => hi === lo ? H / 2 : 10 + (H - 20) * (r.better === 'low' ? (n - lo) / (hi - lo) : 1 - (n - lo) / (hi - lo)), s = 's-' + (r.stat || 'health');
    el.setAttribute('viewBox', `0 0 ${W} ${H}`); el.innerHTML = `<path class="ln ${s}" d="M${l.map((q, i) => `${n1(x(i))} ${n1(y(q.v))}`).join('L')}"/>` + l.map((q, i) => `<circle class="pt ${s} ${q.isBest ? '' : 'off'}" cx="${n1(x(i))}" cy="${n1(y(q.v))}" r="4.5" data-tip="${esc(`${fmt(q.d)}: ${recVal(r, q.v)}${q.isBest ? ', a best' : ''}`)}"/>`).join('');
  }
};
/* balances carry forward until you update them */
const balAt = (a, m) => { const k = Object.keys(a.hist || {}).filter(x => x <= m).sort().pop(); return k ? +a.hist[k] : null };
const worthAt = m => { const v = all('accounts').map(a => [balAt(a, m), a.kind]).filter(x => x[0] !== null); return v.length ? v.reduce((t, [n, k]) => t + (k === 'owe' ? -n : n), 0) : null };
const draw = (root = document) => root.querySelectorAll('[data-chart]').forEach(el => CH[el.dataset.chart]?.(el));

/* 28 days of one number as thin bars */
function spark(k, max, stat, title, unit = '') {
  const T = today(), ds = Array.from({ length: 28 }, (_, i) => add(T, i - 27)), v = ds.map(d => +M.dayOf(d)[k] || 0), got = v.filter(Boolean), top = Math.max(max, ...v);
  return `<section class="sparkbox s-${stat}"><h3>${title}</h3><p>${got.length ? `Average ${(got.reduce((a, b) => a + b) / got.length).toLocaleString('en-GB', { maximumFractionDigits: top > 200 ? 0 : 1 })}${unit}, last 28 days` : 'Nothing logged in the last 28 days'}</p>${!got.length ? '' : `<div class="spark">${v.map((n, i) => `<i class="${n ? '' : 'z'}" ${n ? `style="height:${n1(Math.min(100, n / top * 100))}%"` : ''} data-tip="${fmt(ds[i])}: ${n ? n.toLocaleString('en-GB') + unit : 'not logged'}"></i>`).join('')}</div>`}</section>`;
}
/* hours a week over some weeks, for one project or goal */
function weeks(f, n = 8, end = today()) {
  const m = monday(end), l = Array.from({ length: n }, (_, i) => add(m, (i - n + 1) * 7)).map(w => [w, M.sum(M.between(w, add(w, 6)).filter(f), e => e.m) / 60]), top = Math.max(1, ...l.map(x => x[1]));
  return `<div class="wks" role="img" aria-label="Hours a week: ${l.map(([w, h]) => `${fmt(w)}, ${one(h)}`).join('; ')}">${l.map(([w, h]) => `<i class="${h ? '' : 'z'}" style="height:${h ? n1(Math.max(8, h / top * 100)) + '%' : '3px'}" data-tip="Week of ${fmt(w)}: ${one(h)} h"></i>`).join('')}</div>`;
}
/* seven days as stacked blocks by pillar. The empty outline is time still planned */
function stack(mon, f = () => true, tall = 118) {
  const T = today(), ds = Array.from({ length: 7 }, (_, i) => add(mon, i)), got = ds.map(d => M.hoursIn(M.logOf(d).filter(f), e => e.s)), plan = ds.map(d => d < T ? 0 : M.sum(M.W.items(d).filter(x => !x.cal && !x.done && f({ s: x.stat, p: x.p })), x => x.e - x.s) / 60), sums = got.map((g, i) => M.sum(Object.values(g), x => x) + plan[i]), top = Math.max(4, ...sums), px = h => Math.max(4, h / top * tall);
  return `<div class="stack">${ds.map((d, i) => { const g = got[i], names = STATS.filter(([k]) => g[k]), n = M.sum(names, ([k]) => g[k]); return `<div class="${d === T ? 'is-now' : ''}" data-tip="${fmt(d, { weekday: 'long' })}: ${names.length ? names.map(([k, l]) => `${l} ${one(g[k])} h`).join(', ') : 'nothing logged'}${plan[i] ? `. ${one(plan[i])} h planned` : ''}"><span style="height:${tall + 18}px">${n + plan[i] ? `<small>${one(n + plan[i])}</small>` : ''}${plan[i] ? `<i class="to" style="height:${n1(px(plan[i]))}px"></i>` : ''}${names.map(([k]) => `<i class="s-${k}" style="height:${n1(px(g[k]))}px"></i>`).join('')}</span><b>${fmt(d, { weekday: 'narrow' })}</b></div>` }).join('')}</div>`;
}
/* every day of the year, stronger for more hours */
function heat() {
  const by = M.hoursIn(M.between(Y1, Y2), e => e.d), s = monday(Y1), T = today(), step = h => h >= 6 ? 4 : h >= 4 ? 3 : h >= 2 ? 2 : 1;
  return `<div class="scroll" tabindex="0" role="region" aria-label="Your year, scrolls sideways on a small screen"><div class="heat" role="img" aria-label="Hours given on each day of ${YEAR}">${Array.from({ length: 53 * 7 }, (_, i) => { const d = add(s, i), n = by[d] || 0; return `<i class="${d < Y1 || d > Y2 ? 'x' : n ? 'h' + step(n) : ''}${d === T ? ' t' : ''}" ${d >= Y1 && d <= Y2 ? `data-tip="${fmt(d, { weekday: 'short', day: 'numeric', month: 'short' })}: ${n ? one(n) + ' h' : 'nothing logged'}"` : ''}></i>` }).join('')}</div></div>`;
}
/* one row for each name: what was given against what was wanted */
const rows = l => { const top = Math.max(1, ...l.map(x => Math.max(x.n, x.of || 0))); return `<div class="hbars">${l.map(x => `<div class="${x.cls}"><span>${esc(x.name)}</span><i><u style="width:${n1(x.n / top * 100)}%"></u>${x.of ? `<s style="left:${n1(x.of / top * 100)}%"></s>` : ''}</i><b class="num">${one(x.n)}${x.of ? ` of ${one(x.of)}` : ''} h</b></div>`).join('')}</div>` };

Object.assign(M, { CH, spark, weeks, stack, heat, rows, draw, worthAt, balAt, monthName: month });
})();
