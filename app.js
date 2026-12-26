/* Max27. One store, many views: a task lives once and shows on Board, Planner, Timeline and Today. */
'use strict';
{
/* ---------- basics ---------- */
const YEAR = 2027, MAXXP = 2000;
const STATS = [
  ['career', 'Career', '#2563eb'], ['business', 'Business', '#e8590c'], ['health', 'Health', '#0a9a6c'],
  ['focus', 'Focus', '#c2369b'], ['money', 'Money', '#b58500'], ['growth', 'Growth', '#0891b2']];
const statC = Object.fromEntries(STATS.map(s => [s[0], s[2]])), statN = Object.fromEntries(STATS.map(s => [s[0], s[1]]));
const COLS = [['ideas', 'Ideas'], ['todo', 'To do'], ['doing', 'Doing'], ['waiting', 'Waiting'], ['done', 'Done']];
const STAGES = {
  job: [['saved', 'Saved'], ['applied', 'Applied'], ['interview', 'Interview'], ['offer', 'Offer'], ['closed', 'Closed']],
  client: [['lead', 'Lead'], ['talking', 'Talking'], ['proposal', 'Proposal'], ['won', 'Won'], ['lost', 'Lost']]};
const SIZE = { S: 10, M: 25, L: 60 };
const VIEWS = { today: 'Today', planner: 'Planner', board: 'Board', timeline: 'Timeline', goals: 'Goals', pipeline: 'Pipeline', money: 'Money', health: 'Health', notes: 'Notes', stats: 'Stats' };
const NAMES = ['tasks', 'projects', 'goals', 'habits', 'days', 'money', 'pipeline', 'notes', 'settings'];
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/* dates are local YYYY-MM-DD strings */
const p2 = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const D = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const today = () => iso(new Date());
const add = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return iso(d); };
const addMonth = (s, n) => { const d = D(s), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return iso(d); };
const diff = (a, b) => Math.round((D(b) - D(a)) / 864e5);
const monday = s => add(s, -((D(s).getDay() + 6) % 7));
const fmt = (s, o = { day: 'numeric', month: 'short' }) => D(s).toLocaleDateString('en-GB', o);
const nice = s => { const n = diff(today(), s); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n === -1 ? 'Yesterday' : n > 1 && n < 7 ? fmt(s, { weekday: 'long' }) : fmt(s, D(s).getFullYear() === new Date().getFullYear() ? undefined : { day: 'numeric', month: 'short', year: 'numeric' }); };
const gbp = n => (n < 0 ? '-' : '') + '£' + Math.abs(n).toLocaleString('en-GB', { minimumFractionDigits: Math.abs(n) % 1 ? 2 : 0, maximumFractionDigits: 2 });
const yearPace = () => Math.max(0, Math.min(1, diff(`${YEAR}-01-01`, today()) / 365));

/* ---------- store ---------- */
const S = Object.fromEntries(NAMES.map(n => [n, {}]));
const LS = 'max27';
let db = null, ready = false, mode = 'local', lastTx = null, pending = {}, failed = {};
const all = c => Object.values(S[c]);
const cfg = () => ({ applyTarget: 5, focusTarget: 10, budget: 0, ...(S.settings.main || {}) });
const localSave = () => { try { localStorage.setItem(LS, JSON.stringify(S)); return true } catch { return false } };
const status = t => { $('#save').textContent = t };
function push(c, id) {
  if (mode === 'local') { status(localSave() ? 'Saved in this browser' : 'This browser is blocking storage, so changes will be lost'); return }
  const k = c + '/' + id;
  if (pending[k]) { pending[k] = 2; return }          // a write is in flight: send the newest value after it
  pending[k] = 1; status('Saving');
  const ref = db.doc(k), v = S[c][id];
  (v ? ref.set(JSON.parse(JSON.stringify(v))) : ref.delete()).then(() => {
    const again = pending[k] === 2; delete pending[k]; delete failed[k];
    if (again) push(c, id); else if (!Object.keys(pending).length) status(Object.keys(failed).length ? 'Some changes are not saved. Retrying' : 'Saved');
  }).catch(() => { delete pending[k]; failed[k] = [c, id]; status('Some changes are not saved. Retrying'); setTimeout(() => failed[k] && push(c, id), 5000) });
}
/* every change goes through tx, so everything can be undone */
function tx(ops, msg) {
  if (!ready) return toast('Still loading your data. Try again in a second.');
  const back = ops.map(([c, id]) => [c, id, S[c][id] || null]).reverse();
  for (const [c, id, v] of ops) { if (v) S[c][id] = { ...v, id }; else delete S[c][id]; push(c, id) }
  lastTx = back; render(); if (msg) toast(msg, true);
}
const patch = (c, id, p, msg) => S[c][id] && tx([[c, id, { ...S[c][id], ...p }]], msg);
function undo() { if (!lastTx) return; const b = lastTx; lastTx = null; tx(b); toast('Undone') }
let tt; function toast(m, u) { clearTimeout(tt); $('#toast').innerHTML = `<span>${esc(m)}</span>${u ? '<button data-act="undo">Undo</button>' : ''}`; tt = setTimeout(() => $('#toast').textContent = '', u ? 7000 : 3500) }

/* ---------- XP: always worked out from what is recorded, never stored ---------- */
function xpEvents() {
  const e = [];
  for (const t of all('tasks')) if (t.status === 'done' && t.doneAt) e.push([t.doneAt, t.stat || 'growth', SIZE[t.size] || 25, 'Tasks done']);
  for (const d of all('days')) {
    for (const h in d.habits || {}) if (d.habits[h] && S.habits[h]) e.push([d.id, S.habits[h].stat, 5, 'Habits kept']);
    if (d.focus) e.push([d.id, 'focus', Math.round(d.focus * .4), 'Focus time']);
    if (d.win) e.push([d.id, 'growth', 5, 'Wins written down']);
  }
  for (const m of all('money')) if (m.kind === 'saving' && m.amount > 0) e.push([m.date, 'money', 20, 'Money put away']);
  for (const p of all('pipeline')) {
    if (p.appliedOn) e.push([p.appliedOn, 'career', 15, 'Applications sent']);
    if (p.stage === 'offer') e.push([p.movedOn || today(), 'career', 150, 'Offers']);
    if (p.stage === 'won') e.push([p.movedOn || today(), 'business', 100, 'Clients won']);
  }
  for (const g of all('goals')) if (g.doneAt) e.push([g.doneAt, g.stat, 150, 'Goals hit']);
  return e;
}
const scores = ev => { const x = Object.fromEntries(STATS.map(s => [s[0], 0])); for (const [, s, n] of ev) if (s in x) x[s] += n; return x };
const pct = x => Math.min(100, Math.floor(x / MAXXP * 100));

/* ---------- anything with a date ---------- */
const DATEF = { tasks: 'due', pipeline: 'next', goals: 'deadline', notes: 'date' };
function entries() {
  const r = [];
  for (const t of all('tasks')) if (t.due) r.push({ c: 'tasks', id: t.id, title: t.title, a: t.start || t.due, b: t.due, stat: t.stat, time: t.time, done: t.status === 'done' });
  for (const p of all('pipeline')) if (p.next && !['closed', 'lost'].includes(p.stage)) r.push({ c: 'pipeline', id: p.id, title: (p.nextAction || 'Follow up') + ': ' + p.org, a: p.next, b: p.next, stat: p.track === 'job' ? 'career' : 'business' });
  for (const g of all('goals')) if (g.deadline) r.push({ c: 'goals', id: g.id, title: 'Goal: ' + g.title, a: g.deadline, b: g.deadline, stat: g.stat, done: !!g.doneAt });
  for (const n of all('notes')) if (n.date) r.push({ c: 'notes', id: n.id, title: 'Note: ' + (n.title || 'Untitled'), a: n.date, b: n.date, stat: 'growth' });
  return r.sort((x, y) => (x.time || '99') < (y.time || '99') ? -1 : 1);
}
const on = (es, d) => es.filter(e => e.a <= d && e.b >= d);
/* moving a task also pushes back whatever waits on it */
function shiftOps(t, start, due, seen = {}) {
  seen[t.id] = 1; const ops = [['tasks', t.id, { ...t, start, due }]];
  for (const n of all('tasks')) if (n.after === t.id && !seen[n.id] && n.due && n.status !== 'done') {
    const s = n.start || n.due; if (s <= due) { const k = diff(s, due) + 1; ops.push(...shiftOps(n, n.start && add(n.start, k), add(n.due, k), seen)) }
  }
  return ops;
}
function moveTo(c, id, date, from) {
  const o = S[c][id]; if (!o) return;
  if (c !== 'tasks') return patch(c, id, { [DATEF[c]]: date }, date ? `Moved to ${nice(date)}` : 'Date removed');
  if (!date) return tx([[c, id, { ...o, start: '', due: '', time: '' }]], 'Date removed');
  const k = o.due ? diff(from || o.due, date) : 0; if (o.due && !k) return;
  const ops = shiftOps(o, o.start && o.due ? add(o.start, k) : '', o.due ? add(o.due, k) : date);
  if (o.status === 'ideas') ops[0][2].status = 'todo';
  tx(ops, `Moved to ${nice(date)}` + (ops.length > 1 ? `. ${plural(ops.length - 1, 'later task')} moved too` : ''));
}
function statusOps(t, st) {
  const v = { ...t, status: st, doneAt: st === 'done' ? t.doneAt || today() : '' }, ops = [['tasks', t.id, v]];
  if (st === 'done' && t.status !== 'done' && t.repeat && t.due) {
    const step = s => { if (!s) return ''; if (t.repeat === 'monthly') return addMonth(s, 1); let n = add(s, t.repeat === 'daily' ? 1 : 7); return n };
    ops.push(['tasks', uid(), { ...t, status: 'todo', doneAt: '', start: step(t.start), due: step(t.due), after: '' }]); v.repeat = '';
  }
  return ops;
}
const setStatus = (id, st) => { const t = S.tasks[id]; if (t && t.status !== st) tx(statusOps(t, st), st === 'done' ? `Done. ${SIZE[t.size] || 25} XP to ${statN[t.stat] || 'Growth'}` : `Moved to ${COLS.find(c => c[0] === st)[1]}`) };
const stageOp = (p, st) => ({ ...p, stage: st, movedOn: st === p.stage ? p.movedOn : today(), appliedOn: p.track === 'job' && st !== 'saved' && st !== 'closed' ? p.appliedOn || today() : p.appliedOn || '' });

/* ---------- goals that measure themselves ---------- */
const inYear = d => d && d >= '2026-12-01' && d <= `${YEAR}-12-31`;
function goalNow(g) {
  const sum = k => all('money').filter(m => m.kind === k && inYear(m.date)).reduce((a, m) => a + m.amount, 0);
  const src = g.source || 'manual';
  if (src === 'tasks') { const t = all('tasks').filter(t => t.goal === g.id || (g.project && t.project === g.project)); return { now: t.filter(t => t.status === 'done').length, target: t.length || 1, unit: 'tasks' } }
  const now = src === 'saved' ? sum('saving') : src === 'revenue' ? sum('business') : src === 'applied' ? all('pipeline').filter(p => inYear(p.appliedOn)).length
    : src === 'focus' ? Math.round(all('days').reduce((a, d) => a + (d.focus || 0), 0) / 60) : src.startsWith('habit:') ? all('days').filter(d => d.habits?.[src.slice(6)] && inYear(d.id)).length : +g.current || 0;
  return { now, target: +g.target || 1, unit: g.unit || '' };
}
const gval = (n, u) => u === '£' ? gbp(n) : `${n.toLocaleString('en-GB')}${u ? ' ' + u : ''}`;

