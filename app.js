/* Max27 behaviour: forms, actions, the command bar, dragging, drawing the page and starting up. */
'use strict';
(() => {
const M = window.Max, { YEAR, Y1, STATS, statName, HUES, COLS, STAGES, KINDS, NAMES, LS, S, st, ui, ext, hook, L, W, V, VIEWS, MODES, all, cfg, esc, uid, plural, sum, p2, iso, D, today, add, addMonth, diff, monday, fmt, nice, lower, toMin, toHM, isDate, gbp, hrs, one, howLong, to5, how, tx, patch, undo, open, late, up, ic, btn, opts, projOpts, dim, none, linkOk } = M;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], dlg = $('#dlg'), val = id => $('#' + id)?.value.trim() ?? '';
/* #projects/<id> is one project's own page. Names from before the redesign still lead somewhere */
const WAS = { planner: 'plan', board: 'plan', timeline: 'plan', pipeline: 'jobs', stats: 'report' }, at0 = () => location.hash.slice(1).split('/');
const go = v => { location.hash = v }, view = () => { const [h, id = ''] = at0(), v = WAS[h] || h; ui.at = v === 'projects' ? id : ''; return VIEWS[v] ? v : 'today' };
const arrive = () => { const [h] = at0(); if (h === 'board' || h === 'timeline') ui.pmode = h };

/* ---------- what is on screen, and the few choices this device remembers ---------- */
const small = innerWidth < 760;
Object.assign(ui, { date: today(), hw: today(), month: today().slice(0, 7), pmode: small ? 'day' : 'week', zoom: 9, track: 'job', group: 'status', fproj: '', fstat: '', ftag: '', ptag: '', gf: '', gp: '', gv: '', rw: '', steer: '', at: '', lay: '', shut: {}, note: '', nk: '', mi: 0, what: null, timer: null, fill: null, dlg: '' });
const PREFS = ['pmode', 'zoom', 'track', 'group', 'look', 'solid', 'nocal'];
try { const p = JSON.parse(localStorage.getItem(LS + '-ui')) || {}; for (const k of PREFS) if (p[k] !== undefined) ui[k] = p[k]; if (!MODES.some(m => m[0] === ui.pmode)) ui.pmode = small ? 'day' : 'week'; if (ui.look) document.documentElement.dataset.mode = ui.look; ui.timer = JSON.parse(localStorage.getItem(LS + '-timer')) } catch { }
/* a session as saved here. One from the version before had a task and no list, and anything else odd is let go */
const session = x => { if (!x || !(x.end > 0 && x.start > 0)) return null; if (!x.list) x = { ...x, i: 0, list: [{ c: x.task ? 'tasks' : '', id: x.task || '', m: Math.round((x.end - x.start) / 6e4) }] }; return Array.isArray(x.list) && x.list[x.i] ? x : null };
ui.timer = session(ui.timer);
const remember = () => { try { localStorage.setItem(LS + '-ui', JSON.stringify(Object.fromEntries(PREFS.map(k => [k, ui[k]])))) } catch { } };
/* solid tiles: chosen here, asked for by the device, or needed because the browser cannot blur */
const less = matchMedia('(prefers-reduced-transparency:reduce)'), still0 = matchMedia('(prefers-reduced-motion:reduce)'), blurs = ['', '-webkit-'].some(p => CSS.supports(p + 'backdrop-filter', 'blur(1px)')), solid = () => document.documentElement.toggleAttribute('data-solid', !!ui.solid || less.matches || !blurs); solid(); less.addEventListener?.('change', solid);
const setLook = l => { ui.look = l; if (l) document.documentElement.dataset.mode = l; else delete document.documentElement.dataset.mode; remember() };

let tt, sv; const pop = (el, on) => { try { on ? el.showPopover() : el.hidePopover() } catch { } };
/* the message sits inside a window while one is open, because nothing outside an open window can be pressed */
const seat = () => { const el = $('#toast'), w = $('#dlg'), home = w.open ? w : document.body, on = el.matches(':popover-open'); if (el.parentNode !== home) { home.append(el); if (on) pop(el, 1) } };
/* what just happened, with a way back, and sometimes one more thing to do: x = [action, words] */
hook.toast = (m, u, x) => { const el = $('#toast'); clearTimeout(tt); if (boxed) { const later = () => { tt = setTimeout(() => press ? later() : hook.toast(m, u, x), 140) }; return later() } pop(el, 0); el.innerHTML = `<span>${esc(m)}</span>${x ? `<button type="button" data-act="${esc(x[0])}">${esc(x[1])}</button>` : ''}${u ? `<button type="button" data-act="undo">${u === true || u === 1 ? 'Undo' : esc(u)}</button>` : ''}`; seat(); pop(el, 1); tt = setTimeout(() => { el.textContent = ''; pop(el, 0) }, u || x ? 7000 : 4000) };
hook.status = (t, bad) => { const el = $('#save'); clearTimeout(sv); el.textContent = t; el.className = bad ? 'bad' : /^Sav/.test(t) ? 'ok' : ''; if (!bad && !/^Saving/.test(t)) sv = setTimeout(() => { el.textContent = '' }, 1800) };
const toast = (...a) => hook.toast(...a);

/* ---------- focus: one thing, or a run of several that fills the time you have ----------
   ui.timer = { list: [{ c, id, m, b, t, s, n, st }], i, start, end, up, paused: { left, gone }, task }. b is the block of
   the week it came from, n is minutes logged, st how it ended, up means time is up */
const left = () => { const x = ui.timer; return !x ? 0 : x.paused ? x.paused.left : Math.max(0, x.end - Date.now()) }, gone = x => x.paused ? x.paused.gone : Math.max(0, Math.min(Date.now(), x.end) - x.start), inHand = () => ui.timer?.list[ui.timer.i];
M.clock = () => { const s = Math.ceil(left() / 1000), m = Math.floor(s / 60); return `${m}:${p2(s % 60)}` };
/* how full the timer tile is: it fills with the time you put in */
M.level = () => { const x = ui.timer; if (!x) return 0; const g = gone(x), all = g + left() || 1; return +(5 + 95 * g / all).toFixed(2) };
let shared = !!ui.timer; const saveTimer = () => { try { ui.timer ? localStorage.setItem(LS + '-timer', JSON.stringify(ui.timer)) : localStorage.removeItem(LS + '-timer'); shared = true } catch { shared = false } beat() };
let ac = null; const ready = () => { try { ac ||= new AudioContext(); ac.resume() } catch { } };
const ping = () => { if (!ac || cfg().quiet) return; try { [[660, 0], [880, .22]].forEach(([f, t]) => { const o = ac.createOscillator(), g = ac.createGain(), n = ac.currentTime + t; o.frequency.value = f; g.gain.setValueAtTime(.0001, n); g.gain.exponentialRampToValueAtTime(.16, n + .03); g.gain.exponentialRampToValueAtTime(.0001, n + .7); o.connect(g).connect(ac.destination); o.start(n); o.stop(n + .75) }) } catch { } };
/* set the clock for item i and move its task to Doing. Chasing someone leaves a task in Waiting, because it still is */
function aim(i) { const x = ui.timer, it = x.list[i], t = it.c === 'tasks' && S.tasks[it.id], now = Date.now(); delete x.paused; Object.assign(x, { i, start: now, end: now + it.m * 6e4, up: false, task: t ? t.id : '' }); saveTimer(); return t && !['doing', 'done', 'waiting'].includes(t.status) ? [['tasks', t.id, { ...t, status: 'doing' }]] : [] }
const says = it => it.t || (it.id ? M.nameOf(it) : '');
function startRun(list) {
  if (!list.length) return; if (ui.timer && !ui.timer.up) return toast('A session is already running. Stop that one first.'); ready(); ui.fill = null; ui.mi = 0; ui.timer = { list: list.map(({ c, id, m, b, t, s }) => ({ c, id, m, ...(b && { b }), ...(t && { t }), ...(s && { s }) })) }; const ops = aim(0), it = inHand(), n = says(it); if (dlg.open) dlg.close();
  if (ops.length) tx(ops); if (view() !== 'today') go('today'); else if (!ops.length) render(); scrollTo({ top: 0, behavior: 'instant' }); toast(`${up(howLong(it.m))}${n ? ` on ${it.c === 'pipeline' || it.c === 'people' ? lower(n) : M.cutText(n, 60)}` : ''}. Go.`);
}
/* The minutes go to the day and to the thing in hand; done means done. Returns the changes, what to say, and the minutes.
   A block of a longer task ends with the block, and the task stays open with what is left of it */
function wrap(how1) {
  const x = ui.timer, it = inHand(), c = it.c, o = it.id ? S[c]?.[it.id] : null, n = x.up ? 0 : Math.round(gone(x) / 6e4), t0 = new Date(x.start), d = iso(t0), g = M.tagsOf({ c, i: it.id }), s = g.s || it.s || 'career', bl = it.b && W.find(it.b), was = S.days[d] || {}, v = o && n && (c === 'tasks' || c === 'pipeline') ? { ...o, spent: (+o.spent || 0) + n } : o; let dd = was, ops = [], msg = '';
  if (n) { it.n = (it.n || 0) + n; dd = M.logTo(dd, { c, i: it.id || '', m: n, at: toHM(t0.getHours() * 60 + t0.getMinutes()), k: s === 'health' ? 'move' : 'focus', ...g, s, ...(it.t || !o ? { t: it.t || 'Focus' } : {}) }) }
  if (how1 === 'done' && o) {
    const rest = c === 'tasks' && bl ? M.hoursOf(o) * 60 - (+v.spent || 0) : 0;
    if (c === 'habits') { dd = { ...dd, habits: { ...(dd.habits || {}), [o.id]: true } }; msg = `${o.title} ticked` } else if (rest > 15) { if (v !== o) ops = [[c, o.id, v]]; msg = `About ${howLong(to5(rest))} of it left` }
    else if (c === 'tasks' && o.status === 'done') { if (v !== o) ops = [[c, o.id, v]] } else if (['tasks', 'people', 'pipeline'].includes(c)) [ops, msg] = M.doneOps(c, v);
  } else if (how1 === 'closed' && o) { ops = [['pipeline', o.id, M.stageOp(v, 'closed')]]; msg = 'Closed off' } else if (v !== o) ops = [[c, o.id, v]];
  if (dd !== was) ops = [['days', d, dd], ...ops];
  if (bl) { const last = ['done', 'closed'].includes(how1) && !x.list.some((y, i) => i !== x.i && y.b === it.b && !y.st); if (n || last) ops.push(...W.patchOps(it.b, { ...(n && { got: (bl.got || 0) + n }), ...(last && { done: true }) })) }
  it.st = how1; return [ops, msg, n];
}
const still = ({ c, id, st }) => { if (st) return false; if (!id) return true; const o = S[c]?.[id]; return !!o && (c === 'tasks' ? open(o) : c === 'pipeline' ? o.stage === 'saved' || !!o.next : c !== 'habits' || !S.days[today()]?.habits?.[id]) };
/* on to the next thing, or the end of the run */
function onward(how1) {
  const x = ui.timer; if (!x) return; const was = inHand(), [ops, msg, n] = wrap(how1), i = how1 === 'stop' ? -1 : x.list.findIndex((y, k) => k > x.i && still(y)); document.title = 'Max27';
  /* a goal that is counted is asked for its number while it is fresh */
  const g = how1 === 'done' && was.c === 'goals' && S.goals[was.id]; if (g && !g.doneAt && ['count', 'money', 'parts', 'record'].includes(how(g))) setTimeout(() => dlg.open || act('gamt:' + g.id), 450);
  if (i >= 0) { ready(); const l = [...ops, ...aim(i)], m = `${msg ? msg.split('. ').slice(0, 2).join('. ').replace(/\.$/, '') + '. ' : ''}Next: ${M.cutText(says(x.list[i]) || 'Focus', 48)}`; if (l.length) return tx(l, m); render(); return toast(m) }
  const l = x.list, mins = sum(l, y => y.n || 0), done = l.filter(y => y.st === 'done').length; ui.timer = null; saveTimer();
  const end = l.length > 1 ? `Run over. ${done} of ${l.length} done, ${howLong(mins)} logged` : `${n ? `${plural(n, 'minute')} logged. ` : ''}${msg}`.trim(); if (ops.length) return tx(ops, end); render(); toast(end || (mins ? 'Stopped' : 'Stopped. Under a minute, so nothing was logged.'));
}
function timeUp() {
  /* another tab may have got there first: then it has logged this session, and this one only follows */
  if (shared) try { const t = session(JSON.parse(localStorage.getItem(LS + '-timer'))); if (!t || t.up || t.paused || t.start !== ui.timer.start) { ui.timer = t; return render(true) } } catch { }
  const x = ui.timer, [ops, , n] = wrap(''), on = says(x.list[x.i]); x.up = true; saveTimer(); ping(); L.desktop.rung(`Time is up. ${plural(n, 'minute')} logged${on ? ' on ' + M.cutText(on, 80) : ''}.`); ops.length ? tx(ops, `Time is up. ${plural(n, 'minute')} logged`) : render();
}
function beat() {
  const m = $('#mini'), x = ui.timer; if (x?.up && Date.now() - x.end > 144e5) { ui.timer = null; saveTimer(); document.title = 'Max27'; render(true) }
  if (!ui.timer) { if (!m.hidden) m.hidden = true; return } const c = x.up ? 'Time is up' : M.clock();
  if (!x.up) { for (const k of $$('#move.on .clock')) if (k.textContent !== c) k.textContent = c; const q = $('#move.on .liq'); if (q) q.style.height = M.level() + '%' }
  m.hidden = false; if (m.textContent !== c) { m.textContent = c; m.setAttribute('aria-label', x.up ? 'Time is up, go to your focus session' : `${c} left, go to your focus session`) } m.classList.toggle('paused', !!x.paused); document.title = (x.paused ? 'Paused ' : '') + c + ' Max27'; if (!x.up && !x.paused && !left() && st.ready) timeUp();
}
setInterval(beat, 500);
/* the same session in two tabs is one session: whichever tab acts, the other follows */
addEventListener('storage', e => { if (e.key !== LS + '-timer') return; try { ui.timer = session(JSON.parse(e.newValue)) } catch { ui.timer = null } if (!ui.timer) document.title = 'Max27'; beat(); render(true) });

/* ---------- forms ----------
   [field, label, type or options, when]. when says whether the field applies, given the form so far. '-' starts the part
   folded under More. */
const timed = o => S.records[(o.source || '').slice(7)]?.unit === 'time' && o.source.startsWith('record:'), PILL = [['', 'None'], ...STATS];
const goalOpts = () => [['', 'None'], ...STATS.flatMap(([k, n]) => all('goals').filter(g => g.stat === k).sort(M.byOrder).map(g => [g.id, `${n}: ${g.title}`]))];
const FORMS = {
  tasks: ['task', t => [['title', 'Task', 'text'], ['project', 'Project', projOpts('None')], ['status', 'Stage', COLS], ['start', 'Starts', 'date'], ['due', 'Due', 'date'], ['time', 'Time', 'time'], ['size', 'Size', [['S', 'Small, half an hour'], ['M', 'Medium, two hours'], ['L', 'Large, a day']]], ['stat', 'Pillar', PILL], ['tags', 'Tags, with commas between', 'tags'], ['top', 'Top priority', 'check'], '-', ['goal', 'Step towards the goal', goalOpts()], ['after', 'Waits on', [['', 'Nothing'], ...all('tasks').filter(x => x.id !== t.id && x.status !== 'done').sort((a, b) => a.title < b.title ? -1 : 1).map(x => [x.id, x.title])]], ['repeat', 'Repeats', [['', 'Never'], ['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly']]], ['mins', 'One sitting, minutes', 'number'], ['hours', 'Hours in total', 'number'], ['steps', 'Steps, one per line. Start a line with x when it is done', 'area'], ['notes', 'Notes', 'area']], 'More: goal, waits on, repeats, hours, steps, notes'],
  projects: ['project', () => [['title', 'Project', 'text'], ['stat', 'Pillar', STATS], ['status', 'State', [['on', 'Running'], ['paused', 'Paused'], ['done', 'Finished']]], ['hours', 'Hours a week you want to give it', 'number'], ['color', 'Colour', 'hue'], ['notes', 'What does finished look like?', 'area']]],
  goals: ['goal', o => [['title', 'Goal', 'text'], ['stat', 'Pillar', STATS], ['deadline', 'By', 'date'], ['source', 'How is it tracked?', [['manual', 'I tick it off or add to it'], ['parts', 'Several pots of money'], ['hours', 'Hours I give it'], ['steps', 'Steps, from my Health page'], ['tasks', 'Its tasks getting done'], ['applied', 'Applications sent'], ['saved', 'Money put into savings'], ['revenue', 'Side income'], ['debtfree', 'Months ended with no debt'], ['records', 'Records broken'], ['free', 'Days without it, for something I give up'], ...(o.source === 'focus' ? [['focus', 'Focus hours']] : []), ...all('habits').map(h => ['habit:' + h.id, 'Habit: ' + h.title]), ...all('records').map(r => ['record:' + r.id, 'Best result: ' + r.title])]],
    ['target', 'How many? 1 for something you tick off', 'number', v => !['tasks', 'parts', 'free'].includes(v.source) && !timed(v)], ['targetD', 'How many days? Leave empty to count to the end date', 'number', v => v.source === 'free'], ['targetT', 'Target time, like 25:00', 'text', timed], ['per', 'What counts?', [['', 'Everything added up'], ['month', 'The best month'], ['week', 'The best week']], v => ['manual', 'saved', 'revenue'].includes(v.source) && +v.target > 1], ['unit', 'Of what? Books, km, £', 'text', v => !['tasks', 'parts', 'steps', 'hours', 'free'].includes(v.source) && !v.source.startsWith('record:') && +v.target !== 1], ['current', 'Where it is now', 'number', v => v.source === 'manual' && +v.target > 1 && !v.per], ['partsText', 'One pot per line: its name, then how much. LISA 4000', 'area', v => v.source === 'parts'], '-', ['project', 'Part of the project', projOpts('None')], ['from', 'Counting from', 'date'], ['why', 'Why it matters', 'area']], 'More: project, start date, why it matters'],
  habits: ['habit', () => [['title', 'Habit', 'text'], ['stat', 'Pillar', STATS], ['goal', 'For the goal', goalOpts()], ['perWeek', 'Times a week', 'number'], ['mins', 'Minutes each time. Leave empty if it needs no slot', 'number'], ['when', 'Best time', [['', 'Any time'], ['morning', 'Morning'], ['afternoon', 'Afternoon'], ['evening', 'Evening']]], ['from', 'Run it from', 'date'], ['until', 'Until. Leave empty to keep going', 'date'], ['project', 'Part of the project', projOpts('None')]]],
  pipeline: ['entry', p => p.track === 'job' ? [['org', 'Employer', 'text'], ['title', 'Role', 'text'], ['stage', 'Stage', STAGES.job], ['closes', 'Closes', 'date'], ['appliedOn', 'Applied on', 'date'], ['value', 'Salary, £', 'number'], ['nextAction', 'Next step', 'text'], ['next', 'When', 'date'], ['link', 'Link to the advert', 'url'], ['notes', 'Notes', 'area']] : [['org', 'Person or company', 'text'], ['title', 'What they need', 'text'], ['stage', 'Stage', STAGES.client], ['value', 'Worth, £', 'number'], ['nextAction', 'Next step', 'text'], ['next', 'When', 'date'], ['link', 'Link', 'url'], ['notes', 'Notes', 'area']]],
  money: ['entry', () => [['label', 'What for', 'text'], ['kind', 'Type', Object.entries(KINDS)], ['amount', 'Amount, £', 'number'], ['cat', 'Category', 'text'], ['date', 'Date', 'date']]],
  bills: ['regular payment', () => [['title', 'What is it?', 'text'], ['kind', 'Type', Object.entries(KINDS)], ['amount', 'Amount, £', 'number'], ['every', 'How often', [['monthly', 'Every month'], ['weekly', 'Every week'], ['yearly', 'Every year']]], ['next', 'Next due', 'date'], ['cat', 'Category', 'text']]],
  accounts: ['balance', () => [['title', 'Account or debt', 'text'], ['kind', 'Which is it?', [['own', 'Money I have'], ['owe', 'Money I owe']]], ['amount', 'Balance today, £', 'number']]],
  people: ['person', () => [['title', 'Name', 'text'], ['kind', 'Who are they to you?', 'text'], ['every', 'Be in touch', M.EVERY], ['last', 'Last spoke', 'date'], ['notes', 'What to ask or remember', 'area']]],
  records: ['record', () => [['title', 'Record', 'text'], ['unit', 'Measured in', [['time', 'Time, as 24:30'], ['km', 'Kilometres'], ['kg', 'Kilograms'], ['reps', 'Reps'], ['min', 'Minutes'], ['', 'Just a number']]], ['better', 'Better is', [['high', 'Higher'], ['low', 'Lower']]], ['stat', 'Pillar', STATS], ['logText', 'Results, one per line: date, then result', 'area']]]
};
/* a new project takes the first colour no other project is wearing */
const freshHue = () => { const l = all('projects').map(M.hueOf); return HUES.map(h => h[0]).find(h => !l.includes(h)) || '' };
const NEW = { tasks: () => { const p = S.projects[ui.at] || view() === 'plan' && S.projects[ui.fproj]; return { status: 'todo', stat: p?.stat || view() === 'plan' && ui.fstat || '', size: 'M', project: p?.id || '', order: Date.now() } }, projects: () => ({ stat: 'career', status: 'on', color: freshHue(), order: Date.now() }), goals: () => ({ stat: ui.gp || 'career', source: 'manual', target: 1, current: 0, from: today() > Y1 ? today() : Y1, deadline: `${YEAR}-12-31`, order: Date.now() }), habits: () => ({ stat: 'health', perWeek: 3, mins: 30, order: Date.now() }), pipeline: () => ({ track: ui.track, stage: '' }), money: () => ({ kind: 'expense', date: today() }), bills: () => ({ kind: 'expense', every: 'monthly', next: today() }), accounts: () => ({ kind: 'own' }), people: () => ({ every: '30' }), records: () => ({ unit: 'time', better: 'low', stat: 'health' }) };
let ed = null, gonner = 0;
function show(html, key = '', cls = '') { clearTimeout(gonner); ed = null; ui.dlg = key; dlg.className = cls; const el = $('#toast'), on = el.matches(':popover-open'); if (el.parentNode === dlg) document.body.append(el); dlg.innerHTML = html; if (!dlg.open) dlg.showModal(); if (on) { pop(el, 1); seat() } dlg.scrollTop = 0; ($('[autofocus]', dlg) || $('h2', dlg))?.focus?.({ preventScroll: true }) }
const field = ([k, l, t], o, first) => { const at = `id="e_${k}"`, w = ` data-f="${k}"`;
  if (t === 'check') return `<label class="f check"${w}><input type="checkbox" ${at} ${o[k] ? 'checked' : ''}><span>${l}</span></label>`;
  if (t === 'hue') return `<fieldset class="f full hues"${w}><legend>${l}</legend>${HUES.map(([h, n]) => `<label class="h-${h}" title="${n}"><input type="radio" name="e_${k}" value="${h}" ${M.hueOf(o) === h ? 'checked' : ''}><i></i><span class="sr">${n}</span></label>`).join('')}</fieldset>`;
  return `<label class="f ${t === 'area' || first ? 'full' : ''}"${w}>${l}${Array.isArray(t) ? `<select ${at}>${opts(t, o[k])}</select>` : t === 'area' ? `<textarea ${at} rows="${Math.max(3, Math.min(9, String(o[k] ?? '').split('\n').length + 1))}">${esc(o[k])}</textarea>` : `<input ${at} type="${t === 'tags' ? 'text' : t}" ${t === 'number' ? `step="any" min="0" inputmode="decimal"${(k === 'mins' || k === 'hours') && 'size' in o ? ' placeholder="Guessed"' : ''}` : ''} value="${esc(t === 'tags' ? (o[k] || []).join(', ') : o[k])}" ${first ? 'autofocus autocomplete="off"' : ''}>`}</label>` };
function edit(c, id, seed) {
  if (c === 'notes') { ui.note = id; ui.nk = ''; if (dlg.open) dlg.close(); view() === 'notes' ? render() : go('notes'); return }
  const o = id ? { ...S[c][id] } : { ...NEW[c](), ...seed }; if (id && !S[c][id] || !FORMS[c]) return; if (c === 'pipeline' && !o.stage) o.stage = STAGES[o.track][0][0]; if (typeof o.tags === 'string') o.tags = M.texts(o.tags);
  if (c === 'goals') { if (o.source === 'free') o.targetD = o.target; if (timed(o)) o.targetT = M.recVal({ unit: 'time' }, o.target); if (o.parts?.length) Object.assign(o, { source: 'parts', partsText: o.parts.map(p => `${p.title} ${p.target}`).join('\n') }) } if (c === 'records') o.logText = (o.log || []).map(x => `${x.d} ${o.unit === 'time' ? M.recVal(o, x.v) : x.v}`).join('\n');
  const [n, F, fold] = FORMS[c], fs = F(o), cut = fs.indexOf('-'), main = cut < 0 ? fs : fs.slice(0, cut), more = cut < 0 ? [] : fs.slice(cut + 1), what = c === 'pipeline' ? o.track === 'job' ? 'job' : 'lead' : n, t = c === 'tasks' && id && o.status !== 'done';
  const extra = [(t || c === 'habits' && id) && !ui.timer && btn(`begin:${c}:${id}`, ic('play', 16) + `Start ${howLong(M.sitting({ c, id })).replace('minutes', 'min')}`, 'small'), (t || c === 'habits' && id && +o.mins > 0) && btn(`putin:${c}:${id}`, 'Put it in my plan', 'small'), ['tasks', 'habits', 'projects'].includes(c) && id && btn(`newlog:c=${c}&i=${id}`, 'Log time', 'small'), t && L.cal === 'on' && (o.gcal ? '<span class="soft small">On your Google Calendar</span>' : btn('remind:' + id, 'Remind me', 'small')), id && linkOk(o.link) && `<a class="btn small" href="${esc(o.link)}" target="_blank" rel="noopener">Open the link</a>`, c === 'pipeline' && id && L.claude && btn('prep:' + id, o.track === 'job' ? 'Prepare with Claude' : 'Draft a message with Claude', 'small'), c === 'people' && id && btn('talked:' + id, 'Talked today', 'small')].filter(Boolean);
  show(`<form data-form="edit" novalidate><h2>${id ? up(what) : 'New ' + what}</h2>${o.spent ? `<p class="soft small">${hrs(o.spent / 60)} given so far</p>` : ''}<div class="fg">${main.map((f, i) => field(f, o, !i)).join('')}</div>${c === 'tasks' && o.status !== 'done' ? `<div class="acts soon" role="group" aria-label="${id ? 'Move it to' : 'Due'}"><span class="soft">${id ? 'Move it to' : 'Due'}</span>${soonDays().map(([d, l]) => btn('when:' + d, l, 'small')).join('')}</div>` : ''}${more.length ? `<details class="fold" ${more.some(f => o[f[0]] && !(c === 'goals' && f[0] === 'from')) ? 'open' : ''}><summary>${fold}</summary><div class="fg">${more.map(f => field(f, o)).join('')}</div></details>` : ''}${extra.length ? `<div class="acts extra">${extra.join('')}</div>` : ''}<p id="err" role="alert"></p><div class="ft"><span>${id ? btn(`del:${c}:${id}`, 'Delete', 'bad') : ''}</span><span class="acts">${btn('close', 'Cancel')}<button class="btn go">Save</button></span></div></form>`, id ? `edit:${c}:${id}` : `new:${c}:${new URLSearchParams(Object.entries(seed || {}).filter(([, v]) => typeof v === 'string'))}`);
  ed = { c, id, base: o }; whens();
}
/* the dates people reach for */
const soonDays = () => { const T = today(), w = (D(T).getDay() + 6) % 7, l = [[T, 'Today'], [add(T, 1), 'Tomorrow'], [add(T, w < 5 ? 5 - w : 12 - w), 'Saturday'], [add(T, 7 - w), 'Monday']]; return l.filter(([d], i) => l.findIndex(x => x[0] === d) === i) };
const whens = () => { if (!ed) return; const v = readForm(); for (const f of FORMS[ed.c][1](ed.base)) if (f[3]) { const el = $(`[data-f="${f[0]}"]`, dlg); if (el) el.hidden = !f[3](v) } };
function readForm() { const o = { ...ed.base }; for (const f of FORMS[ed.c][1](ed.base)) { if (f === '-') continue; const [k, , t] = f; if (t === 'hue') { o[k] = $(`input[name="e_${k}"]:checked`, dlg)?.value || ''; continue } const el = $('#e_' + k); if (el) o[k] = t === 'check' ? el.checked : t === 'number' ? (el.value === '' ? '' : +el.value) : t === 'tags' ? M.texts(el.value) : el.value.trim() } return o }
/* a year typed wrong would sit in the plan for decades. Only a goal may be more than five years off */
const oddYear = (d, c) => !/^20\d\d-/.test(d) || c !== 'goals' && Math.abs(diff(today(), d)) > 1830;
function saveEdit(push) {
  const { c, id, base } = ed, o = readForm(), err = m => { $('#err').textContent = m }, nid = id || uid(); let ops = [[c, nid, o]], msg = 'Saved';
  if (!(o.title || o.org || o.label)) return err('Give it a name first.');
  for (const f of FORMS[c][1](base)) { const [k, l, t] = f; if (t === 'date' && o[k] && o[k] !== base[k] && oddYear(o[k], c)) return err(`Check the year in “${l.split('.')[0]}”. It says ${+o[k].split('-')[0]}.`) }
  if (c === 'tasks') {
    if (!o.stat) o.stat = S.projects[o.project]?.stat || S.goals[o.goal]?.stat || M.guess(o.title); if (o.start && !o.due) o.due = o.start; if (o.start && o.start > o.due) return err('The start date is after the due date.'); if (o.repeat && !o.due) return err('A repeating task needs a due date.'); if (o.time && !o.due) o.due = today();
    for (let x = S.tasks[o.after], n = 0; x && n < 300; x = S.tasks[x.after], n++) if (x.id === id) return err('Those two tasks would be waiting on each other.');
    if (o.due !== base.due && o.due) Object.assign(o, push === 1 && base.due ? M.rhythm(base) : { day: D(o.due).getDate(), wd: D(o.due).getDay() }); if (o.due !== base.due || o.start !== base.start) o.slots = M.slotsFor(base, o.start, o.due); const to = o.status, moved = id && o.due && base.due && o.due !== base.due;
    if (moved) { ops = M.shiftOps({ ...o, id: nid }, o.start, o.due); if (ops.length > 1) msg = `Saved. ${plural(ops.length - 1, 'later task')} moved too` }
    const so = M.statusOps({ ...ops[0][2], status: base.status, doneAt: base.doneAt }, to); ops = [[c, nid, so[0][2]], ...ops.slice(1), ...so.slice(1)]; if (to === 'done' && base.status !== 'done') msg = M.doneMsg({ ...o, id: nid }); if (push === 1) msg = `Moved to ${lower(nice(o.due))}${ops.length > 1 ? `. ${plural(ops.length - 1, 'later task')} moved too` : ''}`;
  }
  if (c === 'money') { if (!(o.amount > 0 && o.date)) return err('Add an amount above zero and a date.'); ops.push(...M.potOps(id ? base : null, o)); const pot = M.potName(o); if (pot) msg = `Saved. ${gbp(o.amount)} into ${pot}` }
  if (c === 'bills') { if (!(o.amount > 0 && o.next)) return err('Add an amount above zero and the next date.'); if (o.next !== base.next || !o.day) o.day = D(o.next).getDate() }
  if (c === 'accounts') { if (o.amount === '') return err('Add the balance, even if it is zero.'); o.updated = today(); o.hist = { ...(o.hist || {}), [today().slice(0, 7)]: o.amount } }
  if (c === 'goals') {
    if (timed(o)) { o.target = M.recParse({ unit: 'time' }, o.targetT || ''); if (!(o.target > 0)) return err('Write the target time like 25:00.') } delete o.targetT;
    if (o.source === 'parts') { const l = []; for (const x of (o.partsText || '').split('\n').filter(x => x.trim())) { const m = x.trim().match(/^(.*?)[\s:,]+£?([\d,]+(?:\.\d+)?)$/); if (!m || !m[1]) return err(`Could not read “${x.trim()}”. Write a name, then an amount: LISA 4000.`); const old = (base.parts || []).find(p => p.title.toLowerCase() === m[1].toLowerCase()); l.push({ id: old?.id || uid(), title: m[1], target: +m[2].replace(/,/g, ''), now: old?.now || 0 }) } if (!l.length) return err('Add at least one pot, such as LISA 4000.'); Object.assign(o, { parts: l, source: 'manual', unit: '£', target: sum(l, p => p.target) }); o.doneAt = l.every(p => p.now >= p.target) ? o.doneAt || today() : '' } else delete o.parts; delete o.partsText;
    if (o.source === 'free') Object.assign(o, { unit: 'days', target: o.targetD > 1 ? Math.round(o.targetD) : Math.max(1, diff(o.from || today(), o.deadline || `${YEAR}-12-31`) + 1) }); delete o.targetD;
    if (!(o.target > 0) && o.source !== 'tasks') return err('How many has to be above zero.');
    if (M.perOf(o)) ops = [[c, nid, M.spanSet(o)]]; else if (['count', 'money'].includes(how(o))) { const was = id && ['count', 'money'].includes(how(base)) ? +base.current || 0 : 0, now = Math.max(0, +o.current || 0); ops = [[c, nid, M.goalAdd({ ...o, current: was }, now - was)]] } else if (how(o) === 'tick' && !o.doneAt) ops = [[c, nid, { ...o, current: 0 }]];
  }
  if (c === 'habits') { if (o.from && o.until && o.until < o.from) return err('It ends before it starts.'); Object.assign(o, { perWeek: Math.min(7, Math.max(1, Math.round(o.perWeek || 7))), mins: Math.round(+o.mins || 0) || '' }) }
  if (c === 'records') { const log = []; for (const l of o.logText.split('\n').filter(x => x.trim())) { const m = l.trim().match(/^(\d{4}-\d\d-\d\d)[\s,]+(.+)$/), v = m && M.recParse(o, m[2]); if (!m || !isDate(m[1]) || !(v > 0)) return err(`Could not read “${l.trim()}”. Write it like ${today()} ${o.unit === 'time' ? '24:30' : '10'}.`); log.push({ d: m[1], v }) } o.log = log; delete o.logText }
  if (c === 'pipeline') { if (o.link && !linkOk(o.link)) { if (/^http:/.test(o.link)) o.link = o.link.replace('http:', 'https:'); else if (/^[\w-]+(\.[\w-]+)+/.test(o.link)) o.link = 'https://' + o.link; else return err('The link should start with https://') } const s = o.stage; ops = [[c, nid, { ...M.stageOp({ ...o, stage: base.stage }, s), ...(o.appliedOn && { appliedOn: o.appliedOn }), ...(!id && { movedOn: today() }) }]] }
  dlg.close(); tx(ops, id ? msg : c === 'projects' ? 'Project added. Give it a first task' : msg); if (!id && c === 'projects') go('projects/' + nid); if (c === 'pipeline' && o.stage !== base.stage) offered(nid, o.stage);
}
/* an offer is not the job yet: saying yes to it is what finishes the goal */
const jobGoal = M.jobGoal = () => all('goals').find(g => g.unit === 'offer' && !g.doneAt), offered = (id, to) => { const p = S.pipeline[id]; if (to === 'offer' && p?.track === 'job') toast(`An offer from ${p.org}. Well done.`, 1, jobGoal() ? ['accept:' + id, 'I said yes'] : null) };
/* what pointed at the deleted thing lets go of it, and is kept */
function del(c, id) {
  const ops = [[c, id, null]], loose = (n, f) => { for (const o of all(n)) if (o[f] === id) ops.push([n, o.id, { ...o, [f]: '' }]) }, src = c === 'records' ? 'record:' + id : c === 'habits' ? 'habit:' + id : '', used = src && all('goals').find(g => g.source === src); if (used) return toast(`“${M.cutText(used.title, 50)}” is counted from this. Change how that goal is tracked first.`);
  if (c === 'projects') { loose('tasks', 'project'); loose('goals', 'project'); loose('habits', 'project'); loose('notes', 'project') } if (c === 'goals') { loose('tasks', 'goal'); loose('habits', 'goal') } if (c === 'tasks') loose('tasks', 'after'); if (c === 'money') ops.push(...M.potOps(S.money[id], null));
  if (dlg.open) dlg.close(); if (c === 'projects' && ui.at === id) go('projects'); tx(ops, c === 'projects' && ops.length > 1 ? 'Project deleted. Its tasks, goals and notes are kept' : 'Deleted');
}

/* ---------- command bar: jump, add, find, ask ---------- */
const ACTIONS = () => [['new:tasks', 'New task'], ['catch', 'Add or log several things'], ['newlog:', 'Log time'], ['arrange:' + monday(today()), 'Arrange my week'], ['arrday:' + today(), 'Plan my day'], ['goday:' + today(), 'Open today by the hour'], ['logday:' + today(), 'Close the day'], ['logday:' + add(today(), -1), 'Fill in yesterday'], ...(ui.timer ? [['stop', 'Stop the focus session']] : [['fill:60', 'I have an hour'], ['start:25:', 'Focus for 25 minutes'], M.savedRoles().length && ['sprint', 'Start an application run']]), ['new:projects', 'New project'], ['new:goals', 'New goal'], ['goalsin', 'Write out several goals'], ['new:habits', 'New habit'], ['newnote', 'New note'], ['new:pipeline:track=job', 'Add a job'], ['new:money', 'Log money'], ['new:people', 'Add someone'], ['report', 'Weekly report from Claude'], ['aims', 'Hours a week for each pillar'], ['gv:habits', 'Habits'], ['openyear', `What ${YEAR} is for`], ['checkin:weekly', 'Weekly check-in'], ['checkin:monthly', 'Monthly check-in'], ['allweak', 'Loose ends'], ['whatgo', 'What if it slips?'], L.cal === 'off' && ['calon', 'Show my Google Calendar'], L.garmin.st === 'on' && ['gread', 'Read my Garmin now'], ['garmin', 'My Garmin'], L.claude && ['ask:', 'Ask Claude'], ['look:night', 'Look: night'], ['look:day', 'Look: day'], ['look:', 'Look: match my device'], ['undo', 'Undo the last change'], ['keys', 'Shortcuts and what you can type'], ['settings', 'Settings and backup']].filter(Boolean);
const LABEL = { tasks: 'Task', projects: 'Project', goals: 'Goal', habits: 'Habit', pipeline: 'Job', people: 'Person', notes: 'Note', records: 'Record', bills: 'Regular payment', accounts: 'Balance', money: 'Money' }, opens = (c, id) => c === 'goals' ? 'goal:' + id : c === 'projects' ? 'openproj:' + id : `edit:${c}:${id}`;
let res = [], ri = 0;
function command(text = '') { show(`<div class="cmdin">${ic('find')}<input id="q" type="text" role="combobox" aria-expanded="true" aria-controls="hits" aria-autocomplete="list" autocomplete="off" spellcheck="false" autofocus aria-label="Search, add a task, log something or ask Claude" placeholder="${L.claude ? 'Search, add, log, or ask Claude' : 'Search, add or log'}" value="${esc(text)}">${L.mic ? `<button type="button" class="rnd" data-act="mic:q" data-mic aria-pressed="false" aria-label="Speak">${ic('mic')}<span class="sr">Speak</span></button>` : ''}${btn('close', 'Close', 'small quiet')}</div><ul id="hits" role="listbox" aria-label="Results"></ul>`, '', 'cmd'); hits(text) }
function parsed(o) { return [o.due && `${nice(o.due)}${o.time ? ' ' + o.time : ''}`, o.repeat, o.mins && M.mins(o.mins), S.projects[o.project]?.title, statName[o.stat], (o.tags || []).map(t => '#' + t).join(' '), o.top && 'top priority'].filter(Boolean).join(', ') }
function hits(q) {
  q = q.trim(); const k = q.toLowerCase(), jump = [...Object.entries(VIEWS).map(([v, l]) => ['go:' + v, l, 'Go to']), ...ACTIONS().map(([a, l]) => [a, l, ''])], jm = q ? jump.filter(j => j[1].toLowerCase().includes(k)) : [...jump.slice(10), ...jump.slice(0, 10)], found = [];
  if (q.length > 1) for (const c in LABEL) for (const o of all(c)) if (found.length < 40 && [o.title, o.org, o.label, o.body, o.notes, o.cat, o.kind, ...(o.tags || [])].join(' ').toLowerCase().includes(k)) found.push([opens(c, o.id), [o.org, o.title, o.label].filter(Boolean).join(', ') || 'Untitled', LABEL[c] + (c === 'tasks' && o.due ? ', ' + lower(nice(o.due)) : '')]);
  const r0 = q ? readLine(q) : null, o = r0 && !r0.log ? r0.o : null, addr = o?.title ? [['cmdadd', `Add “${o.title}”`, parsed(o)]] : [], ask = q && L.claude ? [['cmdask', 'Ask Claude', q]] : [], quest = /\?$|^(what|how|why|should|when|which|can|plan|help|draft|write)\b/i.test(q), first = q.length > 1 && jm.some(j => j[1].toLowerCase().startsWith(k)), named = !o || !(o.due || o.mins || o.project || o.repeat || o.top) ? found.filter(f => f[1].toLowerCase().includes(k)).slice(0, 6) : [];
  const did = q ? M.capture(q) : null, tm = q.match(/^(\d{1,3}(?:\.\d+)?)\s*(m|mins?|minutes?|h|hrs?|hours?)$/i), n = tm && Math.round(tm[1] * (/^h/i.test(tm[2]) ? 60 : 1));
  res = q ? [...(did ? [['cmdlog', `Log: ${did.say}`, '']] : []), ...(n >= 10 && n <= 480 ? [['fill:' + n, `Fill ${howLong(n)}`, 'The best work that fits']] : []), ...(quest ? ask : []), ...(first ? jm.slice(0, 5) : []), ...named, ...addr, ...found.filter(f => !named.includes(f)).slice(0, 9), ...(first ? [] : jm.slice(0, 5)), ...(quest ? [] : ask)] : jm; ri = 0; paint();
}
const paint = () => { const h = $('#hits'); if (!h) return; h.innerHTML = res.map(([a, l, s], i) => `<li id="hit${i}" role="option" aria-selected="${i === ri}" data-act="${esc(a)}"><b>${esc(l)}</b>${s ? `<small>${esc(s)}</small>` : ''}</li>`).join('') || '<li class="soft">No matches.</li>'; $('#q')?.setAttribute('aria-activedescendant', 'hit' + ri) };
const move = n => { ri = (ri + n + res.length) % res.length; $$('#hits [role=option]').forEach((l, i) => l.setAttribute('aria-selected', i === ri)); $('#hit' + ri)?.scrollIntoView({ block: 'nearest' }); $('#q').setAttribute('aria-activedescendant', 'hit' + ri) };

/* ---------- one line: something you did, or something to do. A box inside a project or goal only ever adds tasks to it ---------- */
const readLine = (q, base = '') => {
  q = q.trim(); if (!q) return null; const c = !base && M.capture(q); if (c) return { log: 1, ops: c.ops, say: up(c.say) }; const b = Object.fromEntries(new URLSearchParams(base)); if (b.tags) b.tags = [b.tags]; const o = M.parseQuick(q, { ...NEW.tasks(), project: '', stat: '', ...b }); if (!o.title) return null; if (!o.stat) o.stat = M.guess(o.title);
  return { ops: [['tasks', uid(), o]], o, say: `Added${o.due ? ' for ' + lower(nice(o.due)) : S.projects[o.project] && !base ? ' to ' + S.projects[o.project].title : ''}${o.time ? ' at ' + o.time : ''}` };
};
const lineSays = r => r.log ? `<b>Log</b> ${esc(r.say)}` : `<b>Task</b> ${esc([r.o.title, parsed(r.o)].filter(Boolean).join('. '))}`;
function catchAll() { show(`<form data-form="catch"><h2>Add or log</h2><label class="f">${matchMedia('(hover: hover)').matches ? 'Write it as you would say it. Enter files it and starts the next one' : 'Write it as you would say it, one per line'}<textarea id="cap" rows="3" autofocus placeholder="Email Sam fri 2pm&#10;Ran 5k 24:30, slept 7.5&#10;Worked 90m on ${esc(aProject())}"></textarea></label><ul id="capp" class="reads" role="status"></ul><div class="ft"><span>${M.speak('cap')}</span><span class="acts">${btn('close', 'Close')}<button class="btn go">Add</button></span></div><div class="kinds" role="group" aria-label="Or fill in a form">${[['new:tasks', 'Task', 'career'], ['newlog:', 'Time', 'health'], ['new:habits', 'Habit', 'social'], ['new:goals', 'Goal', 'learning'], ['new:projects', 'Project', 'travel'], ['newnote', 'Note', 'fulfilment'], ['new:pipeline:track=job', 'Job', 'career'], ['new:money', 'Money', 'wealth'], ['new:people', 'Person', 'social']].map(([a, l, s]) => `<button type="button" class="s-${s}" data-act="${a}">${l}</button>`).join('')}</div></form>`, 'catch') }
const readCap = () => { const l = $('#cap').value.split('\n').map(x => readLine(x)).filter(Boolean); $('#capp').innerHTML = l.slice(0, 8).map(r => `<li>${lineSays(r)}</li>`).join('') + (l.length > 8 ? `<li>and ${l.length - 8} more</li>` : '') };
const readQuick = () => { const b = $('#quickp'); if (!b) return; const r = readLine(val('quick')); b.innerHTML = r && (r.log || parsed(r.o) !== (statName[r.o.stat] || '')) ? lineSays(r) : '' };
/* the examples use one of your own projects */
const aProject = () => (M.projs().find(p => p.status === 'on') || M.projs()[0])?.title || 'my project';
const EXAMPLES = () => [['Email Sam fri 2pm 45m', 'a task with a day, a time and a length'], [`Post the reel by 14 jan ${M.atProject()} #marketing !`, 'a task for a project, with a tag, and top priority'], [`worked 90m on ${aProject()}`, 'time on that project. Works for goals, habits and tasks too'], ['applied to Barclays', 'moves that role to Applied and counts it'], ['ran 5k 24:30', 'distance, minutes, the habit and your record'], ['slept 7.5, 9,000 steps, energy 4', 'three things at once'], ['swam in the sea, sold 2 things on vinted', 'adds to the goals that count them'], ['spent 12 on lunch', 'or saved 50, or £45 from tutoring'], ['talked to Sam yesterday', 'for anyone on your People page'], ['finished the case study', 'ticks the task off'], ['win: ..., note: ..., idea: ...', 'files it in the right place']];
const KEYS = { n: ['catch', 'Add or log something'], f: ['fillkey', 'How long have you got?'], a: ['arrange:', 'Arrange my week'], c: ['logday', 'Close the day'], t: ['go:today', 'Today'], p: ['go:plan', 'Plan'], b: ['gomode:board', 'Board'], l: ['gomode:timeline', 'Timeline'], o: ['go:projects', 'Projects'], g: ['go:goals', 'Goals'], r: ['go:report', 'Report'], j: ['jobs', 'Jobs'], m: ['go:money', 'Money'], h: ['go:health', 'Health'], '?': ['keys', 'This list'] };

/* ---------- Claude ---------- */
let ctl = null, reply = null;
const wait = m => `<div class="thinking" role="status">${ic('spark', 22)}<p>${m}</p>${btn('askstop', 'Stop', 'small')}</div>`;
function askDlg(q = '', run) {
  const P = [['Challenge my plan', 'Challenge my plan. What is unrealistic, what is missing, and what should I drop?'], ['What matters next week?', 'Look at next week, my calendar and my weekly hours. Give the few things that matter most, with a date for each.'], ['What should I drop?', 'What should I drop or park right now, and why?'], ['Plan my projects', 'For each project that is running, propose the next few tasks after its last date.'], ['Goals with no step', 'Pick five goals that have no task or habit yet and give each one a first small step with a date.']];
  show(`<form data-form="ask"><h2>Ask Claude</h2><p class="soft">Claude reads your plan, goals, hours, jobs, training and sleep, then answers. It uses your own Claude allowance.</p><label class="f">What do you want to know or change?<textarea id="askq" rows="3" autofocus>${esc(q)}</textarea></label><div class="acts presets">${P.map(([l, t]) => btn('askset:' + encodeURIComponent(t), l, 'small')).join('')}</div><div id="reply" aria-live="polite"></div><div class="ft"><span>${M.speak('askq')}</span><span class="acts">${btn('close', 'Close')}<button class="btn go">Ask</button></span></div></form>`, 'ask:' + encodeURIComponent(q)); if (run) runAsk();
}
async function runAsk() {
  const q = val('askq'), box = $('#reply'); if (!q) return $('#askq').focus(); ctl?.abort(); const me = ctl = new AbortController(); box.innerHTML = wait('Thinking. This can take up to a minute.');
  try { const r = L.readPlan(await L.ask(L.planPrompt(q), { signal: me.signal })); if (me !== ctl || !box.isConnected) return; reply = { ...r, q };
    box.innerHTML = `<div class="answer">${r.answer.split(/\n{2,}/).map(p => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('')}</div>${r.list.length ? `<fieldset class="edits"><legend>${plural(r.list.length, 'edit')} it suggests</legend>${r.list.map((c, i) => `<label class="check"><input type="checkbox" id="ed${i}" checked><span>${esc(c.text)}</span></label>`).join('')}</fieldset><div class="acts">${btn('askkeep', 'Make the ticked edits', 'go')}${btn('asknote', 'Save the answer as a note')}</div>` : `<div class="acts">${btn('asknote', 'Save the answer as a note', 'small')}</div>`}`;
  } catch (e) { if (me === ctl && box.isConnected) box.innerHTML = e?.code === 'cancelled' ? '' : `<p class="late">${esc(L.askErr(e))}</p>` } finally { if (me === ctl) ctl = null }
}
/* fail: what to do instead when Claude cannot answer. Without it the reason is shown */
async function runJSON(prompt, box, opt, then, fail) {
  ctl?.abort(); const me = ctl = new AbortController(); box.innerHTML = wait(opt.webSearch ? 'Searching the web. This can take a couple of minutes.' : 'Reading it.');
  try { const j = await L.ask(prompt, { signal: me.signal, ...opt }); if (me === ctl && box.isConnected) then(j) } catch (e) { if (me === ctl && box.isConnected) { if (fail && e?.code !== 'cancelled') { toast(`${L.askErr(e)} Sorted by rule instead.`); fail() } else box.innerHTML = e?.code === 'cancelled' ? '' : `<p class="late">${esc(L.askErr(e))}</p>` } } finally { if (me === ctl) ctl = null }
}

/* ---------- check-ins ---------- */
const factList = (f, c) => `<ul class="facts">${[[f.tasks, 'tasks done'], [one(f.hours), 'hours given'], [f.sent, 'applications'], [f.aim ? `${f.ticks}/${f.aim}` : f.ticks, 'habit ticks'], [gbp(f.saved), 'saved'], ...(c === 'monthly' ? [[gbp(f.income), 'came in'], [gbp(f.spent), 'spent']] : [])].map(([a, b]) => `<li><b>${a}</b> ${b}</li>`).join('')}</ul>`;
function checkin(k) {
  const [a, b] = M.reviewSpan(k), f = M.facts(a, b), T = today(), lateN = all('tasks').filter(t => late(t) && open(t)).length, nw = add(monday(T), D(T).getDay() === 0 || [5, 6].includes(D(T).getDay()) ? 7 : 0), l = M.load(nw), gs = all('goals').filter(g => !g.doneAt && !M.perOf(g) && ['count', 'money'].includes(how(g))).sort(M.byOrder).map(g => [g, M.goalPace(g)]), soon = k === 'monthly' ? (+T.slice(8) > 20 ? 'next month' : 'this month') : nw > T ? 'next week' : 'this week';
  show(`<form data-form="checkin" data-kind="${k}"><h2>${k === 'monthly' ? `${fmt(a, { month: 'long' })} check-in` : `Week of ${fmt(a)}`}</h2>${factList(f, k)}${f.records.length ? `<p>Records broken: ${esc(f.records.join(', '))}.</p>` : ''}
    ${k === 'monthly' && gs.length ? `<details class="fold"><summary>Bring ${plural(gs.length, 'counted goal')} up to date</summary><div class="paces">${gs.map(([g, p]) => `<p class="s-${g.stat}">${M.dot(g.stat)}<b>${esc(g.title)}</b> <span class="${p.behind ? 'late' : 'soft'}">${p.behind ? 'Behind. ' : ''}${esc(p.need)}</span><label>Now at <input type="number" step="any" min="0" id="rg_${g.id}" data-goal="${g.id}" value="${esc(g.current || 0)}"></label></p>`).join('')}</div></details>` : ''}
    <label class="f">What moved?<textarea id="r1" rows="2" autofocus></textarea></label>${M.speak('r1')}<label class="f">What got in the way?<textarea id="r2" rows="2"></textarea></label>${k === 'monthly' ? '<label class="f">What will you stop or drop?<textarea id="r4" rows="2"></textarea></label>' : ''}
    <label class="f">${k === 'monthly' ? 'The one to three things that matter' : 'Three things for'} ${soon}, one per line. They become tasks.<textarea id="r3" rows="3"></textarea></label>
    <p class="soft small">The week of ${fmt(nw)} already holds about ${hrs(l.all)} of your ${hrs(cfg().weekHours)}.${lateN ? ` ${plural(lateN, 'task')} ${lateN === 1 ? 'is' : 'are'} late.` : ''}</p>${lateN ? `<label class="check"><input type="checkbox" id="rlate" checked><span>Move late tasks to ${lower(nice(nw > T ? nw : T))}</span></label>` : ''}
    <div class="ft"><span></span><span class="acts">${btn('close', 'Later')}<button class="btn go">Save check-in</button></span></div></form>`, 'checkin:' + k);
}
function saveCheckin(k) {
  const v = i => val('r' + i), [a, b] = M.reviewSpan(k), f = M.facts(a, b), T = today(), next = v(3).split('\n').map(s => s.replace(/^[-*\s\d.)]+/, '')).filter(Boolean); if (!v(1) && !v(2) && !next.length && !v(4) && !$$('[data-goal]', dlg).some(x => x.value !== x.defaultValue)) return toast('Write one line first.');
  const nw = add(monday(T), [0, 5, 6].includes(D(T).getDay()) ? 7 : 0), due = k === 'monthly' ? add(addMonth((+T.slice(8) > 20 ? addMonth(T, 1) : T).slice(0, 7) + '-01', 1), -1) : add(nw, 4), sect = (h, t) => t ? `${h}\n${t}\n\n` : '';
  const map = $('#rlate')?.checked ? lateTo(nw > T ? nw : T) : {}, ops = Object.entries(map).map(([id, d]) => ['tasks', id, { ...S.tasks[id], ...d }]);
  ops.push(['notes', uid(), { kind: k, period: a, date: T, title: k === 'monthly' ? `${fmt(a, { month: 'long', year: 'numeric' })} check-in` : `Week of ${fmt(a)}`, body: `${sect('Numbers', `${plural(f.tasks, 'task')} done, ${one(f.hours)} hours given, ${plural(f.sent, 'application')}, ${f.aim ? `${f.ticks} of ${f.aim}` : f.ticks} habit ticks, ${gbp(f.saved)} saved${f.records.length ? '. Records: ' + f.records.join(', ') : ''}`)}${sect('What moved', v(1))}${sect('What got in the way', v(2))}${sect('Stopping', v(4))}${sect('Next', next.join('\n'))}`.trim(), updated: new Date().toISOString() }]);
  next.forEach((s, i) => { const o = M.parseQuick(s, { ...NEW.tasks(), project: '', stat: '', top: true, order: Date.now() + i }); if (!o.stat) o.stat = M.guess(o.title || ''); if (o.title) ops.push(['tasks', uid() + i, { ...o, due: o.due || due }]) });
  for (const x of $$('[data-goal]', dlg)) { const g = S.goals[x.dataset.goal]; if (g && x.value !== '' && +x.value !== (+g.current || 0)) ops.push(['goals', g.id, M.goalAdd(g, +x.value - (+g.current || 0))]) }
  const re = k === 'monthly' ? /month\w*[\s-](check|review)/i : /week\w*[\s-](check|review)/i, r = all('tasks').find(t => open(t) && t.repeat === k && re.test(t.title) && t.due <= add(T, 3)); if (r) ops.push(...M.statusOps(map[r.id] ? { ...r, ...map[r.id] } : r, 'done').filter(o => o));
  dlg.close(); tx(ops, `Check-in saved${next.length ? `, ${plural(next.length, 'task')} added` : ''}`);
}
/* run date changes on a copy, so several moves can build on each other before anything is saved */
function slide(map, id, start, due) { const keep = {}; for (const k in map) { keep[k] = S.tasks[k]; S.tasks[k] = { ...S.tasks[k], ...map[k] } } try { for (const [, k, v] of M.shiftOps(S.tasks[id], start, due)) map[k] = { start: v.start || '', due: v.due, ...M.rhythm(v), ...(v.slots && { slots: v.slots }) } } finally { for (const k in keep) S.tasks[k] = keep[k] } return map }
const lateTo = d => { const map = {}; for (const t of all('tasks').filter(t => late(t) && open(t)).sort((a, b) => a.due < b.due ? -1 : 1)) { const c = { ...t, ...map[t.id] }; if (c.due < d) slide(map, t.id, c.start && add(c.start, diff(c.due, d)), d) } return map };

