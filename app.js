/* Max27 behaviour: forms, actions, the command bar, dragging, drawing the page and starting up. */
'use strict';
(() => {
const M = window.Max, { YEAR, Y1, STATS, statName, COLS, STAGES, KINDS, NAMES, LS, S, st, ui, ext, hook, L, V, VIEWS, all, cfg, esc, uid, plural, p2, iso, D, today, add, addMonth, diff, monday, fmt, nice, lower, toMin, toHM, isDate, gbp, hrs, tx, patch, undo, open, late, up, btn, opts, projOpts, dim, none, linkOk } = M;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], dlg = $('#dlg'), val = id => $('#' + id)?.value.trim() ?? '';
const go = v => { location.hash = v }, view = () => { const v = location.hash.slice(1); return VIEWS[v] ? v : 'today' };

/* ---------- what is on screen, and the few choices this device remembers ---------- */
Object.assign(ui, { date: today(), hw: today(), month: today().slice(0, 7), pmode: innerWidth < 760 ? 'week' : 'month', zoom: 9, track: 'job', fproj: '', fstat: '', note: '', nk: '', mi: 0, what: null, timer: null, fill: null, dlg: '' });
const PREFS = ['pmode', 'zoom', 'track', 'look', 'solid'];
try { const p = JSON.parse(localStorage.getItem(LS + '-ui')) || {}; for (const k of PREFS) if (p[k] !== undefined) ui[k] = p[k]; if (ui.look) document.documentElement.dataset.mode = ui.look; ui.timer = JSON.parse(localStorage.getItem(LS + '-timer')) } catch { }
/* a session as saved here. One from the version before had a task and no list, and anything else odd is let go */
const session = x => { if (!x || !(x.end > 0 && x.start > 0)) return null; if (!x.list) x = { ...x, i: 0, list: [{ c: x.task ? 'tasks' : '', id: x.task || '', m: Math.round((x.end - x.start) / 6e4) }] }; return Array.isArray(x.list) && x.list[x.i] ? x : null };
ui.timer = session(ui.timer);
const remember = () => { try { localStorage.setItem(LS + '-ui', JSON.stringify(Object.fromEntries(PREFS.map(k => [k, ui[k]])))) } catch { } };
/* solid panels: chosen here, asked for by the device, or needed because the browser cannot blur */
const less = matchMedia('(prefers-reduced-transparency:reduce)'), blurs = ['', '-webkit-'].some(p => CSS.supports(p + 'backdrop-filter', 'blur(1px)')), solid = () => document.documentElement.toggleAttribute('data-solid', !!ui.solid || less.matches || !blurs); solid(); less.addEventListener?.('change', solid);
const setLook = l => { ui.look = l; if (l) document.documentElement.dataset.mode = l; else delete document.documentElement.dataset.mode; remember() };

let tt, sv; const pop = (el, on) => { try { on ? el.showPopover() : el.hidePopover() } catch { } };
hook.toast = (m, u) => { const el = $('#toast'); clearTimeout(tt); if (boxed) { const later = () => { tt = setTimeout(() => press ? later() : hook.toast(m, u), 140) }; return later() } pop(el, 0); el.innerHTML = `<span>${esc(m)}</span>${u ? `<button type="button" data-act="undo">${u === true || u === 1 ? 'Undo' : esc(u)}</button>` : ''}`; pop(el, 1); tt = setTimeout(() => { el.textContent = ''; pop(el, 0) }, u ? 7000 : 4000) };
hook.status = (t, bad) => { const el = $('#save'); clearTimeout(sv); el.textContent = t; el.className = bad ? 'bad' : ''; if (!bad && !/^Saving/.test(t)) sv = setTimeout(() => { el.textContent = '' }, 1800) };
const toast = hook.toast;

/* ---------- focus: one thing, or a run of several that fills the time you have ----------
   ui.timer = { list: [{ c, id, m, n, st }], i, start, end, up, task }. n is minutes logged, st how it ended, up means time is up */
const left = () => ui.timer ? Math.max(0, ui.timer.end - Date.now()) : 0, inHand = () => ui.timer?.list[ui.timer.i];
M.clock = () => { const s = Math.ceil(left() / 1000), m = Math.floor(s / 60); return `${p2(m)}:${p2(s % 60)}` };
let shared = !!ui.timer; const saveTimer = () => { try { ui.timer ? localStorage.setItem(LS + '-timer', JSON.stringify(ui.timer)) : localStorage.removeItem(LS + '-timer'); shared = true } catch { shared = false } beat() };
let ac = null; const ready = () => { try { ac ||= new AudioContext(); ac.resume() } catch { } };
const ping = () => { if (!ac || cfg().quiet) return; try { [[660, 0], [880, .22]].forEach(([f, t]) => { const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime + t; o.frequency.value = f; g.gain.setValueAtTime(.0001, n); g.gain.exponentialRampToValueAtTime(.16, n + .03); g.gain.exponentialRampToValueAtTime(.0001, n + .7); o.connect(g).connect(ac.destination); o.start(n); o.stop(n + .75) }) } catch { } };
/* set the clock for item i and move its task to Doing. Chasing someone leaves a task in Waiting, because it still is */
function aim(i) { const x = ui.timer, it = x.list[i], t = it.c === 'tasks' && S.tasks[it.id], now = Date.now(); Object.assign(x, { i, start: now, end: now + it.m * 6e4, up: false, task: t ? t.id : '' }); saveTimer(); return t && !['doing', 'done', 'waiting'].includes(t.status) ? [['tasks', t.id, { ...t, status: 'doing' }]] : [] }
function startRun(list) {
  if (!list.length) return; if (ui.timer && !ui.timer.up) return toast('A session is already running. Stop that one first.'); ready(); ui.fill = null; ui.timer = { list: list.map(({ c, id, m }) => ({ c, id, m })) }; const ops = aim(0), it = inHand(); if (dlg.open) dlg.close();
  if (ops.length) tx(ops); if (view() !== 'today') go('today'); else if (!ops.length) render(); scrollTo(0, 0); toast(`${up(M.howLong(it.m))}${it.id ? ` on ${it.c === 'pipeline' || it.c === 'people' ? lower(M.nameOf(it)) : M.nameOf(it)}` : ''}. Go.`);
}
/* the minutes go to the day and to the thing in hand; done means done. Returns the changes, what to say, and the minutes */
function wrap(how) {
  const x = ui.timer, it = inHand(), o = it.id ? S[it.c]?.[it.id] : null, n = x.up ? 0 : Math.max(0, Math.round((Math.min(Date.now(), x.end) - x.start) / 6e4)), d = iso(new Date(x.start)), k = it.c === 'habits' && o?.stat === 'health' ? 'move' : 'focus', dd = { ...(S.days[d] || {}) }, v = o && n && (it.c === 'tasks' || it.c === 'pipeline') ? { ...o, spent: (+o.spent || 0) + n } : o; let ops = [], msg = '';
  if (n) { dd[k] = (+dd[k] || 0) + n; it.n = (it.n || 0) + n }
  if (how === 'done' && o && !(it.c === 'tasks' && o.status === 'done')) { if (it.c === 'habits') { dd.habits = { ...(dd.habits || {}), [o.id]: true }; msg = `${o.title} ticked` } else [ops, msg] = M.doneOps(it.c, v) }
  else if (how === 'closed' && o) { ops = [['pipeline', o.id, M.stageOp(v, 'closed')]]; msg = 'Closed off' } else if (v !== o) ops = [[it.c, o.id, v]];
  if (n || dd.habits !== S.days[d]?.habits) ops = [['days', d, dd], ...ops]; it.st = how; return [ops, msg, n];
}
const still = ({ c, id, st }) => { const o = S[c]?.[id]; return !st && o && (c === 'tasks' ? open(o) : c === 'pipeline' ? o.stage === 'saved' || !!o.next : c === 'people' || !S.days[today()]?.habits?.[id]) };
/* on to the next thing, or the end of the run */
function onward(how) {
  const x = ui.timer; if (!x) return; const [ops, msg, n] = wrap(how), i = how === 'stop' ? -1 : x.list.findIndex((y, k) => k > x.i && still(y)); document.title = 'Max27';
  if (i >= 0) { ready(); const l = [...ops, ...aim(i)], m = `${msg ? msg.split('. ').slice(0, 2).join('. ').replace(/\.$/, '') + '. ' : ''}Next: ${M.cutText(M.nameOf(x.list[i]), 48)}`; if (l.length) return tx(l, m); render(); return toast(m) }
  const l = x.list, mins = M.sum(l, y => y.n || 0), done = l.filter(y => y.st === 'done').length; ui.timer = null; saveTimer();
  const end = l.length > 1 ? `Run over. ${done} of ${l.length} done, ${M.howLong(mins)} logged` : `${n ? `${plural(n, 'minute')} logged. ` : ''}${msg}`.trim(); if (ops.length) return tx(ops, end); render(); toast(end || (mins ? 'Stopped' : 'Stopped. Under a minute, so nothing was logged.'));
}
function timeUp() {
  /* another tab may have got there first: then it has logged this session, and this one only follows */
  if (shared) try { const t = session(JSON.parse(localStorage.getItem(LS + '-timer'))); if (!t || t.up || t.start !== ui.timer.start) { ui.timer = t; return render(true) } } catch { }
  const x = ui.timer, [ops, , n] = wrap(''); x.up = true; saveTimer(); ping(); ops.length ? tx(ops, `Time is up. ${plural(n, 'minute')} logged`) : render();
}
function beat() {
  const m = $('#mini'), x = ui.timer, k = $('#clock'); if (x?.up && Date.now() - x.end > 144e5) { ui.timer = null; saveTimer(); document.title = 'Max27'; render(true) }
  if (!ui.timer) { if (!m.hidden) m.hidden = true; return } const c = x.up ? 'Time is up' : M.clock(); if (k) k.textContent = c; m.hidden = false; if (m.textContent !== c) { m.textContent = c; m.setAttribute('aria-label', x.up ? 'Time is up, go to your focus session' : `${c} left, go to your focus session`) } document.title = c + ' Max27'; if (!x.up && !left() && st.ready) timeUp();
}
setInterval(beat, 500);
/* the same session in two tabs is one session: whichever tab acts, the other follows */
addEventListener('storage', e => { if (e.key !== LS + '-timer') return; try { ui.timer = session(JSON.parse(e.newValue)) } catch { ui.timer = null } if (!ui.timer) document.title = 'Max27'; beat(); render(true) });

/* ---------- forms ----------
   [field, label, type or options, only when [field, values]]. '-' starts the part folded under More. */
const timed = () => all('records').filter(r => r.unit === 'time').map(r => 'record:' + r.id);
const FORMS = {
  tasks: ['task', t => [['title', 'Task', 'text'], ['status', 'Column', COLS], ['project', 'Project', projOpts('None')], ['start', 'Starts', 'date'], ['due', 'Due', 'date'], ['time', 'Time', 'time'], ['size', 'Size', [['S', 'Small, 10 XP'], ['M', 'Medium, 25 XP'], ['L', 'Large, 60 XP']]], ['stat', 'Fills', STATS], ['top', 'Top priority', 'check'], '-', ['after', 'Waits on', [['', 'Nothing'], ...all('tasks').filter(x => x.id !== t.id && x.status !== 'done').sort((a, b) => a.title < b.title ? -1 : 1).map(x => [x.id, x.title])]], ['goal', 'Counts towards goal', [['', 'None'], ...all('goals').map(g => [g.id, g.title])]], ['repeat', 'Repeats', [['', 'Never'], ['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly']]], ['mins', 'One sitting, minutes', 'number'], ['hours', 'Hours in total', 'number'], ['steps', 'Steps, one per line. Start a line with x when it is done', 'area'], ['notes', 'Notes', 'area']]],
  projects: ['project', () => [['title', 'Project', 'text'], ['stat', 'Fills', STATS], ['notes', 'What does finished look like?', 'area']]],
  goals: ['goal', () => [['title', 'Goal', 'text'], ['stat', 'Fills', STATS], ['deadline', 'By', 'date'], ['source', 'How it is counted', [['manual', 'I update it myself'], ['tasks', 'Linked tasks done'], ['saved', 'Money put into savings'], ['revenue', 'Business income'], ['debtfree', 'Months ended with no debt'], ['applied', 'Applications sent'], ['focus', 'Focus hours'], ['records', 'Records broken'], ...all('habits').map(h => ['habit:' + h.id, 'Habit: ' + h.title]), ...all('records').map(r => ['record:' + r.id, 'Best result: ' + r.title])]], ['project', 'Count tasks from', projOpts('Only tasks linked to this goal'), ['source', ['tasks']]], ['target', 'Target', 'number', ['source', ['tasks', ...timed()], 1]], ['targetT', 'Target time, like 25:00', 'text', ['source', timed()]], ['unit', 'Unit, such as £ or km', 'text', ['source', ['tasks', ...all('records').map(r => 'record:' + r.id)], 1]], ['current', 'Where it is now', 'number', ['source', ['manual']]], ['from', 'Counting from', 'date'], ['why', 'Why it matters', 'area']]],
  habits: ['habit', () => [['title', 'Habit', 'text'], ['stat', 'Fills', STATS], ['perWeek', 'Times a week', 'number'], ['mins', 'Minutes each time, if it needs a slot', 'number']]],
  pipeline: ['entry', p => p.track === 'job' ? [['org', 'Employer', 'text'], ['title', 'Role', 'text'], ['stage', 'Stage', STAGES.job], ['closes', 'Closes', 'date'], ['appliedOn', 'Applied on', 'date'], ['value', 'Salary, £', 'number'], ['nextAction', 'Next step', 'text'], ['next', 'When', 'date'], ['link', 'Link to the advert', 'url'], ['notes', 'Notes', 'area']] : [['org', 'Person or company', 'text'], ['title', 'What they need', 'text'], ['stage', 'Stage', STAGES.client], ['value', 'Worth, £', 'number'], ['nextAction', 'Next step', 'text'], ['next', 'When', 'date'], ['link', 'Link', 'url'], ['notes', 'Notes', 'area']]],
  money: ['entry', () => [['label', 'What for', 'text'], ['kind', 'Type', Object.entries(KINDS)], ['amount', 'Amount, £', 'number'], ['cat', 'Category', 'text'], ['date', 'Date', 'date']]],
  bills: ['regular payment', () => [['title', 'What is it?', 'text'], ['kind', 'Type', Object.entries(KINDS)], ['amount', 'Amount, £', 'number'], ['every', 'How often', [['monthly', 'Every month'], ['weekly', 'Every week'], ['yearly', 'Every year']]], ['next', 'Next due', 'date'], ['cat', 'Category', 'text']]],
  accounts: ['balance', () => [['title', 'Account or debt', 'text'], ['kind', 'Which is it?', [['own', 'Money I have'], ['owe', 'Money I owe']]], ['amount', 'Balance today, £', 'number']]],
  people: ['person', () => [['title', 'Name', 'text'], ['kind', 'Who are they to you?', 'text'], ['every', 'Be in touch', M.EVERY], ['last', 'Last spoke', 'date'], ['notes', 'What to ask or remember', 'area']]],
  records: ['record', () => [['title', 'Record', 'text'], ['unit', 'Measured in', [['time', 'Time, as 24:30'], ['km', 'Kilometres'], ['kg', 'Kilograms'], ['reps', 'Reps'], ['min', 'Minutes'], ['', 'Just a number']]], ['better', 'Better is', [['high', 'Higher'], ['low', 'Lower']]], ['stat', 'Fills', STATS], ['logText', 'Results, one per line: date, then result', 'area']]]
};
const NEW = { tasks: () => ({ status: 'todo', stat: S.projects[ui.fproj]?.stat || 'career', size: 'M', project: ui.fproj, order: Date.now() }), projects: () => ({ stat: 'business', order: Date.now() }), goals: () => ({ stat: 'growth', source: 'manual', target: 1, current: 0, from: today() > Y1 ? today() : Y1, deadline: `${YEAR}-12-31` }), habits: () => ({ stat: 'health', perWeek: 7 }), pipeline: () => ({ track: ui.track, stage: '' }), money: () => ({ kind: 'expense', date: today() }), bills: () => ({ kind: 'expense', every: 'monthly', next: today() }), accounts: () => ({ kind: 'own' }), people: () => ({ every: '30' }), records: () => ({ unit: 'time', better: 'low', stat: 'health' }) };
let ed = null;
function show(html, key = '', cls = '') { ed = null; ui.dlg = key; dlg.className = cls; dlg.innerHTML = html; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; ($('[autofocus]', dlg) || $('h2', dlg))?.focus?.() }
const field = ([k, l, t, w], o, first) => { const at = `id="e_${k}"`, wrap = w ? ` data-when="${w[0]}|${w[1].join(',')}|${w[2] || ''}"` : '';
  if (t === 'check') return `<label class="f check"${wrap}><input type="checkbox" ${at} ${o[k] ? 'checked' : ''}>${l}</label>`;
  return `<label class="f ${t === 'area' || first ? 'full' : ''}"${wrap}>${l}${Array.isArray(t) ? `<select ${at}>${opts(t, o[k])}</select>` : t === 'area' ? `<textarea ${at} rows="${Math.max(3, Math.min(9, String(o[k] ?? '').split('\n').length + 1))}">${esc(o[k])}</textarea>` : `<input ${at} type="${t}" ${t === 'number' ? `step="any" min="0" inputmode="decimal"${(k === 'mins' || k === 'hours') && 'status' in o ? ' placeholder="Guessed"' : ''}` : ''} value="${esc(o[k])}" ${first ? 'autofocus autocomplete="off"' : ''}>`}</label>` };
function edit(c, id, seed) {
  if (c === 'notes') { ui.note = id; ui.nk = ''; if (dlg.open) dlg.close(); view() === 'notes' ? render() : go('notes'); return }
  const o = id ? { ...S[c][id] } : { ...NEW[c](), ...seed }; if (id && !S[c][id] || !FORMS[c]) return; if (c === 'pipeline' && !o.stage) o.stage = STAGES[o.track][0][0]; if (c === 'goals' && timed().includes(o.source)) o.targetT = M.recVal({ unit: 'time' }, o.target); if (c === 'records') o.logText = (o.log || []).map(x => `${x.d} ${o.unit === 'time' ? M.recVal(o, x.v) : x.v}`).join('\n');
  const [n, F] = FORMS[c], fs = F(o), cut = fs.indexOf('-'), main = cut < 0 ? fs : fs.slice(0, cut), more = cut < 0 ? [] : fs.slice(cut + 1), what = c === 'pipeline' ? o.track === 'job' ? 'job' : 'lead' : n, t = c === 'tasks' && id && o.status !== 'done';
  const extra = [t && !ui.timer && btn('begin:tasks:' + id, `Start ${M.howLong(M.sitting({ c, id })).replace('minutes', 'min')}`, 'small'), t && L.cal === 'on' && (o.gcal ? '<span class="soft small">On your Google Calendar</span>' : btn('remind:' + id, 'Remind me', 'small')), id && linkOk(o.link) && `<a class="btn small" href="${esc(o.link)}" target="_blank" rel="noopener">Open the link</a>`, c === 'pipeline' && id && L.claude && btn('prep:' + id, o.track === 'job' ? 'Prepare with Claude' : 'Draft a message with Claude', 'small'), c === 'people' && id && btn('talked:' + id, 'Talked today', 'small'), c === 'goals' && id && !o.doneAt && btn(`new:tasks:goal=${id}&stat=${o.stat}`, 'Add a task', 'small'), c === 'goals' && id && L.claude && !o.doneAt && btn('plotgoal:' + id, 'Plot it with Claude', 'small')].filter(Boolean);
  show(`<form data-form="edit" novalidate><h2>${id ? up(what) : 'New ' + what}</h2>${o.spent ? `<p class="soft small">${hrs(o.spent / 60)} of focus so far</p>` : ''}<div class="fg">${main.map((f, i) => field(f, o, !i)).join('')}</div>${c === 'tasks' && o.status !== 'done' ? `<div class="acts soon" role="group" aria-label="${id ? 'Move it to' : 'Due'}"><span class="soft">${id ? 'Move it to' : 'Due'}</span>${soonDays().map(([d, l]) => btn('when:' + d, l, 'small')).join('')}</div>` : ''}${more.length ? `<details class="fold" ${more.some(f => o[f[0]]) ? 'open' : ''}><summary>More: waits on, goal, repeats, hours, steps, notes</summary><div class="fg">${more.map(f => field(f, o)).join('')}</div></details>` : ''}${extra.length ? `<div class="acts extra">${extra.join('')}</div>` : ''}<p id="err" role="alert"></p><div class="ft"><span>${id ? btn(`del:${c}:${id}`, 'Delete', 'bad') : ''}</span><span class="acts">${btn('close', 'Cancel')}<button class="btn go">Save</button></span></div></form>`, id ? `edit:${c}:${id}` : `new:${c}:${new URLSearchParams(Object.entries(seed || {}).filter(([, v]) => typeof v === 'string'))}`);
  ed = { c, id, base: o }; whens();
}
/* the dates people reach for */
const soonDays = () => { const T = today(), w = (D(T).getDay() + 6) % 7, l = [[T, 'Today'], [add(T, 1), 'Tomorrow'], [add(T, w < 5 ? 5 - w : 12 - w), 'Saturday'], [add(T, 7 - w), 'Monday']]; return l.filter(([d], i) => l.findIndex(x => x[0] === d) === i) };
const whens = () => $$('[data-when]', dlg).forEach(l => { const [k, v, not] = l.dataset.when.split('|'), has = v.split(',').includes($('#e_' + k)?.value); l.hidden = not ? has : !has });
function readForm() { const o = { ...ed.base }; for (const f of FORMS[ed.c][1](ed.base)) { if (f === '-') continue; const [k, , t] = f, el = $('#e_' + k); if (el) o[k] = t === 'check' ? el.checked : t === 'number' ? (el.value === '' ? '' : +el.value) : el.value.trim() } return o }
/* a year typed wrong would sit in the plan for decades. Only a goal may be more than five years off */
const oddYear = (d, c) => !/^20\d\d-/.test(d) || c !== 'goals' && Math.abs(diff(today(), d)) > 1830;
function saveEdit(push) {
  const { c, id, base } = ed, o = readForm(), err = m => { $('#err').textContent = m }, nid = id || uid(); let ops = [[c, nid, o]], msg = 'Saved';
  if (!(o.title || o.org || o.label)) return err('Give it a name first.');
  for (const [k, l, t] of FORMS[c][1](base)) if (t === 'date' && o[k] && o[k] !== base[k] && oddYear(o[k], c)) return err(`Check the year in “${l}”. It says ${+o[k].split('-')[0]}.`);
  if (c === 'tasks') {
    if (o.start && !o.due) o.due = o.start; if (o.start && o.start > o.due) return err('The start date is after the due date.'); if (o.repeat && !o.due) return err('A repeating task needs a due date.'); if (o.time && !o.due) o.due = today();
    for (let x = S.tasks[o.after], n = 0; x && n < 300; x = S.tasks[x.after], n++) if (x.id === id) return err('Those two tasks would be waiting on each other.');
    if (o.due !== base.due && o.due) Object.assign(o, push === 1 && base.due ? M.rhythm(base) : { day: D(o.due).getDate(), wd: D(o.due).getDay() }); if (o.due !== base.due || o.start !== base.start) o.slots = M.slotsFor(base, o.start, o.due); const to = o.status, moved = id && o.due && base.due && o.due !== base.due;
    if (moved) { ops = M.shiftOps({ ...o, id: nid }, o.start, o.due); if (ops.length > 1) msg = `Saved. ${plural(ops.length - 1, 'later task')} moved too` }
    const so = M.statusOps({ ...ops[0][2], status: base.status, doneAt: base.doneAt }, to); ops = [[c, nid, so[0][2]], ...ops.slice(1), ...so.slice(1)]; if (to === 'done' && base.status !== 'done') msg = M.doneMsg({ ...o, id: nid }); if (push === 1) msg = `Moved to ${lower(nice(o.due))}${ops.length > 1 ? `. ${plural(ops.length - 1, 'later task')} moved too` : ''}`;
  }
  if (c === 'money' && !(o.amount > 0 && o.date)) return err('Add an amount above zero and a date.');
  if (c === 'bills') { if (!(o.amount > 0 && o.next)) return err('Add an amount above zero and the next date.'); if (o.next !== base.next || !o.day) o.day = D(o.next).getDate() }
  if (c === 'accounts') { if (o.amount === '') return err('Add the balance, even if it is zero.'); o.updated = today(); o.hist = { ...(o.hist || {}), [today().slice(0, 7)]: o.amount } }
  if (c === 'goals' && timed().includes(o.source)) { o.target = M.recParse({ unit: 'time' }, o.targetT || ''); if (!(o.target > 0)) return err('Write the target time like 25:00.') } delete o.targetT;
  if (c === 'goals' && !(o.target > 0) && o.source !== 'tasks') return err('The target needs to be above zero.');
  if (c === 'habits') Object.assign(o, { perWeek: Math.min(7, Math.max(1, Math.round(o.perWeek || 7))), mins: Math.round(+o.mins || 0) || '' });
  if (c === 'records') { const log = []; for (const l of o.logText.split('\n').filter(x => x.trim())) { const m = l.trim().match(/^(\d{4}-\d\d-\d\d)[\s,]+(.+)$/), v = m && M.recParse(o, m[2]); if (!m || !isDate(m[1]) || !(v > 0)) return err(`Could not read “${l.trim()}”. Write it like ${today()} ${o.unit === 'time' ? '24:30' : '10'}.`); log.push({ d: m[1], v }) } o.log = log; delete o.logText }
  if (c === 'pipeline') { if (o.link && !linkOk(o.link)) { if (/^http:/.test(o.link)) o.link = o.link.replace('http:', 'https:'); else if (/^[\w-]+(\.[\w-]+)+/.test(o.link)) o.link = 'https://' + o.link; else return err('The link should start with https://') } const s = o.stage; ops = [[c, nid, { ...M.stageOp({ ...o, stage: base.stage }, s), ...(o.appliedOn && { appliedOn: o.appliedOn }), ...(!id && { movedOn: today() }) }]] }
  dlg.close(); tx(ops, msg);
}
function del(c, id) {
  const ops = [[c, id, null]]; if (c === 'projects') for (const t of all('tasks')) if (t.project === id) ops.push(['tasks', t.id, { ...t, project: '' }]);
  if (dlg.open) dlg.close(); tx(ops, c === 'projects' && ops.length > 1 ? `Project deleted. ${plural(ops.length - 1, 'task')} kept without a project` : 'Deleted');
}

/* ---------- command bar: jump, add, find, ask ---------- */
const ACTIONS = () => [['new:tasks', 'New task'], ['catch', 'Add or log several things'], ['goday:' + today(), 'Plot my day'], ['logday:' + today(), 'Close the day'], ['logday:' + add(today(), -1), 'Fill in yesterday'], ...(ui.timer ? [['stop', 'Stop the focus session']] : [['fill:60', 'I have an hour'], ['start:25:', 'Focus for 25 minutes'], M.savedRoles().length && ['sprint', 'Start an application run']]), ['newnote', 'New note'], ['new:pipeline:track=job', 'Add a job'], ['new:money', 'Log money'], ['new:people', 'Add someone'], ['new:goals', 'New goal'], ['new:projects', 'New project'], ['checkin:weekly', 'Weekly check-in'], ['checkin:monthly', 'Monthly check-in'], ['allweak', 'Weak points'], ['whatgo', 'What if it slips?'], L.cal === 'off' && ['calon', 'Show my Google Calendar'], L.garmin.st === 'on' && ['gread', 'Read my Garmin now'], ['garmin', 'My Garmin'], L.claude && ['ask:', 'Ask Claude'], ['look:night', 'Look: night'], ['look:day', 'Look: day'], ['look:', 'Look: match my device'], ['undo', 'Undo the last change'], ['keys', 'Shortcuts and what you can type'], ['settings', 'Settings and backup']].filter(Boolean);
const LABEL = { tasks: 'Task', projects: 'Project', goals: 'Goal', habits: 'Habit', pipeline: 'Pipeline', people: 'Person', notes: 'Note', records: 'Record', bills: 'Regular payment', accounts: 'Balance', money: 'Money' };
let res = [], ri = 0;
function command(text = '') { show(`<div class="cmdin"><input id="q" type="text" role="combobox" aria-expanded="true" aria-controls="hits" aria-autocomplete="list" autocomplete="off" spellcheck="false" autofocus aria-label="Search, add a task, log something or ask Claude" placeholder="${L.claude ? 'Search, add, log, or ask Claude' : 'Search, add or log'}" value="${esc(text)}">${L.mic ? '<button type="button" class="btn small" data-act="mic:q" data-mic aria-pressed="false">Speak</button>' : ''}${btn('close', 'Close', 'small quiet')}</div><ul id="hits" role="listbox" aria-label="Results"></ul>`, '', 'cmd'); hits(text) }
function parsed(o) { return [o.due && `${nice(o.due)}${o.time ? ' ' + o.time : ''}`, o.repeat, o.mins && `${o.mins} min`, S.projects[o.project]?.title, statName[o.stat], o.top && 'top priority'].filter(Boolean).join(', ') }
const tabbed = () => getComputedStyle($('#tabs')).display !== 'none'; /* on a phone, More starts with the screens that are not in the bar */
function hits(q) {
  q = q.trim(); const k = q.toLowerCase(), jump = [...Object.entries(VIEWS).map(([v, l]) => ['go:' + v, l, 'Go to']), ...ACTIONS().map(([a, l]) => [a, l, ''])], jm = q ? jump.filter(j => j[1].toLowerCase().includes(k)) : tabbed() ? [...jump.slice(3, 11).map(([a, l]) => [a, l, '', 'half']), ...jump.slice(11), ...jump.slice(0, 3)] : jump.slice(11).concat(jump.slice(0, 11)), found = [];
  if (q.length > 1) for (const c in LABEL) for (const o of all(c)) if (found.length < 40 && [o.title, o.org, o.label, o.body, o.notes, o.cat, o.kind].join(' ').toLowerCase().includes(k)) found.push([`edit:${c}:${o.id}`, [o.org, o.title, o.label].filter(Boolean).join(', ') || 'Untitled', LABEL[c] + (c === 'tasks' && o.due ? ', ' + lower(nice(o.due)) : '')]);
  const o = q ? M.parseQuick(q, { ...NEW.tasks(), project: '' }) : null, addr = o?.title ? [['cmdadd', `Add “${o.title}”`, parsed(o)]] : [], ask = q && L.claude ? [['cmdask', 'Ask Claude', q]] : [], quest = /\?$|^(what|how|why|should|when|which|can|plan|help|draft|write)\b/i.test(q), first = q.length > 1 && jm.some(j => j[1].toLowerCase().startsWith(k)), named = o && !(o.due || o.mins || o.project || o.repeat || o.top) ? found.filter(f => f[1].toLowerCase().includes(k)).slice(0, 6) : [];
  const did = q ? M.capture(q) : null, tm = q.match(/^(\d{1,3}(?:\.\d+)?)\s*(m|mins?|minutes?|h|hrs?|hours?)$/i), n = tm && Math.round(tm[1] * (/^h/i.test(tm[2]) ? 60 : 1));
  res = q ? [...(did ? [['cmdlog', `Log: ${did.say}`, '']] : []), ...(n >= 10 && n <= 480 ? [['fill:' + n, `Fill ${M.howLong(n)}`, 'The best work that fits']] : []), ...(quest ? ask : []), ...(first ? jm.slice(0, 5) : []), ...named, ...addr, ...found.filter(f => !named.includes(f)).slice(0, 9), ...(first ? [] : jm.slice(0, 5)), ...(quest ? [] : ask)] : jm; ri = 0; paint();
}
const paint = () => { const h = $('#hits'); if (!h) return; h.innerHTML = res.map(([a, l, s, c], i) => `<li id="hit${i}" ${c ? `class="${c}"` : ''} role="option" aria-selected="${i === ri}" data-act="${esc(a)}"><b>${esc(l)}</b>${s ? `<small>${esc(s)}</small>` : ''}</li>`).join('') || '<li class="soft">No matches.</li>'; $('#q')?.setAttribute('aria-activedescendant', 'hit' + ri) };
const move = n => { ri = (ri + n + res.length) % res.length; $$('#hits [role=option]').forEach((l, i) => l.setAttribute('aria-selected', i === ri)); $('#hit' + ri)?.scrollIntoView({ block: 'nearest' }); $('#q').setAttribute('aria-activedescendant', 'hit' + ri) };

/* ---------- one line: something you did, or something to do ---------- */
const readLine = q => { const c = q.trim() && M.capture(q); if (c) return { log: 1, ops: c.ops, say: up(c.say) }; const o = q.trim() && M.parseQuick(q, { ...NEW.tasks(), project: '' }); return o?.title ? { ops: [['tasks', uid(), o]], o, say: `Added ${o.due ? 'for ' + lower(nice(o.due)) : 'to the board'}${o.time ? ' at ' + o.time : ''}` } : null };
const lineSays = r => r.log ? `<b>Log</b> ${esc(r.say)}` : `<b>Task</b> ${esc([r.o.title, parsed(r.o)].filter(Boolean).join('. '))}`;
function catchAll() { show(`<form data-form="catch"><h2>Add or log</h2><label class="f">${matchMedia('(hover: hover)').matches ? 'Write it as you would say it. Enter files it and starts the next one' : 'Write it as you would say it, one per line'}<textarea id="cap" rows="3" autofocus placeholder="Email Sam fri 2pm&#10;Ran 5k 24:30, slept 7.5&#10;Spent 12 on lunch"></textarea></label><ul id="capp" class="reads" role="status"></ul><div class="ft"><span>${L.mic ? '<button type="button" class="btn" data-act="mic:cap" data-mic aria-pressed="false">Speak</button>' : ''}</span><span class="acts">${btn('close', 'Close')}<button class="btn go">Add</button></span></div><div class="acts forms"><span class="soft">Or fill in a form</span>${[['new:tasks', 'Task'], ['new:pipeline:track=job', 'Job'], ['new:money', 'Money'], ['new:people', 'Person'], ['new:goals', 'Goal'], ['newnote', 'Note']].map(([a, l]) => btn(a, l, 'small')).join('')}</div></form>`, 'catch') }
const readCap = () => { const l = $('#cap').value.split('\n').map(readLine).filter(Boolean); $('#capp').innerHTML = l.slice(0, 8).map(r => `<li>${lineSays(r)}</li>`).join('') + (l.length > 8 ? `<li>and ${l.length - 8} more</li>` : '') };
const readQuick = () => { const r = readLine(val('quick')), b = $('#quickp'); if (!b) return; b.innerHTML = r && (r.log || parsed(r.o) !== statName[r.o.stat]) ? lineSays(r) : ''; $('.quick .go').textContent = r?.log ? 'Log' : 'Add' };
const EXAMPLES = [['Email Sam fri 2pm 45m', 'a task with a day, a time and a length'], ['Case study by 14 jan #career !', 'a task with a stat, and top priority'], ['applied to Barclays', 'moves that role to Applied and counts it'], ['ran 5k 24:30', 'distance, minutes, the habit and your record'], ['slept 7.5, 9,000 steps, energy 4', 'three things at once'], ['spent 12 on lunch', 'or saved 50, or earned 80 from tutoring'], ['talked to Sam yesterday', 'for anyone on your People page'], ['worked 90m on the case study', 'focus time on that task'], ['finished the case study', 'ticks the task off'], ['win: ..., note: ..., idea: ...', 'files it in the right place']];
const KEYS = { n: ['catch', 'Add or log something'], f: ['fillkey', 'How long have you got?'], c: ['logday', 'Close the day'], t: ['go:today', 'Today'], p: ['go:planner', 'Planner'], b: ['go:board', 'Board'], l: ['go:timeline', 'Timeline'], g: ['go:goals', 'Goals'], j: ['jobs', 'Job hunt'], m: ['go:money', 'Money'], h: ['go:health', 'Health'], '?': ['keys', 'This list'] };

/* ---------- Claude ---------- */
let ctl = null, reply = null;
const wait = m => `<div class="thinking" role="status"><p>${m}</p>${btn('askstop', 'Stop', 'small')}</div>`;
function askDlg(q = '', run) {
  const P = [['Challenge my plan', 'Challenge my plan. What is unrealistic, what is missing, and what should I drop?'], ['Plan next week', 'Plan next week around my calendar and my weekly limit. Give the few things that matter most, with a date for each.'], ['What should I drop?', 'What should I drop or park right now, and why?'], ['Fill the blank months', 'The plan runs out. For each main project, propose the next stage after its last date.']];
  show(`<form data-form="ask"><h2>Ask Claude</h2><p class="soft">Claude reads your plan, goals, pipeline, week, training and sleep, then answers. It uses your own Claude allowance.</p><label class="f">What do you want to know or change?<textarea id="askq" rows="3" autofocus>${esc(q)}</textarea></label><div class="acts presets">${P.map(([l, t]) => btn('askset:' + encodeURIComponent(t), l, 'small')).join('')}</div><div id="reply" aria-live="polite"></div><div class="ft"><span>${L.mic ? '<button type="button" class="btn" data-act="mic:askq" data-mic aria-pressed="false">Speak</button>' : ''}</span><span class="acts">${btn('close', 'Close')}<button class="btn go">Ask</button></span></div></form>`, 'ask:' + encodeURIComponent(q)); if (run) runAsk();
}
async function runAsk() {
  const q = val('askq'), box = $('#reply'); if (!q) return $('#askq').focus(); ctl?.abort(); const me = ctl = new AbortController(); box.innerHTML = wait('Thinking. This can take up to a minute.');
  try { const r = L.readPlan(await L.ask(L.planPrompt(q), { signal: me.signal })); if (me !== ctl || !box.isConnected) return; reply = { ...r, q };
    box.innerHTML = `<div class="answer">${r.answer.split(/\n{2,}/).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('')}</div>${r.list.length ? `<fieldset class="edits"><legend>${plural(r.list.length, 'edit')} it suggests</legend>${r.list.map((c, i) => `<label class="check"><input type="checkbox" id="ed${i}" checked><span>${esc(c.text)}</span></label>`).join('')}</fieldset><div class="acts">${btn('askkeep', 'Make the ticked edits', 'go')}${btn('asknote', 'Save the answer as a note')}</div>` : `<div class="acts">${btn('asknote', 'Save the answer as a note', 'small')}</div>`}`;
  } catch (e) { if (me === ctl && box.isConnected) box.innerHTML = e?.code === 'cancelled' ? '' : `<p class="late">${esc(L.askErr(e))}</p>` } finally { if (me === ctl) ctl = null }
}
async function runJSON(prompt, box, opt, then) {
  ctl?.abort(); const me = ctl = new AbortController(); box.innerHTML = wait(opt.webSearch ? 'Searching the web. This can take a couple of minutes.' : 'Reading it.');
  try { const j = await L.ask(prompt, { signal: me.signal, ...opt }); if (me === ctl && box.isConnected) then(j) } catch (e) { if (me === ctl && box.isConnected) box.innerHTML = e?.code === 'cancelled' ? '' : `<p class="late">${esc(L.askErr(e))}</p>` } finally { if (me === ctl) ctl = null }
}

/* ---------- check-ins ---------- */
const factList = (f, c) => `<ul class="facts">${[[f.tasks, 'tasks done'], [M.one(f.focus), 'focus hours'], [f.sent, 'applications'], [f.aim ? `${f.ticks}/${f.aim}` : f.ticks, 'habit ticks'], [gbp(f.saved), 'saved'], ...(c === 'monthly' ? [[gbp(f.income), 'came in'], [gbp(f.spent), 'spent']] : [])].map(([a, b]) => `<li><b>${a}</b> ${b}</li>`).join('')}</ul>`;
function checkin(k) {
  const [a, b] = M.reviewSpan(k), f = M.facts(a, b), T = today(), lateN = all('tasks').filter(t => late(t) && open(t)).length, nw = add(monday(T), D(T).getDay() === 0 || [5, 6].includes(D(T).getDay()) ? 7 : 0), l = M.load(nw), gs = all('goals').filter(g => !g.doneAt).map(g => [g, M.goalPace(g)]), soon = k === 'monthly' ? (+T.slice(8) > 20 ? 'next month' : 'this month') : nw > T ? 'next week' : 'this week';
  show(`<form data-form="checkin" data-kind="${k}"><h2>${k === 'monthly' ? `${fmt(a, { month: 'long' })} check-in` : `Week of ${fmt(a)}`}</h2>${factList(f, k)}${f.records.length ? `<p>Records broken: ${esc(f.records.join(', '))}.</p>` : ''}
    ${k === 'monthly' ? `<div class="paces">${gs.map(([g, p]) => `<p class="s-${g.stat}">${M.dot(g.stat)}<b>${esc(g.title)}</b> <span class="${p.behind ? 'late' : 'soft'}">${p.behind ? 'Behind. ' : ''}${esc(p.need)}</span>${(g.source || 'manual') === 'manual' ? `<label>Now at <input type="number" step="any" min="0" id="rg_${g.id}" data-goal="${g.id}" value="${esc(g.current || 0)}"></label>` : ''}</p>`).join('')}</div>` : ''}
    <label class="f">What moved?<textarea id="r1" rows="2" autofocus></textarea></label><label class="f">What got in the way?<textarea id="r2" rows="2"></textarea></label>${k === 'monthly' ? '<label class="f">What will you stop or drop?<textarea id="r4" rows="2"></textarea></label>' : ''}
    <label class="f">${k === 'monthly' ? 'The one to three things that matter' : 'Three things for'} ${soon}, one per line. They go on the board.<textarea id="r3" rows="3"></textarea></label>
    <p class="soft small">The week of ${fmt(nw)} already holds about ${hrs(l.all)} of your ${hrs(cfg().weekHours)}.${lateN ? ` ${plural(lateN, 'task')} ${lateN === 1 ? 'is' : 'are'} late.` : ''}</p>${lateN ? `<label class="check"><input type="checkbox" id="rlate" checked><span>Move late tasks to ${lower(nice(nw > T ? nw : T))}</span></label>` : ''}
    <div class="ft"><span></span><span class="acts">${btn('close', 'Later')}<button class="btn go">Save check-in</button></span></div></form>`, 'checkin:' + k);
}
function saveCheckin(k) {
  const v = i => val('r' + i), [a, b] = M.reviewSpan(k), f = M.facts(a, b), T = today(), next = v(3).split('\n').map(s => s.replace(/^[-*\s\d.)]+/, '')).filter(Boolean); if (!v(1) && !v(2) && !next.length && !v(4) && !$$('[data-goal]', dlg).some(x => x.value !== x.defaultValue)) return toast('Write one line first.');
  const nw = add(monday(T), [0, 5, 6].includes(D(T).getDay()) ? 7 : 0), due = k === 'monthly' ? add(addMonth((+T.slice(8) > 20 ? addMonth(T, 1) : T).slice(0, 7) + '-01', 1), -1) : add(nw, 4), sect = (h, t) => t ? `${h}\n${t}\n\n` : '';
  const map = $('#rlate')?.checked ? lateTo(nw > T ? nw : T) : {}, ops = Object.entries(map).map(([id, d]) => ['tasks', id, { ...S.tasks[id], ...d }]);
  ops.push(['notes', uid(), { kind: k, period: a, date: T, title: k === 'monthly' ? `${fmt(a, { month: 'long', year: 'numeric' })} check-in` : `Week of ${fmt(a)}`, body: `${sect('Numbers', `${plural(f.tasks, 'task')} done, ${M.one(f.focus)} focus hours, ${plural(f.sent, 'application')}, ${f.aim ? `${f.ticks} of ${f.aim}` : f.ticks} habit ticks, ${gbp(f.saved)} saved${f.records.length ? '. Records: ' + f.records.join(', ') : ''}`)}${sect('What moved', v(1))}${sect('What got in the way', v(2))}${sect('Stopping', v(4))}${sect('Next', next.join('\n'))}`.trim(), updated: new Date().toISOString() }]);
  next.forEach((s, i) => { const o = M.parseQuick(s, { ...NEW.tasks(), project: '', top: true, order: Date.now() + i }); if (o.title) ops.push(['tasks', uid() + i, { ...o, due: o.due || due }]) });
  for (const x of $$('[data-goal]', dlg)) { const g = S.goals[x.dataset.goal]; if (g && x.value !== '' && +x.value !== (+g.current || 0)) ops.push(['goals', g.id, { ...g, current: +x.value, ...(+x.value >= +g.target && { doneAt: T }) }]) }
  const re = k === 'monthly' ? /month\w*[\s-](check|review)/i : /week\w*[\s-](check|review)/i, r = all('tasks').find(t => open(t) && t.repeat === k && re.test(t.title) && t.due <= add(T, 3)); if (r) ops.push(...M.statusOps(map[r.id] ? { ...r, ...map[r.id] } : r, 'done').filter(o => o));
  dlg.close(); tx(ops, `Check-in saved${next.length ? `, ${plural(next.length, 'task')} added to the board` : ''}`);
}
/* run date changes on a copy, so several moves can build on each other before anything is saved */
function slide(map, id, start, due) { const keep = {}; for (const k in map) { keep[k] = S.tasks[k]; S.tasks[k] = { ...S.tasks[k], ...map[k] } } try { for (const [, k, v] of M.shiftOps(S.tasks[id], start, due)) map[k] = { start: v.start || '', due: v.due, ...M.rhythm(v), ...(v.slots && { slots: v.slots }) } } finally { for (const k in keep) S.tasks[k] = keep[k] } return map }
const lateTo = d => { const map = {}; for (const t of all('tasks').filter(t => late(t) && open(t)).sort((a, b) => a.due < b.due ? -1 : 1)) { const c = { ...t, ...map[t.id] }; if (c.due < d) slide(map, t.id, c.start && add(c.start, diff(c.due, d)), d) } return map };
/* put a task at a time on a day, moving its date only if it has to */
const place = (id, d, hm) => { const t = S.tasks[id]; if (!t) return []; const v = !t.due || t.due < d ? { ...t, ...M.rhythm(t), start: t.due && t.start ? add(t.start, diff(t.due, d)) : '', due: d, slots: {}, status: t.status === 'ideas' ? 'todo' : t.status } : t; return [['tasks', id, M.placeAt(v, d, hm)]] };

