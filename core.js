/* Max27 core: dates, saved data, scoring and planning rules. Nothing in this file draws.
   A task is stored once. The board, planner, timeline, dial and Today are views of it. */
'use strict';
(() => {
const YEAR = 2027, FULL = 2000, WEEKLY = 40;      // XP that fills a stat, and the most routine can add to one stat in a week
const Y1 = `${YEAR}-01-01`, Y2 = `${YEAR}-12-31`;
const STATS = [['career', 'Career'], ['business', 'Business'], ['health', 'Health'], ['focus', 'Focus'], ['money', 'Money'], ['growth', 'Growth']];
const statName = Object.fromEntries(STATS);
const COLS = [['ideas', 'Ideas'], ['todo', 'To do'], ['doing', 'Doing'], ['waiting', 'Waiting'], ['done', 'Done']];
const STAGES = {
  job: [['saved', 'Saved'], ['applied', 'Applied'], ['interview', 'Interview'], ['offer', 'Offer'], ['closed', 'Closed']],
  client: [['lead', 'Lead'], ['talking', 'Talking'], ['proposal', 'Proposal'], ['won', 'Won'], ['lost', 'Lost']] };
const SIZE = { S: 10, M: 25, L: 60 }, HOURS = { S: .5, M: 2, L: 8 }, MINS = { S: 30, M: 60, L: 120 };
const KINDS = { income: 'Income', business: 'Business income', expense: 'Spending', saving: 'Put into savings' };
const NAMES = ['tasks', 'projects', 'goals', 'habits', 'days', 'money', 'pipeline', 'notes', 'settings', 'people', 'records', 'bills', 'accounts'];

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const sum = (l, f) => l.reduce((a, x) => a + (+f(x) || 0), 0);
const up = s => s ? s[0].toUpperCase() + s.slice(1) : '';

/* ---------- dates: local YYYY-MM-DD strings, times HH:MM ---------- */
const p2 = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const D = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12) };
const today = () => iso(new Date());
const add = (s, n) => { const d = D(s); d.setDate(d.getDate() + n); return iso(d) };
/* `day` keeps a monthly date on its own day: 31 Jan, 28 Feb, 31 Mar */
const addMonth = (s, n, day) => { const d = D(s); day = day || d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return iso(d) };
const diff = (a, b) => Math.round((D(b) - D(a)) / 864e5);
const monday = s => add(s, -((D(s).getDay() + 6) % 7));
const fmt = (s, o = { day: 'numeric', month: 'short' }) => D(s).toLocaleDateString('en-GB', o);
const nice = s => { const n = diff(today(), s); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n === -1 ? 'Yesterday' : n > 1 && n < 7 ? fmt(s, { weekday: 'long' }) : fmt(s, D(s).getFullYear() === new Date().getFullYear() ? undefined : { day: 'numeric', month: 'short', year: 'numeric' }) };
const lower = s => /^(Today|Tomorrow|Yesterday)$/.test(s) ? s.toLowerCase() : s;
const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m }, toHM = m => `${p2(Math.floor(m / 60))}:${p2(m % 60)}`;
const isDate = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && iso(D(s)) === s;
const gbp = n => (n < 0 ? '-' : '') + '£' + Math.abs(n).toLocaleString('en-GB', { minimumFractionDigits: Math.abs(n) % 1 ? 2 : 0, maximumFractionDigits: 2 });
const yearPace = () => Math.max(0, Math.min(1, diff(Y1, today()) / 365));
const one = n => `${Math.round(n * 10) / 10}`;
const hrs = h => `${h < 10 && h % 1 ? h.toFixed(1).replace('.0', '') : Math.round(h)} h`;