/* ---------- one day, all in one place: what got done, how it went, what comes first tomorrow. Each part saves as you go ---------- */
const timeOf = d => { const l = M.logOf(d), m = sum(l, e => e.m); return `<div class="bar"><h3>Hours <small>${hrs(m / 60)}</small></h3>${btn('newlog:d=' + d, 'Log time', 'small')}</div>${l.length ? `<ul class="list slim">${l.map(M.logRow).join('')}</ul>` : '<p class="soft">No time logged on this day yet.</p>'}` };
const DAY = [d => M.habitBtns(d) || `<p class="soft">No habits running.</p>`, timeOf, d => `<p class="f">Energy, 1 low to 5 high</p>${M.five('energy', S.days[d]?.energy, d)}${d === today() ? M.firstMove('dFirst', M.moves()) : ''}`];
function dayDlg(d, from) {
  const T = today(); if (!isDate(d) || d > T) d = T; const step = (n, l) => btn(`logday:${add(d, n)}:${n}`, l, '', add(d, n) > T ? 'disabled' : ''), part = i => `<div data-part="${i}" data-d="${d}">${DAY[i](d)}</div>`;
  show(`<div class="bar"><h2 tabindex="-1" autofocus>${d === T ? 'Close the day' : fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}</h2><span class="join">${step(-1, 'Day before')}${step(1, 'Day after')}</span></div>${part(0)}${part(1)}<label class="f">What went well?<textarea id="dWin" rows="2" data-day="win" data-on="${d}" placeholder="One line is enough">${esc(S.days[d]?.win)}</textarea></label>${part(2)}<div class="fg four">${M.logInputs(d, 'g', k => `data-day="${k}" data-on="${d}"`)}</div><div class="ft"><span class="soft small">It saves as you go.</span>${btn('close', 'Done', 'go')}</div>`, 'logday:' + d);
  if (from) ($(`.join [data-act$=":${from}"]:not(:disabled)`, dlg) || $('.join button', dlg)).focus();
}
/* redrawn after every change, with the focus left where it was */
function dayFresh() { for (const b of $$('[data-part]', dlg)) { const f = document.activeElement, at = b.contains(f) && (f.id ? '#' + f.id : `[data-act="${f.dataset.act}"]`); b.innerHTML = DAY[b.dataset.part](b.dataset.d); if (at) $(at, b)?.focus() } }