/* ---------- one day, all in one place: what got done, how it went, what comes first tomorrow. Each part saves as you go ---------- */
const DAY = [d => M.habitBtns(d), d => `<p class="f">Energy, 1 low to 5 high</p>${M.five('energy', S.days[d]?.energy, d)}${d === today() ? M.firstMove('dFirst', M.moves()) : ''}`];
function dayDlg(d, from) {
  const T = today(); if (!isDate(d) || d > T) d = T; const step = (n, l) => btn(`logday:${add(d, n)}:${n}`, l, '', add(d, n) > T ? 'disabled' : ''), part = i => `<div data-part="${i}" data-d="${d}">${DAY[i](d)}</div>`;
  show(`<div class="bar"><h2 tabindex="-1" autofocus>${d === T ? 'Close the day' : fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}</h2><span class="join">${step(-1, 'Day before')}${step(1, 'Day after')}</span></div>${part(0)}<label class="f">What went well?<textarea id="dWin" rows="2" data-day="win" data-on="${d}" placeholder="One line is enough">${esc(S.days[d]?.win)}</textarea></label>${part(1)}<div class="fg four">${M.logInputs(d, 'g', k => `data-day="${k}" data-on="${d}"`)}</div><div class="ft"><span class="soft small">It saves as you go.</span>${btn('close', 'Done', 'go')}</div>`, 'logday:' + d);
  if (from) ($(`.join [data-act$=":${from}"]:not(:disabled)`, dlg) || $('.join button', dlg)).focus();
}
/* redrawn after every change, with the focus left where it was */
function dayFresh() { for (const b of $$('[data-part]', dlg)) { const f = document.activeElement, at = b.contains(f) && (f.id ? '#' + f.id : `[data-act="${f.dataset.act}"]`); b.innerHTML = DAY[b.dataset.part](b.dataset.d); if (at) $(at, b)?.focus() } }