/* ---------- store ---------- */
const S = Object.fromEntries(NAMES.map(n => [n, {}]));
const st = { db: null, ready: false, mode: 'local' };        // where data is kept
const ext = { events: [] };                                    // read-only calendar events, never saved here
const ui = {};                                                  // what is on screen, never saved
const hook = { status() { }, toast() { }, render() { } };    // filled in by app.js
const LS = 'max27';
let lastTx = null; const pending = {}, failed = {};
const all = c => Object.values(S[c]);
const cfg = () => ({ applyTarget: 5, focusTarget: 10, budget: 0, dayStart: 9, dayEnd: 18, weekHours: 40, wip: 3, incomeStep: 100, cal: false, calOff: [], about: '', ...(S.settings.main || {}) });
const localSave = () => { try { localStorage.setItem(LS, JSON.stringify(S)); return true } catch { return false } };
const settle = () => { if (!Object.keys(pending).length) Object.keys(failed).length ? hook.status('Some changes are not saved. Retrying', 1) : hook.status('Saved') };
function push(c, id) {
  if (st.mode === 'local') return localSave() ? hook.status('Saved in this browser') : hook.status('This browser is blocking storage, so changes will be lost', 1);
  const k = c + '/' + id;
  if (pending[k]) { pending[k] = 2; return }                    // a write is in flight: send the newest value after it
  pending[k] = 1; hook.status('Saving');
  const ref = st.db.doc(k), v = S[c][id];
  (v ? ref.set(JSON.parse(JSON.stringify(v))) : ref.delete()).then(() => {
    const again = pending[k] === 2; delete pending[k]; delete failed[k]; again ? push(c, id) : settle();
  }).catch(() => { delete pending[k]; failed[k] = 1; settle(); setTimeout(() => failed[k] && push(c, id), 5000) });
}
/* every change goes through tx, so every change can be undone */
function tx(ops, msg) {
  if (!st.ready) return hook.toast('Still loading your data. Try again in a second.');
  if (!ops.length) return;
  const back = ops.map(([c, id]) => [c, id, S[c][id] || null]).reverse();
  for (const [c, id, v] of ops) { if (v) S[c][id] = { ...v, id }; else delete S[c][id]; push(c, id) }
  lastTx = back; hook.render(); if (msg) hook.toast(msg, true);
}
const patch = (c, id, p, msg) => S[c][id] && tx([[c, id, { ...S[c][id], ...p }]], msg);
function undo() { if (!lastTx) return; const b = lastTx; lastTx = null; tx(b); lastTx = null; hook.toast('Undone') }
/* snapshots from the account database */
function absorb(n, s) {
  const seen = new Set(), busy = k => pending[k] || failed[k];
  for (const d of s.docs) { if (!/^[\w-]+$/.test(d.id)) continue; seen.add(d.id); if (!busy(n + '/' + d.id)) S[n][d.id] = { ...d.data(), id: d.id } }
  if (s.metadata?.fromCache) return false;
  for (const id in S[n]) if (!seen.has(id) && !busy(n + '/' + id)) delete S[n][id];
  return true;
}

/* ---------- records: best results over time ---------- */
const beats = (r, a, b) => r.better === 'low' ? a < b : a > b;
const recLog = r => { let best = null; return [...(r.log || [])].sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0).map(x => { const first = best === null, isBest = first || beats(r, x.v, best); if (isBest) best = x.v; return { ...x, isBest, first } }) };
const recBest = l => l.filter(x => x.isBest).at(-1);
const recVal = (r, v) => r.unit === 'time' ? `${Math.floor(v / 60)}:${p2(Math.round(v % 60))}` : `${(+v).toLocaleString('en-GB')}${r.unit ? ' ' + r.unit : ''}`;
const recParse = (r, s) => { s = String(s).trim(); if (r.unit !== 'time') return +s; const p = s.split(':').map(Number); return p.some(isNaN) ? NaN : p.reduce((a, x) => a * 60 + x, 0) * (p.length === 1 ? 60 : 1) };

/* ---------- XP: always worked out from what is recorded, never stored ----------
   Routine (habits, focus, applications, saving) is capped each week, so a stat reaches 100 by a year of
   showing up and not by one frantic day. Finished tasks and big wins (extra) come on top. */
function xpEvents() {
  const e = [], put = (d, s, n, label, extra = 0) => { if (d && n > 0 && statName[s]) e.push({ d, s, n, label, extra }) };
  for (const t of all('tasks')) if (t.status === 'done') put(t.doneAt, t.stat || 'growth', SIZE[t.size] || 25, 'Tasks done', 1);
  for (const d of all('days')) {
    for (const h in d.habits || {}) if (d.habits[h] && S.habits[h]) put(d.id, S.habits[h].stat, 5, 'Habits kept');
    put(d.id, 'focus', Math.round((d.focus || 0) / 15), 'Focus time');
    if (d.win) put(d.id, 'growth', 5, 'Wins written down');
  }
  const logged = new Set();
  for (const m of all('money')) {
    if (m.date && !logged.has(m.date)) { logged.add(m.date); put(m.date, 'money', 4, 'Money logged') }
    if (m.kind === 'saving' && m.amount > 0) put(m.date, 'money', 20, 'Money put away');
    if (m.kind === 'business' && m.amount > 0) put(m.date, 'business', 20, 'Business income');
  }
  for (const p of all('pipeline')) {
    if (p.track === 'job') put(p.appliedOn, 'career', 4, 'Applications sent');
    if (p.stage === 'offer') put(p.movedOn, 'career', 300, 'Job offers', 1);
    if (p.stage === 'won') put(p.movedOn, 'business', 150, 'Clients won', 1);
  }
  for (const g of all('goals')) put(g.doneAt, g.stat, 150, 'Goals hit', 1);
  for (const r of all('records')) for (const x of recLog(r)) if (x.isBest && !x.first) put(x.d, r.stat || 'health', 40, 'Records broken', 1);
  for (const p of all('people')) for (const d of p.log || []) put(d, 'growth', 5, 'People kept close');
  return e.filter(x => x.d >= `${YEAR - 1}-12-01` && x.d <= Y2);
}
function tally(ev) {
  const wk = {}, out = Object.fromEntries(STATS.map(s => [s[0], 0]));
  for (const x of ev) { if (x.extra) { out[x.s] += x.n; continue } const k = x.s + monday(x.d), n = Math.min(x.n, WEEKLY - (wk[k] || 0)); wk[k] = (wk[k] || 0) + n; out[x.s] += n }
  return out;
}
const pct = x => Math.min(100, Math.floor(x / FULL * 100));