/* a goal, a day or its hours, open in a window, follow what was just changed, and keep your place in them */
function winFresh() {
  const k = ui.dlg, [w, id] = k.split(':'); if (!/^(goal|hours|day|allweak)$/.test(w) || w === 'goal' && !S.goals[id]) return;
  const y = dlg.scrollTop, f = document.activeElement, at = dlg.contains(f) && (f.id ? '#' + CSS.escape(f.id) : f.dataset.act ? `[data-act="${CSS.escape(f.dataset.act)}"]` : ''), keep = $$('input[id],textarea[id]', dlg).filter(e => e.type !== 'checkbox' && e.value !== e.defaultValue).map(e => [e.id, e.value]);
  act(k); for (const [i, v] of keep) { const e = $('#' + CSS.escape(i), dlg); if (e) e.value = v } if (at) $(at, dlg)?.focus({ preventScroll: true }); dlg.scrollTop = y;
}

/* ---------- the turn of the year: what it is for, and what to do with the leftovers ---------- */
const nextMonday = () => add(monday(today()), 7), leftovers = () => all('tasks').filter(t => late(t) && open(t)).sort((a, b) => a.due < b.due ? -1 : 1);
function openyear() {
  const T = today(), l = leftovers(), mon = nextMonday(), gs = all('goals'), holds = t => M.nexts(t.id).some(open);
  show(`<form data-form="openyear"><h2>${cfg().opened ? `What ${YEAR} is for` : `Open ${YEAR}`}</h2><label class="f">On 31 December ${YEAR}, what do you want to be able to say?<textarea id="vow" rows="2" maxlength="200" autofocus placeholder="One line. It stays at the top of Today">${esc(cfg().vow || '')}</textarea></label>
    ${l.length ? `<h3>Left over</h3><div class="carry">${l.map(t => `<label class="f"><span><b>${esc(t.title)}</b> ${holds(t) ? `<small class="late">${plural(M.nexts(t.id).filter(open).length, 'task')} waiting on it</small>` : ''}</span><select id="co_${t.id}" data-carry="${t.id}">${opts([['today', 'Do it today'], ['mon', `Move to ${lower(nice(mon))}`], ['done', 'Already done'], ['ideas', 'Park it in Ideas']], holds(t) && t.status !== 'waiting' ? 'today' : 'mon')}</select></label>`).join('')}</div>` : ''}
    ${gs.length ? `<h3>What you are aiming at</h3><div class="kinds">${STATS.map(([k, n]) => `<button type="button" class="s-${k}" data-act="gopillar:${k}">${n}<small>${plural(gs.filter(g => g.stat === k).length, 'goal')}</small></button>`).join('')}</div><p class="soft small">${gs.length} in all, and every one counts the same. Change any of them on the Goals page.</p>` : ''}
    <div class="ft"><span></span><span class="acts">${btn('close', cfg().opened ? 'Close' : 'Later')}<button class="btn go">${cfg().opened ? 'Save' : 'Start the year'}</button></span></div></form>`, 'openyear');
}
function saveOpening() {
  const T = today(), mon = nextMonday(), pick = $$('[data-carry]', dlg).filter(x => S.tasks[x.dataset.carry]).map(x => [x.dataset.carry, x.value]), map = {}, ops = [['settings', 'main', { ...cfg(), vow: val('vow'), opened: cfg().opened || T }]], was = cfg().opened;
  for (const [id, v] of pick) if (v === 'today' || v === 'mon') { const t = { ...S.tasks[id], ...map[id] }, d = v === 'today' ? T : mon; if (t.due < d) slide(map, id, t.start && add(t.start, diff(t.due, d)), d) }
  const next = Object.fromEntries(Object.entries(map).map(([id, d]) => [id, { ...S.tasks[id], ...d }]));
  for (const [id, v] of pick) { if (v === 'ideas') next[id] = { ...S.tasks[id], status: 'ideas', start: '', due: '', time: '', slots: {} }; if (v === 'done') for (const [c, k, o] of M.statusOps({ ...S.tasks[id], ...map[id] }, 'done')) c === 'tasks' ? next[k] = k === id ? o : { ...o, ...map[k] } : ops.push([c, k, o]) }
  dlg.close(); tx([...ops, ...Object.entries(next).map(([id, o]) => ['tasks', id, o])], was ? 'Saved' : `${YEAR} is open. ${M.moves()[0] ? 'Your next move is at the top' : 'Go'}`);
}

