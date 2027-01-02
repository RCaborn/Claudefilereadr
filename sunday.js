/* Max27, the Sunday review, for a scheduled Claude run with the page closed. Nothing on the page loads this file.
   It uses the page's own core.js and week.js, so the numbers, the report and the draft week match what the page would make.
     TZ=Europe/London node sunday.js ask   tasks=FILE goals=FILE ... [events=FILE]            what to write, and the facts
     TZ=Europe/London node sunday.js check answer=FILE tasks=FILE goals=FILE ... [events=FILE]   checks it, prints what to save
   Each FILE holds one saved document a line, {id, data, version}, or is the word none. events is a list of Google events.
   It only reads and prints. It never holds or saves anyone's data. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
global.window = {}; global.localStorage = { getItem: () => null, setItem() { } };
for (const f of ['core.js', 'week.js']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, f), 'utf8'), { filename: f });
const M = window.Max, W = M.W, { S, ext, all, add, diff, today, monday, fmt, toMin, toHM, isDate, one, uid, NAMES } = M;
const say = s => process.stdout.write(s + '\n'), stop = s => { process.stderr.write(s + '\n'); process.exit(1) };
const mode = process.argv[2], arg = Object.fromEntries(process.argv.slice(3).map(a => [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)]));
if (!['ask', 'check'].includes(mode)) stop('Say ask or check first.');

/* ---------- read ---------- */
const NEED = NAMES.filter(n => n !== 'chat'), gone = NEED.filter(n => !(n in arg)); if (gone.length) stop(`Missing: ${gone.join(', ')}. Give every collection, and write none for one that came back empty.`);
const ver = {};
for (const c of NEED) if (arg[c] !== 'none') for (const line of fs.readFileSync(arg[c], 'utf8').split('\n')) {
  if (!line.trim()) continue; let d; try { d = JSON.parse(line) } catch { stop(`${c}: a line is not JSON.`) }
  if (d.tooLarge) stop(`${c}/${d.id} was too large to be listed. Read it with db_get.`); if (!d.id || !d.data) continue;
  const o = M.sound(c, d.id, d.data); if (o) { S[c][d.id] = o; ver[c + '/' + d.id] = d.version }
}
if (!all('goals').length || !S.settings.main) stop('No goals or settings came through, so the read failed. Stop here and write nothing.');

const T = today(), m = W.reportWeek(), next = add(m, 7), end = add(next, 6), p2 = n => String(n).padStart(2, '0');
const local = x => `${x.getFullYear()}-${p2(x.getMonth() + 1)}-${p2(x.getDate())}`, hm = x => `${p2(x.getHours())}:${p2(x.getMinutes())}`;
/* a calendar event over ten hours is not counted as busy by the page, so a long shift goes in as two halves */
const busy = (title, d, a, b) => { const cut = b - a > 600 ? [[a, a + Math.floor((b - a) / 2)], [a + Math.floor((b - a) / 2), b]] : [[a, b]]; for (const [x, y] of cut) ext.events.push({ id: 'x' + ext.events.length, title, a: d, b: d, time: toHM(x), end: y >= 1440 ? '24:00' : toHM(y) }) };
if (arg.events) {
  const l = JSON.parse(fs.readFileSync(arg.events, 'utf8'));
  for (const e of Array.isArray(l) ? l : l.events || []) {
    if (!e?.start?.dateTime || e.status === 'cancelled' || e.transparency === 'transparent' || /^Max27: /.test(e.summary) || /Max27 task /.test(e.description || '')) continue;
    const x = new Date(e.start.dateTime), y = new Date(e.end?.dateTime || e.start.dateTime); if (isNaN(x) || isNaN(y) || y <= x) continue;
    for (let d = local(x); d <= local(y); d = add(d, 1)) { const a = d === local(x) ? toMin(hm(x)) : 0, b = d === local(y) ? toMin(hm(y)) : 1440; if (b > a) busy(String(e.summary || 'Busy').slice(0, 120), d, a, b) }
  }
}
/* the next runs of a repeating task with a set time, such as a weekly shift. The page shows them faintly and does not keep them free */
for (const e of M.entries(end)) if (e.soon && e.c === 'tasks' && e.time && e.b >= next && e.b <= end) { const a = toMin(e.time); busy(e.title, e.b, a, Math.min(1440, a + M.minsOf(S.tasks[e.id]))) }

/* ---------- the week to come ---------- */
const wk = S.weeks[next], theirs = !!wk?.at && wk.review !== wk.at;                                     // arranged on the page since: leave it
/* something with its own day and time, such as a shift, is over once that has passed. It is not work to place again */
const F = W.frame(next), fixed = t => !!(t?.time && t.due && t.due < next), list = W.demand(next, F.keep).filter(x => !(x.c === 'tasks' && fixed(S.tasks[x.i]))), plan = !theirs && F.days.length && list.length && F.cap >= 15;
const clashes = [];
for (let d = next; d <= end; d = add(d, 1)) { const l = W.items(d); l.forEach((x, i) => l.slice(i + 1).forEach(y => { if (x.title !== y.title && y.s < x.e) clashes.push(`${fmt(d, { weekday: 'long', day: 'numeric', month: 'short' })}: ${x.title} (${toHM(x.s)}-${toHM(Math.min(x.e, 1439))}) and ${y.title} (${toHM(y.s)}-${toHM(Math.min(y.e, 1439))})`) })) }

