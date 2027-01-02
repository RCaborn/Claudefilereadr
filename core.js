/* Max27 core: dates, saved data and the rules for tasks and goals. Nothing in this file draws.
   A task is stored once. The board, the week, the timeline, its project and Today are views of it. */
'use strict';
(() => {
const YEAR = 2027;
const Y1 = `${YEAR}-01-01`, Y2 = `${YEAR}-12-31`;
/* the seven pillars. The field is called stat, as it always was; WAS says where the names from before went */
const STATS = [['career', 'Career'], ['health', 'Health'], ['wealth', 'Wealth'], ['social', 'Social'], ['travel', 'Travel'], ['learning', 'Learning'], ['fulfilment', 'Fulfilment']];
const statName = Object.fromEntries(STATS), WAS = { business: 'wealth', money: 'wealth', focus: 'career', growth: 'learning' };
const HUES = [['butter', 'Butter'], ['sage', 'Sage'], ['clay', 'Clay'], ['coral', 'Coral'], ['sea', 'Sea'], ['lilac', 'Lilac'], ['rose', 'Rose'], ['sand', 'Sand']];
const HUE = { career: 'butter', health: 'sage', wealth: 'clay', social: 'coral', travel: 'sea', learning: 'lilac', fulfilment: 'rose' };
/* the pieces a project page is made of */
const BLOCKS = { tasks: 'Tasks', hours: 'Hours', goals: 'Goals', board: 'Board', timeline: 'Timeline', habits: 'Habits', notes: 'Notes', links: 'Links' }, BASIC = ['tasks', 'hours', 'goals', 'timeline', 'notes'];
const COLS = [['ideas', 'Ideas'], ['todo', 'To do'], ['doing', 'Doing'], ['waiting', 'Waiting'], ['done', 'Done']];
const STAGES = {
  job: [['saved', 'Saved'], ['applied', 'Applied'], ['interview', 'Interview'], ['offer', 'Offer'], ['closed', 'Closed']],
  client: [['lead', 'Lead'], ['talking', 'Talking'], ['proposal', 'Proposal'], ['won', 'Won'], ['lost', 'Lost']] };
const SIZE = { S: 1, M: 1, L: 1 }, HOURS = { S: .5, M: 2, L: 8 }, MINS = { S: 30, M: 60, L: 120 };
const KINDS = { income: 'Income', business: 'Side income', expense: 'Spending', saving: 'Put into savings' };
const NAMES = ['tasks', 'projects', 'goals', 'habits', 'days', 'money', 'pipeline', 'notes', 'settings', 'people', 'records', 'bills', 'accounts', 'weeks', 'chat'];

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const cutText = (s, n) => s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s;
const sum = (l, f) => l.reduce((a, x) => a + (+f(x) || 0), 0);
const up = s => s ? s[0].toUpperCase() + s.slice(1) : '';
/* the same content, whatever order its fields come back in */
const canon = v => v && typeof v === 'object' ? Array.isArray(v) ? `[${v.map(canon)}]` : `{${Object.keys(v).filter(k => k !== 'id' && v[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + canon(v[k]))}}` : JSON.stringify(v ?? null);
const same = (a, b) => a === b || canon(a || null) === canon(b || null);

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
/* making a formatter is slow and using one is not, so each kind is made once */
const FM = {}, fmt = (s, o = { day: 'numeric', month: 'short' }) => (FM[JSON.stringify(o)] ||= new Intl.DateTimeFormat('en-GB', o)).format(D(s));
const nice = s => { const n = diff(today(), s); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n === -1 ? 'Yesterday' : n > 1 && n < 7 ? fmt(s, { weekday: 'long' }) : fmt(s, D(s).getFullYear() === new Date().getFullYear() ? undefined : { day: 'numeric', month: 'short', year: 'numeric' }) };
const lower = s => /^(Today|Tomorrow|Yesterday)$/.test(s) ? s.toLowerCase() : s;
const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m }, toHM = m => `${p2(Math.floor(m / 60))}:${p2(m % 60)}`;
const isDate = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) && iso(D(s)) === s;
const NF = [0, 2].map(d => new Intl.NumberFormat('en-GB', { minimumFractionDigits: d, maximumFractionDigits: 2 })), gbp = n => (n < 0 ? '-' : '') + '£' + NF[Math.abs(n) % 1 ? 1 : 0].format(Math.abs(n));
const yearPace = () => Math.max(0, Math.min(1, diff(Y1, today()) / 365));
const one = n => `${Math.round(n * 10) / 10}`;
const hrs = h => `${h < 10 && h % 1 ? h.toFixed(1).replace('.0', '') : Math.round(h)} h`;
const howLong = m => m < 60 ? plural(m, 'minute') : m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : plural(m / 60, 'hour');
const to5 = n => Math.max(5, Math.round(n / 5) * 5);

/* ---------- store ---------- */
const S = Object.fromEntries(NAMES.map(n => [n, {}]));
const st = { db: null, ready: false, mode: 'local' };        // where data is kept
const ext = { events: [] };                                    // read-only calendar events, never saved here
const ui = {};                                                  // what is on screen, never saved
const hook = { status() { }, toast() { }, render() { } };    // filled in by app.js
const LS = 'max27';
const all = c => Object.values(S[c]);
/* sums over the whole year are worked out once for each change, not once for each goal on screen */
let rev = 0; const stir = () => { rev++ }, once = f => { let r = -1, v; return () => r === rev ? v : (r = rev, v = f()) };
const cfg = () => ({ applyTarget: 5, focusTarget: 10, budget: 0, dayStart: 9, dayEnd: 18, weekHours: 40, wip: 3, incomeStep: 0, cal: false, calOff: [], about: '', late: 21.5, auto: true, ...(S.settings.main || {}) });
const localSave = () => { try { localStorage.setItem(LS, JSON.stringify(S)); return true } catch { return false } };

/* ---------- nothing odd gets in ----------
   Everything read from the account, this browser, a backup or a safety copy comes through here. Items can be written by
   an older version or another assistant, and one bad date would stop every screen. What can be mended is mended, a field
   that cannot be is dropped, and a sound item comes out exactly as it went in. */
const FIELD = {}; for (const [k, l] of [['date', 'start due doneAt deadline from until date next last closes appliedOn movedOn checked opened'], ['num', 'target current amount perWeek mins hours order value spent focus move sleep energy km day wd applyTarget focusTarget budget dayStart dayEnd weekHours wip incomeStep'],
  ['text', 'title org label name notes body why vow unit source project goal after nextAction link cat kind every win about home stage track status stat size repeat time better updated color when period']]) for (const f of l.split(' ')) FIELD[f] = k;
const mendDate = x => { const m = typeof x === 'string' && x.trim().match(/^(20\d\d)-(\d{1,2})-(\d{1,2})(?:$|[T ])/), d = m ? `${m[1]}-${p2(m[2])}-${p2(m[3])}` : ''; return d && isDate(d) ? d : '' };
const mendTime = x => { const m = typeof x === 'string' && x.trim().match(/^([01]?\d|2[0-3]):([0-5]\d)(?::\d\d)?$/); return m ? `${p2(m[1])}:${m[2]}` : '' };
const MEND = { date: mendDate,
  num: x => { if (typeof x === 'string') { if (!x.trim()) return ''; x = +x.replace(/[£,\s]/g, '') } return typeof x === 'number' && isFinite(x) ? x : undefined },
  text: x => typeof x === 'string' ? x : Array.isArray(x) ? x.filter(y => typeof y !== 'object').join('\n') : typeof x === 'object' ? undefined : String(x) };