/* ---------- shared pieces ---------- */
const view = () => { const v = location.hash.slice(1); return VIEWS[v] ? v : 'today' };
const ui = { date: today(), pmode: innerWidth < 760 ? 'week' : 'month', zoom: 9, track: 'job', fproj: '', fstat: '', note: '', month: today().slice(0, 7), hw: today() };
const dot = s => `<span class="dot" style="--c:${statC[s] || '#4a5788'}"></span>`;
const opts = (list, v) => list.map(([k, l]) => `<option value="${esc(k)}"${k === (v ?? '') ? ' selected' : ''}>${esc(l)}</option>`).join('');
const seg = (act, list, v) => `<div class="seg">${list.map(([k, l]) => `<button data-act="${act}:${k}" aria-pressed="${k == v}">${l}</button>`).join('')}</div>`;
const band = (h, sub, ctl = '', extra = '') => `<div class="band"><div class="in"><div class="bar"><h1>${h}</h1><div class="ctl">${ctl}</div></div>${sub ? `<p>${sub}</p>` : ''}${extra}</div></div>`;
const late = t => t.due && t.due < today() && t.status !== 'done';
const taskMeta = t => [t.due && `<span class="${late(t) ? 'late' : ''}">${late(t) ? 'Late: ' : ''}${nice(t.due)}${t.time ? ' ' + esc(t.time) : ''}</span>`, S.projects[t.project] && `<span>${esc(S.projects[t.project].title)}</span>`].filter(Boolean).join('');
const taskRow = t => `<li class="row ${t.status === 'done' ? 'isdone' : ''}"><input type="checkbox" data-act="tick:${t.id}" aria-label="Done: ${esc(t.title)}" ${t.status === 'done' ? 'checked' : ''}>${dot(t.stat)}<button class="t" data-act="edit:tasks:${t.id}">${esc(t.title)}<small>${taskMeta(t).replace('</span><span>', '</span>, <span>')}</small></button>${t.top ? '<span class="flag">Top</span>' : ''}</li>`;
const evBtn = (e, d, n = 1) => `<button class="ev ${e.done ? 'isdone' : ''} ${e.a < d ? 'cont' : ''}" style="--c:${statC[e.stat] || '#4a5788'}${n > 1 ? `;width:calc(${n * 100}% + ${(n - 1) * 9}px)` : ''}" data-act="edit:${e.c}:${e.id}" data-drag="${e.c}:${e.id}:${d}" title="${esc(e.title)}">${dot(e.stat)}<span>${e.time && e.a === d ? esc(e.time) + ' ' : ''}${esc(e.title)}</span></button>`;
const card = t => `<button class="card ${t.status === 'done' ? 'isdone' : ''}" style="--c:${statC[t.stat]}" data-act="edit:tasks:${t.id}" data-drag="tasks:${t.id}"><b>${esc(t.title)}</b><span class="m">${dot(t.stat)}${taskMeta(t)}${t.top ? '<span class="flag">Top</span>' : ''}</span></button>`;

function hexSVG(sc) {
  const P = (r, a) => [r * Math.cos(a * Math.PI / 180), r * Math.sin(a * Math.PI / 180)].map(n => n.toFixed(1)).join(' ');
  const wedge = (r, i) => `M0 0L${P(r, -90 + 60 * i)}L${P(r, -30 + 60 * i)}Z`;
  const pc = yearPace() * 118;
  return `<svg class="hex" viewBox="-205 -138 410 276" role="img" aria-label="Your six stats out of 100. ${STATS.map(s => `${s[1]} ${pct(sc[s[0]])}`).join(', ')}">
  ${STATS.map((s, i) => `<path class="bg" d="${wedge(118, i)}" fill="color-mix(in srgb,${s[2]} 24%,#fff)" stroke="#fff" stroke-width="5"/>`).join('')}
  <g class="fill">${STATS.map((s, i) => `<path d="${wedge(118 * pct(sc[s[0]]) / 100, i)}" fill="${s[2]}"/>`).join('')}</g>
  ${pc > 2 ? `<path d="M${[0, 1, 2, 3, 4, 5].map(i => P(pc, -90 + 60 * i)).join('L')}Z" fill="none" stroke="#152459" stroke-width="2" stroke-dasharray="5 4"/>` : ''}
  ${STATS.map((s, i) => { const x = [80, 114, 80, -80, -114, -80][i], y = [-108, -6, 104, 104, -6, -108][i], an = i < 3 ? 'start' : 'end'; return `<text class="n" x="${x}" y="${y}" text-anchor="${an}">${pct(sc[s[0]])}</text><text x="${x}" y="${y + 17}" text-anchor="${an}">${s[1]}</text>` }).join('')}</svg>`;
}

/* ---------- views ---------- */
const V = {};
V.today = () => {
  const T = today(), ts = all('tasks'), ev = xpEvents(), sc = scores(ev), day = S.days[T] || {};
  const list = ts.filter(t => (t.status !== 'done' && ((t.due && t.due <= T) || (t.start && t.start <= T && t.due) || t.status === 'doing')) || (t.status === 'done' && t.doneAt === T))
    .sort((a, b) => (a.status === 'done') - (b.status === 'done') || !!b.top - !!a.top || ((a.time || '99') < (b.time || '99') ? -1 : 1));
  const toGo = diff(T, `${YEAR}-01-01`), n = diff(`${YEAR}-01-01`, T) + 1;
  const line = toGo > 0 ? `${plural(toGo, 'day')} until ${YEAR}. Anything you finish now is a head start.` : `Day ${n} of 365. The dashed line is where an on-track year would be today.`;
  const soon = entries().filter(e => !e.done && e.b > T && e.b <= add(T, 21)).sort((a, b) => a.b < b.b ? -1 : 1).slice(0, 8);
  const goals = all('goals').filter(g => !g.doneAt).sort((a, b) => (a.deadline || '9') < (b.deadline || '9') ? -1 : 1).slice(0, 4);
  const xpToday = ev.filter(e => e[0] === T).reduce((a, e) => a + e[2], 0);
  return `<div class="band"><div class="in hero"><div><h1>${fmt(T, { weekday: 'long' })}<br>${fmt(T, { day: 'numeric', month: 'long' })}</h1><p>${line}</p>
    <form class="quick" data-form="quick"><input id="quick" autocomplete="off" aria-label="Add a task" placeholder="Send CV to recruiter fri 2pm #career !"><button class="btn go">Add</button></form>
    <p class="hint">Type a day, a time, #stat or ! for top priority. It lands on the board and the planner.</p></div>
    <a href="#stats" aria-label="See all stats">${hexSVG(sc)}</a></div></div>
  <div class="in">${!all('tasks').length && !all('goals').length ? `<div class="empty sec"><h2>Nothing here yet</h2><p style="margin:8px 0 14px">Start from a ready-made year with projects, goals and habits you can edit, or add your first task above.</p><button class="btn go" data-act="starter">Load the starter plan</button></div>` : ''}
  <div class="cols3" ><section class="sec"><div class="bar"><h2>On today</h2><span class="muted">${xpToday ? xpToday + ' XP so far today' : ''}</span></div>
    ${list.length ? `<ul class="list">${list.map(taskRow).join('')}</ul>` : `<p class="empty">Nothing due today. Pull something forward from the <a href="#board">board</a>.</p>`}
    <section class="sec" style="margin-top:32px"><h2>Coming up</h2>${soon.length ? `<ul class="list">${soon.map(e => `<li class="row">${dot(e.stat)}<button class="t" data-act="edit:${e.c}:${e.id}">${esc(e.title)}</button><span class="muted num">${nice(e.b)}</span></li>`).join('')}</ul>` : '<p class="empty">Nothing dated in the next three weeks.</p>'}</section></section>
  <div><section class="sec"><h2>Habits</h2>${habitBtns(T)}</section><section class="sec"><h2>Close the day</h2>
    <label class="f">What went well?<textarea id="win" rows="2" data-day="win" placeholder="One line is enough">${esc(day.win)}</textarea></label><p class="f small-t" style="margin-top:12px;font-weight:600">Energy, 1 low to 5 high</p>${five('energy', day.energy)}</section></div>
  <div><section class="sec">${timerHTML()}</section><section class="sec"><div class="bar"><h2>Goals</h2><a href="#goals">All goals</a></div>${goals.map(g => goalHTML(g, 1)).join('') || '<p class="empty">No goals yet. <a href="#goals">Set one</a>.</p>'}</section></div></div></div>`;
};
const five = (k, v, d = today()) => `<div class="bar5">${[1, 2, 3, 4, 5].map(i => `<button data-act="five:${k}:${i}:${d}" aria-pressed="${v == i}" aria-label="${k} ${i}">${i}</button>`).join('')}</div>`;
const habitWeek = (h, d = today()) => { const m = monday(d); return [0, 1, 2, 3, 4, 5, 6].filter(i => S.days[add(m, i)]?.habits?.[h.id]).length };
const habitBtns = d => all('habits').map(h => `<button class="habit" style="--c:${statC[h.stat]}" data-act="habit:${h.id}:${d}" aria-pressed="${!!S.days[d]?.habits?.[h.id]}">${dot(h.stat)}<span>${esc(h.title)}</span><small class="num">${habitWeek(h, d)} of ${h.perWeek || 7}</small></button>`).join('') + '<button class="link" data-act="new:habits">Add a habit</button>';

