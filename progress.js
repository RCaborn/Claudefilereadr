/* Max27 progress: one number over the year, against where it should be by now. Nothing is typed in for a chart, each one is
   drawn from what is already logged. A total climbs towards its target, a best result closes in on it, and a week or a
   month is a bar that reaches its aim or does not. */
'use strict';
(() => {
const M = window.Max, { YEAR, Y1, Y2, STATS, S, W, ui, all, cfg, esc, plural, sum, up, today, add, addMonth, diff, monday, fmt, nice, lower, gbp, one, how, goalPace, perOf, recLog, recBest, recVal, beats, inYear, ic, dot, btn, seg, dim, head, pane, none } = M;
const n1 = v => +v.toFixed(1), eom = d => add(addMonth(d.slice(0, 7) + '-01', 1), -1), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), byDay = (a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0;
/* 4 million, £16,000, 24 */
const big = (n, u) => u === '£' ? gbp(Math.round(n)) : n >= 1e6 ? `${+(n / 1e6).toFixed(2)} million` : (n < 10 && n % 1 ? +n.toFixed(1) : Math.round(n)).toLocaleString('en-GB'), full = (n, u) => u === '£' ? gbp(Math.round(n * 100) / 100) : (Math.round(n * 10) / 10).toLocaleString('en-GB');
/* a gap is only as exact as it is useful: 48,000 steps, not 48,217 */
const about = (n, u) => { const k = n >= 1e5 ? 1e4 : n >= 1e4 ? 1e3 : n >= 1e3 ? 100 : n >= 200 ? 10 : 1; return big(Math.floor(n / k) * k, u) };

/* ---------- what can be drawn ---------- */
/* a one-off is done or it is not, and a target under ten is quicker to read as a number */
const fits = g => { const k = how(g), src = g.source || ''; return ['record', 'parts', 'money'].includes(k) || k === 'auto' && !['debtfree', 'records'].includes(src) || k === 'count' && (+g.target >= 10 || !!perOf(g)) };
const statOf = k => k === 'hours' ? '' : k === 'applied' ? 'career' : k[0] === 'r' ? S.records[k.slice(2)]?.stat || 'health' : S.goals[k.slice(2)]?.stat || '';
/* every chart there is, pillar by pillar: g:<goal>, r:<record no goal uses>, applications sent, and hours by pillar */
const keys = () => {
  const gs = all('goals').filter(fits).sort(M.byOrder), used = new Set(gs.map(g => g.source)), rs = all('records').filter(r => (r.log || []).length && !used.has('record:' + r.id));
  return STATS.flatMap(([k]) => [...(k === 'career' && all('pipeline').some(p => p.track === 'job') ? ['applied'] : []), ...gs.filter(g => g.stat === k).map(g => 'g:' + g.id), ...rs.filter(r => (r.stat || 'health') === k).map(r => 'r:' + r.id)]).concat('hours');
};
/* the ones you swipe through on Today: your own choice, or at first those that count themselves. An empty choice takes the tile away */
const onToday = () => { const ks = keys(), c = cfg().charts; return (Array.isArray(c) ? c.filter(k => ks.includes(k)) : ks.filter(k => k === 'applied' || k === 'hours' || k[0] === 'g' && !['count', 'money'].includes(how(S.goals[k.slice(2)])))).slice(0, 16) };

/* what moved a goal, and when */
function moved(g) {
  const src = g.source || 'manual', s = g.from || Y1, one = d => ({ d, n: 1 }), T = today();
  if (g.parts?.length || src === 'manual') return g.log || []; if (src === 'saved' || src === 'revenue') return M.movedBy(g);
  if (src === 'free') { const o = [], off = new Set((g.slips || []).map(x => x.d)), end = g.doneAt && g.doneAt < T ? g.doneAt : T; if (g.from) for (let d = g.from; d <= end; d = add(d, 1)) o.push({ d, n: off.has(d) ? 0 : 1, slip: off.has(d) }); return o }
  if (src === 'steps') return all('days').filter(d => inYear(d.id) && d.id >= s).map(d => ({ d: d.id, n: +M.dayOf(d.id).steps || 0 })).filter(x => x.n);
  if (src === 'applied') return all('pipeline').filter(p => p.track === 'job' && inYear(p.appliedOn)).map(p => one(p.appliedOn));
  if (src === 'hours') return M.logs().filter(e => M.gives(e, g) && inYear(e.d)).map(e => ({ d: e.d, n: e.m / 60 }));
  if (src === 'focus') return all('days').filter(d => +d.focus).map(d => ({ d: d.id, n: d.focus / 60 }));
  if (src === 'tasks') return M.fedBy(g).filter(t => t.status === 'done' && t.doneAt).map(t => one(t.doneAt));
  return src.startsWith('habit:') ? all('days').filter(d => d.habits?.[src.slice(6)] && inYear(d.id)).map(d => one(d.id)) : [];
}

/* a total against a straight line to its target. Days are counted from the start, and a day is worth what it held by midnight */
function total(b, g) {
  const T = today(), p = goalPace(g), u = p.unit, end = g.doneAt && g.doneAt < T ? g.doneAt : T, l = moved(g).filter(x => x.d <= end).sort(byDay), pts = [], days = diff(b.s, b.by) + 1, fr = p.free;
  if (b.s <= T && !(fr && !g.from)) {
    let v = Math.max(0, p.now - sum(l, x => x.n)); pts.push({ d: add(b.s, -1), v }); for (const x of l) { v += x.n; const d = x.d < b.s ? add(b.s, -1) : x.d, q = pts.at(-1); if (q.d === d) q.v = v; else pts.push({ d, v, slip: x.slip }) }
    if (l.length) pts.at(-1).v = p.now; if (pts.at(-1).d < end) pts.push({ d: end, v: p.now });
  }
  const due = p.target * clamp(diff(b.s, T) / days, 0, 1), gap = p.now - due, slack = Math.max(1, due * .04), gone = diff(b.s, T), left = diff(T, b.by), rate = gone > 13 && left > 0 && !g.doneAt && !fr && p.now > 0 && p.now < p.target ? p.now / gone : 0, at = rate && Math.ceil((p.target - p.now) / rate);
  const state = fr ? !g.from ? 'Pick your first day' : !fr.on ? `Starts ${lower(nice(g.from))}` : !fr.slips ? 'No slips' : fr.run ? `${plural(fr.run, 'day')} since a slip` : 'A slip today' : g.doneAt ? `Done ${fmt(g.doneAt)}` : p.now >= p.target ? 'Target reached' : b.s > T ? `Starts ${lower(nice(b.s))}` : g.deadline && g.deadline < T ? 'Past its date' : gap >= slack ? `Ahead by ${about(gap, u)}` : gap > -slack ? 'On pace' : p.behind ? `Behind by ${about(-gap, u)}` : `${about(-gap, u)} to catch up`;
  return { ...b, kind: 'total', unit: u, target: p.target, late: p.behind, state, days, pts, daily: l.length > Math.max(2, gone * .5), pace: d => p.target * clamp((diff(b.s, d) + 1) / days, 0, 1), big: full(p.now, u), small: `of ${big(p.target, u)}${u && u !== '£' ? ' ' + u : ''}`,
    note: [g.doneAt || fr ? '' : p.need && !/^(Target|Deadline)/.test(p.need) ? p.need + '.' : '', rate && (at <= left ? `At this rate you get there on ${fmt(add(T, at))}.` : `At this rate it is ${big(p.now + rate * left, u)} by ${fmt(b.by)}.`)].filter(Boolean).join(' ') };
}
/* a best result. Better is always up, so a faster time climbs */
function result(b, r, target = 0, g = null) {
  const l = recLog(r), x = recBest(l), f = v => recVal(r, v), hit = x && target && !beats(r, target, x.v), last = l.at(-1);
  return { ...b, kind: 'best', low: r.better === 'low', f, target, pts: l, late: false, big: x ? f(x.v) : 'No result', small: target ? `${x ? '' : 'yet, '}target ${f(target)}` : '', state: g?.doneAt ? `Done ${fmt(g.doneAt)}` : hit ? 'Target reached' : x && target ? `${f(Math.abs(x.v - target))} to go` : '', note: last ? `Best on ${fmt(x.d)}.${last.d === x.d ? '' : ` Last result ${f(last.v)}, on ${fmt(last.d)}.`}` : 'Log a first result and the line starts.' };
}
/* every week or month of the year as one bar */
function bars(l, per) { const wk = per === 'week', by = {}, o = []; for (const x of l) { const k = wk ? monday(x.d) : x.d.slice(0, 7) + '-01'; by[k] = (by[k] || 0) + x.n } for (let a = wk ? monday(Y1) : Y1; a <= Y2; a = wk ? add(a, 7) : addMonth(a, 1)) o.push({ a, b: wk ? add(a, 6) : eom(a), v: Math.round((by[a] || 0) * 100) / 100 }); return o }
const barName = (x, per) => per === 'week' ? `Week of ${fmt(x.a)}` : fmt(x.a, { month: 'long' });
function each(b, l, per, aim, u, g) {
  const T = today(), bs = bars(l, per), cur = bs.find(x => x.a <= T && x.b >= T), now = cur?.v || 0, past = bs.filter(x => x.b < T), hits = bs.filter(x => x.v >= aim), top = bs.reduce((a, x) => x.v > a.v ? x : a, { v: 0 });
  const state = g?.doneAt ? `Done ${fmt(g.doneAt)}` : g ? hits.length ? `Reached in ${barName(hits[0], per).replace(/^Week/, 'the week')}` : b.s > T ? `Starts ${lower(nice(b.s))}` : top.v ? `Best ${big(top.v, u)}` : '' : now >= aim ? 'Aim reached' : `${big(aim - now, u)} to go`;
  return { ...b, kind: 'each', per, aim, unit: u, bars: bs, state, late: false, big: full(now, u), small: `of ${big(aim, u)}${u && u !== '£' ? ' ' + u : ''} this ${per}`, note: g ? hits.length ? `Reached in ${hits.length === 1 ? 'one ' + per : plural(hits.length, per)}.` : top.v ? `Best ${per} so far: ${full(top.v, u)}, ${barName(top, per).replace(/^Week/, 'the week')}.` : `One good ${per} is all it takes.` : [past.length && `Reached in ${past.filter(x => x.v >= aim).length} of ${plural(past.length, 'full week')}.`, `${sum(l, x => x.n)} sent in ${YEAR}.`].filter(Boolean).join(' ') };
}
function hours() {
  const T = today(), m = monday(T), by = {}, c = cfg(); for (const e of M.logs()) if (e.d >= monday(Y1) && e.d <= Y2) { const k = monday(e.d), o = by[k] ||= {}; o[e.s] = (o[e.s] || 0) + e.m / 60 } const n = sum(Object.values(by[m] || {}), x => x), ws = Object.keys(by).filter(k => k < m), avg = ws.length ? sum(ws, k => sum(Object.values(by[k]), x => x)) / Math.max(1, diff(monday(Y1), m) / 7) : 0;
  return { key: 'hours', stat: 'none', name: 'Hours by pillar', act: 'chart:hours', kind: 'rows', s: Y1, by: Y2, rows: STATS.map(([k, name]) => ({ k, name, aim: W.aimOf(k), v: w => by[w]?.[k] || 0 })), big: one(n), small: `of ${c.weekHours} h this week`, state: avg ? `${one(avg)} h in a usual week` : '', late: false, note: 'A full bar is a week that reached its aim.' };
}
/* a record with a chart of its own on a pillar's page needs no small one beside it */
const charted = (r, stat) => keys().some(k => statOf(k) === stat && (k === 'r:' + r.id || k[0] === 'g' && S.goals[k.slice(2)].source === 'record:' + r.id));
const made = M.once(() => ({}));
/* one chart, ready to draw. Worked out once until something changes or the day turns */
function metric(key) {
  const box = made(), id = today() + key; if (id in box) return box[id]; let m = null; const g = key[0] === 'g' && S.goals[key.slice(2)], r0 = key[0] === 'r' && S.records[key.slice(2)];
  if (key === 'hours') m = hours(); else if (key === 'applied') m = each({ key, stat: 'career', name: 'Applications sent', act: 'chart:applied', s: Y1, by: Y2 }, all('pipeline').filter(p => p.track === 'job' && inYear(p.appliedOn)).map(p => ({ d: p.appliedOn, n: 1 })), 'week', cfg().applyTarget, '');
  else if (r0) m = result({ key, stat: r0.stat || 'health', name: r0.title, act: 'chart:' + key, s: Y1, by: Y2 }, r0);
  else if (g && fits(g)) { const b = { key, stat: g.stat, name: g.title, act: 'goal:' + g.id, s: g.from || Y1, by: g.deadline || Y2 }, p = goalPace(g); if (b.by < b.s) b.by = b.s; m = how(g) === 'record' ? result(b, S.records[g.source.slice(7)] || { log: [] }, +g.target || 0, g) : p.per ? each(b, M.movedBy(g), p.per, p.target, p.unit, g) : total(b, g) }
  return box[id] = m;
}

/* ---------- drawing ---------- */
const txt = (x, y, s, a = 'middle', c = '') => `<text x="${n1(x)}" y="${n1(y)}" text-anchor="${a}" class="${c}">${esc(s)}</text>`;
/* what stands under the line: the weeks of one month, or the months */
function under(a, z, x, w, y) {
  const n = diff(a, z) + 1, o = []; if (n <= 46) { for (let i = 0; i < n - 3; i += 7) if (i !== 7 || x(7) - x(0) > 46) o.push(txt(x(i), y, i ? fmt(add(a, i), { day: 'numeric' }) : fmt(a), i ? 'middle' : 'start')); return o.join('') }
  const wide = w / (n / 30.4) >= 34; for (let m = a.slice(0, 7) + '-01'; m <= z; m = addMonth(m, 1)) { const i = Math.max(0, diff(a, m)), j = Math.min(n, diff(a, addMonth(m, 1))); if (j - i > 14) o.push(txt(x((i + j) / 2), y, fmt(m, { month: wide ? 'short' : 'narrow' }))) } return o.join('');
}
const steps4 = (lo, hi, whole) => { const e = 10 ** Math.floor(Math.log10((hi - lo) / 4)), k = [1, 2, 2.5, 5, 10].map(x => x * e).find(x => x * 4 >= hi - lo - 1e-9); return whole ? Math.max(1, Math.ceil(k)) : k }, short = (v, u) => (u === '£' ? '£' : '') + (v >= 1e6 ? +(v / 1e6).toFixed(1) + 'm' : v >= 1e4 ? +(v / 1e3).toFixed(1) + 'k' : v.toLocaleString('en-GB'));
/* a label at the right end of a line stands just above it, or in the nearest place that no line runs through */
const along = l => l.flatMap(([x, y], i) => { if (!i) return [[x, y]]; const [a, b] = l[i - 1], n = Math.ceil(Math.max(Math.abs(x - a), Math.abs(y - b)) / 4) || 1; return Array.from({ length: n }, (_, k) => [a + (x - a) * (k + 1) / n, b + (y - b) * (k + 1) / n]) });
const clear = (at, s, w, lo, l) => { const a = w - s.length * 6.6 - 5, m = l.filter(p => p[0] > a); for (let k = 0; k < 16; k++) for (const b of [at - 8 - k * 5, at + 17 + k * 5]) if (b >= 11 && b <= lo && !m.some(p => p[1] > b - 13 && p[1] < b + 6)) return b; return Math.max(11, at - 8) };
const CLOCK = [5, 10, 15, 30, 60, 120, 300, 600, 1800, 3600];
/* el draws at the size it is given. With data-full it also has a scale up the side */
function draw(el) {
  const m = metric(el.dataset.key), w = el.clientWidth || 340, h = el.clientHeight || 130, wide = 'full' in el.dataset, year = (el.dataset.span || ui.span) === 'year', T = today(); el.near = null; if (!m) { el.innerHTML = ''; return } el.setAttribute('viewBox', `0 0 ${w} ${h}`);
  if (m.kind === 'rows') return rows(el, m, w, h, year); if (m.kind === 'each') return columns(el, m, w, h, year, wide);
  const first = m.kind === 'best' && m.pts[0]?.d < Y1 ? add(Y1, -Math.min(42, diff(m.pts[0].d, Y1))) : m.s, a = year && first > Y1 ? Y1 : first; let z = year ? m.by > Y2 ? m.by : Y2 : eom(T > a ? T : a); if (!year && diff(a, z) < 20) z = eom(add(z, 1));
  const n = diff(a, z) + 1, L = wide ? 46 : 0, B = 21, x = i => L + clamp(i, 0, n) / n * (w - L), at = d => diff(a, d) + 1, day = px => clamp(Math.round((px - L) / (w - L) * n), 0, n); let g = '', y, out;
  if (m.kind === 'best') {
    const l = m.pts.filter(p => p.d >= a), was = m.pts.filter(p => p.d < a && p.isBest).at(-1), v = [...l.map(p => p.v), was?.v, m.target].filter(Boolean); let lo = Math.min(...v), hi = Math.max(...v); const pad = (hi - lo || hi || 10) * .16; lo = Math.max(0, lo - pad); hi += pad; y = q => 16 + (h - B - 16) * (m.low ? (q - lo) / (hi - lo) : 1 - (q - lo) / (hi - lo));
    if (wide && v.length) { const st = m.low || /:/.test(m.f(hi)) ? CLOCK.find(s => s * 5 >= hi - lo) || 3600 : steps4(lo, hi, 1); for (let q = Math.ceil(lo / st) * st; q <= hi; q += st) g += `<path class="grid" d="M${L} ${n1(y(q))}H${w}"/>` + txt(L - 8, y(q) + 4.5, m.f(q).replace(/ .*/, ''), 'end') }
    const ps = [...(was ? [{ ...was, i: 0 }] : []), ...l.map(p => ({ ...p, i: at(p.d) }))], ty = m.target && y(m.target), goal = 'Target ' + m.f(m.target);
    out = g + `<path class="grid zero" d="M${L} ${h - B}H${w}"/>` + (m.target ? `<path class="plan" d="M${L} ${n1(ty)}H${w}"/>` + txt(w, clear(ty, goal, w, h - B - 5, along(ps.map(p => [x(p.i), y(p.v)]))), goal, 'end', 'ink') : '') + (m.pts.length || wide ? '' : txt(L, (h - B + (ty || 40)) / 2 + 5, 'The line starts with your first result.', 'start')) + (ps.length > 1 ? `<path class="ln" pathLength="1" d="M${ps.map(p => `${n1(x(p.i))} ${n1(y(p.v))}`).join('L')}"/>` : '') + l.map(p => `<circle class="pt ${p.isBest ? '' : 'off'}" cx="${n1(x(at(p.d)))}" cy="${n1(y(p.v))}" r="4.5"/>`).join('');
    if (l.length) el.near = px => { const p = l.reduce((q, r) => Math.abs(x(at(r.d)) - px) < Math.abs(x(at(q.d)) - px) ? r : q); return { x: x(at(p.d)), y: y(p.v), t: `${m.f(p.v)}${p.isBest ? ', a best' : ''}. ${fmt(p.d)}` } };
  } else {
    const p = m.pts, last = p.at(-1), u = m.unit, end = m.pace(z), now = last?.v || 0, whole = u !== '£' && m.target < 1000, top = Math.max(end, now, whole ? 2 : m.target / 400) * 1.04, H = 22; y = q => H + (h - B - H) * (1 - q / top);
    if (wide) { const st = steps4(0, top, whole); for (let q = 0; q <= top * 1.06; q += st) g += `<path class="grid ${q ? '' : 'zero'}" d="M${L} ${n1(y(q))}H${w}"/>` + txt(L - 8, y(q) + 4.5, short(q, u), 'end') } else g = `<path class="grid zero" d="M0 ${n1(y(0))}H${w}"/>`;
    const i0 = at(m.s) - 1, i1 = Math.min(n, at(m.by)), pl = `M${n1(x(i0))} ${n1(y(0))}L${n1(x(i1))} ${n1(y(m.pace(add(a, i1 - 1))))}${i1 < n ? `H${w}` : ''}`, val = d => { let v = 0; for (const q of p) if (q.d <= d) v = q.v; else break; return v };
    const xy = p.map(q => [x(at(q.d)), y(q.v)]), d = xy.length ? 'M' + xy.map(([a, b], i) => i && !m.daily ? `H${n1(a)}V${n1(b)}` : `${i ? 'L' : ''}${n1(a)} ${n1(b)}`).join('') : '';
    /* the end of the pace line says what it is worth */
    const says = whole && Math.round(end) < 1 ? '' : year && i1 >= n || m.by <= z ? `Target ${big(m.target, u)}` : `${big(whole ? Math.round(end) : +(+end).toPrecision(2), u)} by ${fmt(z)}`, ly = clear(y(end), says, w, h - B - 5, [...along(m.daily ? xy : xy.flatMap(([a, b], i) => i ? [[a, xy[i - 1][1]], [a, b]] : [[a, b]])), ...along([[x(i0), y(0)], [x(i1), y(end)], [w, y(end)]])]);
    out = g + (d ? `<path class="area" d="${d}V${n1(y(0))}H${n1(xy[0][0])}Z"/>` : '') + `<path class="plan" d="${pl}"/>` + (d ? `<path class="ln" pathLength="1" d="${d}"/>` : '') + p.filter(q => q.slip).map(q => `<circle class="pt off" cx="${n1(x(at(q.d)))}" cy="${n1(y(q.v))}" r="3.5"/>`).join('') + (d ? `<circle class="pt end" cx="${n1(xy.at(-1)[0])}" cy="${n1(xy.at(-1)[1])}" r="5.5"/>` : '') + (says ? txt(w, ly, says, 'end', 'ink') : '');
    el.near = px => { const i = day(px), t = add(a, i - 1), k = last && i <= at(last.d) && i >= i0, v = k ? val(t) : m.pace(t); return { x: x(i), y: y(v), t: k ? `${full(v, u)}. ${i ? fmt(t) : 'Start'}${m.pace(t) ? `, pace ${big(m.pace(t), u)}` : ''}` : `Pace ${big(v, u)}. ${fmt(t)}` } };
  }
  el.innerHTML = out + under(a, z, x, w - L, h - 4) + HAIR;
}
const HAIR = '<g class="hair" visibility="hidden"><path/><circle r="5"/></g>';
function columns(el, m, w, h, year, wide) {
  const T = today(), wk = m.per === 'week', cap = eom(T < Y1 ? Y1 : T), l = !wk || year ? m.bars : m.bars.filter((b, i) => i < 8 || b.a <= cap), n = l.length, L = wide ? 46 : 0, B = 21, sl = (w - L) / n, bw = Math.max(2, Math.min(26, sl * (sl < 9 ? .74 : .62))), top = Math.max(m.aim, ...l.map(b => b.v)) * 1.2, y = v => 6 + (h - B - 6) * (1 - v / top), X = i => L + sl * (i + .5), ya = y(m.aim); let g = '';
  if (wide) { const st = steps4(0, top, m.unit !== '£'); for (let q = 0; q <= top; q += st) g += `<path class="grid ${q ? '' : 'zero'}" d="M${L} ${n1(y(q))}H${w}"/>` + txt(L - 8, y(q) + 4.5, short(q, m.unit), 'end') } else g = `<path class="grid zero" d="M0 ${n1(y(0))}H${w}"/>`;
  const bar = (b, i) => { if (!b.v) return ''; const r = Math.min(4, bw / 2), t = Math.min(y(b.v), y(0) - r), q = X(i) - bw / 2; return `<path class="col ${b.v >= m.aim ? 'hit' : ''}" d="M${n1(q)} ${n1(y(0))}V${n1(t + r)}q0 ${-r} ${r} ${-r}h${n1(bw - 2 * r)}q${r} 0 ${r} ${r}V${n1(y(0))}Z"/>` };
  const said = `${big(m.aim, m.unit)} a ${m.per}`, from = w - said.length * 6.6 - 6, ly = Math.max(11, Math.min(ya, ...l.map((b, i) => X(i) + bw / 2 > from ? y(b.v) : ya)) - 7);
  const names = !wk ? l.map((b, i) => txt(X(i), h - 4, fmt(b.a, { month: sl >= 34 ? 'short' : 'narrow' }))).join('') : n <= 10 ? l.map((b, i) => txt(X(i), h - 4, i && b.a.slice(5, 7) === l[i - 1].a.slice(5, 7) || sl < 40 && i ? fmt(b.a, { day: 'numeric' }) : fmt(b.a))).join('') : under(l[0].a, l.at(-1).b, i => L + i / (n * 7) * (w - L), w - L, h - 4);
  el.innerHTML = g + l.map(bar).join('') + `<path class="plan" d="M${L} ${n1(ya)}H${w}"/>` + txt(w, ly, said, 'end', 'ink') + names + HAIR;
  el.near = px => { const i = clamp(Math.floor((px - L) / sl), 0, n - 1), b = l[i]; return { x: X(i), y: y(b.v), bar: 1, t: b.a > T ? `${barName(b, m.per)}: still to come` : `${full(b.v, m.unit)}. ${barName(b, m.per)}${b.b >= T ? ', so far' : ''}` } };
}
/* seven pillars, one row each. Each bar is one week, and it is full when the week reached that pillar's aim */
function rows(el, m, w, h, year) {
  const T = today(), z = eom(T < Y1 ? Y1 : T), ws = []; for (let a = monday(Y1), i = 0; a <= Y2; a = add(a, 7), i++) if (year || i < 8 || a <= z) ws.push(a);
  const big = h > 190, L = big ? 92 : 78, R = big ? 78 : 62, rh = (h - 19) / m.rows.length, sl = (w - L - R) / ws.length, bw = Math.max(2, Math.min(24, sl * (sl < 8 ? .72 : .66))), bh = rh - (big ? 9 : 6), now = monday(T);
  el.innerHTML = m.rows.map((r, j) => { const y0 = rh * j + bh + (rh - bh) / 2; return `<g class="s-${r.k}">${txt(0, y0 - bh / 2 + 4.5, r.name, 'start', 'ink')}${ws.map((a, i) => { const v = r.v(a), k = r.aim ? Math.min(1, v / r.aim) : v ? 1 : 0, t = v ? Math.max(2.5, bh * k) : 1.5; return `<rect class="${v ? r.aim && v >= r.aim - .01 ? 'col hit' : 'col' : 'nil'}" x="${n1(L + sl * i + (sl - bw) / 2)}" y="${n1(y0 - t)}" width="${n1(bw)}" height="${n1(t)}" rx="${Math.min(3, bw / 2, t / 2)}"/>` }).join('')}</g>${txt(w, y0 - bh / 2 + 4.5, `${one(r.v(now))} of ${one(r.aim)} h`, 'end')}` }).join('') + under(ws[0], add(ws.at(-1), 6), i => L + i / (ws.length * 7) * (w - L - R), w - L - R, h - 2) + HAIR;
  el.near = (px, py) => { const i = clamp(Math.floor((px - L) / sl), 0, ws.length - 1), r = m.rows[clamp(Math.floor(py / rh), 0, 6)], a = ws[i], j = m.rows.indexOf(r); return { x: L + sl * (i + .5), y: rh * j + 4, bar: 1, t: a > T ? `Week of ${fmt(a)}: still to come` : `${r.name} ${one(r.v(a))} of ${one(r.aim)} h. Week of ${fmt(a)}` } };
}
M.CH.prog = draw;
/* the line that follows the pointer: the nearest day, week or result, and what it was worth */
M.hair = (el, e) => { const b = el.getBoundingClientRect(), g = el.querySelector('.hair'); if (!el.near || !g || !b.width) return null; const p = el.near(e.clientX - b.left, e.clientY - b.top), c = g.lastChild; g.setAttribute('visibility', 'visible'); g.firstChild.setAttribute('d', p.bar ? '' : `M${n1(p.x)} 4V${b.height - 21}`); c.setAttribute('cx', n1(p.x)); c.setAttribute('cy', n1(p.y)); c.setAttribute('r', p.bar ? 0 : 5); c.dataset.tip = p.t; return c };
M.hairOff = () => document.querySelectorAll('.hair[visibility=visible]').forEach(g => g.setAttribute('visibility', 'hidden'));

/* ---------- where they show ---------- */
const says = m => `${m.name}: ${m.big} ${m.small}${m.state ? `. ${m.state}` : ''}`;
const tile = (key, c = '') => { const m = metric(key); return m ? `<button type="button" class="tile ctile ${c} s-${m.stat}" data-act="${esc(m.act)}" data-k="c:${esc(key)}" data-slide="${esc(key)}" aria-label="${esc(says(m))}"><h3><span>${esc(m.name)}</span></h3><p class="fig"><b>${esc(m.big)}</b> <span>${esc(m.small)}</span>${m.state ? `<small class="${m.late ? 'late' : ''}">${esc(m.state)}</small>` : ''}</p><svg class="chart prog" data-chart="prog" data-key="${esc(key)}" aria-hidden="true"></svg></button>` : '' };
const spans = () => seg('span', [['', 'So far'], ['year', 'Whole year']], ui.span || '', 'How much of the year the charts show');
const grid = ks => { const l = ks.map(k => tile(k)).filter(Boolean); return l.length ? `<div class="progs n${l.length > 6 ? 'x' : l.length}">${l.join('')}</div>` : '' };
/* one pillar's charts, for the page it belongs to */
const progress = stat => { const g = grid(keys().filter(k => statOf(k) === stat)); return g ? `<section class="progsec">${dim('Progress', '', spans())}${g}</section>` : '' };
/* the full chart, in the window of the goal or on its own */
const boxed = key => { const m = metric(key); if (!m) return ''; const on = onToday().includes(key); return `<div class="progbox s-${m.stat}"><div class="progtop"><div><p class="figline"><b class="num">${esc(m.big)}</b> ${esc(m.small)}</p>${m.state ? `<b class="state ${m.late ? 'late' : ''}">${esc(m.state)}</b>` : ''}</div>${spans()}</div><svg class="chart prog" data-chart="prog" data-full tabindex="0" data-key="${esc(key)}" role="img" aria-label="${esc(says(m) + '. ' + m.note)}"></svg><div class="progtop"><p class="soft small">${esc(m.note)}</p>${btn('chartpin:' + key, on ? 'Take off Today' : 'Show on Today', 'small quiet')}</div></div>` };
const open1 = key => { const m = metric(key); if (!m) return ''; const go = key === 'hours' ? btn('aims', 'Change the aims') + btn('go:report', 'Open the report') : key === 'applied' ? btn('jobs', 'Open Jobs') : btn('edit:records:' + key.slice(2), 'All results'); return `<div class="goalsheet s-${m.stat}"><h2 tabindex="-1" autofocus>${esc(m.name)}</h2>${boxed(key)}<div class="ft"><span class="acts">${go}</span>${btn('close', 'Close', 'go')}</div></div>` };
/* one tile on Today. You swipe through it by hand, it opens where you left it, and a tap opens the full chart */
/* a result nobody has logged yet waits at the end */
const bare = k => { const m = metric(k); return m.kind === 'best' && !m.pts.length };
const carousel = () => { const ks = onToday().filter(metric).sort((a, b) => bare(a) - bare(b)); if (!ks.length) return ''; const i = Math.max(0, ks.indexOf(ui.slide)); return `<section class="swipe w4" aria-label="Your charts"><div class="slides" id="slides">${ks.map(k => tile(k)).join('')}</div><div class="swipebar">${ks.length > 1 ? M.round('slide:-1', 'left', 'Chart before', 'mini') + `<span class="spots" aria-hidden="true">${ks.map((k, j) => `<i class="${j === i ? 'on' : ''}"></i>`).join('')}</span>` + M.round('slide:1', 'right', 'Next chart', 'mini') : ''}${btn('chartpick', 'Choose', 'small quiet')}</div></section>` };
const slides = () => document.getElementById('slides'), slideAt = el => { const w = el.children[1] ? el.children[1].offsetLeft - el.children[0].offsetLeft : el.clientWidth; return [Math.round(el.scrollLeft / (w || 1)), w] };
/* back to the chart it was on, after the page is drawn again */
M.seat = () => { const el = slides(), c = el && [...el.children].find(x => x.dataset.slide === ui.slide); if (c) el.scrollTo({ left: c.offsetLeft - el.children[0].offsetLeft, behavior: 'instant' }) };
/* true when another chart has come into view */
M.slid = el => { const [i] = slideAt(el), k = el.children[i]?.dataset.slide; if (!k || k === (ui.slide || el.children[0].dataset.slide)) return false; ui.slide = k; el.parentNode.querySelectorAll('.spots i').forEach((x, j) => x.classList.toggle('on', j === i)); const c = el.children[i]; c.classList.remove('trace'); c.offsetWidth; c.classList.add('trace'); return true };
M.slide = by => { const el = slides(); if (!el) return; const [i, w] = slideAt(el), n = el.children.length; el.scrollTo({ left: (i + by + n) % n * w, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches || Math.abs((i + by + n) % n - i) > 1 ? 'instant' : 'smooth' }) };
M.chartsView = () => {
  const ks = keys(), l = ks.filter(k => ui.gp ? statOf(k) === ui.gp : k !== 'hours'), g = grid(l);
  return head('Goals', 'Everything you can measure, against where it should be by now.', M.GV() + spans() + btn('chartpick', 'Charts on Today')) + `<div class="in"><div class="chips pillars" role="group" aria-label="Pillar"><button type="button" data-act="chartpil:" aria-pressed="${!ui.gp}">All seven</button>${STATS.map(([k, n]) => `<button type="button" class="s-${k}" data-act="chartpil:${k}" aria-pressed="${ui.gp === k}"><i class="dot"></i>${n}</button>`).join('')}</div>${ui.gp ? '' : `<div class="progs n1 tall">${tile('hours')}</div>`}${g || pane(none(ui.gp ? 'Nothing here needs a chart. A goal gets one when it counts to ten or more, adds up money, or has a result to beat.' : 'No goals to measure yet.', btn('gv:', 'See the goals')))}</div>`;
};
/* which ones to swipe through */
const pickWin = () => { const on = new Set(onToday()), ks = keys(), box = k => { const m = metric(k); return m ? `<label class="check"><input type="checkbox" data-chartk="${esc(k)}" ${on.has(k) ? 'checked' : ''}><span>${esc(m.name)}</span></label>` : '' }; return `<form data-form="charts"><h2 tabindex="-1" autofocus>Charts on Today</h2><p class="soft">Tick the ones to swipe through. Every chart also stays on its own page and goal.</p><div class="ticks">${STATS.map(([k, n]) => { const l = ks.filter(x => statOf(x) === k); return l.length ? `<h3>${dot(k)} ${n}</h3>${l.map(box).join('')}` : '' }).join('')}<h3>All seven</h3>${box('hours')}</div><div class="ft"><span>${on.size ? btn('chartsoff', 'Take the tile off Today') : ''}</span><span class="acts">${btn('close', 'Cancel')}<button class="btn go">Save</button></span></div></form>` };
Object.assign(M, { chartable: fits, charted, chartKeys: keys, onToday, metric, chartTile: tile, chartBox: boxed, chartWin: open1, chartPick: pickWin, progress, carousel });
})();