/* ---------- old adverts, one at a time ---------- */
let queue = [];
function triage() {
  const T = today(); queue = queue.filter(id => S.pipeline[id]?.stage === 'saved'); const p = S.pipeline[queue[0]]; if (!p) { if (dlg.open) dlg.close(); return toast('That is all of them checked.') }
  show(`<h2>Is it still open?</h2><p class="soft">${plural(queue.length, 'role')} left to check</p><div class="triage s-career"><h3>${esc(p.org)}</h3><p>${esc(p.title)}</p>${p.closes ? `<p class="${p.closes < T ? 'late' : ''}">${p.closes < T ? 'Closed' : 'Closes'} ${lower(nice(p.closes))}</p>` : ''}</div>${linkOk(p.link) ? `<p><a class="btn go" href="${esc(p.link)}" target="_blank" rel="noopener">Open the advert</a></p>` : '<p class="soft">No link saved for this one.</p>'}<div class="acts">${btn('tri:open', 'Still open')}${btn('tri:closed', 'It has closed')}${btn('tri:applied', 'I applied')}${btn('tri:skip', 'Skip')}</div><div class="ft"><span></span>${btn('close', 'Stop here')}</div>`, 'triage');
}

/* ---------- settings ---------- */
const N = (id, l, v, x = '') => `<label class="f">${l}<input id="${id}" type="number" min="0" value="${esc(v)}" ${x}></label>`;
const calPart = () => { const c = cfg(), cal = { none: 'Google Calendar can be shown when Max27 is open in claude.ai.', off: 'Show your Google Calendar in the plan, read only. The week is then arranged around it. Reminders are added only when you press a button.', loading: 'Opening Google Calendar. Claude may ask you to allow it.', on: 'Connected. Untick a calendar to hide it.', error: L.msg }[L.cal];
  return `<p class="soft" role="status">${esc(cal)}</p>${L.cal === 'on' ? `<div class="cals">${L.list.map((x, i) => `<label class="check"><input type="checkbox" id="cal${i}" data-cal="${i}" ${c.calOff.includes(x.id) ? '' : 'checked'}><span>${esc(x.name)}</span></label>`).join('')}</div><div class="acts">${btn('calcheck', c.gcal ? 'Check-in reminders are on. Add again' : 'Put my check-ins on it, with reminders', 'small')}${btn('caloff', 'Hide it', 'small')}</div>` : ['off', 'error'].includes(L.cal) ? btn('calon', L.cal === 'off' ? 'Show my Google Calendar' : 'Try again', 'small') : ''}` };