/* planner */
V.planner = () => {
  const es = entries(), d = ui.date, T = today(), tray = all('tasks').filter(t => !t.due && t.status !== 'done');
  const title = ui.pmode === 'year' ? D(d).getFullYear() : ui.pmode === 'month' ? fmt(d, { month: 'long', year: 'numeric' }) : `${fmt(monday(d))} to ${fmt(add(monday(d), 6))}`;
  let body = '';
  if (ui.pmode === 'month') {
    const m = d.slice(0, 7), s = monday(m + '-01'), weeks = Math.ceil((diff(s, m + '-01') + new Date(+m.slice(0, 4), +m.slice(5), 0).getDate()) / 7);
    const wide = innerWidth >= 760, lanes = {};
    if (wide) for (let w = 0; w < weeks; w++) {          // give each item one lane per week so long tasks draw as one bar
      const d0 = add(s, w * 7), d6 = add(d0, 6), free = [];
      for (const e of es.filter(e => e.a <= d6 && e.b >= d0).sort((x, y) => x.a < y.a ? -1 : x.a > y.a ? 1 : diff(y.a, y.b) - diff(x.a, x.b))) {
        const f = e.a > d0 ? e.a : d0, t = e.b < d6 ? e.b : d6; let k = 0; while (free[k] >= f) k++; free[k] = t;
        for (let x = f; x <= t; x = add(x, 1)) (lanes[x] ||= [])[k] = x === f ? { e, n: diff(f, t) + 1 } : 1;
      }
    }
    const cell = x => { const l = lanes[x] || [], hid = l.slice(4).filter(Boolean).length; return Array.from({ length: Math.min(4, l.length) }, (_, k) => !l[k] || l[k] === 1 ? '<span class="gap"></span>' : evBtn(l[k].e, x, l[k].n)).join('') + (hid ? `<button class="more" data-act="day:${x}">${hid} more</button>` : '') };
    body = `<div class="dow">${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(x => `<span>${x}</span>`).join('')}</div><div class="month">` + Array.from({ length: weeks * 7 }, (_, i) => {
      const x = add(s, i), l = on(es, x); return `<div class="day ${x.startsWith(m) ? '' : 'out'} ${x === T ? 'now' : ''}" data-drop="date:${x}"><button class="d" data-act="day:${x}" aria-label="${fmt(x, { weekday: 'long', day: 'numeric', month: 'long' })}, ${plural(l.length, 'item')}">${D(x).getDate()}</button><div>${wide ? cell(x) : l.slice(0, 6).map(e => evBtn(e, x)).join('')}</div></div>` }).join('') + '</div>';
  } else if (ui.pmode === 'week') {
    const s = monday(d); body = `<div class="week">${Array.from({ length: 7 }, (_, i) => { const x = add(s, i); return `<div class="wk ${x === T ? 'now' : ''}" data-drop="date:${x}"><div class="hd"><h3>${fmt(x, { weekday: 'short' })}</h3><button class="d" data-act="day:${x}" aria-label="Open ${fmt(x)}">${D(x).getDate()}</button></div>${on(es, x).map(e => evBtn(e, x)).join('')}</div>` }).join('')}</div>`;
  } else {
    const y = d.slice(0, 4); body = `<div class="year">${Array.from({ length: 12 }, (_, m) => {
      const f = `${y}-${p2(m + 1)}-01`, off = (D(f).getDay() + 6) % 7, len = new Date(+y, m + 1, 0).getDate();
      return `<section><h3>${fmt(f, { month: 'long' })}</h3><div class="mini">${'<i></i>'.repeat(off)}${Array.from({ length: len }, (_, i) => { const x = add(f, i), n = on(es, x).length; return `<button class="${n ? 'l' + Math.min(3, Math.ceil(n / 2)) : ''} ${x === T ? 't' : ''}" data-act="day:${x}" aria-label="${fmt(x)}, ${plural(n, 'item')}">${i + 1}</button>` }).join('')}</div></section>` }).join('')}</div><p class="muted" style="margin-top:20px">The darker the day, the more is on it.</p>`;
  }
  return band(title, '', `${seg('pmode', [['week', 'Week'], ['month', 'Month'], ['year', 'Year']], ui.pmode)}<button class="btn small" data-act="step:-1" aria-label="Earlier">Back</button><button class="btn small" data-act="step:0">Today</button><button class="btn small" data-act="step:1" aria-label="Later">Next</button>`)
    + `<div class="in"><div class="${ui.pmode === 'year' ? '' : 'plan'}"><div>${body}</div>${ui.pmode === 'year' ? '' : `<aside class="tray" data-drop="date:"><h3>No date yet</h3><p>Drag onto a day. Drop here to clear a date.</p><div class="items">${tray.map(card).join('') || '<span class="muted">All scheduled.</span>'}</div></aside>`}</div></div>`;
};

/* board */
const filt = t => (!ui.fproj || t.project === ui.fproj) && (!ui.fstat || t.stat === ui.fstat);
const projOpts = l => [['', l], ...all('projects').map(p => [p.id, p.title])];
const filters = () => `<select id="fproj" data-ui="fproj" aria-label="Filter by project">${opts(projOpts('All projects'), ui.fproj)}</select><select id="fstat" data-ui="fstat" aria-label="Filter by stat">${opts([['', 'All stats'], ...STATS], ui.fstat)}</select>`;
V.board = () => band('Board', 'Give a card a date and it shows up on the planner and the timeline. Same card, three views.', filters()) + `<div class="in"><div class="board">${COLS.map(([k, l]) => {
  const t = all('tasks').filter(t => t.status === k && filt(t)).sort(k === 'done' ? (a, b) => a.doneAt < b.doneAt ? 1 : -1 : (a, b) => (a.order || 0) - (b.order || 0));
  return `<section class="col" data-drop="status:${k}"><div class="hd"><h3>${l} <span class="muted num">${t.length}</span></h3><button class="add" data-act="new:tasks:status=${k}" aria-label="Add to ${l}">+</button></div>${t.slice(0, k === 'done' ? 25 : 500).map(card).join('')}${k === 'done' && t.length > 25 ? '<p class="muted small-t">Showing the latest 25.</p>' : ''}</section>` }).join('')}</div></div>`;

/* timeline */
V.timeline = () => {
  const px = ui.zoom, ps = [...all('projects').sort((a, b) => (a.order || 0) - (b.order || 0)), { id: '', title: 'No project' }].filter(p => !ui.fproj || p.id === ui.fproj);
  const ts = all('tasks').filter(filt), dated = ts.filter(t => t.due), T = today();
  const ds = dated.flatMap(t => [t.start || t.due, t.due]);
  const a = monday(add([T, ...ds].sort()[0], -7)), b = add([`${YEAR}-12-31`, ...ds].sort().pop(), 14), days = diff(a, b);
  const rows = []; for (const p of ps) { const mine = ts.filter(t => (S.projects[t.project] ? t.project : '') === p.id).sort((x, y) => (x.start || x.due || '9') < (y.start || y.due || '9') ? -1 : 1); if (!p.id && !mine.length) continue; rows.push({ p, mine }); for (const t of mine) rows.push({ t }) }
  const pos = {}; rows.forEach((r, i) => r.t?.due && (pos[r.t.id] = [diff(a, r.t.start || r.t.due) * px, (diff(a, r.t.due) + 1) * px, 38 * (i + 1) + 19]));
  const ms = []; for (let m = a.slice(0, 7) + '-01'; m < b; m = addMonth(m, 1)) ms.push(m < a ? a : m);
  const ticks = px > 20 ? Array.from({ length: Math.ceil(days / 7) }, (_, i) => add(a, i * 7)) : ms;
  const deps = dated.filter(t => pos[t.after] && pos[t.id]).map(t => { const [, x1, y1] = pos[t.after], [x2, , y2] = pos[t.id], k = Math.max(x1 + 5, 0), end = x2 > x1 + 8; return `<path d="M${x1} ${y1}H${k}V${end ? y2 : y2 - (y2 > y1 ? 17 : -17)}H${end ? x2 : x2 + 6}${end ? '' : 'V' + (y2 - (y2 > y1 ? 13 : -13))}" marker-end="url(#ar)"/>` }).join('');
  const row = r => { if (r.p) { const d = r.mine.filter(t => t.due), s = d.map(t => t.start || t.due).sort()[0], e = d.map(t => t.due).sort().pop(), dn = r.mine.filter(t => t.status === 'done').length;
      return `<div class="gr gp" style="--c:${statC[r.p.stat] || '#4a5788'}"><div class="gl">${dot(r.p.stat)}<button ${r.p.id ? `data-act="edit:projects:${r.p.id}"` : ''} title="${esc(r.p.title)}">${esc(r.p.title)}</button></div><div class="ln">${s ? `<div class="gs" style="left:${diff(a, s) * px}px;width:${(diff(s, e) + 1) * px}px"></div><span class="gx" style="left:${(diff(a, e) + 1) * px}px">${dn} of ${r.mine.length} done</span>` : ''}</div></div>` }
    const t = r.t, c = statC[t.stat] || '#4a5788'; let bar; if (t.due) { const s = t.start || t.due, w = Math.max(px, (diff(s, t.due) + 1) * px), fits = w > t.title.length * 7.4 + 20; bar = `<button class="gb ${t.status === 'done' ? 'isdone' : ''}" style="left:${diff(a, s) * px}px;width:${Math.max(8, w)}px;--c:${c}" data-gantt="${t.id}" data-act="edit:tasks:${t.id}" aria-label="${esc(t.title)}, ${fmt(s)} to ${fmt(t.due)}. Arrow keys move it, shift and arrows change its length." title="${esc(t.title)}, ${fmt(s)} to ${fmt(t.due)}">${fits ? esc(t.title) : ''}</button>${fits ? '' : `<span class="gx" style="left:${diff(a, s) * px + Math.max(8, w)}px">${esc(t.title)}</span>`}` }
    return `<div class="gr"><div class="gl"><button data-act="edit:tasks:${t.id}" title="${esc(t.title)}">${esc(t.title)}</button></div><div class="ln">${bar || `<span class="gx muted" style="left:${Math.max(0, diff(a, T) * px)}px">No dates yet</span>`}</div></div>` };
  return band('Timeline', 'Drag a bar to move it, drag its right edge to stretch it. Tasks waiting on it move too, and so does the planner.', `<select id="fproj" data-ui="fproj" aria-label="Filter by project">${opts(projOpts('All projects'), ui.fproj)}</select>${seg('zoom', [[24, 'Weeks'], [9, 'Months'], [3.4, 'Year']], px)}<button class="btn small" data-act="new:projects">New project</button>`)
    + `<div class="in">${rows.length ? `<div class="gwrap" id="gwrap"><div class="gantt" style="width:calc(var(--lw) + ${days * px}px)"><div class="gr gh"><div class="gl"><b>Project</b></div><div class="ln">${ticks.map(m => `<span style="left:${diff(a, m) * px}px">${px > 20 ? fmt(m) : fmt(m, m.slice(5, 7) === '01' ? { month: 'short', year: 'numeric' } : { month: 'short' })}</span>`).join('')}</div></div>${rows.map(row).join('')}
    <div style="position:absolute;left:var(--lw);top:0;bottom:0;right:0;pointer-events:none">${ticks.map(m => `<i class="vl" style="left:${diff(a, m) * px}px"></i>`).join('')}<i class="vl t" id="gnow" style="left:${(diff(a, T) + .5) * px}px"></i><svg class="gd" width="${days * px}" height="${38 * (rows.length + 1)}"><defs><marker id="ar" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="6" markerHeight="6" orient="auto"><path d="M0 0 6 3 0 6Z" style="fill:#152459;stroke:none"/></marker></defs>${deps}</svg></div></div></div><p class="muted small-t" style="margin-top:10px">The red line is today. Thin arrows join tasks that wait on each other.</p>` : '<p class="empty">No projects yet. Make one, then add tasks with a start and end date.</p>'}</div>`;
};