/* ---------- old adverts, one at a time ---------- */
let queue = [];
function triage() {
  const T = today(); queue = queue.filter(id => S.pipeline[id]?.stage === 'saved'); const p = S.pipeline[queue[0]]; if (!p) { if (dlg.open) dlg.close(); return toast('That is all of them checked.') }
  show(`<h2>Is it still open?</h2><p class="soft">${plural(queue.length, 'role')} left to check</p><div class="triage s-career"><h3>${esc(p.org)}</h3><p>${esc(p.title)}</p>${p.closes ? `<p class="${p.closes < T ? 'late' : ''}">${p.closes < T ? 'Closed' : 'Closes'} ${lower(nice(p.closes))}</p>` : ''}</div>${linkOk(p.link) ? `<p><a class="btn go" href="${esc(p.link)}" target="_blank" rel="noopener">Open the advert</a></p>` : '<p class="soft">No link saved for this one.</p>'}<div class="acts">${btn('tri:open', 'Still open')}${btn('tri:closed', 'It has closed')}${btn('tri:applied', 'I applied')}${btn('tri:skip', 'Skip')}</div><div class="ft"><span></span>${btn('close', 'Stop here')}</div>`, 'triage');
}

/* ---------- settings ---------- */
const N = (id, l, v, x = '') => `<label class="f">${l}<input id="${id}" type="number" min="0" value="${esc(v)}" ${x}></label>`;
const calPart = () => { const c = cfg(), cal = { none: 'Google Calendar can be shown when Max27 is open in claude.ai.', off: 'Show your Google Calendar on the planner, read only. Reminders are added only when you press a button.', loading: 'Opening Google Calendar. Claude may ask you to allow it.', on: 'Connected. Untick a calendar to hide it.', error: L.msg }[L.cal];
  return `<p class="soft" role="status">${esc(cal)}</p>${L.cal === 'on' ? `<div class="cals">${L.list.map((x, i) => `<label class="check"><input type="checkbox" id="cal${i}" data-cal="${i}" ${c.calOff.includes(x.id) ? '' : 'checked'}><span>${esc(x.name)}</span></label>`).join('')}</div><div class="acts">${btn('calcheck', c.gcal ? 'Check-in reminders are on. Add again' : 'Put my check-ins on it, with reminders', 'small')}${btn('caloff', 'Hide it', 'small')}</div>` : ['off', 'error'].includes(L.cal) ? btn('calon', L.cal === 'off' ? 'Show my Google Calendar' : 'Try again', 'small') : ''}` };
