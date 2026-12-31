/* Days, times and lengths, read the way people say them: "the day after tomorrow at half past 3 for an hour and a half".
   Each part it understands is taken out of the line, so what is left over is the title. No page code. */
'use strict';
(() => {
const M = window.Max, { p2, up, D, today, add, addMonth, monday, isDate, toMin, toHM } = M;
const MON = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' '), DAY = 'sun mon tue wed thu fri sat'.split(' ');
const COUNT = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, 'twenty-five': 25, thirty: 30, forty: 40, 'forty-five': 45, fifty: 50, sixty: 60, ninety: 90 };
const WORDS = 'an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty(?:[ -]five)?|thirty|forty(?:[ -]five)?|fifty|sixty|ninety', HOURS12 = 'one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve';
const num = (...l) => { const w = l.find(Boolean); return w ? +w || COUNT[w.toLowerCase().replace(' ', '-')] || 0 : 0 };

/* ---------- lengths ---------- */
const HR = `(?:(\\d+(?:\\.\\d+)?)\\s?(?:h|hrs?|hours?)|(${WORDS})\\s+(?:hrs?|hours?))`, MN = `(?:(\\d{1,3})(?:m|\\s?(?:mins?|minutes?))|(\\d{2,3})\\s(?:m)|(${WORDS})\\s+(?:mins?|minutes?))`;
const LEN = [
  ['(?:a\\s+)?half(?:\\s+an?)?[\\s-]+hour', () => 30], ['three[\\s-]+quarters\\s+of\\s+an\\s+hour', () => 45], ['(?:a\\s+)?quarter\\s+of\\s+an\\s+hour', () => 15],
  [`(?:(\\d+)|(${WORDS}))\\s+and\\s+a\\s+half\\s+(?:hrs?|hours?)`, m => num(m[1], m[2]) * 60 + 30], [`${HR}\\s+and\\s+a\\s+half`, m => num(m[1], m[2]) * 60 + 30],
  ['(\\d{1,2})h\\s?([0-5]\\d)(?:\\s?m(?:ins?)?)?', m => m[1] * 60 + +m[2]], [`${HR}(?:\\s*,|\\s+and)?\\s*${MN}`, m => num(m[1], m[2]) * 60 + num(m[3], m[4], m[5])], [HR, m => num(m[1], m[2]) * 60], [MN, m => num(m[1], m[2], m[3])]
].map(([r, f]) => [r, f]);
const len = (s, pre) => { for (const [r, f] of LEN) { const m = s.match(new RegExp(`(?<![\\w.£$:/-])${pre}${r}(?![\\w])`, 'i')); if (m) { const n = Math.round(f(m)); if (n > 0 && n <= 720) return [n, m[0]] } } return null };
/* "an hour and a half" as "90m", wherever it stands in a line about something done */
const digits = s => { for (let i = 0; i < 6; i++) { let hit = null; for (const [r, f] of LEN) { const m = s.match(new RegExp(`(?<![\\w.£$:/-])${r}(?![\\w])`, 'i')); if (m && !/^\d+m$/.test(m[0])) { const n = Math.round(f(m)); if (n > 0 && n <= 1440) { hit = [m[0], n]; break } } } if (!hit) break; s = s.replace(hit[0], `${hit[1]}m`) } return s };