/* goals */
function goalHTML(g, brief) {
  const { now, target, unit } = goalNow(g), p = Math.max(0, Math.min(100, now / target * 100)), s = g.from || `${YEAR}-01-01`, pace = g.deadline && today() > s ? Math.min(100, diff(s, today()) / Math.max(1, diff(s, g.deadline)) * 100) : 0;
  return `<div class="goal" style="--c:${statC[g.stat]}"><div class="hd"><button data-act="edit:goals:${g.id}">${esc(g.title)}</button>${brief ? '' : `<span class="muted num">${g.deadline ? 'by ' + nice(g.deadline) : ''}</span>`}</div>
  <div class="prog"><i style="width:${p}%"></i>${pace && !g.doneAt ? `<u style="left:${pace}%" title="On-track point today"></u>` : ''}</div><div class="bar"><span class="num small-t">${gval(now, unit === '£' ? '£' : '')} of ${gval(target, unit)}${g.doneAt ? '. Hit ' + nice(g.doneAt) : pace && p < pace ? '. Behind pace' : ''}</span>${brief ? '' : `<span class="acts">${(g.source || 'manual') === 'manual' && !g.doneAt ? `<button class="btn small" data-act="bump:${g.id}">Update</button>` : ''}<button class="btn small" data-act="goaldone:${g.id}">${g.doneAt ? 'Reopen' : 'Mark as hit'}</button></span>`}</div>${!brief && g.why ? `<p class="muted small-t">${esc(g.why)}</p>` : ''}</div>`;
}
V.goals = () => { const gs = all('goals').sort((a, b) => (a.deadline || '9') < (b.deadline || '9') ? -1 : 1), q = g => !g.deadline ? 'No deadline' : g.deadline < `${YEAR}-01-01` ? 'Before 2027' : g.deadline > `${YEAR}-12-31` ? 'After 2027' : g.deadline >= `${YEAR}-12-01` ? 'By the end of the year' : ['January to March', 'April to June', 'July to September', 'October and November'][Math.floor((+g.deadline.slice(5, 7) - 1) / 3)], by = {};
  for (const g of gs) (by[q(g)] ||= []).push(g);
  return band('Goals', gs.length ? `${gs.filter(g => g.doneAt).length} of ${gs.length} hit. The dark marker on each bar is where you need to be today.` : 'Pick a number and a date. Most goals can count themselves from what you log.', '<button class="btn go small" data-act="new:goals">New goal</button>') + `<div class="in"><div class="cols2" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,430px),1fr))">${Object.entries(by).map(([k, l]) => `<section><h2>${k}</h2>${l.map(g => goalHTML(g)).join('')}</section>`).join('') || '<p class="empty">No goals yet.</p>'}</div></div>` };

/* pipeline */
V.pipeline = () => { const tr = ui.track, l = all('pipeline').filter(p => p.track === tr), m = monday(today()), wk = all('pipeline').filter(p => p.appliedOn >= m && p.appliedOn <= add(m, 6)).length, tg = cfg().applyTarget;
  const live = l.filter(p => ['talking', 'proposal'].includes(p.stage)).reduce((a, p) => a + (+p.value || 0), 0), won = l.filter(p => p.stage === 'won').reduce((a, p) => a + (+p.value || 0), 0);
  const heard = l.filter(p => p.appliedOn && ['interview', 'offer'].includes(p.stage)).length, sent = l.filter(p => p.appliedOn).length;
  const figs = tr === 'job' ? [[`${wk} of ${tg}`, 'applications this week'], [sent, 'sent in total'], [heard, 'at interview or offer'], [l.filter(p => p.stage === 'saved').length, 'saved, not sent yet']] : [[l.filter(p => ['lead', 'talking', 'proposal'].includes(p.stage)).length, 'open conversations'], [gbp(live), 'being discussed'], [gbp(won), 'won'], [l.filter(p => p.next && p.next < today() && !['won', 'lost'].includes(p.stage)).length, 'follow-ups overdue']];
  return band(tr === 'job' ? 'Job hunt' : 'Business leads', '', `${seg('track', [['job', 'Jobs'], ['client', 'Business']], tr)}<button class="btn go small" data-act="new:pipeline:track=${tr}">${tr === 'job' ? 'Add a job' : 'Add a lead'}</button>`, `<div class="figs">${figs.map(([a, b]) => `<div><b class="num">${a}</b><span>${b}</span></div>`).join('')}</div>`)
    + `<div class="in"><div class="board">${STAGES[tr].map(([k, n]) => { const c = l.filter(p => p.stage === k).sort((a, b) => (a.next || '9') < (b.next || '9') ? -1 : 1); return `<section class="col" data-drop="stage:${k}"><div class="hd"><h3>${n} <span class="muted num">${c.length}</span></h3><button class="add" data-act="new:pipeline:track=${tr}&stage=${k}" aria-label="Add to ${n}">+</button></div>${c.map(p => `<button class="card" style="--c:${tr === 'job' ? statC.career : statC.business}" data-act="edit:pipeline:${p.id}" data-drag="pipeline:${p.id}"><b>${esc(p.org)}</b><small>${esc(p.title)}</small><span class="m">${p.value ? `<span>${gbp(+p.value)}</span>` : ''}${p.next ? `<span class="${p.next < today() && !['closed', 'won', 'lost'].includes(k) ? 'late' : ''}">${esc(p.nextAction || 'Follow up')} ${nice(p.next)}</span>` : ''}</span></button>`).join('')}</section>` }).join('')}</div><p class="muted" style="margin-top:8px">Follow-up dates appear on the planner. Drag a card to Applied and it counts towards the week.</p></div>` };

/* money */
const KINDS = { income: 'Income', business: 'Business income', expense: 'Spending', saving: 'Put into savings' };
V.money = () => { const m = ui.month, l = all('money').filter(x => x.date.startsWith(m)).sort((a, b) => a.date < b.date ? 1 : -1), s = k => l.filter(x => x.kind === k).reduce((a, x) => a + x.amount, 0), inn = s('income') + s('business'), out = s('expense'), sv = s('saving'), cats = {}, bud = cfg().budget;
  for (const x of l) if (x.kind === 'expense') cats[x.cat || 'Other'] = (cats[x.cat || 'Other'] || 0) + x.amount;
  const cl = Object.entries(cats).sort((a, b) => b[1] - a[1]), mx = cl[0]?.[1] || 1;
  return band(fmt(m + '-01', { month: 'long', year: 'numeric' }), '', '<button class="btn small" data-act="mon:-1">Back</button><button class="btn small" data-act="mon:0">This month</button><button class="btn small" data-act="mon:1">Next</button>', `<div class="figs"><div><b class="num">${gbp(inn)}</b><span>came in</span></div><div><b class="num">${gbp(out)}</b><span>${bud ? `spent of ${gbp(bud)}` : 'spent'}</span></div><div><b class="num">${gbp(sv)}</b><span>${inn ? `saved, ${Math.round(sv / inn * 100)}% of income` : 'saved'}</span></div><div><b class="num">${gbp(inn - out - sv)}</b><span>left over</span></div></div>`)
  + `<div class="in"><form class="form sec" data-form="money"><label class="f">Type<select id="mKind">${opts(Object.entries(KINDS), 'expense')}</select></label><label class="f">Amount, £<input id="mAmt" type="number" inputmode="decimal" step="0.01" min="0.01" required></label><label class="f">What for<input id="mLab" required maxlength="80"></label><label class="f">Category<input id="mCat" list="cats" maxlength="40"></label><label class="f">Date<input id="mDate" type="date" required value="${m === today().slice(0, 7) ? today() : m + '-01'}"></label><button class="btn go">Add</button><datalist id="cats">${[...new Set(['Rent', 'Food', 'Travel', 'Fun', 'Subscriptions', 'Business', ...all('money').map(x => x.cat).filter(Boolean)])].map(c => `<option value="${esc(c)}">`).join('')}</datalist></form>
  <div class="cols2 sec"><section><h2>Savings through ${YEAR}</h2><svg class="chart" id="saveChart" role="img" aria-label="Total saved by month. The same figures are in the table below."></svg></section><section><h2>Where it went</h2>${cl.map(([c, v]) => `<div class="hb"><span>${esc(c)}</span><i style="width:${v / mx * 100}%"></i><span class="num r">${gbp(v)}</span></div>`).join('') || '<p class="empty">No spending logged this month.</p>'}</section></div>
  <section class="sec"><h2>Every entry this month</h2>${l.length ? `<table><thead><tr><th>Date</th><th>What for</th><th>Type</th><th class="r">Amount</th></tr></thead><tbody>${l.map(x => `<tr><td class="num">${fmt(x.date)}</td><td><button class="link" style="padding:0" data-act="edit:money:${x.id}">${esc(x.label)}</button></td><td>${KINDS[x.kind]}</td><td class="num r">${gbp(x.amount)}</td></tr>`).join('')}</tbody></table>` : '<p class="empty">Nothing logged yet. Add your first entry above.</p>'}</section></div>` };