/* ---------- tasks: order, chains and time ---------- */
const open = t => t.status !== 'done' && t.status !== 'ideas';
const late = t => !!t.due && t.due < today() && t.status !== 'done';
const blocked = t => { const a = S.tasks[t.after]; return !!a && a.status !== 'done' };
const nexts = id => all('tasks').filter(t => t.after === id);
function downstream(id, seen = new Set()) { for (const t of nexts(id)) if (!seen.has(t.id) && t.id !== id) { seen.add(t.id); downstream(t.id, seen) } return seen }
function chain(id) { const s = downstream(id); s.add(id); for (let t = S.tasks[S.tasks[id]?.after]; t && !s.has(t.id); t = S.tasks[t.after]) s.add(t.id); return s }
const minsOf = t => +t.mins || MINS[t.size] || 60;
const hoursOf = t => +t.hours || (t.start && t.start < t.due ? Math.max(HOURS[t.size] || 2, (+t.mins || 0) / 60) : t.mins ? t.mins / 60 : HOURS[t.size] || 2);      // all of it; minsOf is one sitting
const timeOn = (t, d) => t.slots?.[d] || (t.due === d ? t.time || '' : '');
const placeAt = (t, d, hm) => {
  if (t.due === d && (!t.start || t.start === d) && !t.slots?.[d]) return { ...t, time: hm };
  const slots = { ...(t.slots || {}) }; if (hm) slots[d] = hm; else delete slots[d]; return { ...t, slots };
};
const steps = t => (t.steps || '').split('\n').map(s => s.trim()).filter(Boolean).map(s => { const m = s.match(/^x\s+(.+)/i); return { t: m ? m[1] : s, d: !!m } });

/* A repeating date moves on by its own rhythm and never lands in the past. day and wd remember the date and weekday
   it belongs on, so moving one run (a late one, say) does not drag the whole series with it. */
const hop = (s, every, day, wd) => {
  if (every === 'daily') return add(s, 1); if (every === 'weekly') return add(s, 7 + (wd === undefined ? 0 : (wd - D(s).getDay() + 10) % 7 - 3)); if (every === 'yearly') return addMonth(s, 12, day);
  const next = addMonth(s, 1, day), here = addMonth(s, 0, day), want = add(s, 30); return here > s && Math.abs(diff(here, want)) < Math.abs(diff(next, want)) ? here : next;
};
const rhythm = t => t.repeat && t.due ? { wd: t.wd ?? D(t.due).getDay(), day: t.day || D(t.due).getDate() } : {};
function nextRepeat(t) {
  const { day, wd } = rhythm(t), gap = t.start ? diff(t.start, t.due) : 0; let due = hop(t.due, t.repeat, day, wd), n = 0;
  while (due < today() && n++ < 800) due = hop(due, t.repeat, day, wd);
  return { ...t, status: 'todo', doneAt: '', after: '', slots: {}, day, wd, due, start: t.start ? add(due, -gap) : '', steps: steps(t).map(s => s.t).join('\n') };
}

/* times placed on the day plan follow a straight move, and are dropped once they fall outside the task's dates */
const slotsFor = (t, start, due) => { const k = t.due && due ? diff(t.due, due) : 0, straight = k && (start ? !!t.start && diff(t.start, start) === k : !t.start), out = {}; for (const d in t.slots || {}) { const x = straight ? add(d, k) : d; if (due && x >= (start || due) && x <= due) out[x] = t.slots[d] } return out };

/* moving a task pushes back whatever waits on it, if the two would now overlap */
function shiftOps(t, start, due, seen = {}) {
  seen[t.id] = 1; const ops = [['tasks', t.id, { ...t, ...(t.due !== due && rhythm(t)), ...(t.slots && { slots: slotsFor(t, start, due) }), start, due }]];
  for (const n of nexts(t.id)) if (!seen[n.id] && n.due && n.status !== 'done') {
    const s = n.start || n.due; if (s <= due) { const k = diff(s, due) + 1; ops.push(...shiftOps(n, n.start && add(n.start, k), add(n.due, k), seen)) }
  }
  return ops;
}
const DATEF = { tasks: 'due', pipeline: 'next', goals: 'deadline', notes: 'date', bills: 'next' };
function moveTo(c, id, date, from) {
  const o = S[c][id]; if (!o || !(c in DATEF)) return;
  if (c !== 'tasks') return date || c !== 'bills' ? patch(c, id, { [DATEF[c]]: date }, date ? `Moved to ${lower(nice(date))}` : 'Date removed') : null;
  if (!date) return tx([[c, id, { ...o, start: '', due: '', time: '', slots: {} }]], 'Date removed');
  const k = o.due ? diff(from || o.due, date) : 0; if (o.due && !k) return;
  const ops = shiftOps(o, o.start && o.due ? add(o.start, k) : '', o.due ? add(o.due, k) : date);
  if (o.status === 'ideas') ops[0][2].status = 'todo';
  tx(ops, `Moved to ${lower(nice(date))}` + (ops.length > 1 ? `. ${plural(ops.length - 1, 'later task')} moved too` : ''));
}
function statusOps(t, to) {
  const v = { ...t, status: to, doneAt: to === 'done' ? t.doneAt || today() : '' }, ops = [['tasks', t.id, v]];
  if (to === 'done' && t.status !== 'done' && t.repeat && t.due) { ops.push(['tasks', uid(), nextRepeat(t)]); v.repeat = '' }
  return ops;
}
const doneMsg = t => { const n = nexts(t.id).filter(open); return `Done. ${SIZE[t.size] || 25} XP to ${statName[t.stat] || 'Growth'}` + (n.length ? `. Unlocked: ${n[0].title}${n.length > 1 ? ` and ${n.length - 1} more` : ''}` : '') };
const setStatus = (id, to) => { const t = S.tasks[id]; if (t && t.status !== to) tx(statusOps(t, to), to === 'done' ? doneMsg(t) : `Moved to ${COLS.find(c => c[0] === to)[1]}`) };
const stageOp = (p, to) => ({ ...p, stage: to, movedOn: to === p.stage ? p.movedOn || '' : today(), appliedOn: p.track === 'job' && to !== 'saved' && to !== 'closed' ? p.appliedOn || today() : p.appliedOn || '' });