/* the calendar part redraws on its own, so half-typed settings are never lost */
function calFresh() { const b = $('#calbox'), f = document.activeElement, h = b && calPart(); if (!b || b.was === h) return; const had = b.contains(f), id = f.id; b.innerHTML = b.was = h; if (had) ((id && $('#' + id)) || $('input,button', b) || $('.seg button', dlg)).focus() }
/* your Garmin: the same panel in Settings and in its own window, redrawn on its own in the same way */
function watchFresh() { for (const b of $$('.gbox')) { const h = L.garmin.part(), f = document.activeElement; if (b.was === h) continue; const had = b.contains(f); b.innerHTML = b.was = h; if (had) ($('.btn', b) || $('button', dlg)).focus() } }
const garmin = () => { show(`<h2>Your Garmin</h2><div class="gbox"></div><div class="ft"><span></span>${btn('close', 'Close')}</div>`, 'garmin'); watchFresh() };
Object.assign(hook, { watch: watchFresh, garmin: () => { if (!dlg.open || !$('.gbox', dlg)) garmin() }, calm: f => { const a = document.activeElement; press || dr || dlg.open || a?.matches('#view input,#view textarea') && (a.dataset.note || a.dataset.day || a.value !== a.defaultValue) ? setTimeout(() => hook.calm(f), 2000) : f() } });
function settings() {
  const c = cfg();
  show(`<form data-form="settings"><h2>Settings</h2><div class="fg">${N('sApply', 'Applications a week', c.applyTarget)}${N('sFocus', 'Focus hours a week', c.focusTarget)}${N('sWeek', 'Most hours to plan in a week', c.weekHours)}${N('sWip', 'Most tasks in Doing', c.wip)}${N('sStart', 'Day starts at, hour', c.dayStart, 'max="23"')}${N('sEnd', 'Day ends at, hour', c.dayEnd, 'max="24"')}${N('sBud', 'Monthly spending limit, £', c.budget || '')}${N('sStep', 'Raise income by, £ a month', c.incomeStep || '')}<label class="f full">About you, for Claude to read: CV, strengths, what you want<textarea id="sAbout" rows="4" placeholder="Only sent when you press an Ask Claude button">${esc(c.about)}</textarea></label><label class="f check full"><input type="checkbox" id="sSound" ${c.quiet ? '' : 'checked'}>Play a sound when a focus session ends</label><label class="f check full"><input type="checkbox" id="sKeys" ${c.keys === false ? '' : 'checked'}>Single-key shortcuts, such as N to add. Press ? to see them all</label></div><div class="ft"><span></span><span class="acts">${btn('close', 'Close')}<button class="btn go">Save</button></span></div></form>
  <hr><h3>Look</h3>${M.seg('look', [['', 'Match my device'], ['day', 'Day'], ['night', 'Night']], ui.look || '', 'Look')}<label class="f check"><input type="checkbox" id="sSolid" ${ui.solid ? 'checked' : ''}><span>Solid panels<small>Turns the glass off, if this device feels slow or the text is hard to read</small></span></label>
  <hr><h3>Google Calendar</h3><div id="calbox"></div>
  <hr><h3>Garmin</h3><div class="gbox"></div>
  ${L.app ? `<hr><h3>Use it as an app</h3><p class="soft">${L.app === 'installed' ? 'Max27 is installed on this computer.' : 'Give Max27 its own window and icon on this computer.'}</p>${btn('install', L.app === 'installed' ? 'Open the app' : 'Install Max27', 'small')}` : ''}
  ${st.mode === 'cloud' ? '<hr><h3>Safety copies</h3><div id="copies"><p class="soft">Looking for your copies</p></div>' : ''}
  <hr><h3>Backup</h3><p class="soft">${st.mode === 'cloud' ? 'Your data is saved privately in your Claude account and follows you between devices. A file keeps a copy outside it.' : 'Your data is saved in this browser only. Clearing the browser clears it, so keep a backup.'}</p><div class="acts">${L.save ? btn('savebak', 'Save a backup file', 'small') : ''}${btn('copybak', 'Copy a backup', 'small')}</div><label class="f">Restore from a file<input type="file" id="bakf" accept=".json,application/json"></label><label class="f">Or paste a backup<textarea id="bak" rows="2"></textarea></label><div class="acts">${btn('restore', 'Restore what I pasted', 'small')}</div><p id="err" role="alert"></p>`, 'settings'); calFresh(); watchFresh(); showCopies();
}
/* ---------- a safety copy a day, kept in the account: the last two weeks, then one for each month ----------
   backups/index lists the days. Each copy is squashed and cut into parts, and is only listed once every part is saved. */
const bak = id => st.db.doc('backups/' + id), squash = async (b, how) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(how)).arrayBuffer());
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36) + s.length.toString(36) };
async function pack(t) { let b = new TextEncoder().encode(t), z = 0, o = ''; if (window.CompressionStream) { b = await squash(b, new CompressionStream('gzip')); z = 1 } for (let i = 0; i < b.length; i += 3e4) o += String.fromCharCode(...b.subarray(i, i + 3e4)); return [btoa(o), z] }
async function unpack(t, z) { const b = Uint8Array.from(atob(t), c => c.charCodeAt(0)); return new TextDecoder().decode(z ? await squash(b, new DecompressionStream('gzip')) : b) }
async function copyList() { const x = await bak('index').get(); if (x.metadata?.fromCache) throw Error('not confirmed'); return { ...(x.data()?.days || {}) } }
let copying = false, back = null, tries = 0;
async function dailyCopy() {
  const T = today(), n = M.sum(NAMES, c => all(c).length); if (copying || st.mode !== 'cloud' || st.hold || !n) return; copying = true;
  try {
    let mine = true; try { mine = (await bak('index').acquire({ holder: uid(), ttlMs: 60000 })).acquired } catch { } if (!mine) return;
    const l = await copyList(), t = JSON.stringify(S), h = hash(t); if (l[T] || l[Object.keys(l).sort().at(-1)]?.h === h) return;
    const [d, z] = await pack(t), k = `${T}-${uid()}`, parts = Math.ceil(d.length / 2e5); for (let i = 0; i < parts; i++) await bak(`${k}-${i}`).set({ d: d.slice(i * 2e5, (i + 1) * 2e5) });
    l[T] = { k, parts, z, n, h, at: new Date().toISOString() }; const keep = M.keepDays(Object.keys(l)), old = Object.keys(l).filter(x => !keep.includes(x)).map(x => { const o = l[x]; delete l[x]; return o });
    await bak('index').set({ days: l }); for (const o of old) for (let i = 0; i < o.parts; i++) await bak(`${o.k}-${i}`).delete();
    tries = 0;
  } catch { if (tries++ < 6) setTimeout(dailyCopy, 6e5) } finally { copying = false }
}
async function showCopies() {
  const say = h => { const b = $('#copies'); if (b) b.innerHTML = h }; if (!$('#copies')) return; back = null; const what = 'Max27 copies everything the first time you open it each day. It keeps two weeks of copies, then one for each month.';
  try {
    const l = await copyList(), days = Object.keys(l).filter(isDate).sort().reverse(); if (!days.length) return say(`<p class="soft">${what} The first is made a few seconds after the page opens.</p>`);
    say(`<p class="soft">${what}</p><div class="pickrow"><label class="f">See what has changed since the copy from<select id="copyD">${days.map(d => `<option value="${d}">${nice(d)}, ${plural(+l[d].n || 0, 'item')}</option>`).join('')}</select></label>${btn('copylook', 'Compare')}</div><div id="copyout" aria-live="polite"></div>`); back = { l };
  } catch { say('<p class="soft">Your copies could not be read just now. Close Settings and open it again.</p>') }
}
const called = (c, id, o) => o.title || o.org || o.label || o.name || (c === 'days' && isDate(id) ? `the log for ${fmt(id)}` : c === 'settings' ? 'your settings' : 'an unnamed item');
async function lookBack() {
  const d = val('copyD'), x = back?.l[d], say = h => { const o = $('#copyout'); if (o) o.innerHTML = h }; if (!x) return; say('<p class="soft">Opening that copy</p>');
  try {
    let t = ''; for (let i = 0; i < x.parts; i++) t += (await bak(`${x.k}-${i}`).get()).data().d; const old = JSON.parse(await unpack(t, x.z)), gone = [], moved = [], was = new Set(); let more = 0;
    for (const c of NAMES) { for (const id in old[c] || {}) { if (!/^[\w-]+$/.test(id)) continue; was.add(c + '/' + id); const v = old[c][id]; if (!S[c][id]) gone.push([c, id, v]); else if (!M.same(S[c][id], v)) moved.push([c, id, v]) } for (const id in S[c]) if (!was.has(c + '/' + id)) more++ } Object.assign(back, { d, gone, moved });
    const names = gone.slice(0, 6).map(([c, id, v]) => M.cutText(called(c, id, v), 60)).join(', '), all2 = gone.length + moved.length;
    say(`<p>${all2 || more ? `Since that copy: ${gone.length} deleted, ${moved.length} changed, ${more} added.` : 'Nothing has changed since then.'}${gone.length ? ` Deleted: ${esc(names)}${gone.length > 6 ? ` and ${gone.length - 6} more` : ''}.` : ''}</p>${all2 ? `<div class="acts">${gone.length ? btn('copyback:0', gone.length === 1 ? 'Bring it back' : `Bring back the ${gone.length} deleted`, 'small go') : ''}${moved.length ? btn('copyback:1', 'Put everything back as it was', 'small') : ''}</div><p class="soft after">What you have added since stays. Either one can be undone.</p>` : ''}`);
  } catch { say('<p class="soft">That copy could not be opened. Try another day.</p>') }
}
function putBack(whole) { if (!back?.gone) return; const ops = [...back.gone, ...(whole ? back.moved : [])].map(([c, id, v]) => [c, id, M.sound(c, id, v)]).filter(o => o[2]); if (!ops.length) return; dlg.close(); tx(ops, `${plural(ops.length, 'item')} put back${whole ? ` as on ${fmt(back.d)}` : ''}`) }
function restore(text) {
  let j; const err = m => { $('#err').textContent = m }; try { j = JSON.parse(text) } catch { return err('That is not a Max27 backup. Use the whole text, from { to }.') }
  const ops = []; for (const c of NAMES) for (const id in j?.[c] || {}) { const v = M.sound(c, id, j[c][id]); if (v) ops.push([c, id, v]) }
  if (!ops.length) return err('No Max27 data found in that.'); dlg.close(); tx(ops, `${plural(ops.length, 'item')} restored`);
}