/* the calendar part redraws on its own, so half-typed settings are never lost */
function calFresh() { const b = $('#calbox'), f = document.activeElement, h = b && calPart(); if (!b || b.was === h) return; const had = b.contains(f), id = f.id; b.innerHTML = b.was = h; if (had) ((id && $('#' + id)) || $('input,button', b) || $('.seg button', dlg)).focus() }
/* your Garmin: the same panel in Settings and in its own window, redrawn on its own in the same way */
function watchFresh() { for (const b of $$('.gbox')) { const h = L.garmin.part(), f = document.activeElement; if (b.was === h) continue; const had = b.contains(f); b.innerHTML = b.was = h; if (had) ($('.btn', b) || $('button', dlg)).focus() } }
const garmin = () => { show(`<h2>Your Garmin</h2><div class="gbox"></div><div class="ft"><span></span>${btn('close', 'Close')}</div>`, 'garmin'); watchFresh() };
Object.assign(hook, { watch: watchFresh, garmin: () => { if (!dlg.open || !$('.gbox', dlg)) garmin() }, calm: f => { const a = document.activeElement; press || dr || dlg.open || a?.matches('#view input,#view textarea') && (a.dataset.note || a.dataset.day || a.value !== a.defaultValue) ? setTimeout(() => hook.calm(f), 2000) : f() } });
function settings() {
  const c = cfg();
  show(`<form data-form="settings"><h2>Settings</h2><div class="fg">${N('sApply', 'Applications a week', c.applyTarget)}${N('sWeek', 'Hours a week to plan, for every pillar together', c.weekHours, 'step="any"')}${N('sWip', 'Most tasks in Doing', c.wip)}${N('sStart', 'Day starts at, hour', c.dayStart, 'max="23"')}${N('sEnd', 'Desk work ends at, hour', c.dayEnd, 'max="24"')}${N('sLate', 'Nothing planned after, hour', c.late, 'max="24" step="0.5"')}${N('sBud', 'Monthly spending limit, £', c.budget || '')}${N('sStep', 'Raise income by, £ a month', c.incomeStep || '')}<label class="f full">About you, for Claude to read: CV, strengths, what you want<textarea id="sAbout" rows="4" placeholder="Sent when Claude arranges your week, writes your report or answers you">${esc(c.about)}</textarea></label><label class="f check full"><input type="checkbox" id="sAuto" ${c.auto === false ? '' : 'checked'}><span>Let Claude work by itself<small>A new week is arranged, last week’s report is written, and what slipped is moved, the first time you open Max27 after each falls due. You can undo any of it</small></span></label><label class="f check full"><input type="checkbox" id="sSound" ${c.quiet ? '' : 'checked'}><span>Play a sound when a focus session ends</span></label><label class="f check full"><input type="checkbox" id="sKeys" ${c.keys === false ? '' : 'checked'}><span>Single-key shortcuts, such as N to add. Press ? to see them all</span></label></div><div class="acts">${btn('aims', 'Hours for each pillar')}</div><div class="ft"><span></span><span class="acts">${btn('close', 'Close')}<button class="btn go">Save</button></span></div></form>
  <hr><h3>Look</h3>${M.seg('look', [['', 'Match my device'], ['day', 'Day'], ['night', 'Night']], ui.look || '', 'Look')}<label class="f check"><input type="checkbox" id="sSolid" ${ui.solid ? 'checked' : ''}><span>Solid tiles<small>Turns the glass off, if this device feels slow or the text is hard to read</small></span></label>
  <div id="deskbox"></div>
  <hr><h3>Google Calendar</h3><div id="calbox"></div>
  <hr><h3>Garmin</h3><div class="gbox"></div>
  ${L.app ? `<hr><h3>Use it as an app</h3><p class="soft">${L.app === 'installed' ? 'Max27 is installed on this computer.' : 'Give Max27 its own window and icon on this computer.'}</p>${btn('install', L.app === 'installed' ? 'Open the app' : 'Install Max27', 'small')}` : ''}
  ${st.mode === 'cloud' ? '<hr><h3>Safety copies</h3><div id="copies"><p class="soft">Looking for your copies</p></div>' : ''}
  <hr><h3>Backup</h3><p class="soft">${st.mode === 'cloud' ? 'Your data is saved privately in your Claude account and follows you between devices. A file keeps a copy outside it.' : 'Your data is saved in this browser only. Clearing the browser clears it, so keep a backup.'}</p><div class="acts">${L.save ? btn('savebak', 'Save a backup file', 'small') : ''}${btn('copybak', 'Copy a backup', 'small')}</div><label class="f">Restore from a file<input type="file" id="bakf" accept=".json,application/json"></label><label class="f">Or paste a backup<textarea id="bak" rows="2"></textarea></label><div class="acts">${btn('restore', 'Restore what I pasted', 'small')}</div><p id="err" role="alert"></p>`, 'settings'); calFresh(); watchFresh(); L.desktop.fresh(); showCopies();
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
    say(`<p class="soft">${what}</p><div class="pickrow"><label class="f">See what has changed since the copy from<select id="copyD">${days.map(d => `<option value="${d}">${nice(d)}, ${plural(+l[d].n || 0, 'item')}</option>`).join('')}</select></label>${btn('copylook', 'Compare')}</div><div id="copyout" aria-live="polite"></div><div id="swept"></div>`); back = { l }; swept();
  } catch { say('<p class="soft">Your copies could not be read just now. Close Settings and open it again.</p>') }
}
/* what was put away for a clean start, kept apart from the daily copies so that they never tidy it up */
const SWEPT = 'cleared-2026-12-31'; let aside = null;
async function swept() {
  try { const x = await bak(SWEPT).get(), d = x.data?.(); if (!d) return; aside = []; for (const c of NAMES) for (const id in d[c] || {}) if (!S[c][id]) { const v = M.sound(c, id, d[c][id]); if (v) aside.push([c, id, v]) } const b = $('#swept'), n = c => aside.filter(o => o[0] === c).length;
    if (b && aside.length) b.innerHTML = `<p class="soft">Put away on 31 December for a clean start: ${[['tasks', 'task'], ['habits', 'habit'], ['projects', 'project']].filter(([c]) => n(c)).map(([c, w]) => plural(n(c), w)).join(', ')}.</p>${btn('sweptback', 'Bring them back', 'small')}` } catch { }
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

/* ---------- actions: data-act="name:arg:arg" ---------- */
const day = (d, p, msg) => tx([['days', d, { ...(S.days[d] || {}), ...p }]], msg), set = (p, m) => tx([['settings', 'main', { ...cfg(), ...p }]], m);
const calBusy = async (b, f) => { b.disabled = true; try { await f() } catch (e) { b.disabled = false; const x = $('#err'); if (x) x.textContent = L.calErr(e); else toast(L.calErr(e)) } };
const A = {
  skip: () => $('#view').focus(), undo, settings, triage: () => { const T = today(); queue = all('pipeline').filter(p => p.track === 'job' && p.stage === 'saved' && !(p.checked && diff(p.checked, T) < 14)).sort((a, b) => (a.closes || '9') < (b.closes || '9') ? -1 : 1).map(p => p.id); triage() }, close: () => dlg.close(), command: () => command(), del, go: v => { if (dlg.open) dlg.close(); go(v) },
  new: (c, q) => edit(c, null, Object.fromEntries(new URLSearchParams(q || ''))), edit: (c, id) => edit(c, id), when: d => { const due = $('#e_due'), from = $('#e_start'); if (from.value) from.value = due.value ? add(from.value, diff(due.value, d)) : from.value > d ? d : from.value; due.value = d; if ($('#e_status').value === 'ideas') $('#e_status').value = 'todo'; if (ed.id) saveEdit(1) },
  start: (m, id) => startRun([{ c: S.tasks[id] ? 'tasks' : '', id: S.tasks[id] ? id : '', m: +m }]), hold: () => { const x = ui.timer, n = Date.now(); if (!x || x.up) return; if (x.paused) { ready(); const { left: a, gone: g } = x.paused; delete x.paused; Object.assign(x, { start: n - g, end: n + a }) } else x.paused = { left: Math.max(0, x.end - n), gone: n - x.start }; saveTimer(); render() }, begin: (c, id) => S[c][id] && startRun([{ c, id, m: M.sitting({ c, id }) }]), fin: () => onward('done'), later: () => onward('skip'), shut: () => onward('closed'), stop: () => onward('stop'), more: () => { const n = Date.now(); if (!ui.timer) return; ready(); delete ui.timer.paused; Object.assign(ui.timer, { start: n, end: n + 6e5, up: false }); saveTimer(); render() },
  fill: n => { const f = ui.fill; if (dlg.open) dlg.close(); if (f && f.n === +n && view() === 'today') ui.fill = null; else { ui.fill = { n: +n, only: f?.only || '', skip: f?.skip || [] }; } view() === 'today' ? render() : go('today'); toRun() }, fillkey: () => { if (ui.timer && !ui.timer.up) return A.go('today'); ui.fill = null; A.fill(60) }, sprint: () => { ui.fill = { n: 120, only: 'apply', skip: [] }; if (dlg.open) dlg.close(); view() === 'today' ? render() : go('today'); toRun() },
  swap: (c, id) => { const f = ui.fill, k = c + ':' + id, had = M.fill(f.n, f.skip, f.only).length; f.skip.push(k); if (!M.fill(f.n, f.skip, f.only).length) { f.skip = [k]; toast(had > 1 ? 'That was the last one, so the list starts again.' : 'Nothing else fits, so the list starts again.') } render() }, unfill: () => { ui.fill = null; render() }, rungo: () => { const f = ui.fill; if (f) startRun(M.fill(f.n, f.skip, f.only)) },
  stepdone: id => { const p = S.pipeline[id]; if (p) tx(...M.doneOps('pipeline', p)) }, catch: () => catchAll(), jobs: () => { ui.track = 'job'; remember(); A.go('jobs'); if (view() === 'jobs') render() }, keys: () => show(`<h2>Shortcuts and what you can type</h2><h3>Type it in the box on Today, or press N</h3><dl class="says">${EXAMPLES().map(([a, l]) => `<div><dt>${esc(a)}</dt><dd>${l}</dd></div>`).join('')}</dl><h3>Keys</h3><dl class="says keys">${Object.entries(KEYS).map(([k, [, l]]) => `<div><dt><kbd>${up(k)}</kbd></dt><dd>${l}</dd></div>`).join('')}<div><dt><kbd>Ctrl K</kbd></dt><dd>Find, add or ask</dd></div><div><dt><kbd>Arrows</kbd></dt><dd>Move a chosen block by 15 minutes or a day. With Shift they change its length</dd></div><div><dt><kbd>Ctrl Z</kbd></dt><dd>Undo, up to 50 steps</dd></div></dl><div class="ft"><span></span>${btn('close', 'Close')}</div>`, 'keys'),
  prepplan: id => { const p = S.pipeline[id]; if (!p) return; const T = today(), at = n => { const d = add(p.next || add(T, 7), -n); return d > T ? d : T }, project = all('projects').filter(x => x.stat === 'career').sort((a, b) => (a.order || 0) - (b.order || 0))[0]?.id || '', base = { status: 'todo', stat: 'career', project, top: true }, [a, b, c] = [uid() + 'a', uid() + 'b', uid() + 'c']; if (dlg.open) dlg.close(); tx([['tasks', a, { ...base, title: `Research ${p.org} and the role`, size: 'M', due: at(3), order: Date.now() }], ['tasks', b, { ...base, title: `Write out six examples for ${p.org}`, size: 'M', due: at(2), after: a, order: Date.now() + 1 }], ['tasks', c, { ...base, title: `Practise the ${p.org} interview out loud`, size: 'M', due: at(1), after: b, order: Date.now() + 2 }]], 'Three prep tasks added') },
  /* finished with no time against it: one press adds how long it took */
  tick: id => { const t = S.tasks[id]; if (!t) return; if (t.status === 'done') return M.setStatus(id, 'todo'); const said = M.doneMsg(t); M.setStatus(id, 'done'); if (!t.spent) toast(said, 1, [`took:tasks:${id}`, 'How long?']) }, step1: (id, i) => { const t = S.tasks[id], l = M.steps(t); l[i].d = !l[i].d; patch('tasks', id, { steps: l.map(s => (s.d ? 'x ' : '') + s.t).join('\n') }) },
  habit: (h, d) => { const x = S.habits[h], on = !S.days[d]?.habits?.[h]; day(d, { habits: { ...(S.days[d]?.habits || {}), [h]: on } }, x && `${x.title}: ${M.habitWeek(x, d) + (on ? 1 : -1)} of ${x.perWeek || 7} ${monday(d) === monday(today()) ? 'this week' : 'that week'}`) }, five: (k, v, d) => day(d, { [k]: S.days[d]?.[k] == v ? '' : +v }), another: () => { ui.mi++; render() }, logday: (d, from) => { document.activeElement?.blur(); dayDlg(d || today(), from) },
  pmode: m => A.gomode(m), step: n => { const m = ui.pmode; ui.date = n === '0' ? today() : m === 'day' ? add(ui.date, +n) : m === 'week' ? add(ui.date, 7 * n) : addMonth(ui.date.slice(0, 7) + '-01', +n); render() },
  placeat: (c, i, m, d, h, mi) => { dlg.close(); tx(fresh(c, i, +m, d, `${h}:${mi}`), `Placed ${lower(nice(d))} at ${h}:${mi}`) },
  goday: d => { ui.date = d; A.gomode('day') }, goweek: d => { ui.date = d; A.gomode('week') },
  day: d => {
    const l = M.on(M.entries(d), d).filter(e => !(e.c === 'cal' && e.time)), w = W.items(d), has = new Set(w.filter(x => x.c === 'tasks').map(x => x.id)), row = (c, a, h, t, k) => `<li class="row ${c}">${k ? `<span class="at num">${k}</span>` : '<i class="dot"></i>'}<button type="button" class="t" data-act="${a}"><b>${esc(h)}</b>${t ? `<small><span>${t}</span></small>` : ''}</button></li>`;
    show(`<h2 tabindex="-1" autofocus>${fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>${w.length || l.length ? `<ul class="list">${w.map(x => row(x.cal ? 'cal' : M.cls(x.stat, x.p) + (x.done ? ' isdone' : ''), x.cal ? 'cal:' + x.id : 'blk:' + x.key, x.title, M.mins(x.e - x.s), toHM(x.s))).join('')}${l.filter(e => !(e.c === 'tasks' && has.has(e.id))).map(e => row(e.cal ? 'cal' : M.cls(e.stat, e.p) + (e.done ? ' isdone' : ''), M.entryAct(e), e.title, M.span(e))).join('')}</ul>` : none('Nothing on this day.')}<div class="ft">${btn('close', 'Close')}<span class="acts">${btn('goday:' + d, 'Open the day')}${btn(`new:tasks:due=${d}`, 'Add a task', 'go')}</span></div>`, 'day:' + d);
  },
  zoom: z => { ui.zoom = +z; ui.gx = null; remember(); render() }, track: t => { ui.track = t; remember(); render() }, nk: k => { ui.nk = k; render() }, mon: n => { ui.month = n === '0' ? today().slice(0, 7) : addMonth(ui.month + '-01', +n).slice(0, 7); render() }, hw: n => { ui.hw = n === '0' ? today() : add(ui.hw, +n); render() },
  whatif: () => { ui.what = ui.what ? null : {}; render() }, whatgo: () => { A.gomode('timeline'); ui.what = {}; if (view() === 'plan') render() }, whatkeep: () => { const w = ui.what; ui.what = null; const ops = Object.entries(w).filter(([id]) => S.tasks[id]).map(([id, d]) => ['tasks', id, { ...S.tasks[id], ...d }]); ops.length ? tx(ops, `${plural(ops.length, 'task')} moved`) : render() },
  catchup: () => { const m = lateTo(today()), ops = Object.entries(m).map(([id, d]) => ['tasks', id, { ...S.tasks[id], ...d }]); if (dlg.open) dlg.close(); tx(ops, `${plural(ops.length, 'task')} moved. Late work is due today`) }, allweak: () => show(`<h2>Loose ends</h2><ul class="weak">${M.weak().map(x => `<li><p>${esc(x.text)}</p>${btn(esc(x.act), esc(x.label), 'small')}</li>`).join('') || '<li><p>None found.</p></li>'}</ul><div class="ft"><span></span>${btn('close', 'Close')}</div>`, 'allweak'),
  checkin, applied: id => { const p = S.pipeline[id]; if (p) tx(...M.applyOps([p])) }, tri: k => { const id = queue.shift(), p = S.pipeline[id]; if (p && k === 'open') patch('pipeline', id, { checked: today() }); if (p && k === 'closed') tx([['pipeline', id, M.stageOp(p, k)]]); if (p && k === 'applied') tx(M.applyOps([p])[0]); if (k === 'skip') queue.push(id), queue.length === 1 && dlg.close(); if (dlg.open) triage() },
  quiet: () => { const l = all('pipeline').filter(p => M.quiet(p) >= 21).sort((a, b) => M.quiet(b) - M.quiet(a)); show(`<form data-form="quiet"><h2>No news for three weeks</h2><p class="soft">Close off the ones you have given up on. The record stays, and they stop taking up room.</p><div class="ticks">${l.map(p => `<label class="check"><input type="checkbox" id="qt_${p.id}" data-quiet="${p.id}" ${M.quiet(p) >= 42 ? 'checked' : ''}><span>${esc(p.org)}, ${esc(p.title)}<small>${plural(M.quiet(p), 'day')} quiet</small></span></label>`).join('')}</div><div class="ft">${btn('close', 'Cancel')}<button class="btn go">Close the ticked ones</button></div></form>`, 'quiet') },
  talked: id => { const p = S.people[id]; if (!p) return; if (dlg.open) dlg.close(); tx(...M.talkOps(p)) },
  accept: id => { const g = jobGoal(), p = S.pipeline[id]; if (!g || !p) return; if (dlg.open) dlg.close(); tx([['goals', g.id, M.goalTick(g, 1)]], `“${M.cutText(g.title, 40)}” is done. Congratulations.`) },
  paid: id => { const b = S.bills[id]; if (!b) return; const e = { kind: b.kind, amount: +b.amount, label: b.title, cat: b.cat || '', date: today() }; tx([['money', uid(), e], ...M.potOps(null, e), ['bills', id, { ...b, next: M.hop(b.next || today(), b.every || 'monthly', b.day) }]], `${gbp(+b.amount)} logged. Next one ${lower(nice(M.hop(b.next || today(), b.every || 'monthly', b.day)))}`) },
  newnote: p => { const id = uid(); ui.note = id; ui.nk = ''; tx([['notes', id, { title: '', body: '', project: S.projects[p] ? p : '', updated: new Date().toISOString() }]]); if (dlg.open) dlg.close(); if (view() !== 'notes') go('notes'); setTimeout(() => $('#nTitle')?.focus(), 60) }, note: id => { ui.note = id; render() }, pin: () => patch('notes', ui.note, { pinned: !S.notes[ui.note].pinned }),
  note2task: () => { const n = S.notes[ui.note], ls = (n.body || '').split('\n').filter(l => /^\s*[-*]\s+\S/.test(l)); if (!ls.length) return toast('Start a line with a dash first, like "- Call the bank".'); tx([...ls.map((l, i) => ['tasks', uid() + i, { ...readLine(l.replace(/^\s*[-*]\s+/, ''), `project=${n.project || ''}`)?.o, order: Date.now() + i }]).filter(o => o[2].title), ['notes', n.id, { ...n, body: n.body.replace(/^(\s*)[-*]\s+(?=\S)/gm, '$1Task: ') }]], `${plural(ls.length, 'task')} added`) },
  look: l => { setLook(l || ''); $$('.seg [data-act^="look:"]', dlg).forEach(b => b.setAttribute('aria-pressed', b.dataset.act === 'look:' + ui.look)); if (dlg.open && ui.dlg !== 'settings') dlg.close() }, mic: id => L.dictate($('#' + id)), install: () => { const i = L.desk?.install; Promise.resolve(L.app === 'installed' ? i?.open?.() : i?.request?.()).catch(() => toast('It could not be installed from here. Open Max27 in the Claude desktop app and try again.')) },
  cmdadd: () => { const q = val('q'), r = readLine(q), o = r && !r.log ? r : readLine(q, 'project='); dlg.close(); if (o) tx(o.ops, o.say) }, cmdask: () => askDlg(val('q'), 1), cmdlog: () => { const r = readLine(val('q')); dlg.close(); if (r) tx(r.ops, r.say) },
  ask: q => askDlg(decodeURIComponent(q || ''), !!q && ui.dlg !== 'back'), askset: q => { $('#askq').value = decodeURIComponent(q); runAsk() }, askstop: () => ctl?.abort(), askkeep: () => { const ops = L.planOps(reply.list.filter((_, i) => $('#ed' + i)?.checked)); if (!ops.length) return toast('Tick at least one edit first.'); dlg.close(); tx(ops, 'Plan updated') }, asknote: () => { const r = reply; dlg.close(); tx([['notes', uid(), { title: M.cutText('Claude: ' + r.q.split('\n')[0], 70), body: r.answer + (r.list.length ? '\n\nSuggested edits\n' + r.list.map(c => c.text).join('\n') : ''), updated: new Date().toISOString() }]], 'Saved to notes') },
  plotgoal: id => { const g = S.goals[id]; if (g) askDlg(`Plan the goal "${g.title}" (goal id ${id}${g.deadline ? `, by ${g.deadline}` : ''}). Break it into 4 to 8 dated tasks that wait on each other where the order matters, each linked to that goal, and suggest one habit that would move it. Fit them round what is already planned, and say if the date is unrealistic.`, 1) },
  prep: id => { const p = S.pipeline[id]; if (p) askDlg(`${p.track === 'job' ? 'Help me win this role. Give the three strongest points from what you know about me, the likely weak spot and how to answer it, then a short cover letter of about 150 words in plain English. If you know too little about me, say what to add in Settings.' : 'Draft a short message to this lead that moves it on one step.'}\n\n${p.org}, ${p.title}\n${(p.notes || '').slice(0, 5000)}`, 1) },
  paste: () => show(`<form data-form="paste"><h2>Paste a job advert</h2><p class="soft">Claude pulls out the employer, role, closing date and must-haves. You check it before it is saved.</p><label class="f">The advert, copied from the page<textarea id="ad" rows="9" autofocus></textarea></label><div id="reply" aria-live="polite"></div><div class="ft">${btn('close', 'Cancel')}<button class="btn go">Read it</button></div></form>`, 'paste'),
  hunt: () => show(`<form data-form="hunt"><h2>Find open roles</h2><p class="soft">Claude searches the web. Search results can be out of date, so open each advert before you count on it.</p><label class="f">What are you looking for?<input id="hq" autofocus maxlength="300" value="${esc(cfg().hunt || '')}" placeholder="Junior designer, Leeds or remote"></label><div id="reply" aria-live="polite"></div><div class="ft">${btn('close', 'Close')}<button class="btn go">Search</button></div></form>`, 'hunt'),
  huntkeep: () => { const T = today(), ops = (reply.roles || []).filter((_, i) => $('#hr' + i)?.checked).map((r, i) => ['pipeline', uid() + i, { ...r, track: 'job', stage: 'saved', movedOn: T, appliedOn: '' }]); if (!ops.length) return toast('Tick at least one role first.'); dlg.close(); tx(ops, `${plural(ops.length, 'role')} saved`) },
  garmin, gread: () => st.hold ? toast('Your account has not answered yet. Try again in a moment.') : L.garmin.read(), gback: () => L.garmin.read(0, L.garmin.FROM), gstop: () => L.garmin.cancel(), gadd: () => { if (ui.dlg === 'garmin') dlg.close(); L.garmin.add() }, gdrop: () => L.garmin.drop(), goff: () => L.garmin.off(), gunit: n => L.garmin.files(L.garmin.picked, +n), gclaude: () => L.garmin.byClaude(), gcopy: () => navigator.clipboard?.writeText(L.garmin.raw).then(() => toast('Copied. Paste it to Claude and it can be sorted out.'), () => toast('It could not be copied here.')),
  calon: () => { if (dlg.open && ui.dlg !== 'settings') dlg.close(); L.connect() }, said: () => { ui.said = !ui.said; render() }, nocal: () => { ui.nocal = 1; remember(); render(); toast('Hidden. It is in Settings whenever you want it') }, caloff: () => L.disconnect(),
  cal: id => { const e = ext.events.find(x => x.id === id); if (e) show(`<h2>${esc(e.title)}</h2><p>${e.a === e.b ? fmt(e.a, { weekday: 'long', day: 'numeric', month: 'long' }) : `${fmt(e.a)} to ${fmt(e.b)}`}${e.time ? `, ${esc(e.time)} to ${esc(e.end)}` : ''}</p>${e.where ? `<p class="soft">${esc(e.where)}</p>` : ''}<div class="ft">${btn('close', 'Close')}<span class="acts">${e.link ? `<a class="btn" href="${esc(e.link)}" target="_blank" rel="noopener">Open in Google Calendar</a>` : ''}${btn('calprep:' + id, 'Add a task for it', 'go')}</span></div>`) }, calprep: id => { const e = ext.events.find(x => x.id === id); if (e) edit('tasks', null, { title: 'Prepare: ' + e.title, due: e.a }) },
  remind: id => { const t = S.tasks[id], T = today(), d = t.due && t.due > T ? t.due : T; show(`<form data-form="remind" data-id="${esc(id)}"><h2>Remind me</h2><p class="soft">This adds “${esc(t.title)}” to your main Google Calendar for ${plural(M.minsOf(t), 'minute')}, with an alert 10 minutes before.</p><div class="fg"><label class="f">Day<input id="rd" type="date" value="${d}"></label><label class="f">Time<input id="rt" type="time" value="${M.timeOn(t, d) || p2(cfg().dayStart) + ':00'}"></label></div><p id="err" role="alert"></p><div class="ft">${btn('close', 'Cancel')}<button class="btn go">Add to Google Calendar</button></div></form>`, 'remind:' + id) },
  calcheck: () => show(`<form data-form="calcheck"><h2>Check-in reminders</h2><p class="soft">This page cannot nudge you while it is closed. Google Calendar can. Each tick adds a repeating event to your main calendar until the end of ${YEAR}.</p><div class="ticks">${[['daily', 'Every evening, close the day', '21:00'], ['weekly', 'Every Sunday, weekly check-in', '18:00'], ['monthly', 'Last day of the month, monthly check-in', '18:30']].map(([k, l, t]) => `<div class="rowed"><label class="check"><input type="checkbox" id="ck_${k}" ${cfg().gcal?.[k] ? '' : 'checked'}><span>${l}${cfg().gcal?.[k] ? '<small>Already added</small>' : ''}</span></label><input type="time" id="ct_${k}" aria-label="Time for: ${l}" value="${t}"></div>`).join('')}</div><p id="err" role="alert"></p><div class="ft">${btn('close', 'Cancel')}<button class="btn go">Add to Google Calendar</button></div></form>`, 'calcheck'),
  savebak: () => L.save.save({ filename: `max27-${today()}.json`, data: JSON.stringify(S) }).then(() => toast('Backup saved'), e => { if (e?.code !== 'declined') toast('The file could not be saved here. Copy the backup instead.') }), copybak: () => { const t = JSON.stringify(S); $('#bak').value = t; Promise.resolve(navigator.clipboard?.writeText(t)).then(() => toast('Backup copied. Paste it somewhere safe.'), () => { $('#bak').select(); toast('The backup is in the box. Copy it from there.') }) }, restore: () => restore(val('bak')), copylook: () => lookBack(), oldacts: () => { ui.oldAct = !ui.oldAct; render() }, oldies: () => { ui.old = !ui.old; render() }, copyback: w => putBack(+w), sweptback: () => { const l = (aside || []).filter(([c, id]) => !S[c][id]); if (dlg.open) dlg.close(); tx(l, `${plural(l.length, 'item')} brought back`) }
};
Object.assign(A, M.more.acts, L.desktop.acts, { openyear });
const act = hook.act = s => { const [a, ...r] = s.split(':'); A[a]?.(...r) };

/* ---------- listening ---------- */
/* the click a mouse makes at the end of a drag is not a click */
let noClick = 0; const hush = () => { clearTimeout(noClick); noClick = setTimeout(() => { noClick = 0 }, 40) };
document.addEventListener('click', e => { const tr = e.target.closest('[data-tray]>summary'); if (tr) ui.tray = !tr.parentNode.open; const b = e.target.closest('[data-act]'); if (!b) return; if (noClick) return e.preventDefault(); if (b.tagName === 'A') e.preventDefault(); hideTip(); act(b.dataset.act) });
const forms = {
  ...M.more.forms, openyear: () => saveOpening(),
  edit: () => saveEdit(), checkin: f => saveCheckin(f.dataset.kind), ask: () => runAsk(),
  quick: f => { const x = $('input', f), id = '#' + CSS.escape(x.id), r = readLine(x.value, f.dataset.base); if (!r) return x.focus(); x.value = ''; tx(r.ops, r.say); const y = $(id); if (y) { y.value = ''; y.focus({ preventScroll: true }) } if (dlg.open && ui.dlg.startsWith('goal:')) { act(ui.dlg); $(id)?.focus() } },
  catch: (f, stay) => { const l = $('#cap').value.split('\n').filter(x => x.trim()); if (!l.length) return stay ? dlg.close() : $('#cap').focus(); const first = readLine(l[0]); let n = 0, k = 0; if (stay) $('#cap').value = $('#capp').innerHTML = ''; else dlg.close(); M.group(() => l.forEach((x, i) => { const r = readLine(x); if (!r) return; r.log ? k++ : n++; if (r.o) r.o.order += i; tx(r.ops) }), () => l.length === 1 ? first?.say : [n && `${plural(n, 'task')} added`, k && `${plural(k, 'line')} logged`].filter(Boolean).join(', ')) },
  money: () => { const o = { kind: val('mKind'), amount: +val('mAmt'), label: val('mLab'), cat: val('mCat'), date: val('mDate') }; if (!(o.amount > 0) || !o.date) return; if (oddYear(o.date)) return toast(`Check the year. It says ${+o.date.split('-')[0]}.`); $('#mAmt').value = $('#mLab').value = $('#mCat').value = ''; const pot = M.potName(o); tx([['money', uid(), o], ...M.potOps(null, o)], pot ? `${gbp(o.amount)} into ${pot}` : 'Added') },
  log: f => { const r = S.records[f.dataset.id], v = r && M.recParse(r, val('log_' + r.id)); if (!(v > 0)) return toast(r?.unit === 'time' ? 'Write the time like 24:30.' : 'Write a number above zero.'); const was = M.recBest(M.recLog(r)); $('#log_' + r.id).value = ''; patch('records', r.id, { log: [...(r.log || []), { d: today(), v }] }, was && M.beats(r, v, was.v) ? `New best: ${M.recVal(r, v)}` : 'Logged'); if (dlg.open && ui.dlg.startsWith('goal:')) act(ui.dlg) },
  folk: () => { const ops = val('folk').split('\n').map(s => s.trim()).filter(Boolean).map((l, i) => { const [title, ...k] = l.split(','); return ['people', uid() + i, { title: title.trim(), kind: k.join(',').trim(), every: val('folkE'), last: '', order: Date.now() + i }] }).filter(o => o[2].title); if (!ops.length) return $('#folk').focus(); $('#folk').value = ''; tx(ops, `${ops.length === 1 ? '1 person' : ops.length + ' people'} added`) },
  settings: () => { const n = (i, d) => val(i) === '' ? d : +val(i), a = Math.min(23, n('sStart', 9)); dlg.close(); set({ applyTarget: n('sApply', 5) || 5, weekHours: n('sWeek', 40) || 40, late: Math.min(24, Math.max(n('sEnd', 18), n('sLate', 21.5))), auto: forms.auto, wip: n('sWip', 3) || 3, dayStart: a, dayEnd: Math.min(24, Math.max(a + 1, n('sEnd', 18))), budget: n('sBud', 0), incomeStep: n('sStep', 0), about: forms.about, quiet: forms.sound, keys: forms.keys }, 'Saved') },
  quiet: () => { const ops = $$('[data-quiet]', dlg).filter(x => x.checked).map(x => ['pipeline', x.dataset.quiet, M.stageOp(S.pipeline[x.dataset.quiet], 'closed')]); dlg.close(); tx(ops, `${plural(ops.length, 'application')} closed off`) },
  paste: () => { const t = val('ad'); if (t.length < 40) return toast('Paste the whole advert first.'); runJSON(L.jobPrompt(t), $('#reply'), {}, j => { const o = L.readJob(j); if (!o.org && !o.title) return $('#reply').innerHTML = '<p class="late">Could not find a job in that text. Paste more of the page.</p>'; ui.track = 'job'; edit('pipeline', null, { ...o, track: 'job', stage: 'saved', checked: today() }) }) },
  hunt: () => { const q = val('hq'); if (!q) return $('#hq').focus(); if (cfg().hunt !== q) set({ hunt: q }); runJSON(L.rolesPrompt(q), $('#reply'), { webSearch: true }, j => { const l = L.readRoles(j); reply = { roles: l }; $('#reply').innerHTML = l.length ? `<div class="ticks">${l.map((r, i) => `<div class="rowed"><label class="check"><input type="checkbox" id="hr${i}"><span>${esc(r.org)}, ${esc(r.title)}<small>${r.closes ? 'Says it closes ' + esc(fmt(r.closes)) : 'No closing date found'}</small></span></label><a href="${esc(r.link)}" target="_blank" rel="noopener">Open</a></div>`).join('')}</div>${btn('huntkeep', 'Save the ticked roles', 'go')}` : '<p>Nothing new came back. Try a wider search.</p>' }) },
  remind: f => { const t = S.tasks[f.dataset.id], d = val('rd'), hm = val('rt'); if (!d || !hm) return; calBusy($('.go', f), async () => { const id = await L.addEvent(L.taskEvent(t, d, hm)); if (S.tasks[t.id]) patch('tasks', t.id, { gcal: id }); dlg.close(); toast(`On your Google Calendar for ${lower(nice(d))} at ${hm}`) }) },
  calcheck: f => calBusy($('.go', f), async () => { const T = today(), done = { ...(cfg().gcal || {}) }, sun = add(monday(T), 6), end = add(addMonth(T.slice(0, 7) + '-01', 1), -1), from = { daily: T, weekly: sun, monthly: end }; let n = 0; for (const k of ['daily', 'weekly', 'monthly']) if ($('#ck_' + k).checked && val('ct_' + k)) { done[k] = await L.addEvent(L.checkEvent(k, from[k], val('ct_' + k))); n++; set({ gcal: { ...done } }); $('#ck_' + k).checked = false } dlg.close(); toast(n ? `${plural(n, 'reminder')} added to Google Calendar` : 'Nothing was ticked.') })
};
document.addEventListener('submit', e => { e.preventDefault(); if (e.target.dataset.form === 'settings') { forms.about = val('sAbout'); forms.sound = !$('#sSound').checked; forms.keys = $('#sKeys').checked; forms.auto = $('#sAuto').checked } forms[e.target.dataset.form]?.(e.target) });
/* a box hands over what was typed at the very moment the next button is pressed, so the redraw it causes waits for that press */
let boxed = false, owe = 0, half = null, ht = 0;
const taken = x => { boxed = x.matches('textarea,input:not([type=checkbox],[type=file])'); try { changed(x) } finally { boxed = false } };
/* a date or time box says it changed after every key, even at year 2 or minute 1. It is taken when the typing stops or the box is left */
const whole = () => { clearTimeout(ht); const x = half; half = null; if (x?.isConnected && !(x.type === 'date' && x.value && x.value < '2000')) taken(x) };
document.addEventListener('change', e => { const x = e.target; if (!x.matches('[data-note=date],[data-desk=am],[data-desk=pm]')) return taken(x); half = x; clearTimeout(ht); ht = setTimeout(whole, 1000) });
document.addEventListener('focusout', e => { if (half && e.target === half) whole() });
function changed(x) {
  const d = x.dataset; if (ed && x.closest('[data-f]')) whens(); if (x.id === 'stD' && isDate(x.value)) $('#stN').value = S.days[x.value]?.steps || ''; if (d.ui) { ui[d.ui] = x.value; remember(); render() }
  if (x.id === 'nW') { const o = $('[data-other]', dlg); if (o) o.hidden = !!x.value; if (x.value && !$('form', dlg).dataset.id) { const [c, id] = x.value.split(':'); $('#nM').value = Math.min(240, M.sitting({ c, id })) } }
  if (d.cal) L.pick(L.list[d.cal].id, x.checked);
  if (d.day) { const v = x.value.trim(), on = d.on || today(); if (String(S.days[on]?.[d.day] ?? '') !== v) day(on, { [d.day]: x.type === 'number' ? (v === '' ? '' : +v) : v }, 'Logged') } if (d.note === 'date' || d.note === 'project') patch('notes', ui.note, { [d.note]: x.value });
  if ('first' in d) {
    const tm = add(today(), 1), id = x.value, m = id && M.sitting({ c: 'tasks', id }); let s = '';
    M.group(() => { if (d.first) tx(W.dropOps(d.first)); if (id) { const at = W.slot(W.items(tm).filter(y => !(y.cal && y.e - y.s > 600)).map(y => [y.s, y.e]), m, [[cfg().dayStart * 60, 1380]]); s = toHM(at < 0 ? cfg().dayStart * 60 : at); tx(W.addOps({ c: 'tasks', i: id, d: tm, s, m })) } }, () => id ? `First thing tomorrow, ${s}` : 'Cleared');
  }
  if (d.desk) L.desktop.change(d.desk, x);
  if (x.id === 'sSolid') { ui.solid = x.checked; solid(); remember() }
  if (x.matches('.gfile') && x.files.length) L.garmin.files([...x.files]);
  if (x.id === 'bakf' && x.files[0]) x.files[0].text().then(restore, () => { $('#err').textContent = 'That file could not be read.' });
}
/* notes save as you type without redrawing the editor */
let nt = 0, was = null; const flush = () => { if (half) whole(); if (nt) { clearTimeout(nt); nt = 0; if (S.notes[ui.note]) M.push('notes', ui.note, was) } };
document.addEventListener('input', e => { const x = e.target; if (x.id === 'q') return hits(x.value); if (x.id === 'quick') return readQuick(); if (x.id === 'cap') return readCap(); if (x.id === 'steer') return void (ui.steer = x.value); if ('aim' in x.dataset) return void ($('#amT').textContent = one(sum($$('[data-aim]', dlg), y => y.value))); if (ed && x.id === 'e_target') whens(); const k = x.dataset.note; if (!k || k === 'date' || k === 'project' || !S.notes[ui.note]) return; const id = ui.note; if (!nt) was = S.notes[id]; S.notes[id] = { ...S.notes[id], [k]: e.target.value, updated: new Date().toISOString() }; clearTimeout(nt); nt = setTimeout(() => { nt = 0; M.push('notes', id, was) }, 600); $('#nList').innerHTML = M.noteList(M.noteSet()) });
addEventListener('pagehide', () => { flush(); M.keepNow() }); addEventListener('online', M.retry); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') M.retry(); else { flush(); M.keepNow() } });
/* arrow keys on a block: up and down by 15 minutes, left and right by a day, with Shift its length */
function shove(key, ar, shift) {
  const b = W.find(key), [, a, d0] = key.split(':'), d = b ? b.d : d0, x = W.items(d).find(y => y.key === key); if (!x) return; const up1 = ar === 'Up' || ar === 'Left' ? -1 : 1, side = ar === 'Left' || ar === 'Right', to = side ? add(d, up1) : d; let s = x.s, m = x.e - x.s;
  if (!side) shift ? m = Math.max(10, Math.min(720, m + up1 * 15)) : s = Math.max(0, Math.min(1440 - m, s + up1 * 15)); tx(W.moveOps(key, to, toHM(s), shift && !side ? m : 0));
  const k = b ? `b:${monday(to)}:${b.id}` : `t:${a}:${to}`; $(`[data-blk="${CSS.escape(k)}"]`)?.focus({ preventScroll: true });
}
document.addEventListener('keydown', e => {
  const t = e.target, d = t.dataset || {}, ar = /^Arrow(Left|Right|Up|Down)$/.exec(e.key)?.[1];
  if (e.key === 'Escape' && dr) { e.preventDefault(); const g = dr.g || dr.z; endDrag(); hush(); if (g) render(); return }
  if (t.id === 'q') { if (ar === 'Down' || ar === 'Up') { e.preventDefault(); if (res.length) move(ar === 'Down' ? 1 : -1) } if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); if (res[ri]) act(res[ri][0]) } return }
  if (d.gantt && (ar === 'Left' || ar === 'Right')) { e.preventDefault(); const x = M.seen(S.tasks[d.gantt]), n = ar === 'Left' ? -1 : 1, s = x.start || x.due, b = add(x.due, n), a = e.shiftKey ? s : add(s, n); if (b >= a) { slip(d.gantt, a, b); $(`[data-gantt="${CSS.escape(d.gantt)}"]`)?.focus() } return }
  if (d.blk && ar) { e.preventDefault(); return shove(d.blk, ar, e.shiftKey) }
  if ((e.key === 'Enter' || e.key === ' ') && t.getAttribute?.('role') === 'button' && t.tagName !== 'BUTTON' && d.act) { e.preventDefault(); return act(d.act) }
  if (e.key === 'Escape') hideTip();
  if (t.id === 'cap' && e.key === 'Enter' && !e.shiftKey && !e.isComposing && (e.ctrlKey || e.metaKey || matchMedia('(hover: hover)').matches)) { e.preventDefault(); return forms.catch(0, 1) }
  const typing = /INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable, mod = e.metaKey || e.ctrlKey;
  if (mod && !e.shiftKey && e.key.toLowerCase() === 'z' && !dlg.open && (!typing || t.type === 'checkbox')) { e.preventDefault(); return undo() }
  if (!mod && !e.altKey && !e.repeat && !dlg.open && !dr && (!typing || t.type === 'checkbox') && cfg().keys !== false && Object.hasOwn(KEYS, e.key.toLowerCase())) { e.preventDefault(); return act(KEYS[e.key.toLowerCase()][0]) }
  if ((e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) || (e.key === '/' && !dlg.open && !/INPUT|TEXTAREA|SELECT/.test(t.tagName))) { e.preventDefault(); command() }
});
/* a press outside closes a window, unless something has been typed in it */
const typed = () => $$('input,textarea,select', dlg).some(x => x.type === 'checkbox' || x.type === 'radio' ? x.checked !== x.defaultChecked : x.tagName === 'SELECT' ? [...x.options].some(o => o.selected !== o.defaultSelected && o.defaultSelected) : x.value !== x.defaultValue);
dlg.addEventListener('click', e => { if (e.target !== dlg || noClick) return; const r = dlg.getBoundingClientRect(); if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) return; if (!$('form', dlg) || !typed()) dlg.close() });
dlg.addEventListener('cancel', () => document.activeElement?.blur());   // so a line still being written is saved, not lost
dlg.addEventListener('close', () => { if (dlg.open) return; seat(); ed = null; ui.dlg = ''; ctl?.abort(); if (L.hearing) L.dictate(); for (const x of $$('[id]', dlg)) x.removeAttribute('id'); gonner = setTimeout(() => { if (!dlg.open) dlg.innerHTML = '' }, 260); render() });