/* ---------- everything with a date, for the planner ---------- */
function entries(to = '') {
  const r = [];
  for (const t of all('tasks')) if (t.due) {
    r.push({ c: 'tasks', id: t.id, title: t.title, a: t.start || t.due, b: t.due, stat: t.stat, time: t.time || '', done: t.status === 'done' });
    if (t.repeat && to && t.status !== 'done') {                 // faint copies of the runs still to come
      const { day, wd } = rhythm(t), gap = t.start ? diff(t.start, t.due) : 0;
      for (let d = hop(t.due, t.repeat, day, wd), n = 0; add(d, -gap) <= to && n < 400; d = hop(d, t.repeat, day, wd), n++) r.push({ c: 'tasks', id: t.id, title: t.title, a: add(d, -gap), b: d, stat: t.stat, time: t.time || '', soon: 1 });
    }
  }
  for (const p of all('pipeline')) if (!['closed', 'won', 'lost'].includes(p.stage)) {
    const stat = p.track === 'job' ? 'career' : 'business';
    if (p.next) r.push({ c: 'pipeline', id: p.id, title: `${p.nextAction || 'Follow up'}: ${p.org}`, a: p.next, b: p.next, stat });
    if (p.closes && p.stage === 'saved') r.push({ c: 'pipeline', id: p.id, title: `Closes: ${p.org}`, a: p.closes, b: p.closes, stat, fixed: 1 });
  }
  for (const g of all('goals')) if (g.deadline) r.push({ c: 'goals', id: g.id, title: 'Goal: ' + g.title, a: g.deadline, b: g.deadline, stat: g.stat, done: !!g.doneAt });
  for (const n of all('notes')) if (n.date) r.push({ c: 'notes', id: n.id, title: 'Note: ' + (n.title || 'Untitled'), a: n.date, b: n.date, stat: 'growth' });
  for (const p of all('people')) if (p.every) { const d = reach(p); r.push({ c: 'people', id: p.id, title: 'Catch up: ' + p.title, a: d, b: d, stat: 'growth', fixed: 1 }) }
  for (const b of all('bills')) if (b.next) {
    const day = b.day || D(b.next).getDate(), one = (d, soon) => ({ c: 'bills', id: b.id, title: `${b.title}, ${gbp(+b.amount || 0)}`, a: d, b: d, stat: 'money', soon });
    r.push(one(b.next)); if (to) for (let d = hop(b.next, b.every, day), n = 0; d <= to && n < 120; d = hop(d, b.every, day), n++) r.push(one(d, 1));
  }
  for (const e of ext.events) r.push({ c: 'cal', id: e.id, title: e.title, a: e.a, b: e.b, time: e.time, fixed: 1, cal: 1, stat: '' });
  return r.sort((x, y) => (x.time || '99') < (y.time || '99') ? -1 : (x.time || '99') > (y.time || '99') ? 1 : 0);
}
const on = (es, d) => es.filter(e => e.a <= d && e.b >= d);
const reach = p => { const d = p.last ? add(p.last, +p.every || 30) : today(); return d < today() ? today() : d };
const reachLate = p => p.every ? p.last ? diff(add(p.last, +p.every), today()) : 0 : -1;

/* timed blocks on one day: tasks you placed and calendar events */
function blocks(d) {
  const r = [];
  for (const t of all('tasks')) { const hm = t.status !== 'done' || t.doneAt === d ? timeOn(t, d) : ''; if (hm) r.push({ c: 'tasks', id: t.id, title: t.title, stat: t.stat, s: toMin(hm), e: toMin(hm) + minsOf(t), done: t.status === 'done' }) }
  for (const e of ext.events) if (e.time && e.a <= d && e.b >= d) r.push({ c: 'cal', id: e.id, title: e.title, cal: 1, stat: '', s: e.a === d ? toMin(e.time) : 0, e: Math.max(e.b === d ? toMin(e.end || '23:59') : 1440, (e.a === d ? toMin(e.time) : 0) + 15) });
  return r.sort((a, b) => a.s - b.s || b.e - a.e);
}