/* ---------- starter plan: generic, and only when asked for ---------- */
function starter() {
  if (st.hold) return toast('Your account has not answered yet. Try again in a moment.');
  const o = [], w = n => add('2027-01-04', n), P = (id, title, stat, i) => o.push(['projects', id, { title, stat, order: i }]);
  P('p-job', 'Land the job', 'career', 1); P('p-biz', 'Build the business', 'business', 2); P('p-fit', 'Get fit', 'health', 3); P('p-cash', 'Sort the money', 'money', 4);
  [['a', 'Refresh CV and LinkedIn', 'p-job', 'career', 0, 5, 'M'], ['b', 'List 30 target employers', 'p-job', 'career', 7, 11, 'M', 'a'], ['c', 'Practise interviews', 'p-job', 'career', 14, 39, 'L', 'b'], ['d', 'Talk to 10 possible customers', 'p-biz', 'business', 0, 18, 'L'], ['e', 'Set the offer and price', 'p-biz', 'business', 19, 25, 'M', 'd'], ['f', 'Launch', 'p-biz', 'business', 26, 60, 'L', 'e'], ['g', 'Win the first paying customer', 'p-biz', 'business', 61, 88, 'L', 'f'], ['h', 'Pick a training plan', 'p-fit', 'health', 0, 1, 'S'], ['i', 'Block 1: build the base', 'p-fit', 'health', 2, 44, 'L', 'h'], ['j', 'List every subscription and cancel three', 'p-cash', 'money', 0, 3, 'S'], ['k', 'Set up an automatic transfer to savings', 'p-cash', 'money', 4, 6, 'S', 'j']]
    .forEach(([id, title, project, stat, s, e, size, after], i) => o.push(['tasks', 't-' + id, { title, project, stat, size, start: w(s), due: w(e), status: 'todo', order: i, after: after ? 't-' + after : '' }]));
  o.push(['tasks', 't-w', { title: 'Weekly check-in', stat: 'growth', size: 'S', status: 'todo', repeat: 'weekly', due: w(6), time: '18:00', order: 20, project: '', after: '' }]);
  [['x', 'Exercise', 'health', 4], ['y', 'Learn something', 'growth', 5], ['z', 'One work or income action', 'career', 5]].forEach(([i, title, stat, perWeek]) => o.push(['habits', 'h-' + i, { title, stat, perWeek }]));
  const G = (id, title, stat, source, target, unit, deadline, x) => o.push(['goals', 'g-' + id, { title, stat, source, target, unit, deadline, current: 0, from: '2027-01-01', ...x }]);
  G('1', 'Accept a job offer', 'career', 'manual', 1, 'offer', '2027-06-30', { project: 'p-job' }); G('2', 'Send 200 applications', 'career', 'applied', 200, '', '2027-06-30'); G('3', 'Earn from the business', 'business', 'revenue', 1000, '£', '2027-12-31'); G('4', 'Save', 'money', 'saved', 2000, '£', '2027-12-31'); G('5', 'Exercise 180 times', 'health', 'habit:h-x', 180, '', '2027-12-31');
  tx(o, 'Starter plan loaded. Every number is a placeholder, so change them');
}

/* ---------- actions: data-act="name:arg:arg" ---------- */
const day = (d, p, msg) => tx([['days', d, { ...(S.days[d] || {}), ...p }]], msg), set = (p, m) => tx([['settings', 'main', { ...cfg(), ...p }]], m);
const calBusy = async (b, f) => { b.disabled = true; try { await f() } catch (e) { b.disabled = false; const x = $('#err'); if (x) x.textContent = L.calErr(e); else toast(L.calErr(e)) } };
const A = {
  skip: () => $('#view').focus(), undo, settings, starter, triage: () => { const T = today(); queue = all('pipeline').filter(p => p.track === 'job' && p.stage === 'saved' && !(p.checked && diff(p.checked, T) < 14)).sort((a, b) => (a.closes || '9') < (b.closes || '9') ? -1 : 1).map(p => p.id); triage() }, close: () => dlg.close(), command: () => command(), del, go: v => { if (dlg.open) dlg.close(); go(v) },
  new: (c, q) => edit(c, null, Object.fromEntries(new URLSearchParams(q || ''))), edit: (c, id) => edit(c, id), when: d => { const due = $('#e_due'), from = $('#e_start'); if (from.value) from.value = due.value ? add(from.value, diff(due.value, d)) : from.value > d ? d : from.value; due.value = d; if ($('#e_status').value === 'ideas') $('#e_status').value = 'todo'; if (ed.id) saveEdit(1) },
  start: (m, id) => startRun([{ c: S.tasks[id] ? 'tasks' : '', id: S.tasks[id] ? id : '', m: +m }]), begin: (c, id) => S[c][id] && startRun([{ c, id, m: M.sitting({ c, id }) }]), fin: () => onward('done'), later: () => onward('skip'), shut: () => onward('closed'), stop: () => onward('stop'), more: () => { const n = Date.now(); if (!ui.timer) return; ready(); Object.assign(ui.timer, { start: n, end: n + 6e5, up: false }); saveTimer(); render() },
  fill: n => { const f = ui.fill; if (dlg.open) dlg.close(); if (f && f.n === +n && view() === 'today') ui.fill = null; else { ui.fill = { n: +n, only: f?.only || '', skip: f?.skip || [] }; } view() === 'today' ? render() : go('today'); toRun() }, fillkey: () => { if (ui.timer && !ui.timer.up) return A.go('today'); ui.fill = null; A.fill(60) }, sprint: () => { ui.fill = { n: 120, only: 'apply', skip: [] }; if (dlg.open) dlg.close(); view() === 'today' ? render() : go('today'); toRun() },
  swap: (c, id) => { const f = ui.fill, k = c + ':' + id, had = M.fill(f.n, f.skip, f.only).length; f.skip.push(k); if (!M.fill(f.n, f.skip, f.only).length) { f.skip = [k]; toast(had > 1 ? 'That was the last one, so the list starts again.' : 'Nothing else fits, so the list starts again.') } render() }, unfill: () => { ui.fill = null; render() }, rungo: () => { const f = ui.fill; if (f) startRun(M.fill(f.n, f.skip, f.only)) },
  stepdone: id => { const p = S.pipeline[id]; if (p) tx(...M.doneOps('pipeline', p)) }, catch: () => catchAll(), jobs: () => { ui.track = 'job'; remember(); A.go('pipeline'); if (view() === 'pipeline') render() }, keys: () => show(`<h2>Shortcuts and what you can type</h2><h3>Type it in the box on Today, or press N</h3><dl class="says">${EXAMPLES.map(([a, l]) => `<div><dt>${esc(a)}</dt><dd>${l}</dd></div>`).join('')}</dl><h3>Keys</h3><dl class="says keys">${Object.entries(KEYS).map(([k, [, l]]) => `<div><dt><kbd>${up(k)}</kbd></dt><dd>${l}</dd></div>`).join('')}<div><dt><kbd>Ctrl K</kbd></dt><dd>Find, add or ask</dd></div><div><dt><kbd>Ctrl Z</kbd></dt><dd>Undo, up to 50 steps</dd></div></dl><div class="ft"><span></span>${btn('close', 'Close')}</div>`, 'keys'),
  prepplan: id => { const p = S.pipeline[id]; if (!p) return; const T = today(), at = n => { const d = add(p.next || add(T, 7), -n); return d > T ? d : T }, project = all('projects').filter(x => x.stat === 'career').sort((a, b) => (a.order || 0) - (b.order || 0))[0]?.id || '', base = { status: 'todo', stat: 'career', project, top: true }, [a, b, c] = [uid() + 'a', uid() + 'b', uid() + 'c']; if (dlg.open) dlg.close(); tx([['tasks', a, { ...base, title: `Research ${p.org} and the role`, size: 'M', due: at(3), order: Date.now() }], ['tasks', b, { ...base, title: `Write out six examples for ${p.org}`, size: 'M', due: at(2), after: a, order: Date.now() + 1 }], ['tasks', c, { ...base, title: `Practise the ${p.org} interview out loud`, size: 'M', due: at(1), after: b, order: Date.now() + 2 }]], 'Three prep tasks added') },
  tick: id => M.setStatus(id, S.tasks[id].status === 'done' ? 'todo' : 'done'), step1: (id, i) => { const t = S.tasks[id], l = M.steps(t); l[i].d = !l[i].d; patch('tasks', id, { steps: l.map(s => (s.d ? 'x ' : '') + s.t).join('\n') }) },
  habit: (h, d) => day(d, { habits: { ...(S.days[d]?.habits || {}), [h]: !S.days[d]?.habits?.[h] } }), five: (k, v, d) => day(d, { [k]: S.days[d]?.[k] == v ? '' : +v }), another: () => { ui.mi++; render() }, logday: (d, from) => { document.activeElement?.blur(); dayDlg(d || today(), from) },
  pmode: m => { ui.pmode = m; remember(); render() }, step: n => { const m = ui.pmode; ui.date = n === '0' ? today() : m === 'day' ? add(ui.date, +n) : m === 'week' ? add(ui.date, 7 * n) : addMonth(ui.date.slice(0, 7) + '-01', m === 'year' ? 12 * n : +n); render() },
  goday: d => { ui.date = d; ui.pmode = 'day'; if (dlg.open) dlg.close(); view() === 'planner' ? render() : go('planner') }, goweek: d => { ui.date = d; ui.pmode = 'week'; if (dlg.open) dlg.close(); view() === 'planner' ? render() : go('planner') },
  plot: d => { const ops = M.plotDay(d); if (!ops.length) return toast('Nothing left to place, or no gap is long enough.'); tx(ops, `${plural(ops.length, 'task')} placed in your free time`) },
  day: d => { const l = M.on(M.entries(d), d); show(`<h2>${fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>${l.length ? `<ul class="list">${l.map(e => `<li class="row ${e.cal ? 'cal' : 's-' + e.stat}"><i class="dot"></i><button type="button" class="t" data-act="${M.entryAct(e)}"><b>${esc(e.title)}</b><small>${M.span(e)}</small></button></li>`).join('')}</ul>` : none('Nothing on this day.')}<div class="ft">${btn('close', 'Close')}<span class="acts">${btn('goday:' + d, 'Plot it by the hour')}${btn(`new:tasks:due=${d}`, 'Add a task', 'go')}</span></div>`, 'day:' + d) },
  zoom: z => { ui.zoom = +z; ui.gx = null; remember(); render() }, track: t => { ui.track = t; remember(); render() }, nk: k => { ui.nk = k; render() }, mon: n => { ui.month = n === '0' ? today().slice(0, 7) : addMonth(ui.month + '-01', +n).slice(0, 7); render() }, hw: n => { ui.hw = n === '0' ? today() : add(ui.hw, +n); render() },
  whatif: () => { ui.what = ui.what ? null : {}; render() }, whatgo: () => { ui.what = {}; if (dlg.open) dlg.close(); view() === 'timeline' ? render() : go('timeline') }, whatkeep: () => { const w = ui.what; ui.what = null; const ops = Object.entries(w).filter(([id]) => S.tasks[id]).map(([id, d]) => ['tasks', id, { ...S.tasks[id], ...d }]); ops.length ? tx(ops, `${plural(ops.length, 'task')} moved`) : render() },
  goaldone: id => { const g = S.goals[id]; patch('goals', id, { doneAt: g.doneAt ? '' : today() }, g.doneAt ? 'Goal reopened' : `Goal hit. 150 XP to ${statName[g.stat]}`) }, bump: id => { const g = S.goals[id]; if (g) show(`<form data-form="bump" data-id="${esc(id)}"><h2>${esc(g.title)}</h2><label class="f">Where is it now?<input id="bumpV" type="number" step="any" min="0" autofocus value="${esc(g.current)}"></label><div class="ft">${btn('close', 'Cancel')}<button class="btn go">Save</button></div></form>`, 'bump:' + id) },
  catchup: () => { const m = lateTo(today()), ops = Object.entries(m).map(([id, d]) => ['tasks', id, { ...S.tasks[id], ...d }]); if (dlg.open) dlg.close(); tx(ops, `${plural(ops.length, 'task')} moved. Late work is due today`) }, allweak: () => show(`<h2>Weak points</h2><ul class="weak">${M.weak().map(x => `<li><p>${esc(x.text)}</p>${btn(esc(x.act), esc(x.label), 'small')}</li>`).join('') || '<li><p>None found.</p></li>'}</ul><div class="ft"><span></span>${btn('close', 'Close')}</div>`, 'allweak'),
  checkin, applied: id => { const p = S.pipeline[id]; if (p) tx(...M.applyOps([p])) }, tri: k => { const id = queue.shift(), p = S.pipeline[id]; if (p && k === 'open') patch('pipeline', id, { checked: today() }); if (p && k === 'closed') tx([['pipeline', id, M.stageOp(p, k)]]); if (p && k === 'applied') tx(M.applyOps([p])[0]); if (k === 'skip') queue.push(id), queue.length === 1 && dlg.close(); if (dlg.open) triage() },
  quiet: () => { const l = all('pipeline').filter(p => M.quiet(p) >= 21).sort((a, b) => M.quiet(b) - M.quiet(a)); show(`<form data-form="quiet"><h2>No news for three weeks</h2><p class="soft">Close off the ones you have given up on. The record stays, and they stop taking up room.</p><div class="ticks">${l.map(p => `<label class="check"><input type="checkbox" id="qt_${p.id}" data-quiet="${p.id}" ${M.quiet(p) >= 42 ? 'checked' : ''}><span>${esc(p.org)}, ${esc(p.title)}<small>${plural(M.quiet(p), 'day')} quiet</small></span></label>`).join('')}</div><div class="ft">${btn('close', 'Cancel')}<button class="btn go">Close the ticked ones</button></div></form>`, 'quiet') },
  talked: id => { const p = S.people[id]; if (!p) return; if (dlg.open) dlg.close(); tx(...M.talkOps(p)) },
  paid: id => { const b = S.bills[id]; if (!b) return; tx([['money', uid(), { kind: b.kind, amount: +b.amount, label: b.title, cat: b.cat || '', date: today() }], ['bills', id, { ...b, next: M.hop(b.next || today(), b.every || 'monthly', b.day) }]], `${gbp(+b.amount)} logged. Next one ${lower(nice(M.hop(b.next || today(), b.every || 'monthly', b.day)))}`) },
  newnote: () => { const id = uid(); ui.note = id; ui.nk = ''; tx([['notes', id, { title: '', body: '', updated: new Date().toISOString() }]]); if (dlg.open) dlg.close(); if (view() !== 'notes') go('notes'); setTimeout(() => $('#nTitle')?.focus(), 60) }, note: id => { ui.note = id; render() }, pin: () => patch('notes', ui.note, { pinned: !S.notes[ui.note].pinned }),
  note2task: () => { const n = S.notes[ui.note], ls = (n.body || '').split('\n').filter(l => /^\s*[-*]\s+\S/.test(l)); if (!ls.length) return toast('Start a line with a dash first, like "- Call the bank".'); tx([...ls.map((l, i) => ['tasks', uid() + i, M.parseQuick(l.replace(/^\s*[-*]\s+/, ''), { ...NEW.tasks(), project: '', order: Date.now() + i })]).filter(o => o[2].title), ['notes', n.id, { ...n, body: n.body.replace(/^(\s*)[-*]\s+(?=\S)/gm, '$1On board: ') }]], `${plural(ls.length, 'task')} added to the board`) },
  look: l => { setLook(l || ''); $$('.seg [data-act^="look:"]', dlg).forEach(b => b.setAttribute('aria-pressed', b.dataset.act === 'look:' + ui.look)); if (dlg.open && ui.dlg !== 'settings') dlg.close() }, mic: id => L.dictate($('#' + id)), install: () => { const i = L.desk?.install; Promise.resolve(L.app === 'installed' ? i?.open?.() : i?.request?.()).catch(() => toast('It could not be installed from here. Open Max27 in the Claude desktop app and try again.')) },
  cmdadd: () => { const o = M.parseQuick(val('q'), { ...NEW.tasks(), project: '' }); dlg.close(); if (o.title) tx([['tasks', uid(), o]], o.due ? `Added for ${lower(nice(o.due))}` : 'Added to the board') }, cmdask: () => askDlg(val('q'), 1), cmdlog: () => { const r = readLine(val('q')); dlg.close(); if (r) tx(r.ops, r.say) },
  ask: q => askDlg(decodeURIComponent(q || ''), !!q && ui.dlg !== 'back'), askset: q => { $('#askq').value = decodeURIComponent(q); runAsk() }, askstop: () => ctl?.abort(), askkeep: () => { const ops = L.planOps(reply.list.filter((_, i) => $('#ed' + i)?.checked)); if (!ops.length) return toast('Tick at least one edit first.'); dlg.close(); tx(ops, 'Plan updated') }, asknote: () => { const r = reply; dlg.close(); tx([['notes', uid(), { title: M.cutText('Claude: ' + r.q.split('\n')[0], 70), body: r.answer + (r.list.length ? '\n\nSuggested edits\n' + r.list.map(c => c.text).join('\n') : ''), updated: new Date().toISOString() }]], 'Saved to notes') },
  plotgoal: id => { const g = S.goals[id]; if (g) askDlg(`Plot the goal "${g.title}" (goal id ${id}${g.deadline ? `, by ${g.deadline}` : ''}). Break it into 4 to 8 dated tasks that wait on each other where the order matters, each linked to that goal. Fit them round what is already planned, and say if the date is unrealistic.`, 1) },
  prep: id => { const p = S.pipeline[id]; if (p) askDlg(`${p.track === 'job' ? 'Help me win this role. Give the three strongest points from what you know about me, the likely weak spot and how to answer it, then a short cover letter of about 150 words in plain English. If you know too little about me, say what to add in Settings.' : 'Draft a short message to this lead that moves it on one step.'}\n\n${p.org}, ${p.title}\n${(p.notes || '').slice(0, 5000)}`, 1) },
  paste: () => show(`<form data-form="paste"><h2>Paste a job advert</h2><p class="soft">Claude pulls out the employer, role, closing date and must-haves. You check it before it is saved.</p><label class="f">The advert, copied from the page<textarea id="ad" rows="9" autofocus></textarea></label><div id="reply" aria-live="polite"></div><div class="ft">${btn('close', 'Cancel')}<button class="btn go">Read it</button></div></form>`, 'paste'),
  hunt: () => show(`<form data-form="hunt"><h2>Find open roles</h2><p class="soft">Claude searches the web. Search results can be out of date, so open each advert before you count on it.</p><label class="f">What are you looking for?<input id="hq" autofocus maxlength="300" value="${esc(cfg().hunt || '')}" placeholder="Graduate finance analyst, London or Manchester"></label><div id="reply" aria-live="polite"></div><div class="ft">${btn('close', 'Close')}<button class="btn go">Search</button></div></form>`, 'hunt'),
  huntkeep: () => { const T = today(), ops = (reply.roles || []).filter((_, i) => $('#hr' + i)?.checked).map((r, i) => ['pipeline', uid() + i, { ...r, track: 'job', stage: 'saved', movedOn: T, appliedOn: '' }]); if (!ops.length) return toast('Tick at least one role first.'); dlg.close(); tx(ops, `${plural(ops.length, 'role')} saved`) },
  garmin, gread: () => st.hold ? toast('Your account has not answered yet. Try again in a moment.') : L.garmin.read(), gback: () => L.garmin.read(0, L.garmin.FROM), gstop: () => L.garmin.cancel(), gadd: () => { if (ui.dlg === 'garmin') dlg.close(); L.garmin.add() }, gdrop: () => L.garmin.drop(), goff: () => L.garmin.off(), gunit: n => L.garmin.files(L.garmin.picked, +n), gclaude: () => L.garmin.byClaude(), gcopy: () => navigator.clipboard?.writeText(L.garmin.raw).then(() => toast('Copied. Paste it to Claude and it can be sorted out.'), () => toast('It could not be copied here.')),
  calon: () => { if (dlg.open && ui.dlg !== 'settings') dlg.close(); L.connect() }, caloff: () => L.disconnect(),
  cal: id => { const e = ext.events.find(x => x.id === id); if (e) show(`<h2>${esc(e.title)}</h2><p>${e.a === e.b ? fmt(e.a, { weekday: 'long', day: 'numeric', month: 'long' }) : `${fmt(e.a)} to ${fmt(e.b)}`}${e.time ? `, ${esc(e.time)} to ${esc(e.end)}` : ''}</p>${e.where ? `<p class="soft">${esc(e.where)}</p>` : ''}<div class="ft">${btn('close', 'Close')}<span class="acts">${e.link ? `<a class="btn" href="${esc(e.link)}" target="_blank" rel="noopener">Open in Google Calendar</a>` : ''}${btn('calprep:' + id, 'Add a task for it', 'go')}</span></div>`) }, calprep: id => { const e = ext.events.find(x => x.id === id); if (e) edit('tasks', null, { title: 'Prepare: ' + e.title, due: e.a }) },
  remind: id => { const t = S.tasks[id], T = today(), d = t.due && t.due > T ? t.due : T; show(`<form data-form="remind" data-id="${esc(id)}"><h2>Remind me</h2><p class="soft">This adds “${esc(t.title)}” to your main Google Calendar for ${plural(M.minsOf(t), 'minute')}, with an alert 10 minutes before.</p><div class="fg"><label class="f">Day<input id="rd" type="date" value="${d}"></label><label class="f">Time<input id="rt" type="time" value="${M.timeOn(t, d) || p2(cfg().dayStart) + ':00'}"></label></div><p id="err" role="alert"></p><div class="ft">${btn('close', 'Cancel')}<button class="btn go">Add to Google Calendar</button></div></form>`, 'remind:' + id) },
  calcheck: () => show(`<form data-form="calcheck"><h2>Check-in reminders</h2><p class="soft">This page cannot nudge you while it is closed. Google Calendar can. Each tick adds a repeating event to your main calendar until the end of ${YEAR}.</p><div class="ticks">${[['daily', 'Every evening, close the day', '21:00'], ['weekly', 'Every Sunday, weekly check-in', '18:00'], ['monthly', 'Last day of the month, monthly check-in', '18:30']].map(([k, l, t]) => `<div class="rowed"><label class="check"><input type="checkbox" id="ck_${k}" ${cfg().gcal?.[k] ? '' : 'checked'}><span>${l}${cfg().gcal?.[k] ? '<small>Already added</small>' : ''}</span></label><input type="time" id="ct_${k}" aria-label="Time for: ${l}" value="${t}"></div>`).join('')}</div><p id="err" role="alert"></p><div class="ft">${btn('close', 'Cancel')}<button class="btn go">Add to Google Calendar</button></div></form>`, 'calcheck'),
  savebak: () => L.save.save({ filename: `max27-${today()}.json`, data: JSON.stringify(S) }).then(() => toast('Backup saved'), e => { if (e?.code !== 'declined') toast('The file could not be saved here. Copy the backup instead.') }), copybak: () => { const t = JSON.stringify(S); $('#bak').value = t; Promise.resolve(navigator.clipboard?.writeText(t)).then(() => toast('Backup copied. Paste it somewhere safe.'), () => { $('#bak').select(); toast('The backup is in the box. Copy it from there.') }) }, restore: () => restore(val('bak')), copylook: () => lookBack(), oldacts: () => { ui.oldAct = !ui.oldAct; render() }, oldies: () => { ui.old = !ui.old; render() }, copyback: w => putBack(+w)
};
const act = s => { const [a, ...r] = s.split(':'); A[a]?.(...r) };