function drawSavings() {
  const el = $('#saveChart'); if (!el) return; const W = el.clientWidth, H = 230, L = 52, B = 26, g = all('goals').find(g => g.source === 'saved');
  let run = 0; const last = today() < `${YEAR}-01-01` ? 0 : Math.min(12, +today().slice(5, 7)), pts = [];
  run = all('money').filter(m => m.kind === 'saving' && inYear(m.date) && m.date < `${YEAR}-01-01`).reduce((a, m) => a + m.amount, 0); pts.push(run);
  for (let i = 1; i <= last; i++) { run += all('money').filter(m => m.kind === 'saving' && m.date.startsWith(`${YEAR}-${p2(i)}`)).reduce((a, m) => a + m.amount, 0); pts.push(run) }
  const tgt = g ? +g.target : 0, raw = Math.max(tgt, run, 100), st = [1, 2, 2.5, 5, 10].map(k => k * 10 ** Math.floor(Math.log10(raw / 4))).find(k => k * 4 >= raw), top = st * 4, x = i => L + i * (W - L - 12) / 12, y = v => 14 + (H - B - 14) * (1 - v / top);
  el.setAttribute('viewBox', `0 0 ${W} ${H}`);
  el.innerHTML = [0, 1, 2, 3, 4].map(i => `<path d="M${L} ${y(i * st)}H${W - 12}" stroke="#c3d9ec"/><text x="${L - 8}" y="${y(i * st) + 4}" text-anchor="end">${gbp(i * st)}</text>`).join('') + [1, 3, 6, 9, 12].map(i => `<text x="${x(i)}" y="${H - 6}" text-anchor="${i === 12 ? 'end' : 'middle'}">${fmt(`${YEAR}-${p2(i)}-01`, { month: 'short' })}</text>`).join('')
    + (tgt ? `<path d="M${x(0)} ${y(0)}L${x(12)} ${y(tgt)}" stroke="#152459" stroke-width="2" stroke-dasharray="5 5" fill="none"/><text x="${x(8)}" y="${y(tgt) + 18}" text-anchor="end" style="fill:#152459">On track for ${gbp(tgt)}</text>` : '')
    + `<path d="M${pts.map((v, i) => `${x(i)} ${y(v)}`).join('L')}" stroke="${statC.money}" stroke-width="3" fill="none" stroke-linejoin="round"/>` + pts.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="5" fill="${statC.money}" stroke="#fff" stroke-width="2"><title>${i ? fmt(`${YEAR}-${p2(i)}-01`, { month: 'long' }) : 'Before January'}: ${gbp(v)} saved</title></circle>`).join('');
}

/* health */
V.health = () => { const m = monday(ui.hw), ds = [0, 1, 2, 3, 4, 5, 6].map(i => add(m, i)), T = today(), day = S.days[T] || {}, hs = all('habits');
  const last = Array.from({ length: 28 }, (_, i) => add(T, i - 27)), spark = (k, max, c, u) => { const v = last.map(d => +S.days[d]?.[k] || 0), got = v.filter(Boolean); return `<section><h3>${u}${got.length ? `, average ${(got.reduce((a, b) => a + b) / got.length).toFixed(1).replace('.0', '')}` : ''}</h3><p class="muted small-t">Last 28 days</p><div class="spark" style="--c:${c};margin-top:10px">${v.map((n, i) => `<i class="${n ? '' : 'z'}" ${n ? `style="height:${Math.min(100, n / Math.max(max, ...v) * 100)}%"` : ''} title="${fmt(last[i])}: ${n || 'not logged'}"></i>`).join('')}</div></section>` };
  return band('Health', 'Tick what you did. Consistency beats intensity.', '<button class="btn small" data-act="hw:-7">Week before</button><button class="btn small" data-act="hw:0">This week</button><button class="btn small" data-act="hw:7">Week after</button>') + `<div class="in"><div class="cols2"><section><h2>${fmt(m)} to ${fmt(ds[6])}</h2><div class="hgrid" style="margin-top:14px"><span></span>${ds.map(d => `<b style="text-align:center;${d === T ? 'color:var(--blue)' : ''}">${fmt(d, { weekday: 'narrow' })}</b>`).join('')}<span></span>${hs.map(h => `<button class="link" style="padding:0;text-align:left;text-decoration:none;color:var(--ink)" data-act="edit:habits:${h.id}">${esc(h.title)}</button>${ds.map(d => { const y = !!S.days[d]?.habits?.[h.id]; return `<button class="tick" style="--c:${statC[h.stat]}" data-act="habit:${h.id}:${d}" aria-pressed="${y}" aria-label="${esc(h.title)}, ${fmt(d, { weekday: 'long' })}" ${d > T ? 'disabled' : ''}>${y ? '✓' : ''}</button>` }).join('')}<span class="num r">${habitWeek(h, m)}/${h.perWeek || 7}</span>`).join('')}</div><button class="link" data-act="new:habits">Add a habit</button></section>
  <section><h2>Log today</h2><div class="fg" style="margin-top:14px"><label class="f">Sleep, hours<input id="dSleep" data-day="sleep" type="number" inputmode="decimal" min="0" max="24" step="0.25" value="${esc(day.sleep)}"></label><label class="f">Steps<input id="dSteps" data-day="steps" type="number" inputmode="numeric" min="0" step="1" value="${esc(day.steps)}"></label><label class="f">Exercise, minutes<input id="dMove" data-day="move" type="number" inputmode="numeric" min="0" step="1" value="${esc(day.move)}"></label><label class="f">Running, km<input id="dKm" data-day="km" type="number" inputmode="decimal" min="0" step="0.1" value="${esc(day.km)}"></label></div><p class="small-t" style="margin-top:12px;font-weight:600">Energy, 1 low to 5 high</p>${five('energy', day.energy)}</section></div>
  <div class="cols2 sec" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr))">${spark('sleep', 9, statC.focus, 'Sleep in hours')}${spark('steps', 10000, statC.growth, 'Steps')}${spark('move', 60, statC.health, 'Exercise in minutes')}${spark('energy', 5, statC.career, 'Energy')}</div></div>` };

/* notes */
V.notes = () => { const l = all('notes').sort((a, b) => !!b.pinned - !!a.pinned || (a.updated < b.updated ? 1 : -1)); if (!S.notes[ui.note]) ui.note = l[0]?.id || ''; const n = S.notes[ui.note];
  return band('Notes', 'Start a line with a dash and you can send it to the board as a task.', '<button class="btn go small" data-act="newnote">New note</button>') + `<div class="in"><div class="notes"><div id="nList">${noteList(l)}</div>${n ? `<div><input id="nTitle" data-note="title" aria-label="Note title" placeholder="Untitled" value="${esc(n.title)}"><textarea id="nBody" data-note="body" aria-label="Note" placeholder="Write it down">${esc(n.body)}</textarea><div class="bar"><label class="f" style="display:flex;align-items:center;gap:10px">Show on planner<input id="nDate" type="date" data-note="date" style="margin:0;width:auto" value="${esc(n.date)}"></label><div class="acts"><button class="btn small" data-act="note2task">Send dashes to board</button><button class="btn small" data-act="pin">${n.pinned ? 'Unpin' : 'Pin'}</button><button class="btn small bad" data-act="del:notes:${n.id}">Delete</button></div></div></div>` : '<p class="empty">No notes yet. Make your first one.</p>'}</div></div>` };
const noteList = l => l.map(n => `<button class="nl" data-act="note:${n.id}" ${n.id === ui.note ? 'aria-current="true"' : ''}><b>${n.pinned ? 'Pinned: ' : ''}${esc(n.title || 'Untitled')}</b><small>${esc((n.body || 'Empty').slice(0, 60))}</small></button>`).join('');

/* stats */
V.stats = () => { const ev = xpEvents(), sc = scores(ev), T = today(), m = monday(T), wk = ev.filter(e => e[0] >= m && e[0] <= T), wsc = scores(wk), byDay = {}; for (const e of ev) byDay[e[0]] = (byDay[e[0]] || 0) + e[2];
  const s0 = monday(`${YEAR}-01-01`), hi = Math.max(40, ...Object.values(byDay)), pay = [['Small, medium or large task', '10, 25 or 60, to its stat'], ['Habit ticked', '5, to its stat'], ['25 minutes of focus', '10, to Focus'], ['Application sent', '15, to Career'], ['Job offer', '150, to Career'], ['Client won', '100, to Business'], ['Money put into savings', '20, to Money'], ['Daily win written down', '5, to Growth'], ['Goal hit', '150, to its stat']];
  const focus = [0, 1, 2, 3, 4, 5, 6].reduce((a, i) => a + (S.days[add(m, i)]?.focus || 0), 0), tdone = all('tasks').filter(t => t.doneAt >= m && t.status === 'done').length, low = [...STATS].sort((a, b) => sc[a[0]] - sc[b[0]])[0];
  return `<div class="band"><div class="in hero"><div><h1>Max all six</h1><p>${MAXXP.toLocaleString('en-GB')} XP fills a stat, about ${(MAXXP / 365).toFixed(1)} a day for a year. ${ev.length ? `${low[1]} needs you most right now.` : 'Finish one thing and the first wedge starts to fill.'}</p></div>${hexSVG(sc)}</div></div><div class="in">
  <div class="cols2"><section><h2>Where you stand</h2><table style="margin-top:10px"><thead><tr><th>Stat</th><th style="width:38%"></th><th class="r">Out of 100</th><th class="r">XP</th><th class="r">This week</th></tr></thead><tbody>${STATS.map(s => `<tr style="--c:${s[2]}"><td><b>${s[1]}</b></td><td><div class="prog"><i style="width:${pct(sc[s[0]])}%"></i>${yearPace() ? `<u style="left:${yearPace() * 100}%"></u>` : ''}</div></td><td class="r num">${pct(sc[s[0]])}</td><td class="r num">${sc[s[0]].toLocaleString('en-GB')}</td><td class="r num">${wsc[s[0]] ? '+' + wsc[s[0]] : '0'}</td></tr>`).join('')}</tbody></table></section>
  <section><h2>What pays</h2><table style="margin-top:10px"><tbody>${pay.map(p => `<tr><td>${p[0]}</td><td class="r">${p[1]}</td></tr>`).join('')}</tbody></table></section></div>
  <section class="sec"><h2>Your ${YEAR}, day by day</h2><div class="scroll" style="margin-top:12px"><div class="heat">${Array.from({ length: 53 * 7 }, (_, i) => { const d = add(s0, i), n = byDay[d] || 0; return `<i ${d.slice(0, 4) != YEAR ? 'style="background:none"' : n ? `style="background:color-mix(in srgb,#2340e8 ${25 + Math.round(75 * Math.min(1, n / hi))}%,#e9f6ff)"` : ''} title="${fmt(d)}: ${n} XP"></i>` }).join('')}</div></div><p class="muted small-t">January on the left, December on the right. Darker means more XP that day.</p></section>
  <section class="sec"><h2>Weekly review</h2><p style="margin:8px 0 16px;max-width:65ch">This week: ${plural(tdone, 'task')} done, ${(focus / 60).toFixed(1)} of ${cfg().focusTarget} focus hours, ${plural(all('pipeline').filter(p => p.appliedOn >= m).length, 'application')} sent, ${gbp(all('money').filter(x => x.kind === 'saving' && x.date >= m && x.date <= T).reduce((a, x) => a + x.amount, 0))} saved.</p>
  <form data-form="review" class="fg"><label class="f">What moved?<textarea id="r1" rows="3"></textarea></label><label class="f">What got in the way?<textarea id="r2" rows="3"></textarea></label><label class="f full">Three things for next week, one per line. They go on the board.<textarea id="r3" rows="3"></textarea></label><div><button class="btn go">Save review</button></div></form></section></div>` };

/* ---------- focus timer ---------- */
let timer = null; try { timer = JSON.parse(localStorage.getItem(LS + '-timer')) } catch { }
const saveTimer = () => { try { timer ? localStorage.setItem(LS + '-timer', JSON.stringify(timer)) : localStorage.removeItem(LS + '-timer') } catch { } };
const left = () => timer ? Math.max(0, timer.end - Date.now()) : 25 * 6e4, clock = ms => { const s = Math.ceil(ms / 1000); return `${p2(Math.floor(s / 60))}:${p2(s % 60)}` };
const timerHTML = () => { const open = all('tasks').filter(t => t.status !== 'done' && t.status !== 'ideas').sort((a, b) => (a.due || '9') < (b.due || '9') ? -1 : 1).slice(0, 40), f = S.days[today()]?.focus || 0; return `<div class="timer"><h2>Focus</h2><div class="big" id="clock" role="timer">${clock(left())}</div>${timer ? `<p style="margin-bottom:12px">${esc(S.tasks[timer.task]?.title || 'Deep work')}</p><button class="btn go" data-act="stop">Stop and log it</button>` : `<select id="fTask" aria-label="What are you working on?">${opts([['', 'What are you working on?'], ...open.map(t => [t.id, t.title])], '')}</select><div class="acts"><button class="btn go" data-act="start:25">25 min</button><button class="btn" data-act="start:50">50 min</button><button class="btn" data-act="start:90">90 min</button></div>`}<p class="small-t" style="margin-top:12px">${f ? `${plural(f, 'minute')} logged today` : 'Finished sessions fill your Focus stat.'}</p></div>` };
const dayPatch = (d, p, msg) => tx([['days', d, { ...(S.days[d] || {}), ...p }]], msg);
function stopTimer() { const t = timer, mins = Math.round((Math.min(Date.now(), t.end) - t.start) / 6e4), d = iso(new Date(t.start)); timer = null; saveTimer(); if (mins < 1) { render(); return toast('Stopped. Under a minute, so nothing was logged.') } dayPatch(d, { focus: (S.days[d]?.focus || 0) + mins }, `${plural(mins, 'minute')} logged`) }
setInterval(() => { if (!timer) return; const c = $('#clock'); if (c) c.textContent = clock(left()); document.title = clock(left()) + ' Max27'; if (!left() && ready) { stopTimer(); document.title = 'Max27' } }, 1000);