const pairs = (x, key, val) => { const o = {}; if (x && typeof x === 'object' && !Array.isArray(x)) for (const k in x) { const a = key(k), b = val(x[k]); if (a && b !== '' && b !== undefined) o[a] = b } return o };
/* what a watch saw on a day: numbers, its activities by start time, and which habits it has ticked once already */
const WNUM = ['steps', 'sleep', 'rhr', 'hrv', 'score', 'bb'], WACT = { t: 'text', n: 'text', at: 'time', km: 'num', sec: 'num', hr: 'num' };
const watchDay = w => {
  if (!w || typeof w !== 'object' || Array.isArray(w)) return undefined; const o = {}, obj = x => x && typeof x === 'object' && !Array.isArray(x);
  for (const k in w) if (WNUM.includes(k)) { const n = MEND.num(w[k]); if (typeof n === 'number') o[k] = n } else if (k === 'did') { if (obj(w.did)) o.did = w.did } else if (k !== 'a') o[k] = w[k];
  if (obj(w.a)) { o.a = {}; for (const id in w.a) if (obj(w.a[id])) { const a = { ...w.a[id] }; for (const f in WACT) if (f in a) { const x = WACT[f] === 'time' ? mendTime(a[f]) : a[f] === null ? '' : MEND[WACT[f]](a[f]); if (x === '' || x === undefined) delete a[f]; else a[f] = x } o.a[id] = a } }
  return o;
};
/* “To do”, “Weekly” and the like are understood, anything unknown falls back */
const oneOf = (o, f, l, or) => { if (l.includes(o[f])) return; const x = String(o[f] ?? '').toLowerCase().replace(/[^a-z]/g, ''); o[f] = l.find(y => y.toLowerCase() === x) || or };
const texts = (x, n = 40) => [...new Set((Array.isArray(x) ? x : typeof x === 'string' ? x.split(',') : []).filter(y => typeof y === 'string' || typeof y === 'number').map(y => String(y).trim().slice(0, n)).filter(Boolean))];
const box = x => x && typeof x === 'object' && !Array.isArray(x);
/* time given to something, and a piece of the week. Both are kept by id inside their day or week */
const mendLog = x => { const o = {}; if (box(x)) for (const k in x) { const e = x[k], m = box(e) ? Math.round(+e.m) : 0; if (m > 0 && m <= 1440) o[k] = { ...e, m, c: String(e.c || ''), i: String(e.i || ''), at: mendTime(e.at), k: e.k === 'move' ? 'move' : 'focus', s: statName[e.s] ? e.s : WAS[e.s] || '' } } return o };
const mendWeek = x => { const o = {}; if (box(x)) for (const k in x) { const b = x[k], s = box(b) && mendTime(b.s), d = box(b) && mendDate(b.d), m = box(b) ? Math.round(+b.m) : 0; if (s && d && m >= 5 && m <= 720) o[k] = { ...b, d, s, m, c: String(b.c || ''), i: String(b.i || '') } } return o };
function tidy(c, v, id) {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null; const o = {}, stats = Object.keys(statName);
  for (const f in v) { if (f === 'id' || v[f] === null || v[f] === undefined) continue; const k = f === 'steps' ? c === 'days' ? 'num' : 'text' : FIELD[f], x = k ? MEND[k](v[f]) : v[f]; if (x !== undefined) o[f] = x }
  if (c !== 'days' && c !== 'settings' && c !== 'money' && c !== 'pipeline' && c !== 'notes' && c !== 'weeks' && c !== 'chat' && !o.title) o.title = 'Untitled';
  if (WAS[o.stat]) o.stat = WAS[o.stat]; if (c === 'tasks' && !o.stat) o.stat = ''; else if ('stat' in o || /^(projects|goals|habits)$/.test(c)) oneOf(o, 'stat', stats, c === 'tasks' ? '' : 'fulfilment');
  if ('tags' in o) o.tags = texts(o.tags);
  if (c === 'projects') { oneOf(o, 'status', ['on', 'paused', 'done'], 'on'); if (o.color) oneOf(o, 'color', HUES.map(h => h[0]), ''); if ('blocks' in o) o.blocks = texts(o.blocks).filter(b => BLOCKS[b]); if ('links' in o) o.links = (Array.isArray(o.links) ? o.links : []).filter(l => box(l) && /^https:\/\//.test(l.u)).map(l => ({ t: String(l.t || ''), u: l.u })) }
  if (c === 'goals') { if ('parts' in o) o.parts = (Array.isArray(o.parts) ? o.parts : []).filter(box).map((p, i) => ({ id: String(p.id || i), title: String(p.title || 'Part'), target: +p.target || 0, now: +p.now || 0 })); if ('log' in o) o.log = (Array.isArray(o.log) ? o.log : []).filter(x => box(x) && mendDate(x.d) && Number.isFinite(+x.n)).map(x => ({ ...x, d: mendDate(x.d), n: +x.n })); if ('slips' in o) o.slips = (Array.isArray(o.slips) ? o.slips : []).filter(x => box(x) && mendDate(x.d)).map(x => ({ d: mendDate(x.d), t: String(x.t || '') })) }
  if (c === 'chat') { o.t = +o.t || 0; o.q = String(o.q ?? ''); o.a = String(o.a ?? ''); o.did = (Array.isArray(o.did) ? o.did : []).filter(x => box(x) && typeof x.text === 'string'); if ('saw' in o) o.saw = (Array.isArray(o.saw) ? o.saw : []).filter(x => box(x) && typeof x.t === 'string') }
  if (c === 'weeks') o.blocks = mendWeek(o.blocks); if (c === 'days' && 'log' in o) o.log = mendLog(o.log);
  if (c === 'tasks') { oneOf(o, 'status', COLS.map(x => x[0]), 'todo'); oneOf(o, 'size', Object.keys(SIZE), 'M'); if (o.repeat) oneOf(o, 'repeat', ['daily', 'weekly', 'monthly'], ''); if (o.time) o.time = mendTime(o.time); if ('slots' in o) o.slots = pairs(o.slots, mendDate, mendTime); if (o.after && o.after === id) o.after = ''; if (o.start && o.due && o.start > o.due) [o.start, o.due] = [o.due, o.start] }
  if (c === 'pipeline') { oneOf(o, 'track', Object.keys(STAGES), 'job'); oneOf(o, 'stage', STAGES[o.track].map(x => x[0]), STAGES[o.track][0][0]) }
  if (c === 'money' || c === 'bills') { oneOf(o, 'kind', Object.keys(KINDS), 'expense'); o.amount = +o.amount || 0 } if (c === 'bills') oneOf(o, 'every', ['monthly', 'weekly', 'yearly'], 'monthly');
  if (c === 'accounts') { oneOf(o, 'kind', ['own', 'owe'], 'own'); if (o.updated) o.updated = mendDate(o.updated); if ('hist' in o) o.hist = pairs(o.hist, k => /^20\d\d-(0[1-9]|1[0-2])$/.test(k) && k, MEND.num) }
  if (c === 'people') { if (o.every && !(+o.every > 0)) o.every = ''; if ('log' in o) o.log = Array.isArray(o.log) ? o.log.map(mendDate).filter(Boolean) : [] }
  if (c === 'records' && 'log' in o) o.log = Array.isArray(o.log) ? o.log.filter(x => x && mendDate(x.d) && Number.isFinite(+x.v)).map(x => ({ ...x, d: mendDate(x.d), v: +x.v })) : [];
  if (c === 'days' && 'w' in o && !(o.w = watchDay(o.w))) delete o.w; if (c === 'days' && 'habits' in o) o.habits = Array.isArray(o.habits) ? Object.fromEntries(o.habits.filter(x => typeof x === 'string').map(x => [x, true])) : o.habits && typeof o.habits === 'object' ? o.habits : {};
  if (c === 'settings') { if ('calOff' in o && !Array.isArray(o.calOff)) delete o.calOff; for (const k of ['charts', 'page']) if (k in o) { if (Array.isArray(o[k])) o[k] = texts(o[k], 80); else delete o[k] } for (const k of ['applyTarget', 'focusTarget', 'weekHours', 'wip']) if (k in o && !(o[k] > 0)) delete o[k]; const a = o.dayStart ?? 9, b = o.dayEnd ?? 18; if (!(a >= 0 && a < b && b <= 24)) { delete o.dayStart; delete o.dayEnd } }
  return o;
}
/* a saved item ready for use, or null: ids are plain words, and a day is known by its date */
const sound = (c, id, v) => { const o = /^[\w-]+$/.test(id) && (c !== 'days' && c !== 'weeks' || isDate(id)) ? tidy(c, v, id) : null; return o && { ...o, id } };

/* Saving to the account: a few writes at a time, one at a time per item, always the newest value. pending is 3 while an
   item waits its turn, 1 while it is being sent and 2 if it changed again meanwhile. Anything not yet confirmed is also
   kept on this device, with what the item looked like before and what was last sent, so closing the page too early loses
   nothing. Other tabs keep theirs in the same place, so a page only touches the items it has changed itself.
   While st.hold is on, the page is showing its last saved copy: changes are kept here and sent once the account answers. */
const pending = {}, failed = {}, line = [], OUT = LS + '-unsent'; let air = 0, out = {}, truth = {}, ko = 0, full = false, quietly = 0; const mark = new Set(), given0 = {};
const cut2 = k => { const i = k.indexOf('/'); return [k.slice(0, i), k.slice(i + 1)] };
const keepNow = () => { clearTimeout(ko); ko = 0; if (st.mode !== 'cloud' || !mark.size) return; try { const l = JSON.parse(localStorage.getItem(OUT)) || {}; for (const k of mark) if (k in out) l[k] = out[k]; else delete l[k]; mark.clear(); Object.keys(l).length ? localStorage.setItem(OUT, JSON.stringify(l)) : localStorage.removeItem(OUT) } catch { } };
const keepOut = k => { mark.add(k); ko ||= setTimeout(keepNow, 40) };
const settle = () => { if (!Object.keys(pending).length) Object.keys(failed).length ? hook.status(full ? 'Your account storage is full, so some changes are only on this device. Delete what you no longer need' : 'Some changes are not saved yet. Trying again', 1) : hook.status('Saved') };
const saveHere = () => localSave() ? hook.status('Saved in this browser') : hook.status('This browser is blocking storage, so changes will be lost', 1);
function push(c, id, before) {
  if (st.mode === 'local') return quietly || saveHere();
  const k = c + '/' + id; out[k] = { ...out[k], b: k in out ? out[k].b : before || null, v: S[c][id] || null }; keepOut(k);
  if (st.hold) { if (!(k in truth)) truth[k] = before || null; return hook.status('Kept on this device until your account answers', 1) }
  if (pending[k]) { if (pending[k] === 1) pending[k] = 2; return }
  pending[k] = 3; line.push([k, c, id]); hook.status('Saving'); send();
}
function send() {
  while (air < 6 && line.length) {
    const [k, c, id] = line.shift(), v = S[c][id]; pending[k] = 1; air++; if (out[k]) { out[k].s = v || null; keepOut(k) }
    new Promise(r => { const ref = st.db.doc(k); r(v ? ref.set(JSON.parse(JSON.stringify(v))) : ref.delete()) }).then(() => {
      air--; const again = pending[k] === 2; delete pending[k]; delete failed[k]; full = false; if (again) { out[k].b = v || null; push(c, id) } else { delete out[k]; keepOut(k) } send(); settle();
    }, e => { air--; delete pending[k]; failed[k] = (failed[k] || 0) + 1; full = e?.code === 'quota_exceeded'; send(); settle(); setTimeout(() => failed[k] && !pending[k] && push(c, id), Math.min(6e4, 2500 * 2 ** failed[k])) });
  }
}
const retry = () => { for (const k in failed) if (!pending[k]) push(...cut2(k)) };
/* what the last visit did not get to save */
const loadOut = () => { let l; try { l = JSON.parse(localStorage.getItem(OUT)) } catch { } out = {}; for (const k in l || {}) { const [c, id] = cut2(k), x = l[k], ok = v => v ? sound(c, id, v) : v; if (S[c] && x && (x.v === null || ok(x.v))) out[k] = { ...x, v: ok(x.v), b: ok(x.b), ...('s' in x && { s: ok(x.s) }) }; else mark.add(k) } return Object.keys(out).length };
/* shown on top of a copy the account has not confirmed */
const showOut = () => { stir(); for (const k in out) { const [c, id] = cut2(k); truth[k] = S[c][id] || null; if (same(truth[k], out[k].b)) out[k].v ? S[c][id] = { ...out[k].v, id } : delete S[c][id] } };
/* the account has answered: send what was kept here, unless that item has changed somewhere else since */
function resend(quiet) {
  stir(); const l = out, ops = []; let left = 0; st.hold = false; out = {}; for (const k in l) mark.add(k);
  for (const k in l) { const [c, id] = cut2(k); if (k in truth) truth[k] ? S[c][id] = truth[k] : delete S[c][id]; const now = S[c][id]; if (!same(now, l[k].v)) same(now, l[k].b) || 's' in l[k] && same(now, l[k].s) ? ops.push([c, id, l[k].v]) : left++ }
  truth = {}; keepNow(); const n = ops.length, lost = left ? `${plural(left, 'change')} kept on this device ${left === 1 ? 'was' : 'were'} left out, because the item has changed somewhere else since.` : '';
  if (n && quiet && !lost) tx(ops, '', 1); else if (n) tx(ops, `${plural(n, 'change')} kept on this device ${n === 1 ? 'is' : 'are'} saved now. ${lost}`.trim()); else if (lost) hook.toast(lost);
}

/* every change goes through tx, so every change can be undone, one step at a time */
const past = [];
function tx(ops, msg, back) {
  if (!st.ready) return hook.toast('Still loading your data. Try again in a second.');
  if (!ops.length) return; stir(); const seen = {}, local = st.mode === 'local';
  for (const [c, id, v] of ops) { const k = c + '/' + id, was = S[c][id] || null; seen[k] ||= [c, id, was]; if (v) S[c][id] = { ...v, id }; else delete S[c][id]; if (!local) push(c, id, was) }
  if (!back && (msg || ops.some(o => o[0] !== 'settings'))) { past.push(Object.values(seen).map(([c, id, was]) => [c, id, was, S[c][id] || null])); if (past.length > 50 && !quietly) past.shift() }
  if (quietly) return; if (local) saveHere(); hook.render(); if (msg) hook.toast(msg, !back);
}
/* several changes made as one: one redraw, one message, one undo */
function group(f, msg) {
  const n = past.length, seen = {}; quietly++; try { f() } finally { quietly-- } const l = past.splice(n).flat(); if (!l.length) return;
  for (const [c, id, was, now] of l) { const k = c + '/' + id; seen[k] ? seen[k][3] = now : seen[k] = [c, id, was, now] } past.push(Object.values(seen)); if (st.mode === 'local') saveHere(); hook.render(); if (typeof msg === 'function') msg = msg(); if (msg) hook.toast(msg, 1);
}
const patch = (c, id, p, msg) => S[c][id] && tx([[c, id, { ...S[c][id], ...p }]], msg);
/* an item that has changed since, on another device say, is left alone */
function undo() {
  const u = past.pop(); if (!u) return hook.toast('Nothing left to undo.'); const ok = u.filter(([c, id, , now]) => same(S[c][id], now));
  if (!ok.length) return hook.toast('That has changed since, so it was left alone.'); tx(ok.map(([c, id, was]) => [c, id, was]), '', 1); hook.toast(ok.length < u.length ? 'Undone, apart from what has changed since.' : 'Undone', past.length && 'Undo one more');
}
/* snapshots from the account database. A saved copy (fromCache) can be older than what is stored, so it never removes anything.
   st.news says whether anything on screen is different, so the page does not redraw for the echo of its own changes */
function absorb(n, s) {
  stir();
  const seen = new Set(), old = s.metadata?.fromCache, busy = k => pending[k] || failed[k], mine = k => st.hold && st.ready && out[k];
  for (const d of s.docs) { const k = n + '/' + d.id, v = d.data(); if (given0[k] === v && S[n][d.id] && !mine(k)) { seen.add(d.id); continue } const now = sound(n, d.id, v); if (!now) continue; seen.add(d.id); if (mine(k)) { if (!old) truth[k] = now } else if (!busy(k)) { given0[k] = v; if (!same(S[n][d.id], now)) st.news = true; S[n][d.id] = now } }
  if (old) return false;
  for (const id in S[n]) if (!seen.has(id)) { const k = n + '/' + id; if (mine(k)) truth[k] = null; else if (!busy(k)) { delete S[n][id]; delete given0[k]; st.news = true } }
  return true;
}

/* ---------- records: best results over time ---------- */
const beats = (r, a, b) => r.better === 'low' ? a < b : a > b;
const recLog = r => { let best = null; return [...(r.log || [])].sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0).map(x => { const first = best === null, isBest = first || beats(r, x.v, best); if (isBest) best = x.v; return { ...x, isBest, first } }) };
const recBest = l => l.filter(x => x.isBest).at(-1);
const recVal = (r, v) => r.unit === 'time' ? v >= 3600 ? `${Math.floor(v / 3600)}:${p2(Math.floor(v % 3600 / 60))}:${p2(Math.floor(v % 60))}` : `${Math.floor(v / 60)}:${p2(Math.round(v % 60))}` : `${(+v).toLocaleString('en-GB')}${r.unit ? ' ' + (+v === 1 && r.unit === 'reps' ? 'rep' : r.unit) : ''}`;
const recParse = (r, s) => { s = String(s).trim(); if (r.unit !== 'time') return +s; const p = s.split(':').map(Number); return p.some(isNaN) ? NaN : p.reduce((a, x) => a * 60 + x, 0) * (p.length === 1 ? 60 : 1) };

/* ---------- tasks: order, chains and time ---------- */
const open = t => t.status !== 'done' && t.status !== 'ideas';
const late = t => !!t.due && t.due < today() && t.status !== 'done';
const blocked = t => { const a = S.tasks[t.after]; return !!a && a.status !== 'done' };
const nexts = id => all('tasks').filter(t => t.after === id);
const waiting = () => { const l = {}; for (const t of all('tasks')) if (t.after) (l[t.after] ||= []).push(t); return l };
function downstream(id, seen = new Set(), by) { for (const t of by ? by[id] || [] : nexts(id)) if (!seen.has(t.id) && t.id !== id) { seen.add(t.id); downstream(t.id, seen, by) } return seen }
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
const doneMsg = t => { const n = nexts(t.id).filter(open); return n.length ? `Done. That opens up: ${n[0].title}${n.length > 1 ? ` and ${n.length - 1} more` : ''}` : 'Done' };
const setStatus = (id, to) => { const t = S.tasks[id]; if (t && t.status !== to) tx(statusOps(t, to), to === 'done' ? doneMsg(t) : `Moved to ${COLS.find(c => c[0] === to)[1]}`) };
const sentIn = mon => all('pipeline').filter(p => p.track === 'job' && p.appliedOn >= mon && p.appliedOn <= add(mon, 6)).length;
const countedBy = t => S.goals[t.goal]?.source || '';
/* applications sent on day d. The one that reaches the week's target also ticks off the weekly task it belongs to */
function applyOps(l, d = today()) {
  const ops = l.map(p => ['pipeline', p.id, { ...stageOp(p, 'applied'), appliedOn: d, movedOn: d }]), n = sentIn(monday(d)) + l.filter(p => !(p.appliedOn >= monday(d))).length, aim = cfg().applyTarget;
  const t = n >= aim && all('tasks').find(t => open(t) && t.repeat === 'weekly' && t.due && monday(t.due) <= monday(d) && countedBy(t) === 'applied'); if (t) ops.push(...statusOps(t, 'done'));
  return [ops, `Applied to ${l.map(p => p.org || p.title).join(' and ')}. ${t ? `That is ${n} this week, so “${t.title}” is done too` : `${n} of ${aim} this week`}`];
}
const talkOps = (p, d = today()) => [[['people', p.id, { ...p, last: p.last > d ? p.last : d, log: [...new Set([...(p.log || []), d])].slice(-200) }]], `Logged. ${p.every ? `Next catch-up ${lower(nice(add(d, +p.every)))}` : ''}`.trim()];
const doneOps = (c, o) => c === 'tasks' ? [statusOps(o, 'done'), doneMsg(o)] : c === 'people' ? talkOps(o) : o.stage === 'saved' ? applyOps([o]) : [[['pipeline', o.id, { ...o, next: '', nextAction: '' }]], 'Step done. Open it to set the next one'];
const stageOp = (p, to) => ({ ...p, stage: to, movedOn: to === p.stage ? p.movedOn || '' : today(), appliedOn: p.track === 'job' && to !== 'saved' && to !== 'closed' ? p.appliedOn || today() : p.appliedOn || '' });

/* ---------- everything with a date, for the planner ---------- */
function entries(to = '') {
  const r = [];
  for (const t of all('tasks')) if (t.due) {
    r.push({ c: 'tasks', id: t.id, title: t.title, a: t.start || t.due, b: t.due, stat: t.stat, p: t.project, time: t.time || '', done: t.status === 'done' });
    if (t.repeat && to && t.status !== 'done') {                 // faint copies of the runs still to come
      const { day, wd } = rhythm(t), gap = t.start ? diff(t.start, t.due) : 0;
      for (let d = hop(t.due, t.repeat, day, wd), n = 0; add(d, -gap) <= to && n < 400; d = hop(d, t.repeat, day, wd), n++) r.push({ c: 'tasks', id: t.id, title: t.title, a: add(d, -gap), b: d, stat: t.stat, p: t.project, time: t.time || '', soon: 1 });
    }
  }
  for (const p of all('pipeline')) if (!['closed', 'won', 'lost'].includes(p.stage)) {
    const stat = p.track === 'job' ? 'career' : 'wealth';
    if (p.next) r.push({ c: 'pipeline', id: p.id, title: `${p.nextAction || 'Follow up'}: ${p.org}`, a: p.next, b: p.next, stat });
    if (p.closes && p.stage === 'saved') r.push({ c: 'pipeline', id: p.id, title: `Closes: ${p.org}`, a: p.closes, b: p.closes, stat, fixed: 1 });
  }
  for (const g of all('goals')) if (g.deadline) r.push({ c: 'goals', id: g.id, title: 'Goal: ' + g.title, a: g.deadline, b: g.deadline, stat: g.stat, p: g.project, done: !!g.doneAt });
  for (const n of all('notes')) if (n.date) r.push({ c: 'notes', id: n.id, title: 'Note: ' + (n.title || 'Untitled'), a: n.date, b: n.date, stat: '', p: n.project });
  for (const p of all('people')) if (p.every) { const d = reach(p); r.push({ c: 'people', id: p.id, title: 'Catch up: ' + p.title, a: d, b: d, stat: 'social', fixed: 1 }) }
  for (const b of all('bills')) if (b.next) {
    const day = b.day || D(b.next).getDate(), one = (d, soon) => ({ c: 'bills', id: b.id, title: `${b.title}, ${gbp(+b.amount || 0)}`, a: d, b: d, stat: 'wealth', soon });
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
/* a move in words */
const nameOf = ({ c, id, t }) => { const o = S[c]?.[id]; return t ? t : !o ? 'Focus' : c === 'pipeline' ? o.stage === 'saved' ? `Apply to ${o.org}` : `${o.nextAction || 'Follow up'}: ${o.org}` : c === 'people' ? `Catch up with ${o.title}` : (o.status === 'waiting' ? 'Chase: ' : '') + o.title };
const statOf = ({ c, id }) => { const o = S[c]?.[id]; return !o ? '' : c === 'pipeline' ? o.track === 'job' ? 'career' : 'wealth' : c === 'people' ? 'social' : o.stat };
const savedRoles = () => all('pipeline').filter(p => p.track === 'job' && p.stage === 'saved' && !(p.closes && p.closes < today())).sort((a, b) => (a.closes || '9') < (b.closes || '9') ? -1 : (a.closes || '9') > (b.closes || '9') ? 1 : (a.checked || '') > (b.checked || '') ? -1 : (a.checked || '') < (b.checked || '') ? 1 : a.org < b.org ? -1 : 1);
function moves(deep = 3, whole = false) {
  const T = today(), out = [], c = cfg(), kids = waiting(), wd = (D(T).getDay() + 6) % 7, roles = savedRoles(), sent = sentIn(monday(T)), short = sent < c.applyTarget; let lead = 0;
  for (const t of all('tasks')) {
    if (!open(t) || blocked(t) || t.repeat && (t.start || t.due) > T || !whole && t.time && t.due > T) continue;      // next Sunday's review is not a move for today, and nor is a call that has its time on Friday
    const n = t.due ? diff(T, t.due) : null; if (t.status === 'waiting' && (n === null || n > 0)) continue;
    const un = [...downstream(t.id, undefined, kids)].filter(id => open(S.tasks[id])).length, why = [], by = countedBy(t); let p = 0;
    if (n === null) p = 5; else if (n < 0) { p = 100 + Math.min(30, -n); why.push(`${plural(-n, 'day')} late`) } else { p = Math.max(0, 80 - n * 6); why.push(n > 13 ? `due in ${Math.round(n / 7)} weeks` : `due ${lower(nice(t.due))}`) }
    if (t.start && t.start > T) p -= 25;
    if (t.top) { p += 25; why.push('top priority') }
    if (t.status === 'doing') { p += 15; why.push('already started') }
    if (un) { p += Math.min(5, un) * 6; why.push(`unlocks ${plural(un, 'later task')}`) }
    /* "Send 10 applications" is done one role at a time, and a training block one session at a time: offer those instead */
    if (!whole) { if (by === 'applied' && short && roles.length) { lead = Math.max(lead, p); continue } if (by.startsWith('habit:') && +S.habits[by.slice(6)]?.mins > 0) continue }
    out.push({ c: 'tasks', id: t.id, title: nameOf({ c: 'tasks', id: t.id }), stat: t.stat, p, why, un });
  }
  const behind = c.applyTarget * Math.min(1, (wd + 1) / 5) - sent;
  if (short) roles.slice(0, deep).forEach((p, i) => { const n = p.closes ? diff(T, p.closes) : 99; out.push({ c: 'pipeline', id: p.id, title: nameOf({ c: 'pipeline', id: p.id }), stat: 'career', p: Math.max(45 + Math.max(0, 45 - n * 5), lead - i) + Math.max(0, Math.min(20, Math.round(behind * 3))), why: [n < 99 ? `closes ${lower(nice(p.closes))}` : p.title || 'saved role', `${sent} of ${c.applyTarget} sent this week`], un: 0 }) });
  for (const p of all('pipeline')) if (p.next && p.next <= T && !['closed', 'won', 'lost'].includes(p.stage)) out.push({ c: 'pipeline', id: p.id, title: nameOf({ c: 'pipeline', id: p.id }), stat: statOf({ c: 'pipeline', id: p.id }), p: 85 + Math.min(20, diff(p.next, T)), why: [`due ${lower(nice(p.next))}`], un: 0 });
  for (const p of all('people')) { const n = reachLate(p); if (n >= 0) out.push({ c: 'people', id: p.id, title: nameOf({ c: 'people', id: p.id }), stat: 'social', p: 38 + Math.min(25, n), why: [p.last ? `last spoke ${lower(nice(p.last))}` : 'no contact logged yet'], un: 0 }) }
  /* pressing while the week can still be hit. Once it cannot, it is worth doing but no longer comes before the work */
  for (const h of all('habits').filter(h => live(h))) { const per = h.perWeek || 7, did = habitWeek(h, T), need = per - did, days = 7 - wd; if (!(h.mins > 0) || need < 1 || S.days[T]?.habits?.[h.id]) continue;
    out.push({ c: 'habits', id: h.id, title: h.title, stat: h.stat, p: need === days ? 78 : need > days ? 50 : 36 + Math.round(30 * need / days), why: [`${did} of ${per} this week`, need === days ? 'no spare days left' : need > days ? `too late for ${per}, but one today still counts` : `${plural(days, 'day')} left`], un: 0 }) }
  return out.sort((a, b) => b.p - a.p);
}

/* ---------- how long have you got? ---------- */
/* an application takes what your last ones took, or what the weekly task allows for each, or 45 minutes */
function applyMins() {
  const l = all('pipeline').filter(p => p.track === 'job' && p.appliedOn && p.spent >= 5).sort((a, b) => a.appliedOn < b.appliedOn ? 1 : -1).slice(0, 10), t = all('tasks').find(t => open(t) && t.hours && countedBy(t) === 'applied');
  return l.length > 2 ? to5(sum(l, p => p.spent) / l.length) : t ? Math.max(15, Math.min(90, to5(t.hours * 60 / cfg().applyTarget))) : 45;
}
/* one go at a move, in minutes */
function sitting({ c, id }) {
  const o = S[c]?.[id]; if (!o || c === 'goals' || c === 'projects') return 45; if (c !== 'tasks') return c === 'habits' ? +o.mins || 30 : c === 'people' ? 10 : o.stage === 'saved' ? applyMins() : 15;
  const one = minsOf(o), rest = hoursOf(o) * 60 - (o.spent || 0); return to5(rest >= 10 ? Math.min(one, rest) : one);
}
/* fill n minutes with the best moves that fit. One long job may be cut to fit, a workout never is */
function fill(n, skip = [], only = '') {
  const T = today(), x = new Date(), now = x.getHours() * 60 + x.getMinutes(), out = []; let left = n;
  const l = (only ? savedRoles().map(p => ({ c: 'pipeline', id: p.id })) : moves(12)).filter(m => { const t = m.c === 'tasks' && S.tasks[m.id]; return !skip.includes(m.c + ':' + m.id) && !(m.c === 'habits' && sitting(m) > n) && !(t && t.due === T && t.time && toMin(t.time) > now + 15) });
  const take = (m, k) => { out.push({ c: m.c, id: m.id, m: k }); left -= k }, body = m => m.c === 'habits' && S.habits[m.id].stat === 'health', isRole = m => m.c === 'pipeline' && S.pipeline[m.id].stage === 'saved', near = l.filter((m, i) => !isRole(m) || l.findIndex(isRole) === i).slice(0, 5);
  const first = near.find(m => sitting(m) <= n) || near.sort((a, b) => sitting(a) - sitting(b))[0]; if (!first) return []; take(first, Math.min(sitting(first), n));
  const rest = l.filter(m => m !== first && !(body(first) && body(m))); for (const m of rest) if (out.length < 6 && left >= 10 && sitting(m) <= left && !(body(m) && out.some(body))) take(m, sitting(m));
  if (left >= 25 && out.length < 6) { const m = rest.find(m => (m.c === 'tasks' || isRole(m) && left >= 40) && !out.some(o => o.c === m.c && o.id === m.id)); if (m) take(m, left) }
  return out;
}
/* A day as it really was: what was typed, and what the watch saw. A typed night of sleep wins. For the rest the bigger
   of the two counts, never both, so a run that was typed and recorded is one run */
const dayOf = d => {
  const x = S.days[d] || {}, w = x.w; if (!w) return x; const l = Object.values(w.a || {}), big = (k, n) => Math.max(+x[k] || 0, +n || 0) || '';
  return { ...x, sleep: x.sleep || w.sleep || '', steps: big('steps', w.steps), move: big('move', Math.round(sum(l.filter(a => a.t !== 'mind'), a => a.sec) / 60)), km: big('km', Math.round(sum(l.filter(a => a.t === 'run'), a => a.km) * 100) / 100), rhr: w.rhr || '' };
};
/* ---------- time given ----------
   Each stretch sits in its day by id: { c, i: what it was for, m: minutes, at, s: pillar, p: project, g: goal, t: words, k: focus or move }.
   focus and move are the day's totals. Minutes a day has beyond its stretches, from a watch or an older version, show as one line. */
const logTo = (dd, e, id = uid()) => { const k = e.k === 'move' ? 'move' : 'focus'; return { ...dd, [k]: (+dd[k] || 0) + e.m, log: { ...(dd.log || {}), [id]: { ...e, k } } } };
const logOff = (dd, id) => { const e = dd.log?.[id]; if (!e) return dd; const log = { ...dd.log }, k = e.k === 'move' ? 'move' : 'focus'; delete log[id]; return { ...dd, log, [k]: Math.max(0, (+dd[k] || 0) - e.m) || '' } };
const logOf = d => {
  const x = dayOf(d), l = Object.entries(S.days[d]?.log || {}).map(([id, e]) => ({ ...e, id, d })), rest = k => (+x[k] || 0) - sum(l.filter(e => e.k === k), e => e.m), f = rest('focus'), m = rest('move');
  if (f > 0) l.push({ id: '', d, c: '', i: '', m: f, s: 'career', t: 'Focus', k: 'focus', at: '' }); if (m > 0) l.push({ id: '', d, c: '', i: '', m, s: 'health', t: x.w ? 'Exercise, from your watch' : 'Exercise', k: 'move', at: '' });
  return l.sort((a, b) => (a.at || '99') < (b.at || '99') ? -1 : 1);
};
const logs = once(() => all('days').flatMap(d => logOf(d.id)));
/* what a stretch of time belongs to: its pillar, its project and its goal */
const tagsOf = ({ c, i, id }) => { i ??= id; const o = S[c]?.[i], p = c === 'projects' ? i : o?.project && S.projects[o.project] ? o.project : ''; return { s: c === 'pipeline' ? o?.track === 'client' ? 'wealth' : 'career' : c === 'people' ? 'social' : o?.stat || S.projects[p]?.stat || '', p, g: c === 'goals' ? i : o?.goal && S.goals[o.goal] ? o.goal : '' } };
const gives = (e, g) => e.g === g.id || e.c === 'goals' && e.i === g.id || e.c === 'tasks' && S.tasks[e.i]?.goal === g.id || e.c === 'habits' && S.habits[e.i]?.goal === g.id || !!g.project && e.p === g.project;
const hoursIn = (l, f) => { const o = {}; for (const e of l) { const k = f(e); o[k] = (o[k] || 0) + e.m / 60 } return o };
const between = (a, b) => logs().filter(e => e.d >= a && e.d <= b);
/* hours really given in the week of d: focus and exercise */
const given = d => { const m = monday(d); return sum([0, 1, 2, 3, 4, 5, 6], i => { const x = dayOf(add(m, i)); return (+x.focus || 0) + (+x.move || 0) }) / 60 };

/* ---------- goals that measure themselves ---------- */
const inYear = d => !!d && d >= `${YEAR - 1}-12-01` && d <= Y2;
const fedBy = g => all('tasks').filter(t => t.goal === g.id || (g.project && t.project === g.project));
/* how a goal is moved on: a tick, a count, money, a pot of several sums, a time or best result, or it counts itself */
const how = g => g.parts?.length ? 'parts' : g.source?.startsWith('record:') ? 'record' : (g.source || 'manual') !== 'manual' ? 'auto' : g.unit === '£' ? 'money' : (+g.target || 1) > 1 ? 'count' : 'tick';
/* some goals ask for one good week or month, such as £300 in a month: each stretch is added up on its own, and the best one counts */
const perOf = g => (g.per === 'week' || g.per === 'month') && (['count', 'money'].includes(how(g)) || ['saved', 'revenue'].includes(g.source)) ? g.per : '', spanOf = (p, d) => p === 'week' ? monday(d) : d.slice(0, 7), to2 = n => Math.round(n * 100) / 100;
const movedBy = g => ['saved', 'revenue'].includes(g.source) ? all('money').filter(m => m.kind === (g.source === 'saved' ? 'saving' : 'business') && inYear(m.date)).map(m => ({ d: m.date, n: +m.amount || 0 })) : g.log || [];
const inSpan = (g, d = today()) => { const p = perOf(g), k = spanOf(p, d); return to2(sum(movedBy(g).filter(x => spanOf(p, x.d) === k), x => x.n)) };
const bestSpan = g => { const p = perOf(g), by = {}; for (const x of movedBy(g)) { const k = spanOf(p, x.d); by[k] = (by[k] || 0) + x.n } return Math.max(0, ...Object.values(by).map(to2)) };
const spanSet = (g, d = today()) => { const best = bestSpan(g); return { ...g, current: best, doneAt: best >= (+g.target || 1) ? g.doneAt || d : '' } };
/* n more, on day d. Reaching the target finishes it, and falling back below opens it again */
function goalAdd(g, n, d = today(), t = '') {
  if (perOf(g)) { const was = inSpan(g, d), v = Math.max(0, to2(was + n)); return spanSet({ ...g, log: [...(g.log || []), { d, n: to2(v - was), ...(t && { t }) }].filter(x => x.n).slice(-400) }, d) }
  const v = Math.max(0, Math.round(((+g.current || 0) + n) * 100) / 100), hit = v >= (+g.target || 1); return { ...g, current: v, log: [...(g.log || []), { d, n: Math.round((v - (+g.current || 0)) * 100) / 100, ...(t && { t }) }].filter(x => x.n).slice(-400), doneAt: hit ? g.doneAt || d : '' };
}
/* one entry taken back off */
const goalCut = (g, i) => { const log = (g.log || []).filter((_, k) => k !== i); return perOf(g) ? spanSet({ ...g, log }) : { ...goalAdd(g, -(g.log?.[i]?.n || 0)), log } };
const goalTick = (g, on, d = today()) => how(g) === 'tick' ? { ...g, current: on ? +g.target || 1 : 0, doneAt: on ? d : '' } : { ...g, doneAt: on ? d : '' };
const goalPart = (g, id, now, d = today()) => { const parts = g.parts.map(p => p.id === id ? { ...p, now } : p), was = sum(g.parts, p => p.now), full = parts.every(p => p.now >= p.target); return { ...g, parts, doneAt: full ? g.doneAt || d : '', log: [...(g.log || []), { d, n: Math.round((sum(parts, p => p.now) - was) * 100) / 100, t: parts.find(p => p.id === id)?.title }].filter(x => x.n).slice(-400) } };
/* money put into savings under a pot's own name fills that pot too: what changes when an entry goes from one state to another */
const squash = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ''), potIs = (p, e) => { const t = squash(p.title); return t && (squash(e.cat) === t || squash(e.label).includes(t)) };
function potOps(was, now) {
  const live = e => e?.kind === 'saving' && +e.amount > 0, spot = e => { if (!live(e)) return null; for (const g of all('goals')) { const p = g.parts?.find(p => potIs(p, e)); if (p) return [g.id, p.id, +e.amount, p.title] } return null }, a = spot(was), b = spot(now), out = {};
  if (a && b && a[0] === b[0] && a[1] === b[1]) { b[2] -= a[2]; a[2] = 0 } for (const [x, s, e] of [[a, -1, was], [b, 1, now]]) if (x && x[2]) { const g = out[x[0]] || S.goals[x[0]]; out[x[0]] = goalPart(g, x[1], Math.max(0, to2(g.parts.find(p => p.id === x[1]).now + s * x[2])), isDate(e.date) ? e.date : today()) }
  return Object.entries(out).map(([id, g]) => ['goals', id, g]);
}
const potName = e => { if (e?.kind !== 'saving') return ''; for (const g of all('goals')) { const p = g.parts?.find(p => potIs(p, e)); if (p) return p.title } return '' };
const owedIn = ym => { const l = all('accounts').filter(a => a.kind === 'owe' && a.hist?.[ym] !== undefined); return l.length || all('accounts').some(a => a.hist?.[ym] !== undefined) ? sum(l, a => a.hist[ym]) : null };
/* something given up. Every day since the first one counts by itself, and a slip takes off only its own day, never the days before it */
function freeOf(g) {
  const T = today(), a = g.from || '', end = g.doneAt && g.doneAt < T ? g.doneAt : T, all = a && a <= end ? Math.min(4000, diff(a, end) + 1) : 0, off = new Set((g.slips || []).map(x => x.d).filter(d => all && d >= a && d <= end)); let best = 0, run = 0;
  for (let i = 0; i < all; i++) { run = off.has(add(a, i)) ? 0 : run + 1; best = Math.max(best, run) } return { on: all > 0, days: all - off.size, run, best, slips: off.size };
}
const slipOn = (g, d, t = '') => ({ ...g, slips: [...(g.slips || []).filter(x => x.d !== d), { d, t }].sort((a, b) => a.d < b.d ? -1 : 1) });
function goalNow(g) {
  const of = k => sum(all('money').filter(m => m.kind === k && inYear(m.date)), m => m.amount), src = g.source || 'manual';
  if (g.parts?.length) return { now: sum(g.parts, p => Math.min(p.now, p.target)), target: sum(g.parts, p => p.target) || 1, unit: g.unit || '£' };
  if (src === 'tasks') { const t = fedBy(g); return { now: t.filter(t => t.status === 'done').length, target: t.length || 1, unit: 'tasks' } }
  if (src.startsWith('record:')) { const r = S.records[src.slice(7)], l = r ? recLog(r) : [], b = recBest(l); return { now: b ? b.v : null, target: +g.target || 1, unit: r?.unit || '', rec: r || {}, first: l[0]?.v } }
  if (src === 'free') return { now: freeOf(g).days, target: +g.target || 1, unit: 'days', free: freeOf(g) };
  const now = src === 'saved' ? of('saving') : src === 'revenue' ? of('business') : src === 'applied' ? all('pipeline').filter(p => p.track === 'job' && inYear(p.appliedOn)).length
    : src === 'steps' ? sum(all('days').filter(d => inYear(d.id) && d.id >= (g.from || Y1)), d => dayOf(d.id).steps) : src === 'hours' ? Math.round(sum(logs().filter(e => gives(e, g) && inYear(e.d)), e => e.m) / 60)
    : src === 'focus' ? Math.round(sum(all('days'), d => d.focus) / 60) : src === 'debtfree' ? Array.from({ length: 12 }, (_, i) => owedIn(`${YEAR}-${p2(i + 1)}`)).filter(v => v === 0).length
      : src === 'records' ? sum(all('records'), r => recLog(r).filter(x => x.isBest && !x.first && x.d >= Y1).length)
        : src.startsWith('habit:') ? all('days').filter(d => d.habits?.[src.slice(6)] && inYear(d.id)).length : +g.current || 0;
  const per = perOf(g); return { now: per ? bestSpan(g) : now, target: +g.target || 1, unit: g.unit || (['saved', 'revenue'].includes(src) ? '£' : ''), per };
}
/* where a goal stands, in words */
const goalSays = (g, p = goalPace(g)) => how(g) === 'record' ? `${p.now === null ? 'No result yet' : 'Best ' + gval(p.now, p.unit)}, target ${gval(p.target, p.unit)}` : how(g) === 'tick' ? '' : p.per ? (p.now ? `Best ${p.per} ${gval(p.now, p.unit === '£' ? '£' : '')} of ${gval(p.target, p.unit)}` : `${gval(p.target, p.unit)} in one ${p.per}`) : `${gval(p.now, p.unit === '£' ? '£' : '')} of ${gval(p.target, p.unit)}`;
const gval = (n, u) => u === '£' ? gbp(n) : u === 'time' ? recVal({ unit: 'time' }, n) : `${n.toLocaleString('en-GB')}${u ? ' ' + u : ''}`;
/* a best result to reach, such as a 5k time: the bar runs from your first result to the target */
function recPace(g, { now, target, unit, rec, first }) {
  const T = today(), s = g.from || Y1, none = now === null, hit = !none && !beats(rec, target, now), all = Math.abs(first - target) || 1, gap = Math.abs(target - now), days = g.deadline ? diff(T, g.deadline) : 0;
  return { now, target, unit, p: hit ? 100 : none ? 0 : Math.max(0, Math.min(99, (1 - gap / all) * 100)), due: g.deadline && T > s ? Math.min(100, diff(s, T) / Math.max(1, diff(s, g.deadline)) * 100) : 0, behind: !g.doneAt && !hit && !!g.deadline && days < 0,
    need: g.doneAt ? `Done ${lower(nice(g.doneAt))}` : hit ? 'Target reached. Tick it off' : none ? 'Log a first result to see how far off it is' : g.deadline && days < 0 ? `Deadline passed ${lower(nice(g.deadline))}` : `${recVal(rec, gap)} to go` };
}
function goalPace(g) {
  const { now, target, unit, rec, first, per, free } = goalNow(g), T = today(), s = g.from || Y1; if (rec) return recPace(g, { now, target, unit, rec, first });
  /* giving something up has no pace to fall behind */
  if (free) return { now, target, unit, free, p: g.doneAt ? 100 : Math.min(100, now / target * 100), due: 0, behind: false, need: g.doneAt ? `Done ${lower(nice(g.doneAt))}` : !g.from ? 'Pick your first day' : !free.on ? `Starts ${lower(nice(g.from))}` : now >= target ? 'Target reached. Tick it off' : !free.slips ? 'No slips' : free.run ? `${plural(free.run, 'day')} since the last slip` : 'A slip today. Tomorrow counts again' };
  /* a one-off is as far along as the steps planned for it, and only finished when you say so */
  const oneOff = how(g) === 'tick', fed = oneOff && !g.doneAt ? fedBy(g).filter(t => t.status !== 'ideas') : [], stepped = fed.length ? fed.filter(t => t.status === 'done').length / fed.length * 90 : 0;
  const p = g.doneAt ? 100 : oneOff ? stepped : Math.max(0, Math.min(100, now / target * 100));
  const due = g.deadline && T > s ? Math.min(100, diff(s, T) / Math.max(1, diff(s, g.deadline)) * 100) : 0, left = target - now, days = g.deadline ? diff(T > s ? T : s, g.deadline) : 0; let need = '';
  if (g.doneAt) need = `Done ${lower(nice(g.doneAt))}`;
  else if (left <= 0) need = 'Target reached. Tick it off';
  else if (g.deadline && days < 0) need = `Deadline passed ${lower(nice(g.deadline))}`;
  else if (per) need = `${gval(inSpan(g), unit === '£' ? '£' : '')} this ${per}`;
  else if (days > 0 && target > 1) { const w = left / (days / 7); need = unit === '£' ? `Needs ${gbp(Math.ceil(left / (days / 30.44)))} a month` : w >= .95 ? `Needs ${w >= 10 ? Math.ceil(w).toLocaleString('en-GB') : +w.toFixed(1)} a week` : `Needs one every ${plural(Math.max(1, Math.round(days / left / 7)), 'week')}` }
  else if (days > 0) need = `${plural(days, 'day')} left`;
  /* behind means a real gap: a week of grace on counts, a month on money, and a one-off goal is only behind once its date has gone */
  const cash = unit === '£', el = diff(s, T) - (cash ? 31 : 7), owed = g.deadline ? target * el / Math.max(1, diff(s, g.deadline)) : 0;
  return { now, target, unit, p, per, due: per ? 0 : due, need, behind: !g.doneAt && left > 0 && !!g.deadline && (days < 0 || !per && target > 1 && el > 0 && now < (cash ? owed : Math.floor(owed))) };
}

/* ---------- health, money and people sums ---------- */
const habitWeek = (h, d) => { const m = monday(d); return [0, 1, 2, 3, 4, 5, 6].filter(i => S.days[add(m, i)]?.habits?.[h.id]).length };
/* a habit can belong to part of the year only */
const live = (h, d = today()) => (!h.from || h.from <= d) && (!h.until || h.until >= d);
const habitRun = h => { let n = 0, m = monday(today()); if (habitWeek(h, m) >= (h.perWeek || 7)) n++; for (m = add(m, -7); habitWeek(h, m) >= (h.perWeek || 7) && n < 200; m = add(m, -7)) n++; return n };
const monthOf = (k, ym) => sum(all('money').filter(m => m.kind === k && m.date?.startsWith(ym)), m => m.amount);
const incomeOf = ym => monthOf('income', ym) + monthOf('business', ym);
const perMonth = b => (+b.amount || 0) * (b.every === 'weekly' ? 52 / 12 : b.every === 'yearly' ? 1 / 12 : 1);
const quiet = p => p.track === 'job' && p.stage === 'applied' && p.appliedOn ? diff(p.movedOn && p.movedOn > p.appliedOn ? p.movedOn : p.appliedOn, today()) : 0;
/* what was written beside a goal's entries between two days, such as which museums */
const namesIn = (g, a, b) => how(g) === 'count' ? [...new Set((g.log || []).filter(x => x.t && x.n > 0 && x.d >= a && x.d <= b).map(x => x.t))].slice(-5) : [];
function facts(a, b) {
  const inn = d => !!d && d >= a && d <= b, days = all('days').filter(d => inn(d.id)), hs = all('habits'), first = all('days').filter(d => Object.values(d.habits || {}).some(Boolean)).map(d => d.id).sort()[0] || today(), from = first > a ? first : a, to = b < today() ? b : today(), span = Array.from({ length: Math.max(0, diff(from, to) + 1) }, (_, i) => add(from, i)), m = k => sum(all('money').filter(x => x.kind === k && inn(x.date)), x => x.amount), l = between(a, b);
  return { tasks: all('tasks').filter(t => t.status === 'done' && inn(t.doneAt)).length, hours: sum(l, e => e.m) / 60, byStat: hoursIn(l, e => e.s), byProject: hoursIn(l.filter(e => e.p), e => e.p), sent: all('pipeline').filter(p => p.track === 'job' && inn(p.appliedOn)).length,
    ticks: sum(days, d => hs.filter(h => d.habits?.[h.id]).length), aim: Math.round(sum(span, d => sum(hs.filter(h => live(h, d)), h => h.perWeek || 7) / 7)), saved: m('saving'), income: m('income') + m('business'), spent: m('expense'), km: sum(days, d => dayOf(d.id).km),
    hit: all('goals').filter(g => inn(g.doneAt)), up: all('goals').map(g => [g, Math.round(sum((g.log || []).filter(x => inn(x.d)), x => x.n) * 100) / 100]).filter(x => x[1]),
    records: all('records').flatMap(r => recLog(r).filter(x => x.isBest && !x.first && inn(x.d)).map(x => `${r.title} ${recVal(r, x.v)}`)), talks: sum(all('people'), p => (p.log || []).filter(inn).length) };
}

/* ---------- check-ins ---------- */
const reviewSpan = kind => { const T = today(); if (kind === 'monthly') { const m = +T.slice(8) <= 10 ? addMonth(T.slice(0, 7) + '-01', -1) : T.slice(0, 7) + '-01'; return [m, add(addMonth(m, 1), -1)] } const w = [1, 2, 3].includes(D(T).getDay()) ? add(monday(T), -7) : monday(T); return [w, add(w, 6)] };
function reviewDue() {
  const T = today(), wd = D(T).getDay(), has = (k, a) => all('notes').some(n => n.kind === k && n.period === a), live = (a, b) => { const f = facts(a, b); return f.tasks || f.hours || f.sent || f.ticks || f.saved };
  const [m1, m2] = reviewSpan('monthly'); if ((T >= m2 || +T.slice(8) <= 10) && !has('monthly', m1) && live(m1, m2)) return 'monthly';
  const [w1, w2] = reviewSpan('weekly'); return [0, 1, 2, 3].includes(wd) && !has('weekly', w1) && live(w1, w2) ? 'weekly' : '';
}

/* ---------- loose ends: holes in the plan, the most pressing first, each with a way to close it ---------- */
function weak() {
  const T = today(), c = cfg(), r = [], say = (p, text, act, label) => r.push({ p, text, act, label }), ts = all('tasks'), lt = ts.filter(t => late(t) && open(t)), L = window.Max?.L;
  if (lt.length) say(95, `${plural(lt.length, 'task')} ${lt.length === 1 ? 'is' : 'are'} late.`, 'catchup', 'Move to today');
  for (let i = 0, m = monday(T); i < 8; i++, m = add(m, 7)) { const h = load(m).all; if (h > c.weekHours) { say(80, `The week of ${fmt(m)} holds about ${hrs(h)} of dated work. You allow ${hrs(c.weekHours)}.`, `goweek:${m}`, 'Thin it out'); break } }
  const doing = ts.filter(t => t.status === 'doing').length; if (doing > c.wip) say(78, `${doing} tasks are in Doing. Your limit is ${c.wip}.`, 'pmode:board', 'Park some');
  const jobs = all('pipeline').filter(p => p.track === 'job'), raw = jobs.filter(p => p.stage === 'saved' && !(p.checked && diff(p.checked, T) < 14)); if (raw.length > 2) say(74, `${plural(raw.length, 'saved role')} may have closed. Nobody has checked them in two weeks.`, 'triage', 'Check them');
  const trips = ext.events.filter(e => e.a < e.b && e.b >= T && diff(e.a, e.b) < 30); for (const e of trips.slice(0, 3)) { const n = ts.filter(t => open(t) && t.due >= e.a && t.due <= e.b).length; if (n) say(66, `${plural(n, 'task')} due while “${e.title}” is on, ${fmt(e.a)} to ${fmt(e.b)}.`, `goweek:${monday(e.a)}`, 'See the week') }
  for (const p of jobs) if (p.stage === 'interview' && p.next >= T && p.org && !ts.some(t => open(t) && t.title.toLowerCase().includes(p.org.toLowerCase()))) say(90, `${p.org} is ${lower(nice(p.next))} and no prep is planned.`, `prepplan:${p.id}`, 'Plan the prep');
  const gs = all('goals').filter(g => !g.doneAt), gone = gs.filter(g => g.deadline && g.deadline < T); if (gone.length) say(72, gone.length === 1 ? `The date for “${gone[0].title}” has passed.` : `${gone.length} goals are past their date.`, gone.length === 1 ? `edit:goals:${gone[0].id}` : 'gfilt:late', gone.length === 1 ? 'Reset it' : 'See them');
  const idle = gs.filter(g => ['tick', 'count', 'money', 'parts'].includes(how(g)) && !(+g.current > 0) && !fedBy(g).some(open) && !all('habits').some(h => h.goal === g.id)); if (idle.length) say(38, `${idle.length === 1 ? `“${idle[0].title}” has` : `${idle.length} goals have`} no step or habit yet.`, idle.length === 1 ? `goal:${idle[0].id}` : 'gfilt:idle', idle.length === 1 ? 'Add one' : 'See which');
  for (const p of all('projects')) if (p.status === 'on' && !ts.some(t => open(t) && t.project === p.id)) say(50, `“${p.title}” has nothing to do next.`, `new:tasks:project=${p.id}&stat=${p.stat}`, 'Add a task');
  const q = jobs.filter(p => quiet(p) >= 21).length; if (q > 2) say(44, `${plural(q, 'application')} have had no news for three weeks.`, 'quiet', 'Close them off');
  const ppl = all('people').filter(p => reachLate(p) > 0).length; if (ppl) say(42, `${ppl === 1 ? '1 person is' : ppl + ' people are'} overdue a message.`, 'go:people', 'See who');
  if (L?.garmin?.stale?.()) say(56, `Your ${L.garmin.who()} has not been read for three days.`, 'garmin', 'See why');
  if (T >= `${YEAR}-01-15`) for (const [s, n] of STATS) if (!between(add(T, -14), T).some(e => e.s === s)) say(36, `No time on ${n} in two weeks.`, `newlog:s=${s}`, 'Log some');
  return r.sort((a, b) => b.p - a.p);
}

/* ---------- "Call Sam fri 2pm 45m @project #tag !" or "Project: call Sam" ---------- */
const projectBy = k => { k = k.toLowerCase(); const l = all('projects').filter(p => p.status !== 'done'); return l.find(p => p.title.toLowerCase().replace(/[^\w-]+/g, '') === k) || l.find(p => p.title.toLowerCase().replace(/[^\w-]+/g, '').startsWith(k) || p.title.toLowerCase().split(/\s+/).some(w => w.startsWith(k))) };
function parseQuick(s, base) {
  const o = { ...base }, T = today(); let m; const take = r => { m = s.match(r); if (m) s = s.replace(m[0], ' '); return m };
  const mine = p => { o.project = p.id; o.stat = p.stat };
  if (take(/(?:^|\s)@([\w-]{2,})/)) { const p = projectBy(m[1]); p ? mine(p) : s += ' @' + m[1] } else if (m = s.match(/^\s*([\w][\w ]{1,28}?)\s*:\s+(?=\S)/)) { const k = m[1].toLowerCase(), p = all('projects').find(p => p.title.toLowerCase() === k); if (p) { mine(p); s = s.slice(m[0].length) } }
  while (take(/(?:^|\s)#([\w-]{2,})/)) { const k = m[1].toLowerCase(), pillar = STATS.find(([x]) => x === k || k.length > 3 && x.startsWith(k)); if (pillar) o.stat = pillar[0]; else o.tags = texts([...(o.tags || []), m[1]]) }
  if (take(/(^|\s)!+(?=\s|$)/)) o.top = true;
  const w = window.Max.when(s); for (const k of ['mins', 'time', 'repeat', 'start', 'due']) if (w[k]) o[k] = w[k]; if (w.due && !w.start) o.start = ''; if ((o.time || o.repeat) && !o.due) o.due = T;
  o.title = w.title;
  /* "2h Atlas" is work on the project called Atlas */
  const p = !o.project && (w.mins || w.due) && all('projects').find(p => p.status !== 'done' && p.title.toLowerCase() === o.title.toLowerCase()); if (p) { mine(p); o.title = 'Work on ' + p.title } return o;
}

/* the pillar a few words most likely belong to, or nothing */
const HINT = [['health', /\b(gym|run|runs|running|ran|parkrun|swim\w*|yoga|pilates|football|tennis|padel|squash|basketball|rugby|cricket|golf|climb(?:ing)?|boulder\w*|cycl\w+|bike|walk\w*|workouts?|stretch\w*|abs|pull-?ups?|physio|dentist|doctor|gp|sleep|diet|protein|sober|steps|marathon|5 ?k|10 ?k)\b/],
  ['travel', /\b(flights?|trips?|travel\w*|hostel|airbnb|passport|visa|countr(?:y|ies)|hik(?:e|es|ing)|camp\w*|mountains?|national parks?|holiday|backpack\w*|abroad)\b/], ['career', /\b(cv|linkedin|interview\w*|cover letter|jobs?|recruiter|careers?|assessment cent(?:re|er)|case stud(?:y|ies)|portfolio|application|applications|employers?|salary)\b/],
  ['social', /\b(friends?|dinner part(?:y|ies)|mum|dad|family|brother|sister|birthday|drinks|pub|date night|party|parties|theatre|host|catch up|invite)\b/], ['wealth', /\b(invoice\w*|vinted|ebay|sell|sold|isa|lisa|savings?|save|bonds|budget|bank|tax|hmrc|invest\w*|customers?|clients?|users|revenue|income|side ?hustle|pricing|stripe)\b/],
  ['learning', /\b(spanish|french|german|italian|languages?|duolingo|books?|read|reading|study|studying|courses?|lectures?|papers?|theory|research|museums?|exams?|maths|statistics|revis\w+|learn\w*)\b/], ['fulfilment', /\b(journal\w*|photos?|photography|paint\w*|draw\w*|poem|poetry|stor(?:y|ies)|novel|cook|bake|baking|pasta|lamb|garden\w*|herbs?|sudoku|guitar|piano|music|phone-free|meditat\w+|creative|move out|flat|volunteer\w*)\b/]];
const guess = s => HINT.find(([, r]) => r.test(s.toLowerCase()))?.[0] || '';

/* ---------- which daily copies to keep: two weeks of them, then the first of each month ---------- */
const keepDays = (l, T = today()) => { const first = {}; for (const d of [...l].sort()) first[d.slice(0, 7)] ||= d; return l.filter(d => diff(d, T) < 14 || first[d.slice(0, 7)] === d) };

window.Max = { YEAR, Y1, Y2, STATS, statName, WAS, HUES, HUE, BLOCKS, BASIC, COLS, STAGES, SIZE, HOURS, MINS, KINDS, NAMES, LS, esc, uid, plural, sum, up, p2, iso, D, today, add, addMonth, diff, monday, fmt, nice, lower, toMin, toHM, isDate, gbp, yearPace, hrs, one, howLong, to5, same, cutText, texts, once, stir,
  S, st, ext, ui, hook, all, cfg, push, retry, loadOut, showOut, resend, keepNow, tidy, sound, tx, group, patch, undo, absorb, beats, recLog, recBest, recVal, recParse, open, late, blocked, nexts, downstream, chain, minsOf, hoursOf, timeOn, placeAt, steps, hop, rhythm, nextRepeat, slotsFor, shiftOps, moveTo, statusOps, setStatus, doneMsg, stageOp, sentIn, applyOps, talkOps, doneOps, nameOf, statOf, savedRoles, applyMins, sitting, fill, given, dayOf,
  logTo, logOff, logOf, logs, tagsOf, gives, hoursIn, between, entries, on, reach, reachLate, blocks, load, planEnd, moves, inYear, fedBy, how, guess, goalAdd, goalTick, goalPart, potOps, potName, potIs, goalCut, freeOf, slipOn, goalSays, perOf, inSpan, movedBy, spanSet, owedIn, goalNow, gval, goalPace, habitWeek, habitRun, live, monthOf, incomeOf, perMonth, quiet, facts, namesIn, reviewSpan, reviewDue, weak, parseQuick, projectBy, keepDays };
})();