/* ---------- listening ---------- */
/* the click a mouse makes at the end of a drag is not a click */
let noClick = 0; const hush = () => { clearTimeout(noClick); noClick = setTimeout(() => { noClick = 0 }, 40) };
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) return; if (noClick) return e.preventDefault(); if (b.tagName === 'A') e.preventDefault(); hideTip(); act(b.dataset.act) });
const forms = {
  edit: () => saveEdit(), checkin: f => saveCheckin(f.dataset.kind), ask: () => runAsk(),
  quick: () => { const r = readLine(val('quick')); if (!r) return $('#quick').focus(); $('#quick').value = ''; tx(r.ops, r.say); $('#quick').focus() },
  catch: (f, stay) => { const l = $('#cap').value.split('\n').filter(x => x.trim()); if (!l.length) return stay ? dlg.close() : $('#cap').focus(); const first = readLine(l[0]); let n = 0, k = 0; if (stay) $('#cap').value = $('#capp').innerHTML = ''; else dlg.close(); M.group(() => l.forEach((x, i) => { const r = readLine(x); if (!r) return; r.log ? k++ : n++; if (r.o) r.o.order += i; tx(r.ops) }), () => l.length === 1 ? first?.say : [n && `${plural(n, 'task')} added`, k && `${plural(k, 'line')} logged`].filter(Boolean).join(', ')) },
  money: () => { const o = { kind: val('mKind'), amount: +val('mAmt'), label: val('mLab'), cat: val('mCat'), date: val('mDate') }; if (!(o.amount > 0) || !o.date) return; if (oddYear(o.date)) return toast(`Check the year. It says ${+o.date.split('-')[0]}.`); $('#mAmt').value = $('#mLab').value = $('#mCat').value = ''; tx([['money', uid(), o]], 'Added') },
  log: f => { const r = S.records[f.dataset.id], v = r && M.recParse(r, val('log_' + r.id)); if (!(v > 0)) return toast(r?.unit === 'time' ? 'Write the time like 24:30.' : 'Write a number above zero.'); const was = M.recBest(M.recLog(r)); $('#log_' + r.id).value = ''; patch('records', r.id, { log: [...(r.log || []), { d: today(), v }] }, was && M.beats(r, v, was.v) ? `New best: ${M.recVal(r, v)}. 40 XP` : 'Logged') },
  folk: () => { const ops = val('folk').split('\n').map(s => s.trim()).filter(Boolean).map((l, i) => { const [title, ...k] = l.split(','); return ['people', uid() + i, { title: title.trim(), kind: k.join(',').trim(), every: val('folkE'), last: '', order: Date.now() + i }] }).filter(o => o[2].title); if (!ops.length) return $('#folk').focus(); $('#folk').value = ''; tx(ops, `${ops.length === 1 ? '1 person' : ops.length + ' people'} added`) },
  bump: f => { const g = S.goals[f.dataset.id], v = +val('bumpV'), hit = v >= +g.target; dlg.close(); patch('goals', g.id, { current: v, ...(hit && { doneAt: today() }) }, hit ? 'Goal hit. 150 XP' : 'Updated') },
  settings: () => { const n = (i, d) => val(i) === '' ? d : +val(i), a = Math.min(23, n('sStart', 9)); dlg.close(); set({ applyTarget: n('sApply', 5) || 5, focusTarget: n('sFocus', 10) || 10, weekHours: n('sWeek', 40) || 40, wip: n('sWip', 3) || 3, dayStart: a, dayEnd: Math.min(24, Math.max(a + 1, n('sEnd', 18))), budget: n('sBud', 0), incomeStep: n('sStep', 0), about: forms.about, quiet: forms.sound, keys: forms.keys }, 'Saved') },
  quiet: () => { const ops = $$('[data-quiet]', dlg).filter(x => x.checked).map(x => ['pipeline', x.dataset.quiet, M.stageOp(S.pipeline[x.dataset.quiet], 'closed')]); dlg.close(); tx(ops, `${plural(ops.length, 'application')} closed off`) },
  paste: () => { const t = val('ad'); if (t.length < 40) return toast('Paste the whole advert first.'); runJSON(L.jobPrompt(t), $('#reply'), {}, j => { const o = L.readJob(j); if (!o.org && !o.title) return $('#reply').innerHTML = '<p class="late">Could not find a job in that text. Paste more of the page.</p>'; ui.track = 'job'; edit('pipeline', null, { ...o, track: 'job', stage: 'saved', checked: today() }) }) },
  hunt: () => { const q = val('hq'); if (!q) return $('#hq').focus(); if (cfg().hunt !== q) set({ hunt: q }); runJSON(L.rolesPrompt(q), $('#reply'), { webSearch: true }, j => { const l = L.readRoles(j); reply = { roles: l }; $('#reply').innerHTML = l.length ? `<div class="ticks">${l.map((r, i) => `<div class="rowed"><label class="check"><input type="checkbox" id="hr${i}"><span>${esc(r.org)}, ${esc(r.title)}<small>${r.closes ? 'Says it closes ' + esc(fmt(r.closes)) : 'No closing date found'}</small></span></label><a href="${esc(r.link)}" target="_blank" rel="noopener">Open</a></div>`).join('')}</div>${btn('huntkeep', 'Save the ticked roles', 'go')}` : '<p>Nothing new came back. Try a wider search.</p>' }) },
  remind: f => { const t = S.tasks[f.dataset.id], d = val('rd'), hm = val('rt'); if (!d || !hm) return; calBusy($('.go', f), async () => { const id = await L.addEvent(L.taskEvent(t, d, hm)); if (S.tasks[t.id]) patch('tasks', t.id, { gcal: id }); dlg.close(); toast(`On your Google Calendar for ${lower(nice(d))} at ${hm}`) }) },
  calcheck: f => calBusy($('.go', f), async () => { const T = today(), done = { ...(cfg().gcal || {}) }, sun = add(monday(T), 6), end = add(addMonth(T.slice(0, 7) + '-01', 1), -1), from = { daily: T, weekly: sun, monthly: end }; let n = 0; for (const k of ['daily', 'weekly', 'monthly']) if ($('#ck_' + k).checked && val('ct_' + k)) { done[k] = await L.addEvent(L.checkEvent(k, from[k], val('ct_' + k))); n++; set({ gcal: { ...done } }); $('#ck_' + k).checked = false } dlg.close(); toast(n ? `${plural(n, 'reminder')} added to Google Calendar` : 'Nothing was ticked.') })
};
document.addEventListener('submit', e => { e.preventDefault(); if (e.target.dataset.form === 'settings') { forms.about = val('sAbout'); forms.sound = !$('#sSound').checked; forms.keys = $('#sKeys').checked } forms[e.target.dataset.form]?.(e.target) });
/* a box hands over what was typed at the very moment the next button is pressed, so the redraw it causes waits for that press */
let boxed = false, owe = 0, half = null, ht = 0;
const taken = x => { boxed = x.matches('textarea,input:not([type=checkbox],[type=file])'); try { changed(x) } finally { boxed = false } };
/* a date or time box says it changed after every key, even at year 2 or minute 1. It is taken when the typing stops or the box is left */
const whole = () => { clearTimeout(ht); const x = half; half = null; if (x?.isConnected && !(x.type === 'date' && x.value && x.value < '2000')) taken(x) };
document.addEventListener('change', e => { const x = e.target; if (!x.matches('[data-note=date],[data-slot]')) return taken(x); half = x; clearTimeout(ht); ht = setTimeout(whole, 1000) });
document.addEventListener('focusout', e => { if (half && e.target === half) whole() });
function changed(x) {
  const d = x.dataset; if (x.id === 'e_source') whens(); if (d.ui) { ui[d.ui] = x.value; render() } if (d.cal) L.pick(L.list[d.cal].id, x.checked);
  if (d.day) { const v = x.value.trim(), on = d.on || today(); if (String(S.days[on]?.[d.day] ?? '') !== v) day(on, { [d.day]: x.type === 'number' ? (v === '' ? '' : +v) : v }, 'Logged') } if (d.note === 'date') patch('notes', ui.note, { date: x.value }); if (d.slot && x.value) tx(place(d.slot, ui.date, x.value), `Placed at ${x.value}`);
  if ('first' in d) { const tm = add(today(), 1), hm = p2(cfg().dayStart) + ':00', old = S.tasks[d.first], ops = []; if (old && old.id !== x.value && M.timeOn(old, tm) === hm) ops.push(['tasks', old.id, M.placeAt(old, tm, '')]); if (x.value) ops.push(...place(x.value, tm, hm)); tx(ops, x.value ? `First thing tomorrow, ${hm}` : 'Cleared') }
  if (x.id === 'sSolid') { ui.solid = x.checked; solid(); remember() }
  if (x.matches('.gfile') && x.files.length) L.garmin.files([...x.files]);
  if (x.id === 'bakf' && x.files[0]) x.files[0].text().then(restore, () => { $('#err').textContent = 'That file could not be read.' });
}
/* notes save as you type without redrawing the editor */
let nt = 0, was = null; const flush = () => { if (half) whole(); if (nt) { clearTimeout(nt); nt = 0; if (S.notes[ui.note]) M.push('notes', ui.note, was) } };
document.addEventListener('input', e => { if (e.target.id === 'q') return hits(e.target.value); if (e.target.id === 'quick') return readQuick(); if (e.target.id === 'cap') return readCap(); const k = e.target.dataset.note; if (!k || k === 'date' || !S.notes[ui.note]) return; const id = ui.note; if (!nt) was = S.notes[id]; S.notes[id] = { ...S.notes[id], [k]: e.target.value, updated: new Date().toISOString() }; clearTimeout(nt); nt = setTimeout(() => { nt = 0; M.push('notes', id, was) }, 600); $('#nList').innerHTML = M.noteList(M.noteSet()) });
addEventListener('pagehide', () => { flush(); M.keepNow() }); addEventListener('online', M.retry); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') M.retry(); else { flush(); M.keepNow() } });
document.addEventListener('keydown', e => {
  const t = e.target, d = t.dataset || {}, ar = /^Arrow(Left|Right|Up|Down)$/.exec(e.key)?.[1];
  if (t.id === 'q') { if (ar === 'Down' || ar === 'Up') { e.preventDefault(); if (res.length) move(ar === 'Down' ? 1 : -1) } if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); if (res[ri]) act(res[ri][0]) } return }
  if (d.gantt && (ar === 'Left' || ar === 'Right')) { e.preventDefault(); const x = M.seen(S.tasks[d.gantt]), n = ar === 'Left' ? -1 : 1, s = x.start || x.due, b = add(x.due, n), a = e.shiftKey ? s : add(s, n); if (b >= a) { slip(d.gantt, a, b); $(`[data-gantt="${CSS.escape(d.gantt)}"]`)?.focus() } return }
  if (d.blk && (ar === 'Up' || ar === 'Down')) { e.preventDefault(); const [id, x] = d.blk.split(':'), m = toMin(M.timeOn(S.tasks[id], x)) + (ar === 'Up' ? -15 : 15); if (m >= 0 && m < 1440) { tx(place(id, x, toHM(m))); $(`[data-blk="${CSS.escape(d.blk)}"]`)?.focus() } return }
  const rv = t.closest?.('[data-rove]'); if (rv && ar && t !== rv) { const l = $$('.arc,.goalmark', rv), i = l.indexOf(t); if (i >= 0) { e.preventDefault(); const n = l[(i + (/Right|Down/.test(ar) ? 1 : -1) + l.length) % l.length]; t.setAttribute('tabindex', -1); n.setAttribute('tabindex', 0); n.focus() } return }
  if ((e.key === 'Enter' || e.key === ' ') && t.getAttribute?.('role') === 'button' && t.tagName !== 'BUTTON' && d.act) { e.preventDefault(); return act(d.act) }
  if (e.key === 'Escape') hideTip();
  if (t.id === 'cap' && e.key === 'Enter' && !e.shiftKey && !e.isComposing && (e.ctrlKey || e.metaKey || matchMedia('(hover: hover)').matches)) { e.preventDefault(); return forms.catch(0, 1) }
  const typing = /INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable, mod = e.metaKey || e.ctrlKey;
  if (mod && !e.shiftKey && e.key.toLowerCase() === 'z' && !dlg.open && (!typing || t.type === 'checkbox')) { e.preventDefault(); return undo() }
  if (!mod && !e.altKey && !e.repeat && !dlg.open && !dr && (!typing || t.type === 'checkbox') && cfg().keys !== false && Object.hasOwn(KEYS, e.key.toLowerCase())) { e.preventDefault(); return act(KEYS[e.key.toLowerCase()][0]) }
  if ((e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !dlg.open && !/INPUT|TEXTAREA|SELECT/.test(t.tagName))) { e.preventDefault(); command() }
});
dlg.addEventListener('click', e => { if (e.target === dlg && !$('form', dlg)) dlg.close() });
dlg.addEventListener('cancel', () => document.activeElement?.blur());   // so a line still being written is saved, not lost
dlg.addEventListener('close', () => { if (dlg.open) return; ed = null; ui.dlg = ''; ctl?.abort(); if (L.hearing) L.dictate(); dlg.innerHTML = ''; render() });