/* ---------- editing ---------- */
const statO = STATS.map(s => [s[0], s[1]]);
const FORMS = {
  tasks: ['task', t => [['title', 'Task', 'text', 1], ['status', 'Column', COLS], ['project', 'Project', projOpts('None')], ['start', 'Starts', 'date'], ['due', 'Due', 'date'], ['time', 'Time', 'time'], ['repeat', 'Repeats', [['', 'Never'], ['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly']]], ['stat', 'Fills', statO], ['size', 'Size', [['S', 'Small, 10 XP'], ['M', 'Medium, 25 XP'], ['L', 'Large, 60 XP']]], ['goal', 'Counts towards goal', [['', 'None'], ...all('goals').map(g => [g.id, g.title])]], ['after', 'Waits on', [['', 'Nothing'], ...all('tasks').filter(x => x.id !== t.id && x.status !== 'done').map(x => [x.id, x.title])]], ['top', 'Top priority', 'check'], ['notes', 'Notes', 'area']]],
  projects: ['project', () => [['title', 'Project', 'text', 1], ['stat', 'Fills', statO], ['notes', 'What does finished look like?', 'area']]],
  goals: ['goal', () => [['title', 'Goal', 'text', 1], ['stat', 'Fills', statO], ['deadline', 'By', 'date'], ['source', 'How it is counted', [['manual', 'I update it myself'], ['tasks', 'Linked tasks done'], ['saved', 'Money put into savings'], ['revenue', 'Business income'], ['applied', 'Applications sent'], ['focus', 'Focus hours'], ...all('habits').map(h => ['habit:' + h.id, 'Habit: ' + h.title])]], ['project', 'Count tasks from', projOpts('Only tasks linked to this goal')], ['target', 'Target', 'number'], ['unit', 'Unit, such as £ or km', 'text'], ['current', 'Where it is now', 'number'], ['from', 'Counting from', 'date'], ['why', 'Why it matters', 'area']]],
  habits: ['habit', () => [['title', 'Habit', 'text', 1], ['stat', 'Fills', statO], ['perWeek', 'Times a week', 'number']]],
  pipeline: ['entry', p => [['org', p.track === 'job' ? 'Employer' : 'Person or company', 'text', 1], ['title', p.track === 'job' ? 'Role' : 'What they need', 'text'], ['stage', 'Stage', STAGES[p.track]], ['value', p.track === 'job' ? 'Salary, £' : 'Worth, £', 'number'], ['nextAction', 'Next step', 'text'], ['next', 'When', 'date'], ['appliedOn', p.track === 'job' ? 'Applied on' : null, 'date'], ['link', 'Link', 'url'], ['notes', 'Notes', 'area']].filter(f => f[1])],
  money: ['entry', () => [['label', 'What for', 'text', 1], ['kind', 'Type', Object.entries(KINDS)], ['amount', 'Amount, £', 'number', 1], ['cat', 'Category', 'text'], ['date', 'Date', 'date', 1]]]
};
const NEW = { tasks: () => ({ status: 'todo', stat: S.projects[ui.fproj]?.stat || 'career', size: 'M', project: ui.fproj, order: Date.now() }), projects: () => ({ stat: 'business', order: Date.now() }), goals: () => ({ stat: 'growth', source: 'manual', target: 1, current: 0, from: today() > `${YEAR}-01-01` ? today() : `${YEAR}-01-01`, deadline: `${YEAR}-12-31` }), habits: () => ({ stat: 'health', perWeek: 7 }), pipeline: () => ({ track: ui.track, stage: '' }), money: () => ({ kind: 'expense', date: today() }) };
let ed = null; const dlg = $('#dlg');
const show = h => { dlg.innerHTML = h; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0 };
function edit(c, id, seed) {
  if (c === 'notes') { ui.note = id; dlg.close(); location.hash = 'notes'; return render() }
  const o = id ? S[c][id] : { ...NEW[c](), ...seed }; if (!o) return; if (c === 'pipeline' && !o.stage) o.stage = STAGES[o.track][0][0];
  ed = { c, id, base: o }; const [n, F] = FORMS[c], fs = F(o);
  show(`<form data-form="edit" novalidate><h2>${id ? 'Edit' : 'New'} ${c === 'pipeline' ? (o.track === 'job' ? 'job' : 'lead') : n}</h2><div class="fg">${fs.map(([k, l, t, req], i) => t === 'check' ? `<label class="f check"><input type="checkbox" id="e_${k}" ${o[k] ? 'checked' : ''}>${l}</label>` : `<label class="f ${t === 'area' || !i ? 'full' : ''}">${l}${Array.isArray(t) ? `<select id="e_${k}">${opts(t, o[k])}</select>` : t === 'area' ? `<textarea id="e_${k}" rows="3">${esc(o[k])}</textarea>` : `<input id="e_${k}" type="${t}" ${t === 'number' ? 'step="any" min="0" inputmode="decimal"' : ''} ${req ? 'required' : ''} value="${esc(o[k])}" ${!i ? 'autofocus' : ''}>`}</label>`).join('')}</div>${o.link && /^https:\/\//.test(o.link) ? `<p style="margin-top:12px"><a href="${esc(o.link)}" target="_blank" rel="noopener">Open the link</a></p>` : ''}<p id="err" role="alert"></p><div class="ft"><span>${id ? `<button type="button" class="btn bad" data-act="del:${c}:${id}">Delete</button>` : ''}</span><span class="acts"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn go">Save</button></span></div></form>`);
}
function readForm() { const o = { ...ed.base }; for (const [k, , t] of FORMS[ed.c][1](ed.base)) { const el = $('#e_' + k); if (el) o[k] = t === 'check' ? el.checked : t === 'number' ? (el.value === '' ? '' : +el.value) : el.value.trim() } return o }
function saveEdit() {
  const { c, id, base } = ed, o = readForm(), err = m => { $('#err').textContent = m };
  if (!(o.title || o.org || o.label)) return err('Give it a name first.');
  if (c === 'tasks') { if (o.start && !o.due) o.due = o.start; if (o.start && o.start > o.due) return err('The start date is after the due date.'); if (o.repeat && !o.due) return err('A repeating task needs a due date.');
    for (let x = S.tasks[o.after], n = 0; x && n < 200; x = S.tasks[x.after], n++) if (x.id === id) return err('Those two tasks would be waiting on each other.') }
  if (c === 'money' && !(o.amount > 0 && o.date)) return err('Add an amount above zero and a date.');
  if (c === 'goals' && !(o.target > 0) && o.source !== 'tasks') return err('The target needs to be above zero.');
  if (c === 'habits') o.perWeek = Math.min(7, Math.max(1, Math.round(o.perWeek || 7)));
  const nid = id || uid(); let ops = [[c, nid, o]];
  if (c === 'tasks') { const st = o.status; ops = id && o.due && base.due && o.due !== base.due ? shiftOps({ ...o, id: nid }, o.start, o.due) : ops; const so = statusOps({ ...ops[0][2], status: base.status, doneAt: base.doneAt }, st); ops = [[c, nid, so[0][2]], ...ops.slice(1), ...so.slice(1)] }
  if (c === 'pipeline') { const s = o.stage; ops = [[c, nid, { ...stageOp({ ...o, stage: base.stage }, s), ...(o.appliedOn && { appliedOn: o.appliedOn }) }]] }
  dlg.close(); tx(ops, 'Saved');
}
function del(c, id) {
  const ops = [[c, id, null]]; if (c === 'projects') for (const t of all('tasks')) if (t.project === id) ops.push(['tasks', t.id, { ...t, project: '' }]);
  dlg.close(); tx(ops, c === 'projects' && ops.length > 1 ? `Project deleted. ${plural(ops.length - 1, 'task')} kept without a project` : 'Deleted');
}
/* "Call Sam fri 2pm #career !" */
function parseQuick(s) {
  const o = { ...NEW.tasks(), project: '' }, T = today(); let m; const take = r => { m = s.match(r); if (m) s = s.replace(m[0], ' '); return m };
  if (take(/#(career|business|health|focus|money|growth)\b/i)) o.stat = m[1].toLowerCase();
  if (take(/(^|\s)!+(?=\s|$)/)) o.top = true;
  if (take(/\b([01]?\d|2[0-3]):([0-5]\d)\b/)) o.time = p2(m[1]) + ':' + m[2]; else if (take(/\b(1[0-2]|[1-9])\s?(am|pm)\b/i)) o.time = p2(+m[1] % 12 + (m[2].toLowerCase() === 'pm' ? 12 : 0)) + ':00';
  const mon = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' '), dm = (d, k) => { let y = new Date().getFullYear(), r = `${y}-${p2(k)}-${p2(d)}`; if (r < T) r = `${y + 1}${r.slice(4)}`; return iso(D(r)) === r ? r : '' };
  if (take(/\b(today|tonight)\b/i)) o.due = T; else if (take(/\b(tomorrow|tmr)\b/i)) o.due = add(T, 1);
  else if (take(/\b(\d{1,2})(?:st|nd|rd|th)?\s(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i)) o.due = dm(m[1], mon.indexOf(m[2].toLowerCase()) + 1);
  else if (take(/\b(\d{1,2})\/(\d{1,2})\b/) && +m[2] >= 1 && +m[2] <= 12) o.due = dm(m[1], m[2]);
  else if (take(/\b(?:next |on )?(mon|tue|wed|thu|fri|sat|sun)(?:day|s|sday|nesday|rs|rsday|urday)?\b/i)) { const w = 'sun mon tue wed thu fri sat'.split(' ').indexOf(m[1].toLowerCase()); o.due = add(T, ((w - D(T).getDay() + 7) % 7) || 7) }
  if (o.time && !o.due) o.due = T;
  o.title = s.replace(/\s+/g, ' ').trim(); return o;
}
function search() { show(`<h2>Search everything</h2><input id="q" type="search" autofocus autocomplete="off" aria-label="Search" placeholder="Tasks, notes, jobs, goals"><div id="hits" style="margin-top:12px;min-height:200px"></div><div class="ft"><span></span><button class="btn" data-act="close">Close</button></div>`) }
function hits(q) { q = q.toLowerCase().trim(); const L = { tasks: 'Task', projects: 'Project', goals: 'Goal', habits: 'Habit', pipeline: 'Pipeline', notes: 'Note', money: 'Money' }, r = []; if (q) for (const c in L) for (const o of all(c)) if ([o.title, o.org, o.label, o.body, o.notes, o.cat].join(' ').toLowerCase().includes(q)) r.push([c, o]); $('#hits').innerHTML = q ? r.slice(0, 40).map(([c, o]) => `<div class="row"><button class="t" data-act="edit:${c}:${o.id}">${esc([o.org, o.title, o.label].filter(Boolean).join(', ') || 'Untitled')}<small>${L[c]}</small></button></div>`).join('') || '<p class="empty">No matches. Try a shorter word.</p>' : '' }
function settings() { const c = cfg(); show(`<form data-form="settings"><h2>Settings</h2><div class="fg"><label class="f">Applications a week<input id="sApply" type="number" min="1" value="${c.applyTarget}"></label><label class="f">Focus hours a week<input id="sFocus" type="number" min="1" value="${c.focusTarget}"></label><label class="f">Monthly spending limit, £<input id="sBud" type="number" min="0" value="${c.budget || ''}"></label></div><div class="ft"><span></span><button class="btn go">Save</button></div></form><h3 style="margin-top:24px">Backup</h3><p class="muted" style="margin:6px 0 10px">${mode === 'cloud' ? 'Your data is saved to your account and follows you between devices.' : 'Your data is saved in this browser only. Clearing the browser clears it, so keep a backup.'}</p><textarea id="bak" rows="3" aria-label="Backup text" placeholder="Paste a backup here to restore it"></textarea><div class="acts" style="margin-top:10px"><button class="btn" data-act="copybak">Copy backup</button><button class="btn" data-act="restore">Restore from text</button><button class="btn" data-act="close">Close</button></div><p id="err" role="alert"></p>`) }

/* ---------- starter plan: generic, and only when asked for ---------- */
function starter() {
  const o = [], w = n => add('2027-01-04', n), P = (id, title, stat, i) => o.push(['projects', id, { title, stat, order: i }]);
  P('p-job', 'Land the job', 'career', 1); P('p-biz', 'Build the business', 'business', 2); P('p-fit', 'Get fit', 'health', 3); P('p-cash', 'Sort the money', 'money', 4);
  [['a', 'Refresh CV and LinkedIn', 'p-job', 'career', 0, 5, 'M'], ['b', 'List 30 target employers', 'p-job', 'career', 7, 11, 'M', 'a'], ['c', 'Practise interviews', 'p-job', 'career', 14, 39, 'L', 'b'], ['d', 'Talk to 10 possible customers', 'p-biz', 'business', 0, 18, 'L'], ['e', 'Set the offer and price', 'p-biz', 'business', 19, 25, 'M', 'd'], ['f', 'Launch', 'p-biz', 'business', 26, 60, 'L', 'e'], ['g', 'Win the first paying customer', 'p-biz', 'business', 61, 88, 'L', 'f'], ['h', 'Pick a training plan', 'p-fit', 'health', 0, 1, 'S'], ['i', 'Block 1: build the base', 'p-fit', 'health', 2, 44, 'L', 'h'], ['j', 'List every subscription and cancel three', 'p-cash', 'money', 0, 3, 'S'], ['k', 'Set up an automatic transfer to savings', 'p-cash', 'money', 4, 6, 'S', 'j']]
    .forEach(([id, title, project, stat, s, e, size, after], i) => o.push(['tasks', 't-' + id, { title, project, stat, size, start: w(s), due: w(e), status: 'todo', order: i, after: after ? 't-' + after : '' }]));
  [['x', 'Exercise', 'health', 4], ['y', 'Learn something', 'growth', 5], ['z', 'One work or income action', 'career', 5]].forEach(([i, title, stat, perWeek]) => o.push(['habits', 'h-' + i, { title, stat, perWeek }]));
  const G = (id, title, stat, source, target, unit, deadline, x) => o.push(['goals', 'g-' + id, { title, stat, source, target, unit, deadline, current: 0, from: '2027-01-01', ...x }]);
  G('1', 'Accept a job offer', 'career', 'manual', 1, 'offer', '2027-06-30'); G('2', 'Send 200 applications', 'career', 'applied', 200, '', '2027-06-30'); G('3', 'Earn from the business', 'business', 'revenue', 1000, '£', '2027-12-31'); G('4', 'Save', 'money', 'saved', 2000, '£', '2027-12-31'); G('5', 'Exercise 180 times', 'health', 'habit:h-x', 180, '', '2027-12-31');
  tx(o, 'Starter plan loaded. Every number is a placeholder, so change them');
}

/* ---------- actions ---------- */
const A = {
  undo, search, settings, starter, close: () => dlg.close(), stop: stopTimer,
  new: (c, q) => edit(c, null, Object.fromEntries(new URLSearchParams(q || ''))), edit: (c, id) => edit(c, id), del,
  tick: id => setStatus(id, S.tasks[id].status === 'done' ? 'todo' : 'done'),
  habit: (h, d) => dayPatch(d, { habits: { ...(S.days[d]?.habits || {}), [h]: !S.days[d]?.habits?.[h] } }),
  five: (k, v, d) => dayPatch(d, { [k]: S.days[d]?.[k] == v ? '' : +v }),
  pmode: m => { ui.pmode = m; render() }, step: n => { ui.date = n === '0' ? today() : ui.pmode === 'week' ? add(ui.date, 7 * n) : addMonth(ui.date.slice(0, 7) + '-01', ui.pmode === 'year' ? 12 * n : +n); render() },
  day: d => { const l = on(entries(), d); show(`<h2>${fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>${l.map(e => `<div class="row">${dot(e.stat)}<button class="t" data-act="edit:${e.c}:${e.id}">${esc(e.title)}<small>${e.time ? esc(e.time) : e.a !== e.b ? `${fmt(e.a)} to ${fmt(e.b)}` : ''}</small></button></div>`).join('') || '<p class="empty">Nothing on this day.</p>'}<div class="ft"><button class="btn" data-act="close">Close</button><button class="btn go" data-act="new:tasks:due=${d}">Add a task</button></div>`) },
  zoom: z => { ui.zoom = +z; ui.gx = null; render() }, track: t => { ui.track = t; render() }, mon: n => { ui.month = n === '0' ? today().slice(0, 7) : addMonth(ui.month + '-01', +n).slice(0, 7); render() },
  hw: n => { ui.hw = n === '0' ? today() : add(ui.hw, +n); render() }, start: m => { timer = { start: Date.now(), end: Date.now() + m * 6e4, task: $('#fTask')?.value || '' }; saveTimer(); render() },
  goaldone: id => { const g = S.goals[id]; patch('goals', id, { doneAt: g.doneAt ? '' : today() }, g.doneAt ? 'Goal reopened' : `Goal hit. 150 XP to ${statN[g.stat]}`) },
  bump: id => { const g = S.goals[id]; show(`<form data-form="bump" data-id="${esc(id)}"><h2>${esc(g.title)}</h2><label class="f">Where is it now?<input id="bumpV" type="number" step="any" min="0" autofocus value="${esc(g.current)}"></label><div class="ft"><button type="button" class="btn" data-act="close">Cancel</button><button class="btn go">Save</button></div></form>`) },
  newnote: () => { const id = uid(); ui.note = id; tx([['notes', id, { title: '', body: '', updated: new Date().toISOString() }]]); $('#nTitle')?.focus() }, note: id => { ui.note = id; render() }, pin: () => patch('notes', ui.note, { pinned: !S.notes[ui.note].pinned }),
  note2task: () => { const n = S.notes[ui.note], ls = (n.body || '').split('\n').filter(l => /^\s*[-*]\s+\S/.test(l)); if (!ls.length) return toast('Start a line with a dash first, like "- Call the bank".'); tx([...ls.map((l, i) => ['tasks', uid() + i, { ...parseQuick(l.replace(/^\s*[-*]\s+/, '')), order: Date.now() + i }]).filter(o => o[2].title), ['notes', n.id, { ...n, body: n.body.replace(/^(\s*)[-*]\s+(?=\S)/gm, '$1On board: ') }]], `${plural(ls.length, 'task')} added to the board`) },
  copybak: () => { const t = JSON.stringify(S); $('#bak').value = t; navigator.clipboard?.writeText(t).then(() => toast('Backup copied. Paste it somewhere safe'), () => { $('#bak').select(); toast('Backup is in the box. Copy it from there') }) },
  restore: () => { let j; try { j = JSON.parse($('#bak').value) } catch { return $('#err').textContent = 'That is not a Max27 backup. Paste the whole text, from { to }.' } const ops = []; for (const c of NAMES) for (const id in j?.[c] || {}) { const v = j[c][id]; if (v && typeof v === 'object' && /^[\w-]+$/.test(id)) ops.push([c, id, v]) } if (!ops.length) return $('#err').textContent = 'No Max27 data found in that text.'; dlg.close(); tx(ops, `${plural(ops.length, 'item')} restored`) }
};
let noClick = 0;
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) return; if (Date.now() - noClick < 250) return e.preventDefault(); const [a, ...r] = b.dataset.act.split(':'); A[a]?.(...r) });
document.addEventListener('submit', e => { e.preventDefault(); const f = e.target.dataset.form;
  if (f === 'edit') saveEdit();
  if (f === 'quick') { const o = parseQuick($('#quick').value); if (!o.title) return $('#quick').focus(); $('#quick').value = ''; tx([['tasks', uid(), o]], o.due ? `Added for ${nice(o.due)}` : 'Added to the board'); $('#quick').focus() }
  if (f === 'money') { const v = i => $('#m' + i).value.trim(), o = { kind: v('Kind'), amount: +v('Amt'), label: v('Lab'), cat: v('Cat'), date: v('Date') }; if (!(o.amount > 0)) return; $('#mAmt').value = $('#mLab').value = $('#mCat').value = ''; tx([['money', uid(), o]], 'Added') }
  if (f === 'bump') { const id = e.target.dataset.id, v = +$('#bumpV').value; dlg.close(); patch('goals', id, { current: v, ...(v >= S.goals[id].target && { doneAt: today() }) }, v >= S.goals[id].target ? 'Goal hit. 150 XP' : 'Updated') }
  if (f === 'settings') { const o = { ...cfg(), applyTarget: +$('#sApply').value || 5, focusTarget: +$('#sFocus').value || 10, budget: +$('#sBud').value || 0 }; dlg.close(); tx([['settings', 'main', o]], 'Saved') }
  if (f === 'review') { const v = i => $('#r' + i).value.trim(); if (!v(1) && !v(2) && !v(3)) return toast('Write something first.'); const next = v(3).split('\n').map(s => s.replace(/^[-*\s]+/, '')).filter(Boolean), T = today(); const ops = [['notes', uid(), { title: `Review, week of ${fmt(monday(T))}`, body: `What moved\n${v(1)}\n\nWhat got in the way\n${v(2)}\n\nNext week\n${next.join('\n')}`, date: T, updated: new Date().toISOString() }], ...next.map((s, i) => ['tasks', uid() + i, { ...NEW.tasks(), ...parseQuick(s), top: true }])]; [1, 2, 3].forEach(i => $('#r' + i).value = ''); tx(ops, 'Review saved to notes') }
});
document.addEventListener('change', e => { const d = e.target.dataset; if (d.ui) { ui[d.ui] = e.target.value; render() } if (d.day) { const v = e.target.value.trim(); dayPatch(today(), { [d.day]: e.target.type === 'number' ? (v === '' ? '' : +v) : v }, 'Logged') } if (d.note === 'date') patch('notes', ui.note, { date: e.target.value }) });
/* notes save as you type without redrawing the editor */
let nt; document.addEventListener('input', e => { if (e.target.id === 'q') return hits(e.target.value); const k = e.target.dataset.note; if (!k || k === 'date' || !S.notes[ui.note]) return; const id = ui.note; S.notes[id] = { ...S.notes[id], [k]: e.target.value, updated: new Date().toISOString() }; clearTimeout(nt); nt = setTimeout(() => push('notes', id), 600); $('#nList').innerHTML = noteList(all('notes').sort((a, b) => !!b.pinned - !!a.pinned || (a.updated < b.updated ? 1 : -1))) });
addEventListener('pagehide', () => { if (S.notes[ui.note] && nt) push('notes', ui.note) });
document.addEventListener('keydown', e => {
  const g = e.target.dataset?.gantt; if (g && /Arrow(Left|Right)/.test(e.key)) { e.preventDefault(); const t = S.tasks[g], n = e.key === 'ArrowLeft' ? -1 : 1, s = t.start || t.due; const due = add(t.due, n), st = e.shiftKey ? s : add(s, n); if (due >= st) { tx(shiftOps(t, st, due), `${fmt(st)} to ${fmt(due)}`); $(`[data-gantt="${CSS.escape(g)}"]`)?.focus() } return }
  if ((e.key === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))) { e.preventDefault(); search() }
});
dlg.addEventListener('click', e => { if (e.target === dlg && !ed) dlg.close() }); dlg.addEventListener('close', () => { ed = null; dlg.innerHTML = ''; render() });

