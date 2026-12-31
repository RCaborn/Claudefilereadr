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

/* ---------- as it is said out loud ----------
   "two hundred pounds" is £200, "half seven" is 7:30, and a run "in 24 minutes and 30 seconds" took 24:30 */
const ONES = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' '), TENS = 'twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
const PAIR = `(?:(?:${TENS.join('|')})(?:[ -](?:${ONES.slice(0, 9).join('|')})\\b)?|${[...ONES].reverse().join('|')})`, ANYNUM = `(?:${[...ONES].reverse().join('|')}|${TENS.join('|')}|hundred|thousand)`, SPOKEN = new RegExp(`\\b(?:(?:an?|\\d[\\d,]*)[ -](?=hundred\\b|thousand\\b))?${ANYNUM}\\b(?:(?:[ -]| and )${ANYNUM}\\b)*`, 'gi');
const UNITS = /^[ -](?:pounds?|quid|grand|steps|k|kms?|kilomet(?:re|er)s?|metres?|miles?|minutes?|mins?|seconds?|secs?|hours?|hrs?|percent|per cent)\b/i, HEAVY = /\b(?:lost|gained|dropped|weigh\w*|lift\w*|bench\w*|squat\w*|deadlift\w*|curl\w*|pressed|dumb-?bells?|kettlebells?)\b/i, RUNS = /\b(?:ran|runs?|running|jog\w*|park ?run|marathon|race|pb|personal best|\d+ ?k)\b/i;
/* 0 when the words are not one number: "seven thirty" is a time */
function value(s) {
  let t = 0, h = 0, last = 0; for (const w of s.toLowerCase().replace(/,/g, '').split(/[\s-]+/)) {
    if (w === 'and') continue; if (w === 'hundred') { if (!h || h > 99) return 0; h *= 100; last = 0; continue } if (w === 'thousand') { t += (h || 1) * 1000; h = 0; last = 0; continue }
    const n = /^an?$/.test(w) ? 1 : /^\d/.test(w) ? +w : ONES.indexOf(w) + 1 || (TENS.indexOf(w) + 2) * 10, k = TENS.includes(w) ? 2 : n > 9 ? 3 : 1; if (last === 1 || last === 3 || last === 2 && k !== 1) return 0; h += n; last = k
  } return t + h;
}
const OVER = '(?=\\s*(?:$|[.,;!?]|(?:and|then|but|today|yesterday|this|last|with|at|on|for|around|round|along)\\b))';
function spoken(s) {
  const run = RUNS.test(s) || /\b(?:five|ten) k\b/i.test(s), at = '\\b(at|by|from|till?|until|around|about|for)\\s+', two = (a, b) => `${a}:${p2(b)}`;
  s = s.replace(new RegExp(`${at}half\\s+(?:(${HOURS12})|(1[0-2]|[1-9]))\\b(?!\\s*(?:hours?|miles?|kms?|k|day)\\b)`, 'gi'), (_, p, w, d) => `${p} ${w ? COUNT[w.toLowerCase()] : d}:30`).replace(new RegExp(`${at}(${HOURS12})[ -](${PAIR})\\b(?![ -](?:${ANYNUM}|pounds?|quid|minutes?|people|times)\\b)`, 'gi'), (a, p, h, m) => value(m) > 9 ? `${p} ${two(COUNT[h.toLowerCase()], value(m))}` : a);
  if (run) s = s.replace(new RegExp(`\\bin\\s+(${PAIR})\\s+(${PAIR})\\b${OVER}`, 'i'), (a, m, n) => value(m) > 9 && value(n) > 9 ? `in ${two(value(m), value(n))}` : a);
  s = s.replace(SPOKEN, (w, i) => { const v = value(w), next = s.slice(i + w.length); return v && (UNITS.test(next) || v > 10 && w === w.toLowerCase() && /^ [a-z]/.test(next)) ? v.toLocaleString('en-GB') : w }).replace(/(\d)\s+k\b/gi, '$1k');
  if (run) s = s.replace(/\b(\d{1,3})\s*(?:minutes?|mins?|m)(?:\s*,)?(?:\s+and)?\s*(\d{1,2})\s*(?:seconds?|secs?|s)\b/i, (_, m, n) => two(m, n)).replace(/\b(\d{1,3})\s+and\s+a\s+half\s+(?:minutes?|mins?)\b/i, '$1:30').replace(new RegExp(`\\bin\\s+(\\d{1,3})\\s*(?:minutes?|mins?)\\s+(?:and\\s+)?([0-5]\\d)\\b${OVER}`, 'i'), 'in $1:$2').replace(new RegExp(`\\bin\\s+(\\d\\d)\\s+([0-5]\\d)\\b${OVER}`, 'i'), 'in $1:$2');
  if (!HEAVY.test(s)) s = s.replace(/\ba tenner\b/gi, '£10').replace(/\ba fiver\b/gi, '£5').replace(/\b(\d+)\s+grand\b/gi, '£$1,000').replace(/(?<![£\d.,])(\d[\d,]*(?:\.\d{1,2})?)\s*(?:pounds?|quid)\b(?:\s+(?:and\s+)?(\d\d)(?:\s*(?:p|pence))?\b(?!\s+times))?/gi, (_, a, b) => `£${a}${b && !a.includes('.') ? '.' + b : ''}`).replace(/\b(spent|paid|for|cost)\s+(\d\d?)\s?(?:p|pence)\b/gi, (_, a, b) => `${a} £0.${p2(b)}`);
  return s;
}
/* how something still to do begins. "Book" and "email" can be names too, so a word after them is asked for */
const DO = /^(?:call|ring|phone|text|email|message|write|reply|respond|send|post|buy|get|order|pick up|collect|drop|book|schedule|arrange|organi[sz]e|plan|prepare|prep|finish|complete|start|begin|draft|edit|review|study|revise|practi[sc]e|learn|watch|listen|go|visit|see|meet|ask|tell|remind|chase|follow up|check|look|find|research|compare|apply|register|sign|enrol|join|cancel|renew|return|pay|transfer|move|set|put|update|fix|repair|build|design|make|create|record|film|upload|publish|launch|ship|test|deploy|clean|tidy|wash|hoover|do|cook|bake|print|scan|fill|submit|sort|pack|unpack|charge|download|install|back up|add|remove|delete|change|switch|turn|take|bring|give|lend|sell|list|run|swim|walk|train|wake|invite|confirm|decide|read|try|open|close)\s+\S/i;
const isTodo = s => { s = s.trim().replace(FILL, ''); return ASK.test(s) || DO.test(s) };