/* ---------- pointing: a small label, the chain a task belongs to, and light that follows the pointer over a tile ---------- */
const tip = $('#tip'); let tipOn = null;
function showTip(el) { tipOn = el; tip.textContent = el.dataset.tip; tip.hidden = false; const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight; tip.style.left = Math.max(8, Math.min(innerWidth - w - 8, r.left + Math.min(r.width, innerWidth) / 2 - w / 2)) + 'px'; tip.style.top = (r.top - h - 8 > 4 ? r.top - h - 8 : Math.min(innerHeight - h - 8, r.bottom + 8)) + 'px' }
function hideTip() { tipOn = null; tip.hidden = true }
function chain(el) { const box = el?.closest('.linked'), id = el?.dataset.task; $$('.tracing').forEach(b => { if (b !== box || !id) { b.classList.remove('tracing'); $$('.hot', b).forEach(x => x.classList.remove('hot')) } }); if (!box || !id) return; const s = M.chain(id); if (s.size < 2) return box.classList.remove('tracing'); box.classList.add('tracing'); $$('[data-task]', box).forEach(x => x.classList.toggle('hot', s.has(x.dataset.task))); $$('[data-wire]', box).forEach(x => x.classList.toggle('hot', x.dataset.wire.split(' ').every(i => s.has(i)))) }
const point = e => { if (dr || e.pointerType === 'touch') return; const t = e.target.closest?.('[data-tip]'); if (t !== tipOn) t ? showTip(t) : hideTip(); chain(e.target.closest?.('.linked [data-task]')) };
document.addEventListener('pointerover', point); document.addEventListener('focusin', e => { if (e.target.matches?.(':focus-visible')) point(e) }); document.addEventListener('focusout', e => { if (e.target.dataset?.tip) hideTip() }); addEventListener('scroll', hideTip, { passive: true, capture: true });
/* on a phone a chart gives its number when it is touched */
document.addEventListener('click', e => { if (!matchMedia('(hover: none)').matches) return; const t = e.target.closest?.('[data-tip]'); if (t && !t.matches('[data-act]')) showTip(t); else hideTip() });
let glint = 0; if (matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) addEventListener('pointermove', e => { if (glint || e.pointerType !== 'mouse') return; glint = requestAnimationFrame(() => { glint = 0; const t = e.target.closest?.('.tile'); if (!t) return; const r = t.getBoundingClientRect(); t.style.setProperty('--mx', `${(e.clientX - r.left).toFixed(0)}px`); t.style.setProperty('--my', `${(e.clientY - r.top).toFixed(0)}px`) }) }, { passive: true });