if (mode === 'ask') {
  const logs = M.between(m, add(m, 6)), row = (...x) => x.map(v => v || '-').join(' | ');
  const touched = g => logs.some(e => e.g === g.id || e.c === 'goals' && e.i === g.id) || (g.log || []).some(x => x.d >= m && x.d <= add(m, 6)) || all('tasks').some(t => t.goal === g.id && t.status === 'done' && t.doneAt >= m && t.doneAt <= add(m, 6)) || W.blocksIn(m).some(b => b.c === 'goals' && b.i === g.id && b.done);
  const planned = g => all('tasks').some(t => t.goal === g.id && t.status !== 'done') || W.blocksIn(next).some(b => b.c === 'goals' && b.i === g.id);
  const extra = [
    `Had a set time, so most likely happened even if not ticked. Never call these missed or slipped: ${[...new Set(all('tasks').filter(t => fixed(t) && t.due >= m).map(t => t.title))].join('; ') || 'none'}`,
    `Saved roles ready to apply to: ${M.savedRoles().length}`,
    `Logged on ${Array.from({ length: 7 }, (_, i) => add(m, i)).filter(d => S.days[d]).length} of 7 days. Something not logged may still have happened.`,
    'Their own words, by day (date | energy out of 5 | best thing): ' + (Array.from({ length: 7 }, (_, i) => add(m, i)).filter(d => S.days[d]?.win || S.days[d]?.energy).map(d => row(d, S.days[d].energy, String(S.days[d].win || '').slice(0, 300))).join('; ') || 'none'),
    'Open goals (title | pillar | progress | pace | deadline | moved this week | planned next week):',
    ...all('goals').filter(g => !g.doneAt).map(g => { const p = M.goalPace(g); return row(g.title, g.stat, M.goalSays(g, p) || 'one-off, not done', p.need, g.deadline, touched(g) ? 'yes' : 'no', planned(g) ? 'yes' : 'no') }),
    `Already fixed next week: ${Array.from({ length: 7 }, (_, i) => add(next, i)).flatMap(d => W.items(d).map(x => `${fmt(d, { weekday: 'short' })} ${toHM(x.s)}-${toHM(Math.min(x.e, 1439))} ${x.title}`)).join('; ') || 'nothing'}`,
    `Clashes next week, for the person to settle: ${clashes.join('; ') || 'none'}`].join('\n');
  const q = W.reportPrompt(m).replace('Be honest, warm and specific,', 'Be blunt and specific,').replace('</week>', () => extra + '\n</week>');
  say(`PART 1. THE REPORT, key "report"\n${q}\n\nAlso for the report: compare the week with the open goals. Say what is slipping and by how much, in plain words. Put only real things in "good", even if that is one or none. If the goals cannot all fit the hours there are, say which to start later. A goal nobody has touched in the first weeks of its time is not slipping yet. If there is a clash next week, the first thing in "next" settles it.\n`);
  const undone = W.blocksIn(m).filter(b => !(b.c === 'tasks' && fixed(S.tasks[b.i])) && (b.d < T || b.d === T && toMin(b.s) + b.m <= W.nowMin())).map(b => W.look(b)).filter(x => x && !x.done).map(x => x.title);
  const week = W.weekPrompt(F, list, '').replace(/^Did not happen last week: .*\n/m, '').replace(/^Hours wanted a week: /m, x => (undone.length ? `Planned this week and not ticked: ${undone.slice(0, 10).join('; ')}\n` : '') + x);
  if (plan) say(`PART 2. NEXT WEEK, key "week"\nFollow the "steer" you wrote in part 1.\n${week}\n`);
  say(`ANSWER\nWrite one JSON file: {"report":{...part 1...}${plan ? ',"week":{...part 2...}' : ''}}`);
  if (!plan) say(theirs ? 'They have arranged next week themselves, so there is no part 2.' : 'There is nothing to place next week, or no hours left, so there is no part 2.');
} else {
  let j; try { j = JSON.parse(fs.readFileSync(arg.answer, 'utf8')) } catch (e) { stop(`The answer is not JSON: ${e.message}`) }
  const v = W.readReport(j.report, m), at = new Date().toISOString(), ops = []; if (!v) stop('The report has no headline and no next steps.');
  const put = (c, id, data) => { const n = ver[c + '/' + id]; ops.push({ op: 'set', path: `${c}/${id}`, data, ...(n && { ifVersion: n }) }) };
  put('notes', W.reportOf(m)?.id || uid(), v); let l = [];
  if (plan) {
    l = W.readWeek(j.week?.blocks, F, list); let note = String(j.week?.note || '').trim().slice(0, 400); if (!l.length) { l = W.byRule(F, list); note = 'Placed by rule: what is due first, then evened out over your pillars.' }
    const blocks = { ...Object.fromEntries(F.keep.map(({ id, w, fresh, ...b }) => [id, b])), ...Object.fromEntries(l.map(({ id, k, fresh, w, ...b }) => [id, b])) };
    put('weeks', next, { ...W.weekOf(next), blocks, note, at, steer: '', review: at });
  }
  say(JSON.stringify({ ops, placed: l.sort((a, b) => a.d + a.s < b.d + b.s ? -1 : 1).map(b => `${fmt(b.d, { weekday: 'short' })} ${b.s} ${b.m} min ${W.look(b)?.title}`), hours: one(l.reduce((a, b) => a + b.m, 0) / 60), clashes, left: theirs ? 'They arranged next week themselves, so it was left alone.' : '' }));
}