/* ---------- pointing: a small label, and the chain a task belongs to ---------- */
const tip = $('#tip'); let tipOn = null;
function showTip(el) { tipOn = el; tip.textContent = el.dataset.tip; tip.hidden = false; const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight; tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + Math.min(r.width, innerWidth) / 2 - w / 2)) + 'px'; tip.style.top = (r.top - h - 8 > 4 ? r.top - h - 8 : Math.min(innerHeight - h - 8, r.bottom + 8)) + 'px' }
function hideTip() { tipOn = null; tip.hidden = true }
function chain(el) { const box = el?.closest('.linked'), id = el?.dataset.task; $$('.tracing').forEach(b => { if (b !== box || !id) { b.classList.remove('tracing'); $$('.hot', b).forEach(x => x.classList.remove('hot')) } }); if (!box || !id) return; const s = M.chain(id); if (s.size < 2) return box.classList.remove('tracing'); box.classList.add('tracing'); $$('[data-task]', box).forEach(x => x.classList.toggle('hot', s.has(x.dataset.task))); $$('[data-wire]', box).forEach(x => x.classList.toggle('hot', x.dataset.wire.split(' ').every(i => s.has(i)))) }
const point = e => { if (dr || e.pointerType === 'touch') return; const t = e.target.closest?.('[data-tip]'); if (t !== tipOn) t ? showTip(t) : hideTip(); chain(e.target.closest?.('.linked [data-task]')) };
document.addEventListener('pointerover', point); document.addEventListener('focusin', e => { if (e.target.matches?.(':focus-visible')) point(e) }); document.addEventListener('focusout', e => { if (e.target.dataset?.tip) hideTip() }); addEventListener('scroll', hideTip, { passive: true, capture: true });

/* ---------- dragging: one system for mouse, pen and touch (press and hold) ---------- */
let dr = null;
/* a bar moved on the timeline: saved at once, or only tried out when What if is on */
function slip(id, a, b) { if (ui.what) { slide(ui.what, id, a, b); return render() } const t = S.tasks[id], ops = M.shiftOps(t, t.start || a !== b ? a : '', b); tx(ops, `${a === b ? fmt(b) : `${fmt(a)} to ${fmt(b)}`}${ops.length > 1 ? `. ${plural(ops.length - 1, 'later task')} moved too` : ''}`) }
const endDrag = () => { if (!dr) return; clearTimeout(dr.t); clearInterval(dr.run); document.body.classList.remove('dragging'); dr.ghost?.remove(); dr.el.classList.remove('lift'); $$('.is-over').forEach(x => x.classList.remove('is-over')); $('#droptime')?.remove(); dr = null };
function lift(x, y) { hideTip(); const r = dr.el.getBoundingClientRect(), g = dr.el.cloneNode(true); g.classList.add('ghost'); g.removeAttribute('style'); g.style.width = Math.min(260, Math.max(150, r.width)) + 'px'; for (const a of ['data-act', 'data-task', 'data-drag', 'data-blk']) g.removeAttribute(a); document.body.append(g); dr.el.classList.add('lift'); document.body.classList.add('dragging'); Object.assign(dr, { on: 1, run: setInterval(edge, 16), ghost: g, dx: Math.min(dr.x - r.left, 140), dy: Math.min(dr.y - r.top, 40) }); track(x, y) }
const slotAt = (el, y) => { const r = el.getBoundingClientRect(); return Math.max(0, Math.min(1425, Math.round((((y - dr.dy) - r.top) / M.HOUR * 60 + el.dataset.lo * 60) / 15) * 15)) };
function track(x, y) {
  dr.px = x; dr.py = y; dr.ghost.style.left = x - dr.dx + 'px'; dr.ghost.style.top = y - dr.dy + 'px'; $$('.is-over').forEach(o => o.classList.remove('is-over')); dr.over = document.elementsFromPoint(x, y).find(q => q.matches('[data-drop]')); dr.over?.classList.add('is-over');
  if (dr.over?.id === 'hours') { let m = $('#droptime'); if (!m) { m = document.createElement('div'); m.id = 'droptime'; dr.over.append(m) } const s = slotAt(dr.over, y); m.style.top = (s / 60 - dr.over.dataset.lo) * M.HOUR + 'px'; m.textContent = toHM(s) } else $('#droptime')?.remove();
}
/* held near an edge, the board or the page keeps scrolling */
function edge() {
  if (!dr?.on) return; const { px: x, py: y } = dr, b = dr.el.closest('.board'), low = innerWidth <= 1006 ? 110 : 60, was = [b?.scrollLeft, scrollY];
  if (b) { const r = b.getBoundingClientRect(); if (x > Math.min(r.right, innerWidth) - 44) b.scrollLeft += 10; else if (x < Math.max(r.left, 0) + 44) b.scrollLeft -= 10 }
  if (y > innerHeight - low) scrollBy(0, 10); else if (y < 90) scrollBy(0, -10);
  if (was[0] !== b?.scrollLeft || was[1] !== scrollY) track(x, y);
}
document.addEventListener('pointerdown', e => {
  if (e.button) return; const g = e.target.closest('[data-gantt]');
  if (g) { const r = g.getBoundingClientRect(), touch = e.pointerType === 'touch'; dr = { g, el: g, x: e.clientX, id: g.dataset.gantt, w: r.width, size: touch ? r.width > 70 && e.clientX > r.right - 22 : r.width > 16 && e.clientX > r.right - 10, n: 0, touch, hold: touch }; if (touch) dr.t = setTimeout(() => { if (dr?.g === g) { dr.hold = 0; dr.on = 1; g.classList.add('lift') } }, 320); else try { g.setPointerCapture(e.pointerId) } catch { } return }
  const el = e.target.closest('[data-drag]'); if (!el) return; dr = { el, from: el.closest('.month') && document.elementsFromPoint(e.clientX, e.clientY).find(q => q.matches('.day'))?.dataset.drop.slice(5), x: e.clientX, y: e.clientY, touch: e.pointerType === 'touch' }; if (dr.touch) dr.t = setTimeout(() => dr && lift(dr.x, dr.y), 320);
});
document.addEventListener('pointermove', e => {
  if (!dr) return;
  if (dr.g) { if (dr.hold) { if (Math.abs(e.clientX - dr.x) > 9) endDrag(); return } const n = Math.round((e.clientX - dr.x) / ui.zoom); dr.moved ||= Math.abs(e.clientX - dr.x) > 4; if (!dr.moved) return; const t = M.seen(S.tasks[dr.id]), len = diff(t.start || t.due, t.due); dr.n = dr.size ? Math.max(-len, n) : n; if (dr.size) dr.g.style.width = Math.max(8, dr.w + dr.n * ui.zoom) + 'px'; else dr.g.style.transform = `translateX(${dr.n * ui.zoom}px)`; dr.g.dataset.tip = `${fmt(add(t.start || t.due, dr.size ? 0 : dr.n))} to ${fmt(add(t.due, dr.n))}`; showTip(dr.g); return }
  const far = Math.hypot(e.clientX - dr.x, e.clientY - dr.y); if (!dr.on) { if (dr.touch) { if (far > 9) endDrag() } else if (far > 5) lift(e.clientX, e.clientY); return } track(e.clientX, e.clientY);
});
document.addEventListener('touchmove', e => { if (dr?.on) e.preventDefault() }, { passive: false });
document.addEventListener('contextmenu', e => { if (dr?.touch) e.preventDefault() });
document.addEventListener('pointercancel', () => { const g = dr?.g; endDrag(); if (g) render() });
document.addEventListener('pointerup', e => {
  if (!dr) return; const x = dr;
  if (x.g) { endDrag(); if (!x.moved) { if (x.on) hush(); return } hideTip(); hush(); if (!x.n) return render(); const t = M.seen(S.tasks[x.id]), s = t.start || t.due; return slip(x.id, x.size ? s : add(s, x.n), add(t.due, x.n)) }
  const over = x.over, was = x.on, slot = over?.id === 'hours' ? slotAt(over, e.clientY) : 0; endDrag(); if (!was) return; hush(); if (!over) return;
  const [c, id, from] = x.el.dataset.drag.split(':'), [k, v] = over.dataset.drop.split(':');
  if (k === 'date') M.moveTo(c, id, v, x.from || from);
  if (k === 'slot' && c === 'tasks') v ? tx(place(id, v, toHM(slot)), `Placed at ${toHM(slot)}`) : from && M.timeOn(S.tasks[id], from) && tx([['tasks', id, M.placeAt(S.tasks[id], from, '')]], 'Time removed');
  if (k === 'stage') { const p = S.pipeline[id]; if (p && p.stage !== v) v === 'applied' ? tx(...M.applyOps([p])) : tx([[c, id, M.stageOp(p, v)]], `Moved to ${STAGES[p.track].find(s => s[0] === v)[1]}`) }
  if (k === 'status') { const t = S.tasks[id]; if (!t) return; const cs = $$('.card', over).filter(q => q !== x.el), i = cs.findIndex(q => { const r = q.getBoundingClientRect(); return e.clientY < r.top + r.height / 2 }), od = q => S.tasks[q?.dataset.task]?.order || 0, order = !cs.length ? Date.now() : i < 0 ? od(cs.at(-1)) + 1 : i ? (od(cs[i - 1]) + od(cs[i])) / 2 : od(cs[0]) - 1, ops = t.status === v ? [['tasks', id, t]] : M.statusOps(t, v); ops[0][2] = { ...ops[0][2], order }; tx(ops, t.status === v ? '' : v === 'done' ? M.doneMsg(t) : `Moved to ${COLS.find(q => q[0] === v)[1]}`) }
});

