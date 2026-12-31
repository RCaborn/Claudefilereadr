/* Max27 as an app on this computer: its icon, nudges, a key that adds from anywhere, and a menu by the clock.
   Only the installed window has any of this. Everything is off until it is switched on, asks first, and the page works
   the same without it. It has no access to files or programs, and never asks for it. */
'use strict';
(() => {
const M = window.Max, { LS, S, L, ui, hook, all, plural, today, toMin, open, btn } = M;
const KEY = 'Alt+Shift+M', FILE = LS + '-desk', NEED = { nudge: 'notifications', key: 'shortcuts', tray: 'menu-bar' };
let api = null, state = {}, busy = false, sent = { d: '', k: [] }, drawn = '', keyed = false;
const pref = { nudge: false, key: false, tray: false, am: '09:00', pm: '21:00', off: {} };
try { const p = JSON.parse(localStorage.getItem(FILE)); if (p && typeof p === 'object') { for (const k of ['nudge', 'key', 'tray']) pref[k] = p[k] === true; for (const k of ['am', 'pm']) if (/^([01]\d|2[0-3]):[0-5]\d$/.test(p[k])) pref[k] = p[k]; if (p.off && typeof p.off === 'object') pref.off = p.off; if (p.sent && Array.isArray(p.sent.k)) sent = p.sent } } catch { }
const keep = () => { try { localStorage.setItem(FILE, JSON.stringify({ ...pref, sent })) } catch { } };
const can = k => state[NEED[k]] === 'granted', on = k => pref[k] && can(k);
/* switched on here, but a new version of the page has to be allowed again */
const lapsed = () => Object.keys(NEED).filter(k => pref[k] && state[NEED[k]] === 'prompt');

/* ---------- the icon: a dark tile half filled with butter, two small tiles in front ---------- */
function icon(size, tile) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'), k = size / 32 * (tile ? .92 : 1), rr = (x, y, w, h, r, f) => { g.fillStyle = f; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill() };
  if (tile) g.translate(size * .04, size * .04); g.scale(k, k); g.save(); g.beginPath(); g.roundRect(0, 0, 32, 32, 9); g.clip(); g.fillStyle = '#201f1d'; g.fillRect(0, 0, 32, 32);
  g.fillStyle = '#f5d77f'; g.beginPath(); g.moveTo(0, 15.5); g.quadraticCurveTo(16, 11, 32, 15.5); g.lineTo(32, 32); g.lineTo(0, 32); g.fill(); g.restore(); rr(6, 19.5, 9, 7.5, 2.8, '#201f1d'); rr(17, 19.5, 9, 7.5, 2.8, '#fff');
  return c.toDataURL('image/png');
}

/* ---------- nudges ---------- */
const first = () => M.moves()[0], closed = d => { const x = S.days[d]; return !!(x?.win || x?.energy) };
/* what is due to be said now: [key, words, toast it if the window is in front]. A nudge missed by a long way is let go */
function due(d = today(), at = new Date().getHours() * 60 + new Date().getMinutes()) {
  const l = [], within = (t, n) => at >= t && at < t + n, m = first(), n = all('tasks').filter(t => open(t) && t.due && t.due <= d).length;
  if (within(toMin(pref.am), 90)) l.push(['am', m ? `First up: ${M.cutText(m.title, 90)}.${n ? ` ${plural(n, 'task')} due by tonight.` : ''}` : 'Nothing is due. A good day to plan ahead.', 0]);
  if (!closed(d) && within(toMin(pref.pm), 90)) l.push(['pm', `Close the day. ${all('habits').some(h => M.live(h, d)) ? 'Tick your habits, write one line and pick' : 'Write one line and pick'} tomorrow’s first move.`, 0]);
  /* every block on the plan, ten minutes before. Google Calendar sends its own reminders for the events it owns */
  for (const x of M.W.items(d)) if (!x.cal && !x.done && within(x.s - 10, 15)) l.push([`${x.key}:${x.s}`, `${at < x.s ? 'At ' + M.toHM(x.s) : 'Now'}: ${M.cutText(x.title, 120)}`, 1]);
  return l;
}
const say = body => api.notification.show({ body: body.slice(0, 300) });
async function tick() {
  if (busy || !api || !M.st.ready || !on('nudge')) return; busy = true;
  try {
    const T = today(); if (sent.d !== T) sent = { d: T, k: [] };
    for (const [k, words, loud] of due(T)) { if (sent.k.includes(k)) continue; const here = document.hasFocus(); if (here && k === 'pm') continue; sent.k.push(k); keep(); if (!here) await say(words); else if (loud) hook.toast(words) }
  } catch { await look() } finally { busy = false }
}

/* ---------- the menu by the clock ---------- */
const front = s => { api.window.show().catch(() => { }); if (s) hook.act(s) };
function tray() {
  if (!api?.tray) return; if (!on('tray')) { if (drawn) { drawn = ''; api.tray.remove().catch(() => { }) } return }
  const x = ui.timer, m = first(), T = today(), it = x && !x.up && x.list[x.i], tip = x ? x.up ? 'Time is up' : `Focusing${it?.id ? ' on ' + M.cutText(M.nameOf(it), 60) : ''}` : m ? 'Next: ' + M.cutText(m.title, 70) : 'Nothing is waiting on you', sig = tip + T + !!x; if (sig === drawn) return; drawn = sig;
  const item = (label, s) => ({ label, click: () => front(s) });
  api.tray.set({ icon: icon(64), iconIsTemplate: false, toolTip: tip.slice(0, 100), menu: [item(tip.replace(/&/g, '&&'), 'go:today'), { type: 'separator' }, item('Add or log', 'catch'), ...(x ? [item(x.up ? 'Leave it there' : 'Stop and log it', 'stop')] : [item('I have an hour', 'fill:60'), item('Focus for 25 minutes', 'start:25:')]), item('Plan my day', 'goday:' + T), item('Close the day', 'logday:' + T)] }).catch(() => { drawn = ''; look() });
}

/* ---------- the key that works everywhere ---------- */
async function key() {
  if (!api?.globalShortcut || on('key') === keyed) return;
  if (!on('key')) { keyed = false; return api.globalShortcut.unregister(KEY).catch(() => { }) }
  keyed = true; try { if (!await api.globalShortcut.register(KEY, () => front(document.querySelector('#dlg').open ? '' : 'catch'))) throw 0 } catch { keyed = false; pref.key = false; keep(); hook.toast('Alt+Shift+M is taken by another app, so that key is off.') }
}

/* ---------- switching it on ---------- */
const NAME = { nudge: 'Nudges', key: 'Add from anywhere', tray: 'Icon by the clock' };
async function look() { try { state = await api.permissions.state() } catch { state = {} } settle() }
function settle() { key(); tray(); fresh(); hook.render(true) }
/* pressed by the person: Claude shows its own question for each one */
async function turnOn(...ks) {
  if (!api) return; for (const k of ks) { pref[k] = true; delete pref.off[k] } pref.off.card = 1; keep();
  try { state = await api.permissions.request(ks.map(k => NEED[k])) } catch { return look() }
  const no = ks.filter(k => !can(k)); settle(); if (!no.length) { hook.toast(ks.length > 1 ? 'All on' : `${NAME[ks[0]]} on`); tick() } else hook.toast(`${no.map(k => NAME[k]).join(', ')} not allowed. You can change that in Settings.`);
}
const box = (k, l, s) => `<label class="check"><input type="checkbox" data-desk="${k}" id="desk_${k}" ${pref[k] && state[NEED[k]] !== 'denied' ? 'checked' : ''} ${['denied', 'unavailable'].includes(state[NEED[k]]) ? 'disabled' : ''}><span>${l}<small>${state[NEED[k]] === 'denied' ? 'Not allowed on this computer. Press Permissions to change that' : state[NEED[k]] === 'unavailable' ? 'Not available on this computer' : pref[k] && !can(k) ? 'Waiting for you to allow it' : s}</small></span></label>`;
const part = () => `<h3>This computer</h3><p class="soft">These work while Max27 is running. If you quit it, nothing can reach you.</p>${box('nudge', 'Nudge me', 'The first thing of the day, every block ten minutes before, the end of a focus session, and closing the day')}<div class="fg"><label class="f">First thing at<input type="time" id="desk_am" data-desk="am" value="${pref.am}"></label><label class="f">Close the day at<input type="time" id="desk_pm" data-desk="pm" value="${pref.pm}"></label></div>${box('key', 'Add from anywhere', 'Press Alt+Shift+M in any app and the Add window opens')}${box('tray', 'Icon by the clock', 'What is next, add, focus and close the day in one menu')}<div class="acts">${lapsed().length ? btn('deskagain', 'Allow what is waiting', 'small go') : ''}${on('nudge') ? btn('desktest', 'Send a test nudge', 'small') : ''}${Object.values(state).includes('denied') ? btn('deskperm', 'Permissions', 'small') : ''}</div>`;
function fresh() { const b = document.querySelector('#deskbox'); if (!b) return; const h = api ? part() : ''; if (b.was === h) return; const f = document.activeElement, id = b.contains(f) && f.id; b.innerHTML = b.was = h; if (id) document.getElementById(id)?.focus() }
/* one line on Today: install it, switch it on, or allow it again after an update */
const card = () => {
  const c = (h, t, a) => M.notice('s-fulfilment', 'today', h, t, a);
  if (!api) return L.app === 'available' && !pref.off.install ? c('Put Max27 on this computer.', 'It gets its own window and icon, and can nudge you.', btn('install', 'Install', 'go') + btn('deskoff:install', 'Not now', 'quiet')) : '';
  if (lapsed().length) return c('Max27 was updated.', `${lapsed().map(k => NAME[k]).join(', ')} ${lapsed().length > 1 || lapsed()[0] === 'nudge' ? 'need' : 'needs'} your OK again.`, btn('deskagain', 'Allow', 'go') + btn('deskoff:lapsed', 'Turn off', 'quiet'));
  return !pref.off.card && Object.values(NEED).some(n => state[n] === 'prompt') ? c('Let Max27 come to you.', 'Nudges, Alt+Shift+M to add from any app, and a menu by the clock. Claude asks about each one.', btn('deskall', 'Turn on', 'go') + btn('deskoff:card', 'Not now', 'quiet')) : '';
};
function change(k, x) {
  if (k === 'am' || k === 'pm') { if (/^\d\d:\d\d$/.test(x.value)) { pref[k] = x.value; sent.k = sent.k.filter(y => y !== k); keep(); hook.toast('Saved') } return }
  if (x.checked) return turnOn(k); pref[k] = false; keep(); settle();
}
const acts = {
  deskall: () => turnOn(...Object.keys(NEED).filter(k => ['prompt', 'granted'].includes(state[NEED[k]]))), deskagain: () => turnOn(...lapsed()),
  deskoff: w => { if (w === 'lapsed') for (const k of lapsed()) pref[k] = false; else pref.off[w] = 1; keep(); api ? settle() : hook.render() },
  desktest: () => say('This is how a nudge from Max27 looks.').then(() => hook.toast('Sent. If nothing appeared, check Do not disturb and your computer’s notification settings.'), () => look()),
  deskperm: () => api.permissions.manage().then(look, look)
};
async function start(d) {
  api = d; if (d.app?.dock) d.app.dock.setIcon(icon(256, 1)).catch(() => { }); await look(); tick(); setInterval(tick, 20000);
  if (Object.values(state).includes('unavailable')) setTimeout(look, 15000);                         // it can read so while the app is still signing in
}
/* the end of a focus session, if the window is not in front */
const rung = words => { if (api && on('nudge') && !document.hasFocus()) say(words).catch(() => { }) };
L.desktop = { start, card, change, acts, tray, rung, fresh, due };
})();