/* ---------- hours planned in a week, a rough guide: the task's own total, or small 30 min, medium 2 h, large 8 h ---------- */
function load(mon) {
  const end = add(mon, 6); let plan = 0, done = 0, busy = 0;
  const share = (s, b, h) => { const f = s > mon ? s : mon, l = b < end ? b : end; return f > l ? 0 : h * (diff(f, l) + 1) / (diff(s, b) + 1) };
  for (const t of all('tasks')) { if (!t.due || t.status === 'ideas') continue;
    const h = share(t.start || t.due, t.due, hoursOf(t)); plan += h; if (t.status === 'done') done += h;
    if (t.repeat && t.status !== 'done') { const { day, wd } = rhythm(t), gap = t.start ? diff(t.start, t.due) : 0; for (let d = hop(t.due, t.repeat, day, wd), n = 0; add(d, -gap) <= end && n < 400; d = hop(d, t.repeat, day, wd), n++) plan += share(add(d, -gap), d, hoursOf(t)) } }
  for (const e of ext.events) if (e.time && e.end && e.a === e.b && e.a >= mon && e.a <= end) busy += Math.max(0, toMin(e.end) - toMin(e.time)) / 60;
  return { plan, done, busy, all: plan + busy };
}
const planEnd = (p) => all('tasks').filter(t => open(t) && t.due && !t.repeat && (p ? t.project === p : t.project)).map(t => t.due).sort().pop() || '';

/* ---------- your move: the one thing worth doing next, and why ---------- */
function moves() {
  const T = today(), out = [], c = cfg(), mon = monday(T);
  for (const t of all('tasks')) {
    if (!open(t) || blocked(t)) continue;
    const n = t.due ? diff(T, t.due) : null; if (t.status === 'waiting' && (n === null || n > 0)) continue;
    const un = [...downstream(t.id)].filter(id => open(S.tasks[id])).length, why = []; let p = 0;
    if (n === null) p = 5; else if (n < 0) { p = 100 + Math.min(30, -n); why.push(`${plural(-n, 'day')} late`) } else { p = Math.max(0, 80 - n * 6); why.push(n > 13 ? `due in ${Math.round(n / 7)} weeks` : `due ${lower(nice(t.due))}`) }
    if (t.start && t.start > T) p -= 25;
    if (t.top) { p += 25; why.push('top priority') }
    if (t.status === 'doing') { p += 15; why.push('already started') }
    if (un) { p += Math.min(5, un) * 6; why.push(`unlocks ${plural(un, 'later task')}`) }
    out.push({ c: 'tasks', id: t.id, title: (t.status === 'waiting' ? 'Chase: ' : '') + t.title, stat: t.stat, p, why, un });
  }
  const sent = all('pipeline').filter(p => p.track === 'job' && p.appliedOn >= mon && p.appliedOn <= T).length;
  if (sent < c.applyTarget) for (const p of all('pipeline').filter(p => p.track === 'job' && p.stage === 'saved' && !(p.closes && p.closes < T)).sort((a, b) => (a.closes || '9') < (b.closes || '9') ? -1 : 1).slice(0, 3)) {
    const n = p.closes ? diff(T, p.closes) : 99; out.push({ c: 'pipeline', id: p.id, title: `Apply to ${p.org}`, stat: 'career', p: 45 + Math.max(0, 45 - n * 5), why: [n < 99 ? `closes ${lower(nice(p.closes))}` : p.title || 'saved role', `${sent} of ${c.applyTarget} sent this week`], un: 0 });
  }
  for (const p of all('pipeline')) if (p.next && p.next <= T && !['closed', 'won', 'lost'].includes(p.stage)) out.push({ c: 'pipeline', id: p.id, title: `${p.nextAction || 'Follow up'}: ${p.org}`, stat: p.track === 'job' ? 'career' : 'business', p: 85 + Math.min(20, diff(p.next, T)), why: [`due ${lower(nice(p.next))}`], un: 0 });
  for (const p of all('people')) { const n = reachLate(p); if (n >= 0) out.push({ c: 'people', id: p.id, title: `Catch up with ${p.title}`, stat: 'growth', p: 38 + Math.min(25, n), why: [p.last ? `last spoke ${lower(nice(p.last))}` : 'no contact logged yet'], un: 0 }) }
  return out.sort((a, b) => b.p - a.p);
}

/* fill the free gaps of a day with the best moves */
function plotDay(d) {
  const c = cfg(), n = new Date(), now = d === today() ? Math.ceil((n.getHours() * 60 + n.getMinutes() + 5) / 15) * 15 : 0, to = c.dayEnd * 60, busy = blocks(d).map(b => [b.s, b.e]), ops = [];
  for (const m of moves()) {
    if (m.c !== 'tasks' || ops.length > 5) continue; const t = S.tasks[m.id]; if (timeOn(t, d) || t.repeat && t.due > d || t.start && t.start > d || t.status === 'waiting') continue;
    const need = minsOf(t); let s = Math.max(c.dayStart * 60, now);
    for (let hit; (hit = busy.find(b => b[0] < s + need && b[1] > s));) s = Math.ceil((hit[1] + 10) / 15) * 15;
    if (s + need > to) continue; busy.push([s, s + need]); ops.push(['tasks', t.id, placeAt(t, d, toHM(s))]);
  }
  return ops;
}