/* ---------- a line ---------- */
const MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\b', TH = '(?:st|nd|rd|th)';
const WD = '(mon(?:day)?|tue(?:s(?:day)?)?|wed(?:s|nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\\b(?![\'’]s)(?!\\s+(?:nav|exam|down|through|with|cream|screen|hat|lounger)\\b)', PART = '(?:\\s+(morning|afternoon|evening|night))?';
const BY = '(?:\\b(?:on|by|for|before|until|till|due|from|starting)\\s+)?', AT = '(?:\\b(?:at|from|by|before|around|about|until|till)\\s+|@\\s?)?', AP = '\\s?(a\\.?m\\b\\.?|p\\.?m\\b\\.?)';
const SPAN = { morning: '09:00', afternoon: '14:00', evening: '19:00', night: '20:00' };
const FILL = /^(?:(?:um+|uh+|erm*|ok(?:ay)?|so|well|right|and|also|please|then)[\s,]+)+/i, ASK = /^(?:i(?:['’]ve got to| have got to| have to| need to| want to| should| must|['’]d like to| would like to)|(?:can you |could you )?(?:please )?(?:remind me to|add (?:a |another )?(?:task|to-?do|reminder)(?: to| for me to)?)|remember to|don['’]?t (?:let me )?forget to|make sure (?:i|to)|to-?do:|task:)\s+/i;
function when(s, now = new Date()) {
  const T = today(), r = {}, nm = now.getHours() * 60 + now.getMinutes(); let m, part = '', said = false;
  const take = (re, ok) => { m = s.match(re instanceof RegExp ? re : new RegExp(re, 'i')); if (!m || ok && !ok(m)) return m = null; s = s.replace(m[0], ' '); return m };
  s = ` ${s.trim()} `.replace(FILL, '').trim(); s = s.replace(FILL, '').replace(ASK, ''); const full = s;
  /* 1 to 6 is the afternoon and 7 to 11 the morning, unless the words around it say otherwise */
  const pm = h => /\b(dinner|drinks?|pub|theatre|cinema|film|gig|concert|party|evening|tonight|night)\b/i.test(full) ? h < 12 : /\b(breakfast|gym|run|swim|wake|alarm|morning|sunrise)\b/i.test(full) ? h < 5 : h < 7;
  const clock = (h, mi, ap) => { let n = +h || COUNT[String(h).toLowerCase()] || 0; if (ap) n = n % 12 + (/^p/i.test(ap.trim()) ? 12 : 0); else if (String(h).length < 2 && n < 12 && pm(n) || n > 9 && n < 12 && pm(n)) n += 12; return n > 23 ? '' : `${p2(n)}:${mi || '00'}` };
  const set = (due, start) => { said = true; r.due = due; if (start && start > T) r.start = start }, wd = w => DAY.indexOf(w.slice(0, 3).toLowerCase()), coming = w => add(T, ((wd(w) - D(T).getDay() + 7) % 7) || 7), month = w => MON.indexOf(w.slice(0, 3).toLowerCase()) + 1;
  const date = (d, k, y) => { const yr = y ? +(String(y).length < 3 ? '20' + y : y) : +T.slice(0, 4); let v = `${yr}-${p2(k)}-${p2(d)}`; if (!y && v < T) v = `${yr + 1}${v.slice(4)}`; return isDate(v) ? v : '' }, nth = d => { let k = T.slice(0, 7); if (+T.slice(8) > d) k = addMonth(k + '-01', 1).slice(0, 7); for (let i = 0; i < 3 && !isDate(`${k}-${p2(d)}`); i++) k = addMonth(k + '-01', 1).slice(0, 7); return `${k}-${p2(d)}` }, last = first => add(addMonth(first, 1), -1), sun = add(monday(T), 6);

  /* from now: "in 20 minutes", "in 3 days", "in a week's time" */
  if (take(`\\bin\\s+(?:(half)\\s+an\\s+hour|(?:(\\d+)|(${WORDS}))\\s+(minutes?|mins?|hours?|hrs?|days?|weeks?|months?))(?:['’]?s?['’]?\\s+time)?\\b`, m => m[1] || !/^[hm]/i.test(m[4]) || /^mo/i.test(m[4]) || num(m[2], m[3]) * (/^h/i.test(m[4]) ? 60 : 1) <= 720)) {
    const n = num(m[2], m[3]), u = (m[4] || '').toLowerCase(); if (m[1] || /^(mi|h)/.test(u)) { const at = Math.ceil((nm + (m[1] ? 30 : n * (u[0] === 'h' ? 60 : 1))) / 5) * 5; r.time = toHM(at % 1440); set(add(T, at >= 1440 ? 1 : 0)) } else set(u.startsWith('mo') ? addMonth(T, n) : add(T, n * (u[0] === 'w' ? 7 : 1)));
  } else if (take(`\\b(?:(\\d+)|(${WORDS}))\\s+(days?|weeks?)\\s+(?:from\\s+(?:now|today))\\b`)) set(add(T, num(m[1], m[2]) * (/^w/i.test(m[3]) ? 7 : 1)));

  /* "7pm to 10pm", "2-4pm", "14:00 to 15:30" */
  const TO = '\\s*(?:-|–|—|\\bto\\b|\\btill?\\b|\\buntil\\b)\\s*';
  if (take(`(?<![\\w:.£/-])${AT}(1[0-2]|[1-9])(?:[:.]([0-5]\\d))?(?:${AP})?${TO}(1[0-2]|[1-9])(?:[:.]([0-5]\\d))?${AP}`)) { const b = clock(m[4], m[5], m[6]); let a = clock(m[1], m[2], m[3] || m[6]); if (toMin(a) >= toMin(b)) a = clock(m[1], m[2], m[3] || 'am'); r.time = a; if (toMin(b) > toMin(a)) r.mins = toMin(b) - toMin(a) }
  else if (take(`(?<![\\w:.£/-])${AT}([01]?\\d|2[0-3]):([0-5]\\d)${TO}([01]?\\d|2[0-3]):([0-5]\\d)(?!\\d)`)) { r.time = `${p2(m[1])}:${m[2]}`; const n = toMin(`${p2(m[3])}:${m[4]}`) - toMin(r.time); if (n > 0) r.mins = n }
  if (!r.mins) { const l = len(s, '(?:\\b(?:for|about|around|roughly|lasting|takes?|taking)\\s+)*'); if (l) { r.mins = l[0]; s = s.replace(l[1], ' ') } }
  if (!r.time) {
    if (take(`(?<![\\w:.£/-])${AT}(1[0-2]|0?[1-9])(?:[:.]([0-5]\\d))?${AP}`) || take(`(?<![\\w:.£/-])${AT}([01]?\\d|2[0-3]):([0-5]\\d)(?!\\d)`)) r.time = clock(m[1], m[2], m[3]);
    else if (take(`${AT}\\b(half|quarter)\\s+(past|to)\\s+(?:(\\d{1,2})|(${HOURS12}))\\b(?:${AP})?`)) { const h = m[3] || m[4], t = toMin(clock(h, '', m[5])); r.time = toHM(t + (/half/i.test(m[1]) ? 30 : 15) * (/past/i.test(m[2]) ? 1 : -1)) }
    else if (take(`${AT}\\b(?:(\\d{1,2})|(${HOURS12}))\\s?o['’]?\\s?clock\\b`)) r.time = clock(m[1] || m[2]); else if (take(`${AT}\\b(?:noon|midday)\\b`)) r.time = '12:00';
  }

  /* how often */
  if (take(/\b(?:every|each)\s+(day|morning|afternoon|evening|night)\b/i)) { r.repeat = 'daily'; part = SPAN[m[1].toLowerCase()] ? m[1] : '' } else if (take(/\b(?:every|each)\s+week\b/i)) r.repeat = 'weekly';
  else if (take(`\\b(?:on\\s+)?(?:the\\s+)?(\\d{1,2})${TH}\\s+(?:of\\s+)?(?:every|each)\\s+month\\b`)) { r.repeat = 'monthly'; set(nth(+m[1])) } else if (take(/\b(?:every|each)\s+month\b/i)) r.repeat = 'monthly';
  else if (take(`\\b(?:every|each)\\s+${WD}${PART}`)) { r.repeat = 'weekly'; set(coming(m[1])); part = m[2] || '' } else if (take(/\b(?:on\s+)?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)s\b(?:\s+(morning|afternoon|evening|night))?/i)) { r.repeat = 'weekly'; set(coming(m[1])); part = m[2] || '' }

  /* which day */
  if (!said) {
    if (take(`${BY}(?:the\\s+)?day\\s+after\\s+tomorrow\\b${PART}`)) { set(add(T, 2)); part = m[1] || '' } else if (take(`${BY}(?:tomorrow|tmrw?|tmw)\\b${PART}`)) { set(add(T, 1)); part = m[1] || '' } else if (take(`${BY}(?:today|tonight)\\b`)) set(T); else if (take(/\bthis\s+(morning|afternoon|evening)\b/i)) { set(T); part = m[1] }
    else if (take(/\b(20\d\d-[01]\d-[0-3]\d)\b/, m => isDate(m[1]))) set(m[1]);
    else if (take(`${BY}(?:${WD},?\\s+)?(?:the\\s+)?(\\d{1,2})${TH}?(?:\\s+of)?\\s+${MONTH}(?:,?\\s+(20\\d\\d))?${PART}`, m => date(m[2], month(m[3]), m[4]))) { set(date(m[2], month(m[3]), m[4])); part = m[5] || '' }
    else if (take(`${BY}(?:${WD},?\\s+)?${MONTH}\\s+(?:the\\s+)?(\\d{1,2})${TH}?\\b(?![:.]\\d|\\s?(?:am|pm|h|m|mins?|hours?|%|k)\\b)${PART}`, m => date(m[3], month(m[2])))) { set(date(m[3], month(m[2]))); part = m[4] || '' }
    else if (take(/(?:\b(?:on|by|for|before|until|due)\s+)?\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d\d))?\b(?!\/)/i, m => m[0].trim() !== '24/7' && date(m[1], m[2], m[3]))) set(date(m[1], m[2], m[3]));
    else if (take(`${BY}${WD}\\s+(?:the\\s+)?(\\d{1,2})${TH}\\b${PART}`)) { set(nth(+m[2])); part = m[3] || '' }
    else if (take(`(?:\\b(?:by|before|at|for|until)\\s+)?(?:the\\s+)?\\bend\\s+of\\s+(?:the\\s+|this\\s+)?(?:(next\\s+)?(week|month)|(year)|${MONTH})`)) set(m[3] ? `${T.slice(0, 4)}-12-31` : m[4] ? last(date(1, month(m[4])) || T) : m[2].toLowerCase() === 'week' ? add(monday(T), (m[1] ? 7 : 0) + (D(T).getDay() % 6 ? 4 : 6)) : last(addMonth(T.slice(0, 7) + '-01', m[1] ? 1 : 0)));
    else if (take(/(?:\b(?:at|on|over|for|by)\s+)?\b(this|the|next)\s+weekend\b(?!\s+(?:away|break|trip|bag))/i)) { const k = /next/i.test(m[1]) ? 7 : 0; set(add(sun, k), add(sun, k - 1)) }
    else if (take(/(?:\b(?:by|for|within)\s+)?\b(this|next)\s+(week|month)\b/i)) { const nx = /next/i.test(m[1]), a = addMonth(T.slice(0, 7) + '-01', 1); /week/i.test(m[2]) ? set(nx ? add(sun, 7) : sun, nx ? add(sun, 1) : '') : set(last(nx ? a : T.slice(0, 7) + '-01'), nx ? a : '') }
    else if (take(`\\ba\\s+week\\s+on\\s+${WD}${PART}`)) { set(add(coming(m[1]), 7)); part = m[2] || '' }
    else if (take(`(?:\\b(?:on|by|for|before|until|till|due|from|starting|this|coming)\\s+)*(?:\\b(next)\\s+)?\\b${WD}${PART}`)) { set(m[1] ? add(monday(T), 7 + (wd(m[2]) + 6) % 7) : coming(m[2])); part = m[3] || '' }
    else if (take(`\\b(?:on|by|before|for|due)\\s+(?:the\\s+)?(\\d{1,2})${TH}\\b(?!\\s+(?:floor|time|draft|round|place|attempt|edition|chapter|birthday|year|century|page|step)\\b)(?:\\s+of\\s+(?:the|this)\\s+month)?${PART}`, m => m[1] > 0 && m[1] < 32)) { set(nth(+m[1])); part = m[2] || '' }
    else if (take(`\\b(in|by|during)\\s+${MONTH}(?:\\s+(20\\d\\d))?`, m => date(1, month(m[2]), m[3]) || date(1, month(m[2])))) { const k = month(m[2]) === +T.slice(5, 7) && !m[3] ? T.slice(0, 7) + '-01' : date(1, month(m[2]), m[3]); /by/i.test(m[1]) ? set(k < T ? last(k) : k) : set(last(k), k) }
  }
  /* what part of the day. Without a day it is the next one still to come */
  if (!r.time && take(/\bin\s+the\s+(morning|afternoon|evening)\b/i)) part = m[1]; if (part && !r.time) { r.time = SPAN[part.toLowerCase()]; if (/night/i.test(part) && r.repeat) r.time = '21:00' }
  const tidy = () => { s = s.replace(/\s+/g, ' ').replace(/\s+([,.;:!?)])/g, '$1').replace(/([,;:])[,.;:]+/g, '$1').replace(/^[\s,.;:–-]+|[\s,;:–-]+$/g, '').replace(/(?:\s*[,;:]\s*)?\.+$/, '').trim() }; tidy();
  if (!r.time && take(`(?<!\\b(?:look|looking|laugh|stare|good|better|bad)\\s)\\bat\\s+(?:(\\d{1,2})|(${HOURS12}))\\s*$`, m => num(m[1], m[2]) < 24)) { r.time = clock(m[1] || m[2]); tidy() }
  /* "Weekly review" keeps its name. "Check in weekly" does not need the word */
  if (!r.repeat) { if (take(/\b(daily|weekly|monthly)$/i)) { r.repeat = m[1].toLowerCase(); tidy() } else if (m = s.match(/^(daily|weekly|monthly)\s+\S/i)) r.repeat = m[1].toLowerCase() }
  if (s !== full) { s = s.replace(/\s+(?:at|on|by|for|from|until|and)$/i, ''); tidy() }
  if (r.time && !said && toMin(r.time) < nm - 5) set(add(T, 1));      // that time has gone today
  r.title = /^[a-z][A-Z]/.test(s) ? s : up(s); return r;
}
Object.assign(M, { when, digits });
})();