/* ---------- dragging: one system for mouse, pen and touch (press and hold) ----------
   dr.g is a bar on the timeline, dr.z the edge of a block being stretched, anything else is a card or block being carried */
let dr = null, landed = null;
const touchy = () => { try { navigator.vibrate?.(8) } catch { } };
/* a bar moved on the timeline: saved at once, or only tried out when What if is on */
function slip(id, a, b) { if (ui.what) { slide(ui.what, id, a, b); return render() } const t = S.tasks[id], ops = M.shiftOps(t, t.start || a !== b ? a : '', b); tx(ops, `${a === b ? fmt(b) : `${fmt(a)} to ${fmt(b)}`}${ops.length > 1 ? `. ${plural(ops.length - 1, 'later task')} moved too` : ''}`) }
const endDrag = () => { if (!dr) return; clearTimeout(dr.t); clearInterval(dr.run); document.body.classList.remove('dragging'); dr.ghost?.remove(); dr.el.classList.remove('lift'); $$('.is-over').forEach(x => x.classList.remove('is-over')); $('#land')?.remove(); hideTip(); dr = null };
/* where a carried thing may be put down */
const TAKES = { w: ['slot', 'date', 'tray'], tasks: ['slot', 'date', 'status', 'proj', 'pillar'], pipeline: ['stage', 'slot', 'date'] }, takes = q => { const k = q.dataset.drop.split(':')[0]; return (TAKES[dr.c] || ['slot', 'date']).includes(k) && !(dr.chip && k === 'slot') };
function lift(x, y) {
  hideTip(); touchy(); const r = dr.el.getBoundingClientRect(), g = dr.el.cloneNode(true), blk = dr.el.classList.contains('blk'); g.classList.add('ghost'); g.removeAttribute('style'); g.style.width = Math.min(blk ? r.width : 280, Math.max(140, r.width)) + 'px'; if (blk) g.style.height = r.height + 'px'; for (const a of ['data-act', 'data-task', 'data-drag', 'data-blk', 'data-k']) { g.removeAttribute(a); $$(`[${a}]`, g).forEach(q => q.removeAttribute(a)) }
  document.body.append(g); dr.el.classList.add('lift'); document.body.classList.add('dragging'); Object.assign(dr, { on: 1, run: setInterval(edge, 16), ghost: g, dx: Math.min(dr.x - r.left, 140), dy: blk ? dr.y - r.top : Math.min(dr.y - r.top, 30) }); track(x, y);
}
const slotAt = (el, y) => { const r = el.getBoundingClientRect(); return Math.max(0, Math.min(1440 - Math.min(dr.len, 1440), Math.round((((y - dr.dy) - r.top) / M.HOUR * 60 + el.dataset.lo * 60) / 15) * 15)) };
function track(x, y) {
  dr.px = x; dr.py = y; dr.ghost.style.transform = `translate(${x - dr.dx}px,${y - dr.dy}px) rotate(1.2deg)`; const over = document.elementsFromPoint(x, y).find(q => q.matches?.('[data-drop]') && takes(q)) || null;
  if (over !== dr.over) { $$('.is-over').forEach(o => o.classList.remove('is-over')); over?.classList.add('is-over'); dr.over = over }
  let m = $('#land'); if (over?.dataset.lo === undefined) return m?.remove(); if (!m || m.parentNode !== over) { m?.remove(); m = document.createElement('div'); m.id = 'land'; over.append(m) }
  const s = slotAt(over, y); m.style.top = (s / 60 - over.dataset.lo) * M.HOUR + 'px'; m.style.height = Math.max(20, dr.len / 60 * M.HOUR - 3) + 'px'; m.textContent = `${toHM(s)} to ${toHM(Math.min(1439, s + dr.len))}`; dr.at = s;
}
/* held near an edge, the board, the week or the page keeps scrolling */
function edge() {
  if (!dr?.on || dr.g || dr.z) return; const { px: x, py: y } = dr, w = $('#hwrap'), wr = w?.getBoundingClientRect(), inW = wr && x > wr.left - 20 && x < wr.right + 20 && y > wr.top - 20 && y < wr.bottom + 20, b = dr.el.closest('.board') || (inW ? w : null), low = innerWidth <= 1006 ? 110 : 60, was = [b?.scrollLeft, b?.scrollTop, scrollY], tall = inW && w.scrollHeight > w.clientHeight + 4;
  if (b) { const r = b.getBoundingClientRect(); if (x > Math.min(r.right, innerWidth) - 40) b.scrollLeft += 9; else if (x < Math.max(r.left, 0) + 40) b.scrollLeft -= 9 }
  if (tall && y > wr.bottom - 46 && w.scrollTop + w.clientHeight < w.scrollHeight - 1) w.scrollTop += 9; else if (tall && y < wr.top + 90 && w.scrollTop > 0) w.scrollTop -= 9; else if (y > innerHeight - low) scrollBy(0, 9); else if (y < 84) scrollBy(0, -9);
  if (was[0] !== b?.scrollLeft || was[1] !== b?.scrollTop || was[2] !== scrollY) track(x, y);
}
document.addEventListener('pointerdown', e => {
  if (e.button || dr) return; const touch = e.pointerType === 'touch', rz = e.target.closest('[data-rz]');
  if (rz) { const el = rz.closest('.blk'), key = el.dataset.k, b = W.find(key), d = b ? b.d : key.split(':')[2], x = W.items(d).find(y => y.key === key); if (!x) return; e.preventDefault(); dr = { z: rz, el, key, d, s: x.s, m: x.e - x.s, n: x.e - x.s, y: e.clientY, on: 1 }; el.classList.add('sizing'); document.body.classList.add('dragging'); try { rz.setPointerCapture(e.pointerId) } catch { } return }
  const g = e.target.closest('[data-gantt]');
  if (g) { const r = g.getBoundingClientRect(); dr = { g, el: g, px: +g.dataset.px || 9, x: e.clientX, id: g.dataset.gantt, w: r.width, size: touch ? r.width > 70 && e.clientX > r.right - 22 : r.width > 16 && e.clientX > r.right - 10, n: 0, touch, hold: touch }; if (touch) dr.t = setTimeout(() => { if (dr?.g === g) { dr.hold = 0; dr.on = 1; touchy(); g.classList.add('lift') } }, 320); else try { g.setPointerCapture(e.pointerId) } catch { } return }
  const el = e.target.closest('[data-drag]'); if (!el || e.target.closest('input,select,textarea,.rnd')) return; const [c, ...r] = el.dataset.drag.split(':'), key = r.join(':'), x = c === 'w' && W.items(W.find(key)?.d || r[2]).find(y => y.key === key);
  dr = { el, c, key, id: r[0], from: r[1] || '', len: x ? x.e - x.s : +el.dataset.m || (S[c]?.[r[0]] ? M.sitting({ c, id: r[0] }) : 45), chip: el.classList.contains('ev') && !el.dataset.m, x: e.clientX, y: e.clientY, touch }; if (dr.chip && el.closest('.month')) dr.from = document.elementsFromPoint(e.clientX, e.clientY).find(q => q.matches('.day'))?.dataset.drop.slice(5) || dr.from; if (touch) dr.t = setTimeout(() => dr && lift(dr.x, dr.y), 320);
});
document.addEventListener('pointermove', e => {
  if (!dr) return;
  if (dr.z) { const m = Math.max(15, Math.min(1440 - dr.s, Math.round((dr.m + (e.clientY - dr.y) / M.HOUR * 60) / 15) * 15)); if (m !== dr.n) { dr.n = m; dr.el.style.height = Math.max(20, m / 60 * M.HOUR - 3) + 'px'; dr.el.dataset.tip = `${toHM(dr.s)} to ${toHM(Math.min(1439, dr.s + m))}, ${howLong(m)}`; showTip(dr.el) } return }
  if (dr.g) { if (dr.hold) { if (Math.abs(e.clientX - dr.x) > 9) endDrag(); return } const n = Math.round((e.clientX - dr.x) / dr.px); dr.moved ||= Math.abs(e.clientX - dr.x) > 4; if (!dr.moved) return; const t = M.seen(S.tasks[dr.id]), len = diff(t.start || t.due, t.due); dr.n = dr.size ? Math.max(-len, n) : n; if (dr.size) dr.g.style.width = Math.max(8, dr.w + dr.n * dr.px) + 'px'; else dr.g.style.transform = `translateX(${dr.n * dr.px}px)`; dr.g.dataset.tip = `${fmt(add(t.start || t.due, dr.size ? 0 : dr.n))} to ${fmt(add(t.due, dr.n))}`; showTip(dr.g); return }
  const far = Math.hypot(e.clientX - dr.x, e.clientY - dr.y); if (!dr.on) { if (dr.touch) { if (far > 9) endDrag() } else if (far > 5) lift(e.clientX, e.clientY); return } track(e.clientX, e.clientY);
});
document.addEventListener('touchmove', e => { if (dr?.on) e.preventDefault() }, { passive: false });
document.addEventListener('contextmenu', e => { if (dr?.touch) e.preventDefault() });
document.addEventListener('pointercancel', () => { const g = dr?.g || dr?.z; endDrag(); if (g) render() });
/* a new block from the tray: what it is for comes along from what the week still has to hold */
const fresh = (c, i, m, d, s) => { const x = W.demand(monday(d), []).find(x => x.c === c && x.i === i), g = M.tagsOf({ c, i }); return W.addOps({ c, i, d, s, m, ...(x?.t && { t: x.t }), ...(x?.q && { n: x.q }), ...(!g.s && x?.stat && { stat: x.stat }) }) };
/* the order among cards in a column: between the two it was dropped between */
function between(over, el, y) { const cs = $$('.card', over).filter(q => q !== el), i = cs.findIndex(q => { const r = q.getBoundingClientRect(); return y < r.top + r.height / 2 }), od = q => S.tasks[q?.dataset.task]?.order || 0; return !cs.length ? Date.now() : i < 0 ? od(cs.at(-1)) + 1 : i ? (od(cs[i - 1]) + od(cs[i])) / 2 : od(cs[0]) - 1 }
document.addEventListener('pointerup', e => {
  if (!dr) return; const x = dr;
  if (x.z) { x.el.classList.remove('sizing'); endDrag(); hush(); return x.n === x.m ? render() : tx(W.moveOps(x.key, x.d, toHM(x.s), x.n), `Now ${howLong(x.n)}`) }
  if (x.g) { endDrag(); if (!x.moved) { if (x.on) hush(); return } hideTip(); hush(); if (!x.n) return render(); const t = M.seen(S.tasks[x.id]), s = t.start || t.due; return slip(x.id, x.size ? s : add(s, x.n), add(t.due, x.n)) }
  const over = x.over, was = x.on, at = x.at, gr = x.ghost?.getBoundingClientRect(); endDrag(); if (!was) return; hush(); if (!over) return; landed = gr && { k: x.el.dataset.k, r: gr };
  const { c, id, key } = x, [k, v = ''] = over.dataset.drop.split(':');
  if (k === 'tray') return tx(W.dropOps(key), 'Taken out of the week');
  if (k === 'slot') { const s = toHM(at); return c === 'w' ? tx(W.moveOps(key, v, s), `${v === today() ? 'Today' : fmt(v, { weekday: 'long' })} at ${s}`) : tx(fresh(c, id, x.len, v, s), `Placed at ${s}`) }
  if (k === 'date') {
    if (c === 'w') { const b = W.find(key), d = b ? b.d : key.split(':')[2], y = W.items(d).find(z => z.key === key); if (y && d !== v) tx(W.moveOps(key, v, toHM(y.s)), `Moved to ${lower(nice(v))}`); return }
    if (x.el.dataset.m) { const it = W.demand(monday(v), []).find(z => z.c === c && z.i === id), l = W.items(v).filter(y => !(y.cal && y.e - y.s > 600)).map(y => [y.s, y.e]), s = W.slot(l, x.len, [...W.windows({ stat: M.tagsOf({ c, i: id }).s || it?.stat || '', when: S[c]?.[id]?.when || '' }, v), [480, 1320]], v === today() ? W.nowMin() + 5 : 0); return s < 0 ? toast(`No gap that long on ${lower(nice(v))}.`) : tx(fresh(c, id, x.len, v, toHM(s)), `Placed ${lower(nice(v))} at ${toHM(s)}`) }
    return M.moveTo(c, id, v, x.from);
  }
  if (k === 'stage') { const p = S.pipeline[id]; if (p && p.stage !== v) v === 'applied' ? tx(...M.applyOps([p])) : tx([[c, id, M.stageOp(p, v)]], `Moved to ${STAGES[p.track].find(s => s[0] === v)[1]}`); if (p && p.stage !== v) offered(id, v); return }
  const t = S.tasks[id]; if (!t) return; const order = between(over, x.el, e.clientY);
  if (k === 'status') { const ops = t.status === v ? [['tasks', id, t]] : M.statusOps(t, v); ops[0][2] = { ...ops[0][2], order }; tx(ops, t.status === v ? '' : v === 'done' ? M.doneMsg(t) : `Moved to ${COLS.find(q => q[0] === v)[1]}`) }
  if (k === 'proj') { const p = S.projects[v]; tx([['tasks', id, { ...t, order, project: v, ...(p && t.project !== v && { stat: p.stat }) }]], t.project === v ? '' : p ? `Now in ${p.title}` : 'Out of its project') }
  if (k === 'pillar') tx([['tasks', id, { ...t, order, stat: v }]], t.stat === v ? '' : v ? `Now under ${statName[v]}` : 'No pillar');
});