/* ---------- goals that measure themselves ---------- */
const inYear = d => !!d && d >= `${YEAR - 1}-12-01` && d <= Y2;
const fedBy = g => all('tasks').filter(t => t.goal === g.id || (g.project && t.project === g.project));
const owedIn = ym => { const l = all('accounts').filter(a => a.kind === 'owe' && a.hist?.[ym] !== undefined); return l.length || all('accounts').some(a => a.hist?.[ym] !== undefined) ? sum(l, a => a.hist[ym]) : null };
function goalNow(g) {
  const of = k => sum(all('money').filter(m => m.kind === k && inYear(m.date)), m => m.amount), src = g.source || 'manual';
  if (src === 'tasks') { const t = fedBy(g); return { now: t.filter(t => t.status === 'done').length, target: t.length || 1, unit: 'tasks' } }
  const now = src === 'saved' ? of('saving') : src === 'revenue' ? of('business') : src === 'applied' ? all('pipeline').filter(p => p.track === 'job' && inYear(p.appliedOn)).length
    : src === 'focus' ? Math.round(sum(all('days'), d => d.focus) / 60) : src === 'debtfree' ? Array.from({ length: 12 }, (_, i) => owedIn(`${YEAR}-${p2(i + 1)}`)).filter(v => v === 0).length
      : src === 'records' ? sum(all('records'), r => recLog(r).filter(x => x.isBest && !x.first && x.d >= Y1).length)
        : src.startsWith('habit:') ? all('days').filter(d => d.habits?.[src.slice(6)] && inYear(d.id)).length : +g.current || 0;
  return { now, target: +g.target || 1, unit: g.unit || '' };
}
const gval = (n, u) => u === '£' ? gbp(n) : `${n.toLocaleString('en-GB')}${u ? ' ' + u : ''}`;
function goalPace(g) {
  const { now, target, unit } = goalNow(g), T = today(), s = g.from || Y1, p = Math.max(0, Math.min(100, now / target * 100));
  const due = g.deadline && T > s ? Math.min(100, diff(s, T) / Math.max(1, diff(s, g.deadline)) * 100) : 0, left = target - now, days = g.deadline ? diff(T > s ? T : s, g.deadline) : 0; let need = '';
  if (g.doneAt) need = `Hit ${lower(nice(g.doneAt))}`;
  else if (left <= 0) need = 'Target reached. Mark it as hit';
  else if (g.deadline && days < 0) need = `Deadline passed ${lower(nice(g.deadline))}`;
  else if (days > 0 && target > 1) { const w = left / (days / 7); need = unit === '£' ? `Needs ${gbp(Math.ceil(left / (days / 30.44)))} a month` : w >= .95 ? `Needs ${w >= 10 ? Math.ceil(w) : +w.toFixed(1)} a week` : `Needs one every ${plural(Math.max(1, Math.round(days / left / 7)), 'week')}` }
  else if (days > 0) need = `${plural(days, 'day')} left`;
  /* behind means a real gap: a week of grace on counts, a month on money, and a one-off goal is only behind once its date has gone */
  const cash = unit === '£', el = diff(s, T) - (cash ? 31 : 7), owed = g.deadline ? target * el / Math.max(1, diff(s, g.deadline)) : 0;
  return { now, target, unit, p, due, need, behind: !g.doneAt && left > 0 && !!g.deadline && (days < 0 || target > 1 && el > 0 && now < (cash ? owed : Math.floor(owed))) };
}

/* ---------- health, money and people sums ---------- */
const habitWeek = (h, d) => { const m = monday(d); return [0, 1, 2, 3, 4, 5, 6].filter(i => S.days[add(m, i)]?.habits?.[h.id]).length };
const habitRun = h => { let n = 0, m = monday(today()); if (habitWeek(h, m) >= (h.perWeek || 7)) n++; for (m = add(m, -7); habitWeek(h, m) >= (h.perWeek || 7) && n < 200; m = add(m, -7)) n++; return n };
const monthOf = (k, ym) => sum(all('money').filter(m => m.kind === k && m.date?.startsWith(ym)), m => m.amount);
const incomeOf = ym => monthOf('income', ym) + monthOf('business', ym);
const perMonth = b => (+b.amount || 0) * (b.every === 'weekly' ? 52 / 12 : b.every === 'yearly' ? 1 / 12 : 1);
const quiet = p => p.track === 'job' && p.stage === 'applied' && p.appliedOn ? diff(p.movedOn && p.movedOn > p.appliedOn ? p.movedOn : p.appliedOn, today()) : 0;
function facts(a, b) {
  const inn = d => !!d && d >= a && d <= b, days = all('days').filter(d => inn(d.id)), hs = all('habits'), first = all('days').filter(d => Object.values(d.habits || {}).some(Boolean)).map(d => d.id).sort()[0] || today(), from = first > a ? first : a, to = b < today() ? b : today(), span = Math.max(0, diff(from, to) + 1), m = k => sum(all('money').filter(x => x.kind === k && inn(x.date)), x => x.amount);
  return { tasks: all('tasks').filter(t => t.status === 'done' && inn(t.doneAt)).length, focus: sum(days, d => d.focus) / 60, sent: all('pipeline').filter(p => p.track === 'job' && inn(p.appliedOn)).length,
    ticks: sum(days, d => hs.filter(h => d.habits?.[h.id]).length), aim: Math.round(sum(hs, h => h.perWeek || 7) * span / 7), saved: m('saving'), income: m('income') + m('business'), spent: m('expense'), km: sum(days, d => d.km),
    records: all('records').flatMap(r => recLog(r).filter(x => x.isBest && !x.first && inn(x.d)).map(x => `${r.title} ${recVal(r, x.v)}`)), talks: sum(all('people'), p => (p.log || []).filter(inn).length) };
}