/* ---------- lines drawn over the page ---------- */
/* from Your move to its place on the dial */
function drawLead() {
  const s = $('#lead'), m = $('#move'), id = m?.dataset.aim, a = id && $(`.dial [data-task="${CSS.escape(id)}"] .body`); if (!s) return; s.innerHTML = ''; if (!a || innerWidth < 1000) return;
  const h = $('#hero').getBoundingClientRect(), r = m.getBoundingClientRect(), b = a.getBoundingClientRect(), o = $('.dial').getBoundingClientRect(), u = o.width / 600, cx = o.left + 300 * u - h.left, cy = o.top + 300 * u - h.top;
  const x2 = b.left + b.width / 2 - h.left, y2 = b.top + b.height / 2 - h.top, R = Math.max(12, Math.min(20, Math.max(b.width, b.height) / 2 + 7)), lane = cy + (y2 > cy ? 106 : -106) * u;      // the clear lane between the names and the hexagon
  const x1 = r.right - h.left, y1 = Math.min(r.bottom - h.top - 24, Math.max(r.top - h.top + 30, lane)), xa = x1 + 14, xb = xa + Math.abs(lane - y1), xc = Math.max(xb, x2 > cx - 14 * u ? cx - 14 * u : x2 - Math.abs(y2 - lane)), an = Math.atan2(lane - y2, xc - x2);
  s.setAttribute('viewBox', `0 0 ${h.width} ${h.height}`); s.innerHTML = `<path d="M${x1} ${y1}H${xa}L${xb} ${lane}H${xc}L${x2 + R * Math.cos(an)} ${y2 + R * Math.sin(an)}"/><circle cx="${x2}" cy="${y2}" r="${R}"/>`;
}
/* the strings on the board */
function drawWires() {
  const s = $('#wires'), b = $('#wall'); if (!s) return; s.innerHTML = ''; s.setAttribute('width', 0); s.setAttribute('height', 0); const o = b.getBoundingClientRect(), pos = {}, W = b.scrollWidth, H = b.scrollHeight; s.setAttribute('width', W); s.setAttribute('height', H);
  for (const c of $$('.card', b)) { const r = c.getBoundingClientRect(); pos[c.dataset.task] = { x: r.left - o.left + b.scrollLeft, y: r.top - o.top + b.scrollTop, w: r.width, h: r.height } }
  s.innerHTML = Object.keys(pos).map(id => { const p = pos[S.tasks[id]?.after], q = pos[id]; if (!p) return ''; const ay = p.y + p.h / 2, by = q.y + q.h / 2, same = Math.abs(p.x - q.x) < 20, right = q.x > p.x, x1 = same ? p.x : right ? p.x + p.w : p.x, x2 = same ? q.x : right ? q.x : q.x + q.w, k = same ? -(11 + Math.min(14, Math.abs(by - ay) / 30)) : (right ? 1 : -1) * Math.max(24, Math.abs(x2 - x1) * .45), end = same ? k : -k; return `<g data-wire="${S.tasks[id].after} ${id}"><path d="M${x1} ${ay}C${x1 + k} ${ay} ${x2 + end} ${by} ${x2} ${by}"/><circle cx="${x1}" cy="${ay}" r="3.5"/><circle cx="${x2}" cy="${by}" r="3.5"/></g>` }).join('');
}
/* bring the run into view, ready for Enter */
const toRun = () => setTimeout(() => { const b = $('#move .btn.go') || $('#move button'); if (!b) return; b.focus({ preventScroll: true }); const r = $('#move').getBoundingClientRect(); if (r.top < 60 || r.top > innerHeight * .6) scrollBy(0, r.top - 90) }, 30);
const overlay = () => { M.draw(); drawLead(); drawWires() };
/* the lights behind the glass: each stat glows with what it earned in the last seven days. 60 XP is a full light */
const glow = () => { const T = today(), w = M.tally(M.xpEvents().filter(e => e.d > add(T, -7) && e.d <= T)); $$('#room i').forEach((e, i) => e.style.setProperty('--g', Math.min(1, w[STATS[i][0]] / 60).toFixed(2))) };
/* and the light on the dial follows the pointer round its edge */
let turn = 0; if (matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)').matches) addEventListener('pointermove', e => { const g = $('.lens .shine'); if (!g || e.pointerType !== 'mouse') return; const b = g.ownerSVGElement.getBoundingClientRect(), a = Math.atan2(e.clientY - b.top - b.height / 2, e.clientX - b.left - b.width / 2) * 180 / Math.PI + 162; turn += ((a - turn) % 360 + 540) % 360 - 180; g.style.setProperty('--turn', turn.toFixed(1) + 'deg') }, { passive: true });

/* ---------- drawing the page ---------- */
let shown = '', stale = false, wide = innerWidth, press = 0, pr = 0;
/* news waits for a press to finish. Without this the button under a finger is swapped for a new one and the tap is lost */
const calm = () => { press = 0; if (owe) render(); else if (stale) render(true) };
addEventListener('pointerdown', () => { press = 1; clearTimeout(pr); pr = setTimeout(calm, 1500) }, true);
for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => { clearTimeout(pr); pr = setTimeout(calm, 60) }, true);
const oops = `<div class="in"><h1>This screen could not be drawn</h1><p style="margin:10px 0 18px">Your data is safe and the other screens still work. If it happens again, open Settings and go back to a safety copy.</p><div class="acts">${btn('settings', 'Open settings', 'go')}</div></div>`;
function render(remote) {
  if (!st.ready) return; calFresh(); const root = $('#view'), f = document.activeElement, typing = root.contains(f) && /INPUT|TEXTAREA|SELECT/.test(f.tagName) && f.type !== 'checkbox';
  if (half && !boxed) whole(); if (boxed) { clearTimeout(owe); owe = setTimeout(() => press || render(), 120); return }
  if (remote && (press || typing || dr || dlg.open)) { stale = true; return } stale = false; clearTimeout(owe); owe = 0; hideTip();
  const v = view(), same = shown === v, keep = {}, gw = $('#gwrap'), bx = $('.board')?.scrollLeft; if (v !== 'timeline') ui.what = null;
  if (same) $$('input[id],textarea[id],#mKind', root).forEach(e => { if (e.type !== 'checkbox' && e.value !== e.defaultValue && (e === f || !e.dataset.day && !e.dataset.note)) keep[e.id] = e.value }); if (gw) ui.gx = [gw.scrollLeft, gw.scrollTop];
  const fid = root.contains(f) && (f.id ? '#' + CSS.escape(f.id) : f.dataset.act ? `[data-act="${CSS.escape(f.dataset.act)}"]` : ''), sel = typing && /text|search|url|textarea/.test(f.type) ? f.selectionStart : null;
  if (v !== 'today') ui.fill = null; let h; try { h = V[v]() } catch (e) { console.error(e); h = oops } root.innerHTML = h; root.className = 'v-' + v; shown = v;
  if (same) { for (const k in keep) { const e = $('#' + CSS.escape(k)); if (e) e.value = keep[k] } if (fid) { const e = $(fid, root); e?.focus({ preventScroll: true }); if (sel != null) try { e.setSelectionRange(sel, sel) } catch { } } if (bx) $('.board').scrollLeft = bx; if (v === 'today') readQuick() } else { scrollTo(0, 0); if (v === 'board' && innerWidth < 760) $('.board').scrollLeft = $$('.col')[1].offsetLeft - 16 }
  const g = $('#gwrap'); if (g) { if (same && ui.gx) [g.scrollLeft, g.scrollTop] = ui.gx; else g.scrollLeft = Math.max(0, parseFloat($('#gnow').style.left) - 60) }
  $$('#nav a,#tabs a').forEach(a => { a.getAttribute('href') === '#' + v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current') }); const nav = $('#nav'), cur = $('[aria-current]', nav); if (cur && !same) nav.scrollLeft = cur.offsetLeft - nav.offsetLeft - 60;
  overlay(); glow(); dayFresh();
}
hook.render = render;
addEventListener('hashchange', () => { if (dlg.open) dlg.close(); render(); $('#view').focus({ preventScroll: true }) });
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (innerWidth !== wide) { wide = innerWidth; render(true) } overlay() }, 120) });
document.fonts?.ready.then(() => st.ready && overlay());
document.addEventListener('focusout', () => setTimeout(() => stale && render(true), 50));
let dayNow = today(), hour = new Date().getHours(); setInterval(() => { const h = new Date().getHours(), turned = h !== hour; hour = h; if (today() !== dayNow) { if (ui.date === dayNow) ui.date = today(); if (ui.hw === dayNow) ui.hw = today(); dayNow = today(); render(true); setTimeout(dailyCopy, 8000) } else if (turned && view() === 'today' || view() === 'planner' && ui.pmode === 'day') render(true) }, 6e4);

/* ---------- starting up ---------- */
let draft = null;
/* put back what was being typed if a new version of the page loads */
function restoreDraft() { const d = draft; draft = null; if (!d?.v) return; if (d.d) { if (d.d.startsWith('ask:')) askDlg(''); else if (d.d === 'triage') return; else act(d.d) } for (const k in d.v) { const e = $('#' + CSS.escape(k)); if (!e) continue; if (e.type === 'checkbox') e.checked = !!d.v[k]; else e.value = d.v[k]; if (e.dataset.day) e.dispatchEvent(new Event('change', { bubbles: true })) } if (ed) whens() }
function snapshot() { flush(); const v = {}, inD = dlg.open; $$('input[id],textarea[id],select[id]', inD ? dlg : $('#view')).forEach(e => { if (e.type === 'file' || e.dataset.note || e.dataset.ui || e.dataset.act) return; const c = e.type === 'checkbox', now = c ? e.checked : e.value, was = c ? e.defaultChecked : e.tagName === 'SELECT' ? ([...e.options].find(o => o.defaultSelected) || e.options[0])?.value : e.defaultValue; if (now !== was) v[e.id] = now }); return { d: inD ? ui.dlg : '', v } }
const begun = () => { st.ready = true; document.body.classList.remove('loading'); document.body.classList.add('intro'); setTimeout(() => document.body.classList.remove('intro'), 1600); render(); restoreDraft(); L.start() };
function bootLocal(msg) { st.mode = 'local'; try { const j = JSON.parse(localStorage.getItem(LS)); for (const n of NAMES) for (const id in j?.[n] || {}) { const v = M.sound(n, id, j[n][id]); if (v) S[n][id] = v } } catch { } begun(); if (msg) hook.status(msg, 1) }
/* a burst of news from the account is one redraw */
let rd = 0; const redraw = () => { rd ||= setTimeout(() => { rd = 0; st.news = false; render(true) }, 30) };
async function boot() {
  if (!window.claude?.use) return bootLocal();
  const got = new Set(), seen = new Set(), t0 = Date.now(); let live = false, slowly = false, old = 0, kept = false;
  /* Open straight away on the copy this device saved last time, if there is one. Changes made before the account has
     answered in full are kept here and sent then, so an old copy can never overwrite something newer. */
  const step = () => {
    const every = seen.size === NAMES.length;
    if (!live && (got.size === NAMES.length || slowly && got.size && every)) { live = true; clearTimeout(slow); hook.status(''); if (!st.ready) begun(); else if (st.news) redraw(); M.resend(!old && Date.now() - t0 < 6000); setTimeout(dailyCopy, 8000) }
    else if (!st.ready && every && kept && all('tasks').length && all('settings').length) { M.showOut(); begun(); hook.status('Checking for newer data') }
    else if (st.news && st.ready) redraw();
  };
  const slow = setTimeout(() => { slowly = true; if (st.mode === 'cloud') step(); if (!live) hook.status(st.ready ? 'This is your last saved copy. Your account has not answered yet' : 'Still connecting to your saved data', 1) }, 10000);
  try { st.db = await window.claude.use('db') } catch { st.db = null }
  if (!st.db) { clearTimeout(slow); return bootLocal('Your account storage is not available here. Changes stay in this browser') }
  st.mode = 'cloud'; st.hold = true; old = M.loadOut();
  for (const n of NAMES) st.db.collection(n).onSnapshot(s => { seen.add(n); if (M.absorb(n, s)) got.add(n); else if (s.docs.length) kept = true; step() }, () => { clearTimeout(slow); if (!st.ready) return hook.status('Could not load your saved data. Reload the page to try again', 1); st.hold = true; hook.status('Lost touch with your account. Changes are kept on this device. Reload the page to carry on', 1) });
}
const links = Object.entries(VIEWS).map(([k, l]) => `<a href="#${k}">${l}</a>`).join(''); $('#nav').innerHTML = links; if (/Mac/.test(navigator.platform)) $('.tools kbd').textContent = '⌘ K';
const hot = window.claude?.hot; hot?.snapshot?.(snapshot); const begin = d => { draft = d; boot() }; hot?.ready ? hot.ready(begin) : begin(hot?.data);
})();
