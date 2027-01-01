/* Max27 as an app on this computer: its icon, a place down one side of the screen, nudges, a key that adds from anywhere,
   and a menu by the clock.
   Only the installed window has any of this. Everything is off until it is switched on, asks first, and the page works
   the same without it. It has no access to files or programs, and never asks for it. */
'use strict';
(() => {
const M = window.Max, { LS, S, L, ui, hook, all, plural, today, toMin, open, btn } = M;
const KEY = 'Alt+Shift+M', FILE = LS + '-desk', NEED = { nudge: 'notifications', key: 'shortcuts', tray: 'menu-bar', top: 'overlay' }, COME = ['nudge', 'key', 'tray'], WIDE = 420;
let api = null, state = {}, busy = false, sent = { d: '', k: [] }, drawn = '', keyed = false, room = '', seating = false, sized = 0;
const pref = { nudge: false, key: false, tray: false, top: false, side: '', w: WIDE, am: '09:00', pm: '21:00', off: {} };
try { const p = JSON.parse(localStorage.getItem(FILE)); if (p && typeof p === 'object') { for (const k of Object.keys(NEED)) pref[k] = p[k] === true; if (['left', 'right'].includes(p.side)) pref.side = p.side; if (p.w >= 320 && p.w <= 1200) pref.w = Math.round(p.w); for (const k of ['am', 'pm']) if (/^([01]\d|2[0-3]):[0-5]\d$/.test(p[k])) pref[k] = p[k]; if (p.off && typeof p.off === 'object') pref.off = p.off; if (p.sent && Array.isArray(p.sent.k)) sent = p.sent } } catch { }
const keep = () => { try { localStorage.setItem(FILE, JSON.stringify({ ...pref, sent })) } catch { } };
const can = k => state[NEED[k]] === 'granted', on = k => pref[k] && can(k);
/* switched on here, but a new version of the page has to be allowed again */
const lapsed = () => Object.keys(NEED).filter(k => pref[k] && state[NEED[k]] === 'prompt');

/* ---------- the icon: four tiles with the light of the ones on the page. The top bar in index.html has the same four ---------- */
function icon(size) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.scale(size / 66, size / 66); g.translate(1, 1);
  for (const [x, y, w, h, r, f] of [[0, 0, 37, 37, 12, '#f6d36a'], [41, 0, 23, 23, 9, '#9fd8cc'], [0, 41, 37, 23, 9, '#c6b5ef'], [41, 27, 23, 37, 9, '#f6b3a0']]) {
    g.save(); g.beginPath(); g.roundRect(x, y, w, h, r); g.clip(); g.fillStyle = f; g.fillRect(x, y, w, h);
    const s = g.createLinearGradient(x, y, x + w * .7, y + h); s.addColorStop(0, '#ffffff99'); s.addColorStop(.6, '#ffffff00'); g.fillStyle = s; g.fillRect(x, y, w, h);
    const e = g.createLinearGradient(0, y, 0, y + h); e.addColorStop(0, '#ffffffd9'); e.addColorStop(.5, '#ffffff1f'); g.strokeStyle = e; g.lineWidth = 2.4; g.beginPath(); g.roundRect(x, y, w, h, r); g.stroke(); g.restore();
  }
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

/* ---------- down one side of the screen ----------
   Full height against the left or right edge, at the width it was last dragged to. Placing it needs no permission, so an
   update never undoes it. Staying above other windows does, and changing that reloads the page */
const space = () => `${screen.availWidth}x${screen.availHeight}`;
async function seat(loud) {
  if (!api?.window || !pref.side || document.hidden || seating) return false; seating = true; const was = space();
  try { await api.window.place({ anchor: 'top_' + pref.side, margin: 0, width: Math.min(pref.w, Math.round(screen.availWidth * .6)), height: screen.availHeight }); room = was; return true }
  catch { if (loud) hook.toast('The window could not be moved just now. It will try again when you next open it.'); return false }
  finally { setTimeout(() => seating = false, 600) }
}
/* the screen was turned, or a monitor came or went */
const reseat = () => { if (pref.side && space() !== room) seat() };
/* dragged wider or narrower by hand: keep that. A maximised window is not a width to keep */
function resized() {
  clearTimeout(sized); if (!api || !pref.side) return;
  sized = setTimeout(async () => { if (seating || document.hidden) return; if (space() !== room) return seat(); try { const b = await api.window.getBounds(); if (b.width >= 320 && b.width <= screen.availWidth * .6 && Math.abs(b.width - pref.w) > 2) { pref.w = Math.round(b.width); keep() } } catch { } }, 500);
}
async function above() {
  if (!api?.window || (pref.top && !can('top'))) return;                                             // an update takes it off until it is allowed again
  try { const want = pref.side !== '' && pref.top, { applied } = await api.window.getOptions(); if (!!applied?.alwaysOnTop !== want) await api.window.setOptions(want ? { alwaysOnTop: true } : {}) } catch { }
}
async function side(w) {
  if (!api) return; const was = pref.side; pref.side = ['left', 'right'].includes(w) ? w : ''; pref.off.side = 1; keep(); hook.render(true); fresh();
  if (pref.side) { if (await seat(1)) hook.toast(`Max27 now keeps the ${pref.side} side`) }
  else if (was) await api.window.place({ anchor: 'center', width: Math.min(1200, screen.availWidth - 60), height: Math.min(820, screen.availHeight - 60) }).catch(() => { });
  above();
}

/* ---------- switching it on ---------- */
const NAME = { nudge: 'Nudges', key: 'Add from anywhere', tray: 'Icon by the clock', top: 'Stay above other windows' };
async function look() { try { state = await api.permissions.state() } catch { state = {} } settle() }
function settle() { key(); tray(); above(); fresh(); hook.render(true) }
/* pressed by the person: Claude shows its own question for each one */
async function turnOn(...ks) {
  if (!api) return; for (const k of ks) { pref[k] = true; delete pref.off[k] } if (ks.some(k => COME.includes(k))) pref.off.card = 1; keep();
  try { state = await api.permissions.request(ks.map(k => NEED[k])) } catch { return look() }
  const no = ks.filter(k => !can(k)); settle(); if (!no.length) { hook.toast(ks.length > 1 ? 'All on' : `${NAME[ks[0]]} on`); tick() } else hook.toast(`${no.map(k => NAME[k]).join(', ')} not allowed. You can change that in Settings.`);
}
const box = (k, l, s) => `<label class="check"><input type="checkbox" data-desk="${k}" id="desk_${k}" ${pref[k] && state[NEED[k]] !== 'denied' ? 'checked' : ''} ${['denied', 'unavailable'].includes(state[NEED[k]]) ? 'disabled' : ''}><span>${l}<small>${state[NEED[k]] === 'denied' ? 'Not allowed on this computer. Press Permissions to change that' : state[NEED[k]] === 'unavailable' ? 'Not available on this computer' : pref[k] && !can(k) ? 'Waiting for you to allow it' : s}</small></span></label>`;
const SIDES = [['', 'Off'], ['left', 'Left'], ['right', 'Right']];
const part = () => `<h3>This computer</h3><p class="soft">Keep Max27 down one side of the screen. Drag its edge to change the width, and it remembers.</p><div class="seg" role="group" aria-label="Side of the screen">${SIDES.map(([v, l]) => `<button type="button" id="desk_side${v}" data-act="deskside:${v}" aria-pressed="${pref.side === v}">${l}</button>`).join('')}</div>${pref.side ? box('top', 'Stay above other windows', 'Always in view, but it covers that edge of whatever is behind it') : ''}<p class="soft">These work while Max27 is running. If you quit it, nothing can reach you.</p>${box('nudge', 'Nudge me', 'The first thing of the day, every block ten minutes before, the end of a focus session, and closing the day')}<div class="fg"><label class="f">First thing at<input type="time" id="desk_am" data-desk="am" value="${pref.am}"></label><label class="f">Close the day at<input type="time" id="desk_pm" data-desk="pm" value="${pref.pm}"></label></div>${box('key', 'Add from anywhere', 'Press Alt+Shift+M in any app and the Add window opens')}${box('tray', 'Icon by the clock', 'What is next, add, focus and close the day in one menu')}<div class="acts">${lapsed().length ? btn('deskagain', 'Allow what is waiting', 'small go') : ''}${on('nudge') ? btn('desktest', 'Send a test nudge', 'small') : ''}${Object.values(state).includes('denied') ? btn('deskperm', 'Permissions', 'small') : ''}</div>`;
function fresh() { const b = document.querySelector('#deskbox'); if (!b) return; const h = api ? part() : ''; if (b.was === h) return; const f = document.activeElement, id = b.contains(f) && f.id; b.innerHTML = b.was = h; if (id) document.getElementById(id)?.focus() }
/* one line on Today: install it, switch it on, or allow it again after an update */
const card = () => {
  const c = (h, t, a) => M.notice('s-fulfilment', 'today', h, t, a);
  if (!api) return L.app === 'available' && !pref.off.install ? c('Put Max27 on this computer.', 'It gets its own window and icon, and can nudge you.', btn('install', 'Install', 'go') + btn('deskoff:install', 'Not now', 'quiet')) : '';
  if (lapsed().length) return c('Max27 was updated.', `${lapsed().map(k => NAME[k]).join(', ')} ${lapsed().length > 1 || lapsed()[0] === 'nudge' ? 'need' : 'needs'} your OK again.`, btn('deskagain', 'Allow', 'go') + btn('deskoff:lapsed', 'Turn off', 'quiet'));
  if (!pref.side && !pref.off.side) return c('Keep Max27 down one side.', 'Full height, in the same place each time it opens.', btn('deskside:left', 'Left', 'go') + btn('deskside:right', 'Right', 'go') + btn('deskoff:side', 'Not now', 'quiet'));
  return !pref.off.card && COME.some(k => state[NEED[k]] === 'prompt') ? c('Let Max27 come to you.', 'Nudges, Alt+Shift+M to add from any app, and a menu by the clock. Claude asks about each one.', btn('deskall', 'Turn on', 'go') + btn('deskoff:card', 'Not now', 'quiet')) : '';
};
function change(k, x) {
  if (k === 'am' || k === 'pm') { if (/^\d\d:\d\d$/.test(x.value)) { pref[k] = x.value; sent.k = sent.k.filter(y => y !== k); keep(); hook.toast('Saved') } return }
  if (x.checked) return turnOn(k); pref[k] = false; keep(); settle();
}
const acts = {
  deskside: side, deskall: () => turnOn(...COME.filter(k => ['prompt', 'granted'].includes(state[NEED[k]]))), deskagain: () => turnOn(...lapsed()),
  deskoff: w => { if (w === 'lapsed') for (const k of lapsed()) pref[k] = false; else pref.off[w] = 1; keep(); api ? settle() : hook.render() },
  desktest: () => say('This is how a nudge from Max27 looks.').then(() => hook.toast('Sent. If nothing appeared, check Do not disturb and your computer’s notification settings.'), () => look()),
  deskperm: () => api.permissions.manage().then(look, look)
};
async function start(d) {
  api = d; if (d.app?.dock) d.app.dock.setIcon(icon(256)).catch(() => { }); seat(); addEventListener('resize', resized); document.addEventListener('visibilitychange', reseat); await look(); tick(); setInterval(() => { reseat(); tick() }, 20000);
  if (Object.values(state).includes('unavailable')) setTimeout(look, 15000);                         // it can read so while the app is still signing in
}
/* the end of a focus session, if the window is not in front */
const rung = words => { if (api && on('nudge') && !document.hasFocus()) say(words).catch(() => { }) };
L.desktop = { start, card, waits: () => !!api && lapsed().length > 0, change, acts, tray, rung, fresh, due, pref };
})();