/* ---------- check-ins ---------- */
const reviewSpan = kind => { const T = today(); if (kind === 'monthly') { const m = +T.slice(8) <= 10 ? addMonth(T.slice(0, 7) + '-01', -1) : T.slice(0, 7) + '-01'; return [m, add(addMonth(m, 1), -1)] } const w = [1, 2, 3].includes(D(T).getDay()) ? add(monday(T), -7) : monday(T); return [w, add(w, 6)] };
function reviewDue() {
  const T = today(), wd = D(T).getDay(), has = (k, a) => all('notes').some(n => n.kind === k && n.period === a), live = (a, b) => { const f = facts(a, b); return f.tasks || f.focus || f.sent || f.ticks || f.saved };
  const [m1, m2] = reviewSpan('monthly'); if ((T >= m2 || +T.slice(8) <= 10) && !has('monthly', m1) && live(m1, m2)) return 'monthly';
  const [w1, w2] = reviewSpan('weekly'); return [0, 1, 2, 3].includes(wd) && !has('weekly', w1) && live(w1, w2) ? 'weekly' : '';
}

/* ---------- weak points: holes in the plan, worst first, each with a way to fix it ---------- */
function weak() {
  const T = today(), c = cfg(), r = [], say = (p, text, act, label) => r.push({ p, text, act, label }), ts = all('tasks'), lt = ts.filter(t => late(t) && open(t));
  if (lt.length) say(95, `${plural(lt.length, 'task')} ${lt.length === 1 ? 'is' : 'are'} late.`, 'catchup', 'Move to today');
  for (let i = 0, m = monday(T); i < 8; i++, m = add(m, 7)) { const h = load(m).all; if (h > c.weekHours) { say(80, `The week of ${fmt(m)} holds about ${hrs(h)} of work. You allow ${hrs(c.weekHours)}.`, `goweek:${m}`, 'Thin it out'); break } }
  const cal = window.Max?.L?.cal; if (cal === 'on' && !c.gcal) say(76, 'Nothing outside this page tells you to check in, and that is how a plan goes quiet.', 'calcheck', 'Add reminders'); else if (cal === 'off') say(76, 'Your Google Calendar is not connected, so the plan ignores the rest of your life and nothing can remind you.', 'calon', 'Connect it');
  const doing = ts.filter(t => t.status === 'doing').length; if (doing > c.wip) say(78, `${doing} tasks are in Doing. Your limit is ${c.wip}.`, 'go:board', 'Park some');
  const jobs = all('pipeline').filter(p => p.track === 'job'), raw = jobs.filter(p => p.stage === 'saved' && !(p.checked && diff(p.checked, T) < 14)); if (raw.length > 2) say(74, `${plural(raw.length, 'saved role')} may have closed. Nobody has checked them in two weeks.`, 'triage', 'Check them');
  const trips = ext.events.filter(e => e.a < e.b && e.b >= T && diff(e.a, e.b) < 30); for (const e of trips.slice(0, 3)) { const n = ts.filter(t => open(t) && t.due >= e.a && t.due <= e.b).length; if (n) say(66, `${plural(n, 'task')} due while “${e.title}” is on, ${fmt(e.a)} to ${fmt(e.b)}.`, `goweek:${monday(e.a)}`, 'See the week') }
  for (const g of all('goals')) if (!g.doneAt) {
    if (g.deadline && g.deadline < T) say(72, `The deadline for “${g.title}” has passed.`, `edit:goals:${g.id}`, 'Reset it');
    else if (['manual', 'tasks', ''].includes(g.source || '') && !fedBy(g).some(open)) say(60, `Nothing in the plan feeds “${g.title}”.`, `new:tasks:goal=${g.id}&stat=${g.stat}`, 'Add a task');
  }
  for (const p of all('projects')) { const e = planEnd(p.id); if (!e || e < add(T, 21)) say(50, `“${p.title}” has nothing planned after ${e ? fmt(e) : 'today'}.`, `new:tasks:project=${p.id}&stat=${p.stat}`, 'Plan more') }
  const q = jobs.filter(p => quiet(p) >= 21).length; if (q > 2) say(44, `${plural(q, 'application')} have had no news for three weeks.`, 'quiet', 'Close them off');
  const ppl = all('people').filter(p => reachLate(p) > 0).length; if (ppl) say(42, `${ppl === 1 ? '1 person is' : ppl + ' people are'} overdue a message.`, 'go:people', 'See who');
  for (const [s, n] of STATS) if (s !== 'focus' && !ts.some(t => open(t) && t.stat === s) && !all('habits').some(h => h.stat === s)) say(40, `Nothing feeds ${n}.`, `new:tasks:stat=${s}`, 'Add a task');
  return r.sort((a, b) => b.p - a.p);
}