const isAsk = s => { s = s.trim().replace(FILL, ''); return !ASK.test(s) && (/^(?:what|how|why|when|which|who|where|am i|is|are|did|do|does|have|has|should|can|will)\b.*\?$/i.test(s) || /^(?:what (?:should|did|do|have|is|are|can)|how (?:many|much|am|is|are|do|did|long|far|often)|when (?:did|is|do|should)|which (?:goals?|one|projects?|habits?|jobs?|roles?|tasks?|days?) (?:should|is|are|did|do|have|has)|why (?:am|is|are|do|did|have)|am i|should i|did i|have i)\b/i.test(s)) };

/* ---------- a line ---------- */
const MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\b', TH = '(?:st|nd|rd|th)';
const WD = '(mon(?:day)?|tue(?:s(?:day)?)?|wed(?:s|nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\\b(?![\'’]s)(?!\\s+(?:nav|exam|down|through|with|cream|screen|hat|lounger|times|league|papers?|supplement)\\b)', PART = '(?:\\s+(morning|afternoon|evening|night))?';
const WDS = '(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?';
const BY = '(?:\\b(?:on|by|for|before|until|till|due|from|starting)\\s+)?', AT = '(?:\\b(?:at|from|by|before|around|about|until|till)\\s+|@\\s?)?', AP = '\\s?(a\\.?m\\b\\.?|p\\.?m\\b\\.?)';
const SPAN = { morning: '09:00', afternoon: '14:00', evening: '19:00', night: '20:00' };
const FILL = /^(?:(?:um+|uh+|erm*|ok(?:ay)?|so|well|right|and|also|please|then|oh|plus|after that)[\s,]+)+/i, ASK = /^(?:(?:(?:i (?:think|guess|reckon)(?: that)?|maybe|perhaps)\s+)?(?:i|we)(?:['’]ve got to| have got to| have to| need to| want to| got to| forgot to| promised to| agreed to| plan to| hope to| ought to| should| must|['’]d like to| would like to|['’]ll| will|(?:['’]m| am|['’]re| are) going to)|let['’]s|i(?:['’]ve| have)(?: got)?(?= an? )|i(?:['’]m| am)(?= (?!going\b)\w+ing\b)|there(?:['’]s| is)(?= an? )|(?:can you |could you )?(?:please )?(?:remind me (?:to|about|of|that)|add (?:a |another )?(?:task|to-?do|reminder)(?: to| for me to)?)|(?:still )?(?:need|have|got) to|must|remember to|don['’]?t (?:let me )?forget(?: to| about)?|make sure (?:i|to)|to-?do:|task:)\s+/i;
function when(s, now = new Date()) {
  const T = today(), r = {}, nm = now.getHours() * 60 + now.getMinutes(); let m, part = '', said = false;
  const take = (re, ok) => { m = s.match(re instanceof RegExp ? re : new RegExp(re, 'i')); if (!m || ok && !ok(m)) return m = null; s = s.replace(m[0], ' '); return m };
  s = ` ${spoken(s.trim().replace(/^((?:can|could|would|will) you\b.*?)\s*\?+$/i, '$1'))} `.replace(FILL, '').trim(); s = s.replace(FILL, '').replace(/^(?:(?:can|could|would) you\s+)?(?:please\s+)?(?:add|put)\s+(.+?)\s+(?:to|on|in(?:to)?)\s+(?:my|the)\s+(?:to-?\s?do\s+)?(?:list|to-?\s?dos?|tasks|planner|calendar|diary)\b/i, '$1').replace(/^put\s+(?!the\b|my\b|it\b)(.+?)\s+in\s+(?=(?:for|on|at)\s)/i, '$1 ');
  s = s.replace(/^i owe\s+(.+?)\s+(£[\d,.]+)/i, 'Pay $1 $2'); { const k = s.replace(/^add\s+/i, ''); if (k !== s && /^(?:call|ring|phone|email|text|book|buy|pay|send|post|order|finish|write|clean|meet)\s+(?:the|my|an?|some|[A-Z])/.test(k)) s = k } { const k = s.replace(ASK, ''); s = k !== s && /^an? (?!(?:few|lot|bit|couple|week|month|day)\b)/i.test(k) ? k.replace(/^an? /i, '') : k } const full = s;
  /* 1 to 6 is the afternoon and 7 to 11 the morning, unless the words around it say otherwise */
  const pm = h => h < 9 && /\b(?:match|club|quiz|movie|watch|meal|restaurant|comedy|date (?:with|night)|meet|see)\b/i.test(full) && !/\b(?:breakfast|gym|run|morning)\b/i.test(full) ? true : /\b(dinner|drinks?|pub|theatre|cinema|film|gig|concert|party|evening|tonight|night)\b/i.test(full) ? h < 12 : /\b(breakfast|gym|run|swim|wake|alarm|morning|sunrise)\b/i.test(full) ? h < 5 : h < 7;
  const clock = (h, mi, ap) => { let n = +h || COUNT[String(h).toLowerCase()] || 0; if (ap) n = n % 12 + (/^p/i.test(ap.trim()) ? 12 : 0); else if ((String(h).length < 2 || isNaN(h)) && n < 12 && pm(n) || n > 9 && n < 12 && pm(n)) n += 12; return n > 23 ? '' : `${p2(n)}:${mi || '00'}` };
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
  else if (take(`\\b(?:from|between)\\s+(1[0-2]|[1-9])(?:[:.]([0-5]\\d))?\\s+(?:to|and|until|till?)\\s+(1[0-2]|[1-9])(?:[:.]([0-5]\\d))?\\b(?=\\s*(?:$|[.,;]|(?:on|at|with|in|for|tomorrow|today|this|next|every|by|${WDS})\\b))`)) { const a = toMin(clock(m[1], m[2])), b = [toMin(clock(m[3], m[4])), toMin(clock(m[3], m[4], 'pm'))].find(b => b > a); if (b) { r.time = toHM(a); r.mins = b - a } }
  if (!r.mins) { const l = len(s, '(?:\\b(?:for|about|around|roughly|lasting|takes?|taking)\\s+)*'); if (l) { r.mins = l[0]; const first = s.trim().startsWith(l[1].trim()); s = s.replace(l[1], ' '); if (first) s = s.replace(/^\s*(?:on|of|doing)\s+/i, ' ') } }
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
  if (!said && take(`\\b(?:from|between)\\s+(?:(next)\\s+)?${WD}\\s+(?:to|and|until|till?|through)\\s+${WD}`) || !said && take(`\\b(?:on\\s+|by\\s+)?(?:(next)\\s+)?${WD}\\s+or\\s+(?:on\\s+)?${WD}`)) { const a = m[1] ? add(monday(T), 7 + (wd(m[2]) + 6) % 7) : coming(m[2]), b = coming(m[3]); set(b > a ? b : add(b, 7 * Math.ceil((D(a) - D(b) + 1) / 6048e5)), a) }
  else if (!said && take(`\\b(?:from\\s+|between\\s+)?(?:the\\s+)?(\\d{1,2})${TH}?\\s*(?:-|–|to|and|until|till?)\\s*(?:the\\s+)?(\\d{1,2})${TH}?(?:\\s+of)?\\s+${MONTH}(?:\\s+(20\\d\\d))?`, m => +m[1] < +m[2] && date(m[1], month(m[3]), m[4]) && date(m[2], month(m[3]), m[4]))) set(date(m[2], month(m[3]), m[4]), date(m[1], month(m[3]), m[4]));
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
  if (s !== full) { s = s.replace(/\s+(?:at|on|by|for|from|until|and)$/i, '').replace(FILL, '').replace(ASK, ''); tidy() }
  if (r.time && !said && toMin(r.time) < nm - 5) set(add(T, 1));      // that time has gone today
  r.title = /^[a-z][A-Z]/.test(s) ? s : up(s); return r;
}
Object.assign(M, { when, digits, spoken, isTodo, isAsk, leadIn: s => ASK.test(s.trim().replace(FILL, '')) });
})();