/* an empty spot in the calendar, pressed */
document.addEventListener('click', e => {
  if (noClick || e.target.closest('button,a,input,summary,.blk,.ev')) return; const c = e.target.closest('[data-new]'), m = !c && e.target.closest('.month .day');
  if (c) { const s = Math.max(0, Math.min(1410, Math.floor(((e.clientY - c.getBoundingClientRect().top) / M.HOUR * 60 + c.dataset.lo * 60) / 30) * 30)); return act(`slotnew:${c.dataset.new}:${toHM(s)}`) }
  if (m) { const d = m.dataset.drop.slice(5); act(innerWidth < 760 ? 'goday:' + d : 'new:tasks:due=' + d) }
});

/* bring the run into view, ready for Enter */
const toRun = () => setTimeout(() => { const b = $('#move .btn.go') || $('#move button'); if (!b) return; b.focus({ preventScroll: true }); const r = $('#move').getBoundingClientRect(); if (r.top < 60 || r.top > innerHeight * .6) scrollBy(0, r.top - 90) }, 30);

/* ---------- motion ----------
   Things that stay on the page glide to where they now belong, a tile fills to its new level, and a pressed button springs
   back. All of it is skipped when the device asks for less motion. */
const SPRING = CSS.supports('transition-timing-function', 'linear(0,1)') ? 'linear(0,.009 1.5%,.105 5.5%,.36 12%,.66 20%,.87 28%,.98 36%,1.03 45%,1.036 51%,1.024 60%,1.006 74%,1)' : 'cubic-bezier(.2,.9,.3,1.15)', calmly = () => still0.matches || !document.body.animate;
const rects = root => { const o = {}; for (const e of $$('[data-k]', root)) { const r = e.getBoundingClientRect(); if (r.width && r.bottom > -300 && r.top < innerHeight + 300) o[e.dataset.k] = { r, done: e.classList.contains('isdone') } } return o };
const picks = root => { const o = {}; for (const g of $$('.seg,.chips', root)) { const b = $('[aria-pressed=true]', g), k = g.getAttribute('aria-label'); if (b && k) o[k] = [b.offsetLeft, b.offsetWidth] } return o };
const levels = root => $$('.pool,.liq,.meter>i', root).map(e => e.style.height || e.style.width);
function glide(root, was) {
  if (calmly()) return; const now = $$('[data-k]', root), born = now.filter(e => !was.at[e.dataset.k]); if (landed) { was.at[landed.k] = { ...was.at[landed.k], r: landed.r }; landed = null }
  for (const e of now) {
    const o = was.at[e.dataset.k]; if (!o) { if (born.length < 14 && Object.keys(was.at).length) e.animate([{ opacity: 0, scale: .94 }, { opacity: 1, scale: 1 }], { duration: 320, easing: SPRING }); continue }
    if (!o.done && o.done !== undefined && e.classList.contains('isdone')) e.classList.add('just'); const r = e.getBoundingClientRect(), x = o.r.left - r.left, y = o.r.top - r.top; if (Math.abs(x) + Math.abs(y) > 1.5 && r.top < innerHeight + 200) e.animate([{ translate: `${x}px ${y}px` }, { translate: '0 0' }], { duration: 480, easing: SPRING });
  }
  const p = picks(root); for (const k in p) { const o = was.pick[k]; if (o && (o[0] !== p[k][0] || o[1] !== p[k][1])) { const b = $$('.seg,.chips', root).find(g => g.getAttribute('aria-label') === k)?.querySelector('[aria-pressed=true]'); try { b?.animate([{ transform: `translateX(${o[0] - p[k][0]}px) scaleX(${o[1] / p[k][1]})` }, { transform: 'none' }], { duration: 420, easing: SPRING, pseudoElement: '::before' }) } catch { } } }
  const l = $$('.pool,.liq,.meter>i', root); if (l.length === was.lvl.length) l.forEach((e, i) => { const f = e.style.height ? 'height' : 'width'; if (e.style[f] !== was.lvl[i]) e.animate([{ [f]: was.lvl[i] }, { [f]: e.style[f] }], { duration: 900, easing: 'cubic-bezier(.3,.1,.1,1)' }) });
}
let hit = null; const buzz = b => { hit = { a: b.dataset.act, t: Date.now() } };
const bounce = root => { if (!hit || calmly()) return; const { a, t } = hit; hit = null; if (Date.now() - t > 160) return; const e = $$('[data-act]', root).find(x => x.dataset.act === a); if (e && !e.matches('input')) e.animate([{ scale: .93 }, { scale: 1 }], { duration: 420, easing: SPRING }) };
/* the lens slides under the section you are in */
function lens(nav, inst) { const a = $('[aria-current]', nav), l = $('.lens', nav); if (!l) return; l.style.opacity = a ? 1 : 0; if (!a) return; if (inst) l.style.transition = 'none'; l.style.width = a.offsetWidth + 'px'; l.style.transform = `translateX(${a.offsetLeft}px)`; if (inst) { l.offsetWidth; l.style.transition = '' } }

/* ---------- drawing the page ---------- */
let shown = '', grid = '', stale = false, wide = innerWidth, press = 0, pr = 0;
/* news waits for a press to finish. Without this the button under a finger is swapped for a new one and the tap is lost */
const calm = () => { press = 0; if (owe) render(); else if (stale) render(true) };
addEventListener('pointerdown', () => { press = 1; clearTimeout(pr); pr = setTimeout(calm, 1500) }, true);
for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => { clearTimeout(pr); pr = setTimeout(calm, 60) }, true);
const oops = `<div class="in"><h1>This screen could not be drawn</h1><p>Your data is safe and the other screens still work. If it happens again, open Settings and go back to a safety copy.</p><div class="acts">${btn('settings', 'Open settings', 'go')}</div></div>`;
function render(remote) {
  if (!st.ready) return; calFresh(); const root = $('#view'), f = document.activeElement, typing = root.contains(f) && /INPUT|TEXTAREA|SELECT/.test(f.tagName) && f.type !== 'checkbox';
  if (half && !boxed) whole(); if (boxed) { clearTimeout(owe); owe = setTimeout(() => press || render(), 120); return }
  if (remote && (press || typing || dr || dlg.open)) { stale = true; return } stale = false; clearTimeout(owe); owe = 0; hideTip();
  const v = view(), page = v + '/' + ui.at, same = shown === page, first = !shown, keep = {}, gw = $('#gwrap'), hw = $('#hwrap'), bx = $('.board')?.scrollLeft, planning = v === 'plan' && ui.pmode; if (planning !== 'timeline') ui.what = null;
  if (same) $$('input[id],textarea[id],#mKind,#folkE', root).forEach(e => { if (e.type !== 'checkbox' && e.value !== e.defaultValue && (e === f || !e.dataset.day && !e.dataset.note)) keep[e.id] = e.value }); if (gw) ui.gx = [gw.scrollLeft, gw.scrollTop]; const hx = hw && [hw.scrollLeft, hw.scrollTop], was = same && { at: rects(root), pick: picks(root), lvl: levels(root) };
  const fid = root.contains(f) && (f.id ? '#' + CSS.escape(f.id) : f.dataset.act ? `[data-act="${CSS.escape(f.dataset.act)}"]` : ''), sel = typing && /text|search|url|textarea/.test(f.type) ? f.selectionStart : null, seen0 = $$('details[open]', root).map(d => $('summary', d)?.textContent);
  if (v !== 'today') ui.fill = null; let h; try { h = V[v]() } catch (e) { console.error(e); h = oops } root.innerHTML = h; root.className = 'v-' + v + (planning ? ' p-' + planning : ''); shown = page; if (same) for (const d of $$('details', root)) if (seen0.includes($('summary', d)?.textContent)) d.open = true;
  if (same) { for (const k in keep) { const e = $('#' + CSS.escape(k)); if (e) e.value = keep[k] } if (fid) { const e = $(fid, root); e?.focus({ preventScroll: true }); if (sel != null) try { e.setSelectionRange(sel, sel) } catch { } } if (bx) { const b = $('.board'); if (b) b.scrollLeft = bx } if (v === 'today') readQuick() } else { scrollTo({ top: 0, behavior: 'instant' }); if (!first && !calmly()) root.animate([{ opacity: 0, translate: '0 8px' }, { opacity: 1, translate: '0 0' }], { duration: 260, easing: 'cubic-bezier(.2,.7,.2,1)' }) }
  /* a row of choices that is wider than the screen shows the chosen one */
  for (const g of $$('.seg,.chips', root)) if (g.scrollWidth > g.clientWidth + 4) { const b = $('[aria-pressed=true]', g); if (b) g.scrollLeft = b.offsetLeft - (g.clientWidth - b.offsetWidth) / 2 }
  const bd = $('.board'); if (bd && innerWidth < 760 && planning === 'board' && grid !== 'board') bd.scrollLeft = $$('.col', bd)[1].offsetLeft - 16;
  const g = $('#gwrap'); if (g) { if (same && ui.gx) [g.scrollLeft, g.scrollTop] = ui.gx; else g.scrollLeft = Math.max(0, parseFloat($('#gnow').style.left) - 60) }
  /* the week keeps its place, and opens on today */
  const w = $('#hwrap'), wk = w ? planning + monday(ui.date) : planning === 'board' ? 'board' : ''; if (w) { if (wk === grid && hx) [w.scrollLeft, w.scrollTop] = hx; else { const n = $('.hday.is-now', w); if (n && w.scrollWidth > w.clientWidth) w.scrollLeft = n.offsetLeft - $('.gut', w).offsetWidth; const l = $('#nowl', w); if (l && w.scrollHeight > w.clientHeight) w.scrollTop = Math.max(0, l.offsetTop - 120) } } grid = wk;
  $$('#nav a,#tabs a').forEach(a => { a.getAttribute('href') === '#' + v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current') }); const nav = $('#nav'), cur = $('[aria-current]', nav), rest = $('#tabs button'); if (cur && !same) nav.scrollLeft = cur.offsetLeft - 60; if (rest) $('#tabs a[aria-current]') ? rest.removeAttribute('aria-current') : rest.setAttribute('aria-current', 'page'); lens(nav, first); lens($('#tabs'), first);
  M.draw(root); if (was) glide(root, was); bounce(root); if (dlg.open) { dayFresh(); winFresh() } L.desktop.tray(); landed = null;
}
hook.render = render;
addEventListener('hashchange', () => { arrive(); if (dlg.open) dlg.close(); render(); $('#view').focus({ preventScroll: true }) });
let rz; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (innerWidth !== wide) { wide = innerWidth; render(true) } M.draw(); lens($('#nav'), 1); lens($('#tabs'), 1) }, 120) });
document.fonts?.ready.then(() => { if (st.ready) { M.draw(); lens($('#nav'), 1) } });
document.addEventListener('focusout', () => setTimeout(() => stale && render(true), 50));
let dayNow = today(), hour = new Date().getHours(); setInterval(() => { const h = new Date().getHours(), turned = h !== hour; hour = h; if (today() !== dayNow) { if (ui.date === dayNow) ui.date = today(); if (ui.hw === dayNow) ui.hw = today(); dayNow = today(); render(true); setTimeout(dailyCopy, 8000); setTimeout(W.auto, 4000) } else if (turned && view() === 'today' || view() === 'today' && !ui.timer && W.items(dayNow).length || view() === 'plan' && ['day', 'week'].includes(ui.pmode)) render(true) }, 6e4);

/* ---------- starting up ---------- */
let draft = null;
/* put back what was being typed if a new version of the page loads */
function restoreDraft() { const d = draft; draft = null; if (!d?.v) return; if (d.d) { if (d.d.startsWith('ask:')) askDlg(''); else if (d.d === 'triage') return; else act(d.d) } for (const k in d.v) { const e = $('#' + CSS.escape(k)); if (!e) continue; if (e.type === 'checkbox') e.checked = !!d.v[k]; else e.value = d.v[k]; if (e.dataset.day) e.dispatchEvent(new Event('change', { bubbles: true })) } if (ed) whens() }
function snapshot() { flush(); const v = {}, inD = dlg.open; $$('input[id],textarea[id],select[id]', inD ? dlg : $('#view')).forEach(e => { if (e.type === 'file' || e.dataset.note || e.dataset.ui || e.dataset.act) return; const c = e.type === 'checkbox', now = c ? e.checked : e.value, was = c ? e.defaultChecked : e.tagName === 'SELECT' ? ([...e.options].find(o => o.defaultSelected) || e.options[0])?.value : e.defaultValue; if (now !== was) v[e.id] = now }); return { d: inD ? ui.dlg : '', v } }
const begun = () => { st.ready = true; document.body.classList.remove('loading'); document.body.classList.add('intro'); setTimeout(() => document.body.classList.remove('intro'), 1600); arrive(); render(); restoreDraft(); L.start(); setTimeout(W.auto, 7000) };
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
    if (!live && (got.size === NAMES.length || slowly && got.size && every)) { live = true; clearTimeout(slow); hook.status(''); if (!st.ready) begun(); else if (st.news) redraw(); M.resend(!old && Date.now() - t0 < 6000); setTimeout(dailyCopy, 8000); setTimeout(W.auto, 5000) }
    else if (!st.ready && every && kept && (all('goals').length || all('tasks').length) && all('settings').length) { M.showOut(); begun(); hook.status('Checking for newer data') }
    else if (st.news && st.ready) redraw();
  };
  const slow = setTimeout(() => { slowly = true; if (st.mode === 'cloud') step(); if (!live) hook.status(st.ready ? 'This is your last saved copy. Your account has not answered yet' : 'Still connecting to your saved data', 1) }, 10000);
  try { st.db = await window.claude.use('db') } catch { st.db = null }
  if (!st.db) { clearTimeout(slow); return bootLocal('Your account storage is not available here. Changes stay in this browser') }
  st.mode = 'cloud'; st.hold = true; old = M.loadOut();
  for (const n of NAMES) st.db.collection(n).onSnapshot(s => { seen.add(n); if (M.absorb(n, s)) got.add(n); else if (s.docs.length) kept = true; step() }, () => { clearTimeout(slow); if (!st.ready) return hook.status('Could not load your saved data. Reload the page to try again', 1); st.hold = true; hook.status('Lost touch with your account. Changes are kept on this device. Reload the page to carry on', 1) });
}
M.app = { $, $$, val, show, toast, go, view, dlg, edit, NEW, startRun, render, remember, set, readLine, runJSON, act, hush };
$('#nav').innerHTML = '<i class="lens"></i>' + Object.entries(VIEWS).map(([k, l]) => `<a href="#${k}">${l}</a>`).join(''); $('#tabs').innerHTML = `<i class="lens"></i>${['today', 'plan', 'projects', 'goals'].map(k => `<a href="#${k}">${ic(k, 24)}<span>${VIEWS[k]}</span></a>`).join('')}<button type="button" data-act="menu">${ic('dots', 24)}<span>More</span></button>`; if (/Mac/.test(navigator.platform)) $('.tools kbd').textContent = '⌘ K';
const hot = window.claude?.hot; hot?.snapshot?.(snapshot); const begin = d => { draft = d; boot() }; hot?.ready ? hot.ready(begin) : begin(hot?.data);
})();