/* ---------- "Call Sam fri 2pm 45m @project #career !" ---------- */
function parseQuick(s, base) {
  const o = { ...base }, T = today(); let m; const take = r => { m = s.match(r); if (m) s = s.replace(m[0], ' '); return m };
  if (take(/(?:^|\s)@([\w-]{2,})/)) { const k = m[1].toLowerCase(), p = all('projects').find(p => p.title.toLowerCase().replace(/[^\w-]+/g, '').startsWith(k) || p.title.toLowerCase().split(/\s+/).some(w => w.startsWith(k))); if (p) { o.project = p.id; o.stat = p.stat } else s += ' @' + m[1] }
  if (take(/#(career|business|health|focus|money|growth)\b/i)) o.stat = m[1].toLowerCase();
  if (take(/(^|\s)!+(?=\s|$)/)) o.top = true;
  if (take(/\b(?:every day|daily)\b/i)) o.repeat = 'daily'; else if (take(/\b(?:every week|weekly)\b/i)) o.repeat = 'weekly'; else if (take(/\b(?:every month|monthly)\b/i)) o.repeat = 'monthly';
  else if (m = s.match(/\bevery (?=(mon|tue|wed|thu|fri|sat|sun))/i)) { o.repeat = 'weekly'; s = s.replace(m[0], ' ') }
  if (take(/\b(\d+(?:\.\d+)?)\s?(?:h|hr|hrs|hours?)\b/i)) o.mins = Math.round(m[1] * 60); else if (take(/\b(\d{1,3})\s?(?:m|min|mins|minutes)\b/i)) o.mins = +m[1];
  if (take(/\b([01]?\d|2[0-3]):([0-5]\d)\b/)) o.time = p2(m[1]) + ':' + m[2]; else if (take(/\b(1[0-2]|[1-9])\s?(am|pm)\b/i)) o.time = p2(+m[1] % 12 + (m[2].toLowerCase() === 'pm' ? 12 : 0)) + ':00';
  const mon = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' '), dm = (d, k) => { const y = new Date().getFullYear(); let r = `${y}-${p2(k)}-${p2(d)}`; if (r < T) r = `${y + 1}${r.slice(4)}`; return isDate(r) ? r : '' };
  if (take(/\b(today|tonight)\b/i)) o.due = T; else if (take(/\b(tomorrow|tmr)\b/i)) o.due = add(T, 1);
  else if (take(/\b(\d{1,2})(?:st|nd|rd|th)?\s(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/i)) o.due = dm(m[1], mon.indexOf(m[2].slice(0, 3).toLowerCase()) + 1);
  else if (take(/\b(\d{1,2})\/(\d{1,2})\b/) && +m[2] >= 1 && +m[2] <= 12) o.due = dm(m[1], m[2]);
  else if (take(/\b(?:next |on )?(mon|tue|wed|thu|fri|sat|sun)(?:day|s|sday|nesday|rs|rsday|urday)?\b/i)) { const w = 'sun mon tue wed thu fri sat'.split(' ').indexOf(m[1].toLowerCase()); o.due = add(T, ((w - D(T).getDay() + 7) % 7) || 7) }
  if ((o.time || o.repeat) && !o.due) o.due = T;
  o.title = s.replace(/\s+/g, ' ').trim(); return o;
}

window.Max = { YEAR, FULL, WEEKLY, Y1, Y2, STATS, statName, COLS, STAGES, SIZE, HOURS, MINS, KINDS, NAMES, LS, esc, uid, plural, sum, up, p2, iso, D, today, add, addMonth, diff, monday, fmt, nice, lower, toMin, toHM, isDate, gbp, yearPace, hrs, one,
  S, st, ext, ui, hook, all, cfg, push, tx, patch, undo, absorb, beats, recLog, recBest, recVal, recParse, xpEvents, tally, pct, open, late, blocked, nexts, downstream, chain, minsOf, hoursOf, timeOn, placeAt, steps, hop, rhythm, nextRepeat, slotsFor, shiftOps, moveTo, statusOps, setStatus, doneMsg, stageOp,
  entries, on, reach, reachLate, blocks, load, planEnd, moves, plotDay, inYear, fedBy, owedIn, goalNow, gval, goalPace, habitWeek, habitRun, monthOf, incomeOf, perMonth, quiet, facts, reviewSpan, reviewDue, weak, parseQuick };
})();