/* ---------- drag: one system for mouse, pen and touch (press and hold) ---------- */
let dr = null;
const endDrag = () => { if (!dr) return; clearTimeout(dr.t); dr.ghost?.remove(); dr.el.classList.remove('lift'); $$('.over').forEach(x => x.classList.remove('over')); dr = null };
function lift(x, y) { const r = dr.el.getBoundingClientRect(), g = dr.el.cloneNode(true); g.classList.add('ghost'); g.style.width = Math.min(260, Math.max(150, r.width)) + 'px'; g.removeAttribute('data-act'); document.body.append(g); dr.el.classList.add('lift'); Object.assign(dr, { on: 1, ghost: g, dx: Math.min(dr.x - r.left, 140), dy: dr.y - r.top }); track(x, y) }
function track(x, y) { dr.ghost.style.left = x - dr.dx + 'px'; dr.ghost.style.top = y - dr.dy + 'px'; $$('.over').forEach(o => o.classList.remove('over')); dr.over = document.elementsFromPoint(x, y).find(q => q.matches('[data-drop]')); dr.over?.classList.add('over'); const b = dr.el.closest('.board'); if (b) { const r = b.getBoundingClientRect(); if (x > r.right - 40) b.scrollLeft += 14; if (x < r.left + 40) b.scrollLeft -= 14 } if (y > innerHeight - 50) scrollBy(0, 12); if (y < 90) scrollBy(0, -12) }
document.addEventListener('pointerdown', e => {
  if (e.button) return; const g = e.target.closest('[data-gantt]');
  if (g && e.pointerType !== 'touch') { const r = g.getBoundingClientRect(); dr = { g, el: g, x: e.clientX, id: g.dataset.gantt, w: r.width, size: r.width > 16 && e.clientX > r.right - 10, n: 0 }; g.setPointerCapture(e.pointerId); return }
  const el = e.target.closest('[data-drag]'); if (!el) return; dr = { el, from: el.closest('.month') && document.elementsFromPoint(e.clientX, e.clientY).find(q => q.matches('.day'))?.dataset.drop.slice(5), x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch' }; if (dr.touch) dr.t = setTimeout(() => dr && lift(dr.x, dr.y), 320);
});
document.addEventListener('pointermove', e => { if (!dr) return;
  if (dr.g) { const n = Math.round((e.clientX - dr.x) / ui.zoom); dr.moved ||= Math.abs(e.clientX - dr.x) > 4; if (!dr.moved) return; const t = S.tasks[dr.id], len = diff(t.start || t.due, t.due); dr.n = dr.size ? Math.max(-len, n) : n; if (dr.size) dr.g.style.width = Math.max(8, dr.w + dr.n * ui.zoom) + 'px'; else dr.g.style.transform = `translateX(${dr.n * ui.zoom}px)`; return }
  const far = Math.hypot(e.clientX - dr.x, e.clientY - dr.y); if (!dr.on) { if (dr.touch) { if (far > 9) endDrag() } else if (far > 5) lift(e.clientX, e.clientY); return } track(e.clientX, e.clientY) });
document.addEventListener('touchmove', e => { if (dr?.on) e.preventDefault() }, { passive: false });
document.addEventListener('contextmenu', e => { if (dr?.touch) e.preventDefault() });
document.addEventListener('pointercancel', () => { const g = dr?.g; endDrag(); if (g) render() });
document.addEventListener('pointerup', e => { if (!dr) return; const x = dr;
  if (x.g) { dr = null; if (!x.moved) return; noClick = Date.now(); if (!x.n) return render(); const t = S.tasks[x.id], s = t.start || t.due, a = x.size ? s : add(s, x.n), b = add(t.due, x.n), ops = shiftOps(t, a, b); return tx(ops, `${fmt(a)} to ${fmt(b)}` + (ops.length > 1 ? `. ${plural(ops.length - 1, 'later task')} moved too` : '')) }
  const over = x.over, was = x.on; endDrag(); if (!was) return; noClick = Date.now(); if (!over) return;
  const [c, id, from] = x.el.dataset.drag.split(':'), [k, v] = over.dataset.drop.split(':');
  if (k === 'date') moveTo(c, id, v, x.from || from);
  if (k === 'stage') { const p = S.pipeline[id]; if (p && p.stage !== v) tx([[c, id, stageOp(p, v)]], `Moved to ${STAGES[p.track].find(s => s[0] === v)[1]}`) }
  if (k === 'status') { const t = S.tasks[id]; if (!t) return; const cs = [...over.querySelectorAll('.card')].filter(q => q !== x.el), i = cs.findIndex(q => { const r = q.getBoundingClientRect(); return e.clientY < r.top + r.height / 2 }), od = q => S.tasks[q?.dataset.drag.split(':')[1]]?.order || 0; const order = !cs.length ? Date.now() : i < 0 ? od(cs.at(-1)) + 1 : i ? (od(cs[i - 1]) + od(cs[i])) / 2 : od(cs[0]) - 1; const ops = t.status === v ? [['tasks', id, t]] : statusOps(t, v); ops[0][2] = { ...ops[0][2], order }; tx(ops, t.status === v ? '' : v === 'done' ? `Done. ${SIZE[t.size] || 25} XP to ${statN[t.stat]}` : `Moved to ${COLS.find(q => q[0] === v)[1]}`) }
});

/* ---------- render ---------- */
let shown = '', stale = false;
function render(remote) {
  if (!ready) return;
  const root = $('#view'), f = document.activeElement, typing = root.contains(f) && /INPUT|TEXTAREA/.test(f.tagName) && f.type !== 'checkbox';
  if (remote && (typing || dr || dlg.open)) { stale = true; return }
  stale = false; const v = view(), same = shown === v, keep = {}, gw = $('#gwrap'), bx = $('.board')?.scrollLeft;
  if (same) root.querySelectorAll('input[id]:not([data-day]):not([data-note]),textarea[id]:not([data-day]):not([data-note]),#mKind,#fTask').forEach(e => keep[e.id] = e.value);
  if (gw) ui.gx = [gw.scrollLeft, gw.scrollTop];
  const fid = root.contains(f) && (f.id ? '#' + CSS.escape(f.id) : f.dataset.act ? `[data-act="${CSS.escape(f.dataset.act)}"]` : ''), sel = typing && f.type !== 'number' && f.type !== 'date' ? f.selectionStart : null;
  root.innerHTML = V[v](); shown = v;
  if (same) { for (const k in keep) { const e = $('#' + k); if (e) e.value = keep[k] } if (fid) { const e = root.querySelector(fid); e?.focus({ preventScroll: true }); if (sel != null) try { e.setSelectionRange(sel, sel) } catch { } } if (bx) $('.board').scrollLeft = bx } else { scrollTo(0, 0); if (v === 'board' && innerWidth < 760) $('.board').scrollLeft = $$('.col')[1].offsetLeft - 16 }
  const g = $('#gwrap'); if (g) { if (same && ui.gx) [g.scrollLeft, g.scrollTop] = ui.gx; else g.scrollLeft = Math.max(0, parseFloat($('#gnow').style.left) - 60) }
  $('#nav').innerHTML = Object.entries(VIEWS).map(([k, l]) => `<a href="#${k}" ${k === v ? 'aria-current="page"' : ''}>${l}</a>`).join('');
  const cur = $('#nav [aria-current]'), nav = $('#nav'); if (cur) nav.scrollLeft = cur.offsetLeft - nav.offsetLeft - 60;
  drawSavings();
}
addEventListener('hashchange', () => render()); addEventListener('resize', drawSavings);
document.addEventListener('focusout', () => setTimeout(() => stale && render(true), 50));
let dayNow = today(); setInterval(() => { if (today() !== dayNow) { if (ui.date === dayNow) ui.date = today(); if (ui.hw === dayNow) ui.hw = today(); dayNow = today(); render(true) } }, 3e4);

/* ---------- boot ---------- */
function bootLocal(msg) { mode = 'local'; try { const j = JSON.parse(localStorage.getItem(LS)); for (const n of NAMES) Object.assign(S[n], j?.[n]) } catch { } ready = true; render(); status(msg || '') }
async function boot() {
  $('#nav').innerHTML = Object.entries(VIEWS).map(([k, l]) => `<a href="#${k}">${l}</a>`).join('');
  if (!window.claude?.use) return bootLocal();
  const slow = setTimeout(() => status('Still connecting to your saved data'), 10000);
  try { db = await window.claude.use('db') } catch { db = null }
  if (!db) { clearTimeout(slow); return bootLocal('Your account storage is not available here. Changes stay in this browser') }
  mode = 'cloud'; const got = new Set();
  for (const n of NAMES) db.collection(n).onSnapshot(s => {
    const seen = new Set(); for (const d of s.docs) { seen.add(d.id); if (!pending[n + '/' + d.id] && !failed[n + '/' + d.id]) S[n][d.id] = { ...d.data(), id: d.id } }
    if (!s.metadata?.fromCache) { for (const id in S[n]) if (!seen.has(id) && !pending[n + '/' + id] && !failed[n + '/' + id]) delete S[n][id]; got.add(n) }
    if (got.size === NAMES.length && !ready) { clearTimeout(slow); ready = true; status(''); render(); restoreDraft() } else render(true);
  }, () => { clearTimeout(slow); status('Could not load your saved data. Reload the page to try again') });
}
/* keep an open form if a new version of the page loads */
let draft = null;
function restoreDraft() { if (!draft?.c || !(draft.c in FORMS)) return; edit(draft.c, draft.id && S[draft.c][draft.id] ? draft.id : null, draft.v); for (const k in draft.v) { const e = $('#e_' + k); if (e) e.type === 'checkbox' ? e.checked = !!draft.v[k] : e.value = draft.v[k] ?? '' } draft = null }
const hot = window.claude?.hot; hot?.snapshot?.(() => ed ? { c: ed.c, id: ed.id, v: readForm() } : {});
const go = d => { draft = d; boot() }; hot?.ready ? hot.ready(go) : go(hot?.data);
}
