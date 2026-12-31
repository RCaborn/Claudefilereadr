/* One line that files itself: "ran 5k 24:30, slept 7.5, spent 12 on lunch, applied to Acme, went to the British Museum".
   Only what has already happened is read here. Everything else is a task. No page code. */
'use strict';
(() => {
const M = window.Max, { S, KINDS, all, cfg, uid, up, plural, today, add, D, fmt, nice, lower, gbp, one, howLong, toHM, toMin, cutText, guess, open, live, how, perOf, inSpan, goalAdd, goalTick, goalPart, potOps, potName, potIs, freeOf, slipOn, gval, recParse, recVal, recBest, recLog, beats, logTo, tagsOf, statusOps, stageOp, applyOps, talkOps } = M;

/* ---------- words ---------- */
const NUMS = { a: 1, an: 1, one: 1, another: 1, once: 1, two: 2, twice: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 }, NUM = '\\d+|an?|one|another|two|three|four|five|six|seven|eight|nine|ten';
const AMT = '(\\d[\\d,]*(?:\\.\\d{1,2})?)', UNIT = '(h|hrs?|hours?|m|mins?|minutes?)\\b', LEN = `(\\d+(?:\\.\\d+)?)\\s*${UNIT}\\s*(?:(\\d{1,2})\\s*(?:m|mins?)\\b)?`;
const wordsOf = s => s.toLowerCase().replace(/(\w)&(\w)/g, '$1$2').replace(/['’]s\b/g, '').replace(/[^\w.+-]+/g, ' ').split(' ').map(w => w.replace(/^\W+|\W+$/g, '')).filter(w => w.length > 1 && !/^(the|an|my|to|of|for|with|on|in|at|and|some|it|this|that)$/.test(w));
const near = (w, b) => b.some(x => x === w || w.length > 2 && x.startsWith(w) || x.length > 3 && w.startsWith(x)), stem = w => w.replace(/ies$/, 'y').replace(/([^s])s$/, '$1'), plain = l => l.filter(w => !/^(\d[\d.,]*|times?|more|again|new|£.*)$/.test(w));
const lowerFirst = s => /^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s, num = v => +String(v).replace(/,/g, '');
/* the best match for a few typed words, or nothing */
function likely(q, l, name) {
  const a = wordsOf(q); let best = null, top = .59; if (!a.length) return null;
  for (const o of l) { const b = wordsOf(name(o)), hit = a.filter(w => near(w, b)).length, n = hit / a.length + hit / (b.length || 1) / 10; if (n > top) { top = n; best = o } }
  return best;
}
/* what a stretch of time was spent on: a project, habit, task or goal, whichever name fits the words best */
function thing(q) {
  let best = null, top = .59; const a = wordsOf(q); if (!a.length) return null;
  for (const [c, l] of [['projects', all('projects')], ['habits', all('habits').filter(h => live(h))], ['tasks', all('tasks').filter(open)], ['goals', all('goals').filter(g => !g.doneAt)]]) for (const o of l) {
    const b = wordsOf(o.title), hit = a.filter(w => near(w, b)).length, n = hit / a.length + hit / (b.length || 1) / 10; if (n > top + .001) { top = n; best = { c, i: o.id, o } } }
  return best;
}
const projectIn = x => all('projects').find(p => wordsOf(p.title).some(w => w.length > 3 && wordsOf(x).includes(w)));

/* ---------- the same thing, said one way ---------- */
const PEAKS = /\b(?:yr wyddfa|snowdon|scafell(?: pike)?|ben nevis|helvellyn|pen y fan|tryfan|cadair idris|skiddaw|great gable|slieve donard|carrauntoohil|arthur['’]?s seat|mam tor|mont blanc|(?:mount|mt) \w+|kilimanjaro|(?:jebel )?toubkal|teide|etna|vesuvius|ben [a-z]+|\w+ munro|(?:a|my first|another) munro)\b/;
const SAY = [
  [/^(?:have )?been (to|for|on|in)\b/, 'went $1'], [/^went (?:wild|sea|cold[ -]water|open[ -]water|lake|river) swimming\b/, 'swam wild'], [/^went (camp|swimm|climb|runn)ing\b/, (_, w) => ({ camp: 'camped', swimm: 'swam', climb: 'climbed', runn: 'ran' })[w]],
  [/^(?:went for|went on|had|did) an? ((?:wild|cold|sea|lake|river|quick|long|short|morning|early|evening) )*swim\b/, (_, w) => 'swam' + (w && /wild|sea|lake|river|cold/.test(w) ? ' wild' : '')],
  [/^(?:(?:did|ran|finished|completed|went to|went for) )?(?:an? |the |my )?(?:first )?park ?run(?=$| in \d| \d+:\d)/, 'ran 5k'], [/^(?:did|finished|completed|went (?:for|on)) an? ((?:\d+(?:\.\d+)? ?(?:km?|miles?|mi)|quick|long|easy|slow|short|morning|evening|lunchtime|recovery|tempo|sunday)(?: \d+(?:\.\d+)? ?(?:km?|miles?|mi))?) run\b/, 'ran $1'],
  [/^(?:did|finished|completed) an? (\d+(?:\.\d+)? ?(?:km?|miles?|mi))(?= in \d| \d+:\d|$)/, 'ran $1'],
  [/^(?:went up|hiked up|walked up|summited|scrambled up|got to the top of|reached the top of)\b/, 'climbed'], [/^moved in ?to (?:my|our|a|the) (?:own |new |first )*(?:place|flat|house|apartment|room|studio|home)\b/, 'moved out'],
  [/^(wrote|finished|completed) (?:an? |my |the )?(?:first |short |little |new )*(?:poem|story|song|sketch|screenplay|novel|novella|haiku|monologue|play)\b/, '$1 something creative'], [/\bdry (?:january|month)\b|\bsober october\b/, 'sober month'],
  [/^made (.+) from scratch\b/, 'made handmade $1'], [/\b(?:fresh|home-?made)(?= pasta)/, 'handmade'], [/^made (\S+) (?:more )?sales?\b/, 'sold $1 things']];
const alike = x => { let s = x.toLowerCase().trim().replace(/^(?:i|we)(?:['’]ve| have)?\s+/, '').replace(/\s+(?:this (?:week|month|year)|in (?:a|one|1|the same) (?:day|go)|in total|so far)$/, ''); for (const [a, b] of SAY) s = s.replace(a, b); return s };
/* "pull ups" and "no spend week" are written the way your own goals and records write them */
const hyphens = x => { for (const c of ['goals', 'records', 'habits']) for (const o of all(c)) for (const w of o.title.toLowerCase().match(/[a-z]+-[a-z]+(?:-[a-z]+)*/g) || []) { const l = w.split('-'); x = x.replace(new RegExp(`\\b${l.join('[ -]?')}\\b`, 'gi'), w) } return x };

/* ---------- goals ----------
   "sold 3 things online", "swam twice", "went to the British Museum": the goals those words move on, and by how many */
const PARKS = /\b(lake district|peak district|snowdonia|eryri|dartmoor|exmoor|yorkshire dales|north york(?:shire)? moors|northumberland|new forest|south downs|(?:norfolk )?broads|pembrokeshire coast|brecon beacons|bannau brycheiniog|cairngorms|loch lomond|trossachs)\b/gi;
const LANDS = /\b(albania|argentina|australia|austria|belgium|bosnia|brazil|bulgaria|cambodia|canada|chile|china|colombia|croatia|cyprus|czechia|czech republic|denmark|egypt|estonia|finland|france|georgia|germany|greece|hungary|iceland|india|indonesia|ireland|israel|italy|japan|jordan|kenya|latvia|lithuania|luxembourg|malaysia|malta|mexico|montenegro|morocco|nepal|netherlands|holland|new zealand|north macedonia|norway|peru|philippines|poland|portugal|romania|serbia|singapore|slovakia|slovenia|south africa|south korea|spain|sri lanka|sweden|switzerland|taiwan|tanzania|thailand|tunisia|turkey|ukraine|usa|america|uruguay|vietnam)\b/gi;
const CITIES = { france: 'paris lyon marseille nice bordeaux chamonix', italy: 'rome milan venice florence naples bologna turin sicily sardinia', spain: 'barcelona madrid seville valencia malaga mallorca majorca ibiza tenerife granada bilbao', portugal: 'lisbon porto madeira faro lagos', germany: 'berlin munich hamburg cologne frankfurt', netherlands: 'amsterdam rotterdam utrecht', belgium: 'brussels bruges ghent antwerp', austria: 'vienna salzburg innsbruck', czechia: 'prague brno', hungary: 'budapest', poland: 'krakow warsaw gdansk wroclaw', greece: 'athens crete corfu santorini mykonos rhodes', croatia: 'dubrovnik zagreb zadar hvar', ireland: 'dublin galway cork', denmark: 'copenhagen', sweden: 'stockholm gothenburg', norway: 'oslo bergen tromso', finland: 'helsinki', iceland: 'reykjavik', switzerland: 'zurich geneva basel interlaken zermatt', turkey: 'istanbul antalya', morocco: 'marrakech marrakesh fez casablanca', japan: 'tokyo kyoto osaka', 'south korea': 'seoul', thailand: 'bangkok phuket', usa: 'boston chicago miami', estonia: 'tallinn', latvia: 'riga', lithuania: 'vilnius', slovenia: 'ljubljana', romania: 'bucharest', bulgaria: 'sofia', serbia: 'belgrade', malta: 'valletta' };
const PLACE = Object.fromEntries(Object.entries(CITIES).flatMap(([k, v]) => v.split(' ').map(c => [c, k])));
const FOOD = /\b(dinner|lunch|breakfast|brunch|supper|tea|meals?|roast|curry|pasta|lasagne|risotto|soup|stew|chilli|pie|pizza|cake|food|pancakes?|tacos|ramen|fry-?up|lamb|chicken|steak|fish|salad)\b/;
const PAST = { swam: 'swim', met: 'meet', gained: 'get', camped: 'camp', cooked: 'cook', hosted: 'host', threw: 'throw', climbed: 'climb', published: 'publish', posted: 'post', journalled: 'journal', journaled: 'journal', sold: 'sell', read: 'read', tried: 'try', visited: 'visit', explored: 'visit', wrote: 'write', made: 'make', baked: 'make', took: 'take', shot: 'take', went: 'go', travelled: 'travel', flew: 'go', drove: 'go', did: 'do', had: 'have', got: 'get', won: 'get', found: 'find', landed: 'find', finished: '', completed: '', saw: 'see', organised: 'organise', arranged: 'organise', grew: 'grow', planted: 'plant', learned: 'learn', learnt: 'learn', launched: 'launch', shipped: 'launch', built: 'build', created: 'make', developed: 'develop', moved: 'move', passed: 'reach', reached: 'reach', filled: 'fill', played: 'play', hiked: 'hike', walked: 'walk' }, SOFT = /^(read|take|make|try|visit|sell|write|go|do|have|get|build|learn|move|travel|meet|see|find|play|plant|walk|post)$/;
/* other verbs that can move on a goal that starts with this one. "Sold a book" is not one read, and "had dinner" is not one hosted */
const KIN = { read: '', take: 'get go do have', get: 'make have win', make: 'write do cook', sell: '', host: 'organise throw have do', try: 'do play go have', visit: 'go travel do see hike walk', go: 'visit do see', travel: 'go visit', turn: 'make meet get', camp: 'go do', cook: 'make do', publish: 'write post do', do: 'have', have: 'do take', write: 'do make', wild: 'swim', swim: 'go do', complete: 'do go walk hike', organise: 'go have do', find: 'get', grow: 'plant make', reach: 'get', learn: 'do', build: 'make do', finish: 'do', climb: 'do', develop: 'build make launch', launch: 'do', fill: '', move: '', give: 'write make do build', journal: '' };
const ANY = /^(days?|weeks?|months?|times?|sessions?|things?|items?|pieces?|people|trips?)$/i, LOOSE = /^(one|another|first|second|new|own|large|big|small|good|proper|great|real|really|strict|strong|stronger|something|more|one-page|whole|full|entire|finally|just|km|kms|k)$/;
const THEN = /^(on|in|at|from|for|of|with|by|to|about|called|named|and|again|this|last|that|which|near|round|around|outside|during|after|before|since|while|my|today|yesterday)$/;      // "a museum in Bath" is one more museum, "the museum shop" is not
const titleOf = g => plain(wordsOf(g.title)), kin = (verb, g) => { const t = g.title.toLowerCase().match(/[a-z]+/)?.[0] || ''; return !verb ? t !== 'sell' : verb === t || titleOf(g).includes(verb) || KIN[t] === undefined || KIN[t].split(' ').includes(verb) };
/* the words a one-off goal can't do without. "Write a talk on bees" needs the talk, and something of what comes after "on" */
function needs(title) {
  let s = title.toLowerCase().replace(/’/g, "'"), or = s.match(/\bsuch as (.+)$/)?.[1]; s = ` ${s} `.split(/[,:;(]|\s(?:that|which|such as|so|i|i'\w+)\s/)[0].trim(); const l = s.split(/\s+/), k = l.indexOf('my'); if (k > 1) l.length = k;
  const verb = KIN[l[0]] !== undefined || Object.values(PAST).includes(l[0]) ? l.shift() : ''; s = l.join(' '); if (verb === 'give') s = s.split(/\b(?:an?|the)\s/).pop(); s = s.replace(/^(?:(?:to|on|at|in|the|an?|my)\s+)+/, '');
  const m = s.match(/^(.+?)\s(on|about|with|in|from|for|of)\s(.+)$/), core = m ? m[1] : s, must = plain(wordsOf(core)).filter(w => !LOOSE.test(w)); return { verb, must, any: /\sor\s/.test(core), or: or ? wordsOf(or) : [], prep: m?.[2] || '', cond: m && m[2] !== 'of' ? plain(wordsOf(m[3])).filter(w => !LOOSE.test(w)) : [], nums: title.match(/\d[\d,.]*/g) || [] };
}
/* q is what came after the verb. Every word of it has to belong to the goal, apart from who with and where */
function ticks(g, verb, q) {
  const n = needs(g.title), all1 = wordsOf(q), own = wordsOf(g.title), who = plain(wordsOf(q.replace(/(^|\s)(?:with|in|at|near|from|to|around|called|for)\s+.+$/, ''))), has = w => near(w, all1), v = n.verb;
  if (!(n.must.length || n.or.length) || !(verb ? verb === v || !v || KIN[v]?.split(' ').includes(verb) : !/^(sell|find|get)$/.test(v))) return false;
  return ((n.any ? n.must.some(has) : n.must.length && n.must.every(has)) || n.or.some(has)) && (!n.cond.length || n.cond.some(has) || n.prep === 'with' && /\bwith\s+\w/.test(q)) && n.nums.every(k => new RegExp(`(?:^|\\D)${k.replace(/\D/g, '\\$&')}(?:\\D|$)`).test(q)) && who.every(w => near(w, own) || LOOSE.test(w));
}
/* what to write beside the number: "went to the British Museum" says British Museum, "took 30 photos in Rome" says In Rome */
function called(x, g) {
  const own = wordsOf(`${g.title} ${g.unit || ''}`).filter(w => !/^\d/.test(w)).map(stem), mine = w => { w = stem(w.toLowerCase().replace(/^\W+|\W+$/g, '')); return w.length > 2 && near(w, own) }, small = /^(the|an?|my|our|to|on|for|in|at|some|another|more|new|again|\d[\d,]*|two|three|four|five|six|seven|eight|nine|ten)$/i;
  let l = x.trim().replace(/^\+\s*/, '').replace(/\s+this (?:week|month|year)$/i, '').replace(/\s+(?:once|twice|\S+ times?)$/i, '').split(/\s+/); if (PAST[l[0].toLowerCase()] !== undefined) l.shift(); let cut = false;
  while (l.length && (mine(l[0]) || (small.test(l[0]) && (!/^(on|in|at|for)$/i.test(l[0]) || !cut && /^(an?|my|the)$/i.test(l[1] || '') && !/^(in|at)$/i.test(l[0]))))) { if (mine(l[0])) cut = true; l.shift() }
  if (l.length < 2 || !/^[A-Z]/.test(l[l.length - 1]) || !/^[A-Z]/.test(l[l.length - 2])) while (l.length && mine(l[l.length - 1])) l.pop(); while (l.length && /^(the|an?|my|our|to|on|for|in|at|with|from|of|and)$/i.test(l[l.length - 1])) l.pop();
  return cutText(up(l.join(' ').replace(/^(?:called|named)\s+/i, '').replace(/[.,;:]+$/, '')), 60);
}
/* a country or a park counts once, however often you go */
const beenTo = (g, k) => (g.log || []).some(e => e.t && e.t.toLowerCase().includes(k));
function places(verb, x, c) {
  if (!/^(go|visit|travel|camp|hike|walk|climb|do|take|have|swim)$/.test(verb)) return []; const s = x.toLowerCase(), out = [], hit = (g, l) => { if (!g || !l.length) return; const fresh = [...new Set(l)].filter(k => !beenTo(g, k)); out.push(fresh.length ? { g, n: fresh.length, t: fresh.map(k => k.replace(/\b[a-z]/g, w => w.toUpperCase()).replace(/^Usa$/, 'USA')).join(', ') } : { g, n: 0, had: l[0].replace(/\b[a-z]/g, w => w.toUpperCase()) }) };
  const land = c.filter(g => /^countr/i.test(g.unit || '')), park = c.filter(g => /^(?:national )?parks?$/i.test(g.unit || '')), towns = /^(go|visit|travel)$/.test(verb) ? s.split(/[^a-z]+/).filter(w => PLACE[w] && new RegExp(`\\b(?:to|in|and|visited|explored)\\s+${w}\\b|^${w}\\b`).test(s)).map(w => PLACE[w]) : [];
  if (land.length === 1) hit(land[0], [...(s.match(LANDS) || []).map(k => ({ holland: 'netherlands', america: 'usa', 'czech republic': 'czechia' })[k] || k), ...towns]); if (park.length === 1) hit(park[0], (s.match(PARKS) || []).map(k => k === 'eryri' ? 'snowdonia' : k)); return out;
}
/* everything one phrase moves on: usually one goal, and with "camped in Snowdonia" two */
const MUSEUMS = /\b(?:tate(?: modern| britain| liverpool| st ives)?|v ?(?:&|and) ?a|national(?: portrait)? gallery|royal academy|saatchi(?: gallery)?|courtauld(?: gallery)?|wallace collection|ashmolean|fitzwilliam|kelvingrove|whitworth|hayward gallery|serpentine(?: gallery)?|art gallery|louvre|orsay|moma|rijksmuseum|uffizi|prado|guggenheim|pompidou)\b(?! museum| shop| caf)/;
const PIECE = /\b(?:chapters?|pages?|half|some|part|parts|bits?)\b/;
function tally(x) {
  let n = 0, s = alike(x); const plus = /^\+\s?\d/.test(s); s = s.replace(/^\+\s?/, '').replace(/\s*\b(once|twice)$/, (_, w) => { n = NUMS[w]; return '' }).replace(new RegExp(`\\s*\\b(${NUM})\\s+times?$`), (_, w) => { n = +w || NUMS[w]; return '' });
  let verb = '', did = '', q = s, raw = ''; if (!plus && !/^another\s/.test(s)) { const m = s.match(/^([a-z]+)\b\s*(.*)$/); if (!m || PAST[m[1]] === undefined) return []; did = m[1]; verb = PAST[did]; raw = m[2]; q = raw.replace(/^(?:to|on|for a|for my|off)\s+/, '') } if (did === 'read' && /^the paper$/.test(q)) return [];
  const l = all('goals').filter(g => !g.doneAt), counts = l.filter(g => how(g) === 'count'), c = counts.filter(g => kin(verb, g) && !(/^books?$/i.test(g.unit || '') && PIECE.test(q))), too = places(verb, x, counts), also = h => { const t = too.filter(p => p.g !== h?.g && p.n); return h ? [h, ...t] : t.length ? t : too.slice(0, 1) };
  if (/^(?:go|visit|see|do)$/.test(verb)) q = q.replace(MUSEUMS, '$& museum'); if (verb === 'climb') q = q.replace(PEAKS, 'mountain'); const once1 = l.find(g => how(g) === 'tick' && n < 2 && ticks(g, verb, q)); if (once1) return also({ g: once1, n: 1, tick: 1 });
  { const g = /^(?:go|visit|see|do)$/.test(verb) ? c.filter(g => /^museums?$/i.test(g.unit || '')) : [], l = g.length === 1 ? [...new Set(x.replace(/^\w+\s+(?:to\s+)?/, '').replace(/\bv ?(?:&|and) ?a\b/gi, 'V_A').split(/\s*(?:,|&|\band\b)\s*/i).filter(k => k === 'V_A' || /\bV_A\b|\bmuseum\b/i.test(k) || new RegExp(MUSEUMS.source, 'i').test(k)).map(k => up(k.replace('V_A', 'V&A').replace(/^(?:both|the)\s+/gi, '').trim())))] : []; if (l.length > 1) return also({ g: g[0], n: l.length, t: l.join(', ') }) }
  const reps = n; if (verb === 'swim') { q = q.replace(/^\d+(?:\.\d+)?\s*(?:kms?|k|m|miles?|metres?|mins?)\b\s*/, ''); if (/\b(pool|lengths?|laps?|baths|leisure centre)\b/.test(q)) return also(null) } const k = !n && q.match(new RegExp(`^(${NUM})\\s+(?:more\\s+)?(.*)$`)); if (k) { n = +k[1] || NUMS[k[1]]; q = k[2] } const said = n; n ||= 1;
  if (verb === 'swim') q = q.replace(/\b(lake|sea|river|loch|lido|ocean|reservoir|tarn|pond)\b/g, 'wild'); const a = plain(wordsOf(q)), at = g => also({ g, n, t: called(x, g) });
  if (verb === 'try' || verb === 'play') { const g = c.filter(g => /^sports?$/i.test(g.unit || '')), k = M.L?.garmin?._.kindOf(q); if (verb === 'try' && g.length === 1 && k && !/^(walk|mind|skip)$/.test(k)) return at(g[0]) }
  if (/\bfriends?\b/.test(q) && !/^(make|get)$/.test(verb) && !/\bnew friends?\b/.test(q)) return also(null);      // seeing a friend is not making one
  /* "cooked dinner for Sam" is cooking for someone, whatever was on the plate */
  const own = verb && /\bfor\s+(?!\d|the (?:week|month)|dinner|lunch|breakfast|tea|myself|me\b|an? hour)/.test(' ' + raw) && (verb !== 'make' || FOOD.test(raw)) ? c.filter(g => / for /i.test(g.title) && !(verb === 'make' && !/^cook/i.test(g.title))) : []; if (own.length === 1) return at(own[0]);
  const of = g => stem((g.unit || '').toLowerCase().split(' ').pop()), named = g => { if (!g.unit) return false; const l = q.split(/[^\w-]+/).filter(Boolean), b = titleOf(g).map(stem); return l.some((w, i) => stem(w) === of(g) && (!l[i + 1] || THEN.test(l[i + 1]) || near(stem(l[i + 1]), b))) }, other = g => g.unit && !ANY.test(g.unit) && !named(g) && a.some(w => stem(w) === of(g)), many = g => a.some(w => stem(w) === of(g) && w !== stem(w));
  /* with a loose verb, such as "had" or "did", all of what the goal is about has to be there: a dinner party, not a dinner */
  const whole = g => !/^(have|do|go|get|make|take)$/.test(verb) || g.title.toLowerCase().startsWith(verb) || /^turn\b/i.test(g.title) || titleOf(g).slice(1).filter(w => !LOOSE.test(w) && !/^(month|year|week)$/.test(w) || ANY.test(g.unit || '') && w === of(g)).slice(0, 3).every(w => near(stem(w), a.map(stem)));
  const unit = c.filter(g => named(g) && !ANY.test(g.unit) && (said || !many(g)) && whole(g)); if (unit.length === 1) return at(unit[0]);
  let best = null, top = .59; const w = [...(verb ? [verb] : []), ...a]; if (!w.length || w.length === 1 && (!verb || SOFT.test(verb))) return also(null);
  for (const g of unit.length ? unit : c) { if (!whole(g) || other(g) || (said > 1 ? !(named(g) || a.some(w => ANY.test(w)) || !a.length || did === g.unit || reps && verb === of(g)) : !said && many(g))) continue; const b = titleOf(g), on = w.filter(x => near(x, b)), hit = on.some(x => !SOFT.test(x) && !ANY.test(x)) ? on.length : 0, v = hit / w.length + hit / (b.length || 1) / 10; if (v > top) { top = v; best = g } } if (best) return at(best);
  /* "published an article" moves on "Publish 3 pieces", and "wrote in my journal" the journal, when only one goal starts or reads that way */
  const lone = l => l.length === 1 ? at(l[0]) : also(null); if (verb && (!SOFT.test(verb) || verb === 'sell' && /\bon\s+\w/.test(q))) return lone(c.filter(g => titleOf(g)[0] === verb && (ANY.test(g.unit || 'times') && !/ for /i.test(g.title) || verb === 'sell' && a.some(w => titleOf(g).includes(w)))));
  return verb && said < 2 && a.length === 1 && a[0].length > 4 && !ANY.test(a[0]) ? lone(c.filter(g => near(a[0], titleOf(g)) && !named(g) && !other(g))) : also(null);
}

/* ---------- something given up ----------
   a line that says you did it is a slip. One that says you did not needs nothing, because the days count by themselves */
const SAME = [[/^(smok|cig|vap|nicotine)/, /\b(cig(?:arette)?s?|fags?|vap(?:e|ed|es|ing)|rollies?|smok(?:e|ed|es|ing))\b/i], [/^(drink|alcohol|sober|booz)/, /\b(dr(?:ank|unk|ink|inking)|beers?|wine|pints?|alcohol|cocktails?)\b/i]];
function slipFor(x) {
  const free = all('goals').filter(g => g.source === 'free' && !g.doneAt), on = free.filter(g => g.from && g.from <= today()), l = on.length ? on : free; if (!l.length) return null; const not = /\b(no|not|never|without|free)\b|n['’]?t\b/i.test(x), told = /^(?:i\s+)?(?:(?:slipped|had|vaped|drank|gave in|caved)\b|smoked(?:\s+(?:an?|one|two|three|some|again|at|with|after|before|in|outside|\d+|cig\w*|weed)\b|$))/i.test(x);
  const g = l.find(g => { const w = wordsOf(g.title), same = SAME.find(([k]) => w.some(y => k.test(y))); return same ? same[1].test(x) : w.some(y => y.length > 4 && !/^(stop|stopping|quit|give|giving|without|month)$/.test(y) && x.toLowerCase().includes(y.slice(0, 5))) }) || (/^(?:i\s+)?slipped/i.test(x) && l.length === 1 ? l[0] : null);
  return g && (told || not) ? { g, not, none: !on.length } : null;
}

/* ---------- jobs ----------
   a saved role is only matched by its employer's name, never by words like "graduate analyst" */
const ROLES = (...st) => all('pipeline').filter(p => p.track === 'job' && st.includes(p.stage)).sort((a, b) => st.indexOf(a.stage) - st.indexOf(b.stage));
function roleFor(q, l = ROLES('saved')) {
  const a = wordsOf(q), dull = /^(global|royal|group|united|national|first|third|british|london|bank|capital|financial)$/;
  const mine = l.filter(p => { const o = wordsOf(p.org || ''), hit = o.filter(w => a.includes(w)).length; return hit && (hit >= Math.min(2, o.length) || a.length === 1 || o[0].length > 4 && !dull.test(o[0]) && a.includes(o[0])) });
  return mine.length > 1 ? likely(q, mine, p => `${p.org} ${p.title}`) || mine[0] : mine[0] || null;
}
const ROLE = /^(.+?)\s+((?:graduate|junior|trainee|analyst|associate|assistant|intern|risk|credit|investment|treasury|operations|research|finance|compliance)\b.*)$/i;
const both = l => l.length > 2 ? `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}` : l.join(' and ');
const orgTitle = q => { const at = q.match(/^(?:(?:the|an?|their)\s+)?(.+?\b(?:role|job|position|scheme|programme|internship|placement|analyst|associate|assistant|manager|graduate|intern))\s+(?:at|with)\s+(.+)$/i); if (at) return { org: up(at[2]), title: up(at[1].replace(/^(?:the|an?|their)\s+/i, '').replace(/(?:^|\s+)(?:new\s+)?(?:role|job|position)$/i, '')) }; const k = q.match(/^(.+?)\s*(?:,| as | for | - |:)\s*(.+)$/i) || q.match(ROLE); return { org: up(k ? k[1] : q), title: k ? up(k[2].replace(/^(?:the|an?|their|its)\s+/i, '').replace(/\s+(?:role|job|position|post|vacancy)$/i, '')) : '' } };
/* "got an interview with Acme on Friday at 2pm", "Acme turned me down", "got an offer from Acme" */
const ROUND = '(?:(?:first|second|third|final|1st|2nd|3rd|phone|video|online|telephone)[\\s-]+(?:round\\s+|stage\\s+)?)*', MOVES = [
  ['interview', new RegExp(`^(?:got|have|landed|secured|(?:got |was |been )?(?:offered|invited (?:to|for)))\\s+(?:an?\\s+|another\\s+|my\\s+|the\\s+)?${ROUND}(?:job\\s+)?interview\\s+(?:with|at|for)\\s+(.+)$`, 'i')], ['interview', new RegExp(`^(.+?)\\s+(?:invited me (?:to|for)|offered me|gave me)\\s+(?:an?\\s+)?${ROUND}interview$`, 'i')], ['interview', /^(.+?)\s+wants? to interview me$/i], ['known', new RegExp(`^(?:an?\\s+|my\\s+|the\\s+)?${ROUND}(?:job\\s+)?interview\\s+(?:with|at|for)\\s+(.+)$`, 'i')],
  ['offer', /^(?:got|had|received|have)\s+(?:an?\s+|the\s+)?(?:job\s+)?offer\s+(?:from|at|by|with)\s+(.+)$/i], ['offer', /^(?:got\s+|was\s+|been\s+)?offered\s+(?:an?|the)\s+(?:job|role|position|place)\s+(?:at|by|with|from)\s+(.+)$/i], ['offer', /^(.+?)\s+(?:(?:made|gave|sent) me an offer|offered me (?:the|a) (?:job|role|position|place))$/i],
  ['closed', /^(?:got\s+|was\s+|been\s+)?(?:rejected|turned down|ghosted)\s+(?:by|from|at)\s+(.+)$/i], ['closed', /^(?:got|had|received)\s+(?:an?\s+|another\s+)?(?:rejection|no)\s+(?:from|by)\s+(.+)$/i], ['closed', /^(.+?)\s+(?:rejected me|turned me down|said no)$/i], ['closed', /^(?:withdrew|pulled out)\s+(?:my\s+application\s+)?(?:from|to|at|of)\s+(.+)$/i],
  ['yes', /^(?:got|landed|secured|(?:was |been )?given)\s+(?:the|a|my|that)\s+(?:new\s+)?(?:\w+\s+)?(?:job|role|position|place)\s+(?:at|with)\s+(.+)$/i], ['yes', /^(?:accepted|said yes to)\s+(?:the\s+|an\s+|my\s+)?(?:job\s+)?offer\s+(?:from|at|with)\s+(.+)$/i], ['yes', /^(?:accepted|said yes to)\s+(.+?)(?:['’]s)?(?:\s+offer)?$/i]];
function moved(x) {
  const w = M.when(x), T = today(), s = w.title || x; for (let [to, re] of MOVES) { const m = s.match(re), known = to === 'known'; if (!m || known && !(w.due >= T)) continue; if (known) to = 'interview';
    const q = m[1].replace(/^the\s+/i, ''), p = roleFor(q, to === 'yes' ? ROLES('offer', 'interview', 'applied') : to === 'offer' ? ROLES('interview', 'applied', 'offer', 'saved', 'closed') : ROLES('applied', 'interview', 'saved', 'offer', ...(to === 'interview' ? ['closed'] : []))); if (!p && (known || to === 'yes' || to === 'closed')) return null;
    const { org, title } = p || orgTitle(q), name = `${org}${title ? `, ${title}` : ''}`, o = p || { id: uid(), track: 'job', org, title, stage: 'saved' }, day = to === 'interview' && w.due >= T ? w.due : '', when = day ? `${lower(nice(day))}${w.time ? ` at ${w.time}` : ''}` : '', job = to === 'yes' && all('goals').find(g => g.unit === 'offer' && !g.doneAt);
    return { t: { interview: `interview with ${name}${when && ` ${/^to/.test(when) ? '' : 'on '}${when}, now on your plan`}`, offer: `an offer from ${name}. Well done`, closed: `${name} closed`, yes: `${/^acc|^said/i.test(s) ? 'you said yes to' : 'you got the job at'} ${name}${job ? `, and “${cutText(job.title, 40)}” is done. Congratulations` : ''}` }[to] + (p || to === 'yes' ? '' : `. ${org} is new to your list`),
      run: k => { k.put('pipeline', o.id, { ...stageOp({ ...k.get('pipeline', o.id), ...o }, to === 'yes' ? 'offer' : to), ...(to === 'interview' && { next: w.time ? '' : day, nextAction: day && !w.time ? 'Interview' : '' }) }); if (job) k.put('goals', job.id, goalTick({ ...k.get('goals', job.id), id: job.id }, 1)); if (day && w.time) k.add('tasks', { title: `Interview with ${org}`, status: 'todo', due: day, time: w.time, mins: w.mins || 60, stat: 'career', size: 'M', project: '', job: o.id, order: Date.now() }) } } }
  return null;
}

/* ---------- when it was ---------- */
const WEEK = 'sun mon tue wed thu fri sat'.split(' '), WDAY = '(mon|tue|wed|thu|fri|sat|sun)(?:day|s|sday|nesday|rs|rsday|urday)?', MON = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' '), MONTHS = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*';
const lastDay = w => add(today(), -(((D(today()).getDay() - WEEK.indexOf(w.toLowerCase().slice(0, 3)) + 7) % 7) || 7)), COUNT = w => +w || NUMS[w.toLowerCase()] || 0;
/* the last 3rd, or the last 3 January, that has been */
const lastDate = (d, mo) => { const T = today(); for (let i = 0; i < 24; i++) { const k = M.addMonth(T.slice(0, 7) + '-01', -i).slice(0, 7), v = `${k}-${M.p2(d)}`; if (M.isDate(v) && v <= T && (!mo || +k.slice(5) === MON.indexOf(mo.toLowerCase().slice(0, 3)) + 1)) return v } return '' };
/* a day still to come, said outright. A time alone does not make it one: "met Sam at 3" */
const FUTURE = new RegExp(`\\b(?:tomorrow|tmrw?|tmw|next\\s+(?:week|month|year|weekend|${WDAY})|(?:by|for|before|until|till|due|on|this|from)\\s+(?:the\\s+)?(?:${WDAY}|\\d{1,2}(?:st|nd|rd|th)|\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTHS}|${MONTHS}\\s+\\d{1,2}|end\\s+of)|in\\s+(?:${NUM})\\s+(?:days?|weeks?|months?))\\b(?!['’]s)`, 'i');
const FILL = '(?:um+|uh+|erm*|so|ok(?:ay)?|and|then|also|well|just|finally)[\\s,]+', LEAD = new RegExp(`^(?:${FILL})*(?:(i|we)(?:['’]ve| have)?(?:\\s+(?:just|also|then|finally|already))?\\s+)?(?:just\\s+)?`, 'i');
/* "from 2 to 4", "2-4pm": when it started and how long it took. Without am or pm it is the latest one that is over */
const RANGE = /\s*(\bfrom\s+|\bbetween\s+)?(?<![\d:.£])\b(\d{1,2})(?:[:.]([0-5]\d))?\s*(am|pm)?\s*(?:-|–|—|\bto\b|\btill?\b|\buntil\b|\band\b)\s*(\d{1,2})(?:[:.]([0-5]\d))?\s*(am|pm)?(?![\d:.]*\w)/i;
function range(x, late) {
  const m = x.match(RANGE); if (!m || !(m[1] || m[4] || m[7] || m[3] && m[6])) return null; const h = (v, mi, ap) => (ap ? v % 12 + (/p/i.test(ap) ? 12 : 0) : +v) * 60 + +(mi || 0), rest = x.replace(m[0], ' ').replace(/\s+/g, ' ').trim(); let best = null; if (+m[2] > 23 || +m[5] > 23) return null;
  for (const a of m[4] || +m[2] > 12 ? [h(m[2], m[3], m[4])] : [h(m[2], m[3]), h(m[2], m[3]) + 720]) for (const b of m[7] || +m[5] > 12 ? [h(m[5], m[6], m[7])] : [h(m[5], m[6]), h(m[5], m[6]) + 720]) if (b > a && b - a < 720 && b <= Math.min(late, 1440) && (a >= 360 || m[4]) && (!best || b - a < best.n || b - a === best.n && a > best.a)) best = { a, n: b - a };
  return best && { at: toHM(best.a), mins: best.n, rest };
}

/* ---------- one phrase ---------- */
const DID = 'worked|focused|studied|revised|spent|did|practised|practiced|wrote|coded|built|designed|played|cooked|planned|researched|edited|filmed|recorded|painted|drew|sketched|rehearsed|prepped|prepared|taught|tutored|volunteered|trained|exercised|stretched|meditated|walked|hiked|cycled|swam|rowed|danced|climbed|gardened|journalled|cleaned|tidied|read';
const ING = 'reading|writing|coding|running|walking|cycling|swimming|stretching|meditating|journall?ing|cooking|studying|revising|practi[sc]ing|drawing|painting|sketching|designing|editing|filming|gardening|cleaning|tidying|learning|researching|working|applying|networking|climbing|bouldering|dancing|rowing';
/* what a stretch of time is called when only the verb was said: "meditated for 10 minutes" */
const NOUN = { read: 'Reading', coded: 'Coding', cooked: 'Cooking', wrote: 'Writing', walked: 'Walking', hiked: 'Hiking', cycled: 'Cycling', swam: 'Swimming', rowed: 'Rowing', stretched: 'Stretching', meditated: 'Meditation', trained: 'Training', exercised: 'Exercise', danced: 'Dancing', climbed: 'Climbing', painted: 'Painting', drew: 'Drawing', sketched: 'Sketching', gardened: 'Gardening', journalled: 'Journalling', studied: 'Studying', revised: 'Revision', researched: 'Research', edited: 'Editing', taught: 'Teaching', tutored: 'Tutoring', volunteered: 'Volunteering', cleaned: 'Cleaning', tidied: 'Tidying', played: 'Playing' }, MOVE = /^(walked|hiked|cycled|swam|rowed|stretched|trained|exercised|danced|climbed)$/i;
/* words that do not end in -ed when they are over. The first list can only be the past, so nothing more is needed */
const SURE = /^(went|wrote|bought|paid|sent|took|gave|ate|drank|drove|flew|began|brought|caught|chose|drew|grew|rang|rode|sang|spoke|swam|taught|told|threw|had|did|woke|slept|learnt|saw|met|got|made|booked|cleaned|emailed|called|texted|messaged|phoned|invited|thanked|helped|visited|submitted|tidied|hoovered|watched|listened|walked|hiked|cycled|attended|cancelled|renewed|ordered|started|uploaded|shipped|deployed|debugged|coded|drafted|studied|practised|meditated|stretched|played|joined|enrolled|volunteered|donated|planted|presented|pitched|cooked|tried|asked|decided|worked|talked|chatted|replied|applied|cried|laughed|danced|moved|pushed|rescheduled|postponed|posted|lent|returned)$/, WAS = /^(found|built|broke|held|kept|lost|sold|won|hung|dug|fed|led|ran|left|felt|became|came|fell|hid|quit|shot|spent|stood|stuck|swept|wore|taped)$/, SAMEWORD = /^(put|cut|set|read|hit|beat|let|shut|split|cast)$/, NOTPAST = /^(need|feed|seed|weed|breed|speed|bleed|proceed|succeed|exceed|embed|shed|wed|bed|red|shred|sled|agreed|indeed)$/;
const ALONE = /^(meditated|stretched|trained|exercised|napped|tidied|cleaned|hoovered|studied|revised|baked|cooked|journalled|swam|rested|danced|gardened|volunteered)$/, NAMED = /^paid\s+(?:internships?|ads?|work|leave|search|media|roles?|jobs?|users?|holidays?|partnerships?|plans?|tier|trials?|time|subscriptions?|social|content|promotion)\b|^met\s+(?:office|police|gala)\b/i, GOTTO = /^[Gg]ot\s+to\s+(?!the\b|an?\b|my\b|our\b|see\b|know\b|meet\b|bed\b|work\b)[a-z]/;

const GLAD = /^(?:(?:today|yesterday|the day|my day|it|that|this)(?:['’]s| was| went| has been| felt)|feeling|felt|feel|what an?|really|so)\s(?:.*\s)?(?:good|great|brilliant|amazing|lovely|productive|fun|happy|proud|best|excellent|fantastic|perfect|nice|well|wonderful)\b/i;
/* what one phrase records: words for the preview, and a function that writes it. null if it is not something done */
function readDone(x, day0, day0Set) {
  const T = today(); let d = day0, m; x = x.trim().replace(/[.!]+$/, ''); if (!x || /\?$/.test(x) || /^read\b.*\b(?:tonight|later|this (?:morning|afternoon|evening))\b/i.test(x)) return null;
  { const j = moved(x.replace(LEAD, '')); if (j) return j }
  if (GLAD.test(x) && !/\b(?:not|never|no|if|when|would|will|could)\b|n['’]t\b/i.test(x)) { const t = up(x), k = /^yesterday\b/i.test(x) && day0 === T ? add(T, -1) : d; return { t: `“${cutText(t, 60)}” under what went well${k === T ? '' : ` on ${fmt(k)}`}`, run: w => { const o = w.day(k); o.win = [o.win, t].filter(Boolean).join('\n') } } }
  const on = () => d === T ? '' : d === add(T, -1) ? ' yesterday' : ` on ${fmt(d)}`, say = (t, run) => ({ t: t + on(), run }), is = re => m = x.match(re), later = /\b(?:tonight|later|this (?:afternoon|evening))\b/i.test(x), dated = /\b(?:today|yesterday|last night|this morning)\b/i.test(x), ahead = s => { const w = M.when(s); return !!(w.due || w.time || w.repeat) };
  /* "read", "put" and "cut" are the same word before and after. With a day in the line that is not over, they are something to do */
  if (/^(?:read|put|set|cut|hit)\b/i.test(x) && ahead(x.replace(/\b(?:today|yesterday|last \w+|\S+ (?:days?|weeks?) ago)\b/i, '').replace(RANGE, ''))) return null;
  const back = (re, f) => { x = x.replace(re, (...a) => { const v = f(...a); if (v && v <= T) { d = v; return ' ' } return a[0] }) };
  if (/\blast night\b/i.test(x) && !/\bsle(?:pt|ep)\b/i.test(x) && day0 === T) d = add(T, -1); x = x.replace(/\s*\b(?:last night|tonight|this (?:morning|afternoon|evening))\b\s*/i, ' ').replace(/\s*\btoday\b\s*/i, ' '); back(/\s*\b(?:the )?day before yesterday\b\s*/i, () => add(T, -2)); back(/\s*\byesterday(?: (?:morning|afternoon|evening|night))?\b\s*/i, () => add(T, -1)); back(new RegExp(`\\s*\\b(${NUM})\\s+(days?|weeks?)\\s+ago\\b\\s*`, 'i'), (_, n, u) => add(T, -COUNT(n) * (/^w/i.test(u) ? 7 : 1)));
  back(new RegExp(`\\s+(?:on|last)\\s+${WDAY}$`, 'i'), (_, w) => lastDay(w)); back(new RegExp(`\\s+on\\s+(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)(?:\\s+(?:of\\s+)?${MONTHS})?$`, 'i'), (_, n, mo) => lastDate(+n, mo)); back(new RegExp(`\\s+on\\s+(\\d{1,2})\\s+${MONTHS}$`, 'i'), (_, n, mo) => lastDate(+n, mo));
  x = x.replace(/\s+/g, ' ').trim(); const me = !!x.match(LEAD)[1], had = /^(?:i|we)(?:['’]ve| have)\s+an?\s/i.test(x); x = x.replace(LEAD, '').replace(/^i['’]m (?=done\b)/i, '').replace(/^been (?=to |for |on )/i, 'went ').trim(); if (had || !x) return null;
  const full = x; x = hyphens(x);
  { const p = all('projects').find(p => p.title && x.toLowerCase().startsWith(p.title.toLowerCase() + ' ')), r = p && x.slice(p.title.length + 1); if (r && /^(?:got|gained|sold|earned|had|made)\s/i.test(r) && !/£/.test(r)) x = r }
  const mins = (n, u) => Math.round(+n * (/^h/i.test(u) ? 60 : 1)), tick = (dd, h) => { dd.habits = { ...(dd.habits || {}), [h.id]: true } }, habit = re => all('habits').find(h => live(h) && re.test(h.title)), plus = (o, k, n) => { o[k] = Math.round(((+o[k] || 0) + n) * 100) / 100 };
  const cash = (kind, n, label, t) => { if (!(n > 0)) return null; const e = { kind, amount: n, label: up(label) || KINDS[kind], cat: '', date: d }, pot = potName(e); return say(pot ? `${gbp(n)} into ${pot}` : t, w => { w.add('money', e); if (pot) for (const [, id, g] of potOps(null, e)) { const was = w.get('goals', id), p = g.parts.find(p => potIs(p, e)), q = was.parts.find(x => x.id === p.id); w.put('goals', id, goalPart({ ...was, id }, p.id, Math.round((q.now + n) * 100) / 100, d)) } }) };
  /* done, but with no number to put anywhere. Ticks it off your list if it was there, and keeps it as done if it was not */
  const kept = (t = full) => {
    const a = wordsOf(t), v = a[0] || '', base = WERE[v] || v.replace(/ied$/, 'y').replace(/(?:([^aeiou])\1)?ed$/, '$1'), l = [base, ...a.slice(1)], same = (b, k) => b.length && l.filter(w => near(w, b)).length / l.length >= .8 && b.filter(w => near(w, l)).length / b.length >= k;
    const was = all('tasks').filter(open).find(t => same(wordsOf(t.title), .6)), h = !was && all('habits').filter(h => live(h)).find(h => { const b = plain(wordsOf(h.title)); return b.length && b.every(w => near(w, l) || near(w.replace(/e$|ing$/, ''), l)) }); if (was) return say(`“${was.title}” done`, w => w.done(was.id, d)); if (h) return say(`${lowerFirst(h.title)} ticked`, w => tick(w.day(d), h));
    const p = projectIn(t); return say(`“${up(t)}” as something you did`, w => w.add('tasks', { title: up(t), status: 'done', doneAt: d, due: d, stat: p?.stat || guess(t), size: 'S', project: p?.id || '', order: Date.now() }));
  };
  const goalHit = l => { const f = l.map(({ g, n, tick, t, had }) => { const v = (perOf(g) ? inSpan(g, d) : +g.current || 0) + n; return tick ? [`the goal “${g.title}” done${on()}`, w => w.put('goals', g.id, goalTick({ ...w.get('goals', g.id), id: g.id }, 1, d))] : had ? [`${had} is already counted in “${g.title}”`, w => w.get('goals', g.id)] : [`${n > 1 ? n + ' more' : 'one more'} for “${g.title}”${on()}, ${gval(v, '')} of ${gval(+g.target, g.unit)}`, w => w.goal(g.id, n, d, t)] }); return { t: f.map(x => x[0]).join(', and '), run: w => f.forEach(x => x[1](w)) } };

  /* sleep, steps, energy */
  if (is(/^slept\s+(?:for\s+)?(?:about\s+)?(\d{2,4})m$/i)) { m = [0, m[1] / 60] } if (m?.[1] && /^slept/i.test(x) || is(/^slept\s+(?:for\s+)?(\d{1,2})[:h](\d\d)m?$/i) || is(/^slept\s+(?:for\s+)?(?:about\s+)?(\d{1,2}(?:\.\d+)?)\s*(?:h|hrs?|hours?)?$/i)) { const n = Math.round((+m[1] + (m[2] ? m[2] / 60 : 0)) * 100) / 100; return n > 0 && n <= 24 ? say(`slept ${one(n)} h`, w => { w.day(d).sleep = n }) : null }
  if (is(/^(?:(?:got|had|managed)\s+)?(\d+(?:\.\d+)?)\s*(h|hrs?|hours?|m)\s+(?:of\s+)?sleep$/i)) { const n = Math.round(m[1] / (/^m/i.test(m[2]) ? 60 : 1) * 100) / 100; if (n > 0 && n <= 24) return say(`slept ${one(n)} h`, w => { w.day(d).sleep = n }) }
  if (is(/^slept\s+(?:from\s+)?(\d{1,2})(?:[:.]([0-5]\d))?\s*(?:am|pm)?\s*(?:-|–|to|till?|until)\s*(\d{1,2})(?:[:.]([0-5]\d))?\s*(?:am|pm)?$/i)) { const n = ((+m[3] * 60 + +(m[4] || 0) - m[1] * 60 - +(m[2] || 0)) % 720 + 720) % 720 / 60; if (n >= 2) return say(`slept ${one(n)} h`, w => { w.day(d).sleep = Math.round(n * 100) / 100 }) }
  if (is(/^(?:(?:walked|did|got|took|hit|managed)\s+)?([\d,]+(?:\.\d+)?)(k?)\s*steps$/i) || is(/^steps\s+([\d,]+(?:\.\d+)?)(k?)$/i)) { const n = Math.round(num(m[1]) * (m[2] ? 1000 : 1)), h = habit(/\bsteps\b/i), g = h && h.title.match(/([\d,.]+)\s*(k?)/i), aim = g ? num(g[1]) * (g[2] ? 1000 : 1) : 0; return say(`${n.toLocaleString('en-GB')} steps`, w => { const o = w.day(d); o.steps = n; if (h && aim && n >= aim) tick(o, h) }) }
  if (is(/^energy\s+([1-5])$/i)) { const n = +m[1]; return say(`energy ${n} of 5`, w => { w.day(d).energy = n }) }

  /* time given to something: "worked 90m on it", "2 hours on it", "studied from 2 to 4" */
  x = x.replace(new RegExp(`^(spent|worked)\\s+(?:the|this|all)\\s+(?:whole\\s+|entire\\s+)?(?:morning|afternoon|evening|day|night)\\s+(?:(?:on|doing|with)\\s+)?(.+?),?\\s+(?:for\\s+)?(?:about\\s+|around\\s+|roughly\\s+)?${LEN}$`, 'i'), '$1 $3$4 on $2');
  let z = null, at0 = ''; const y = alike(x); if (!/^ran\b/.test(y)) { { const y = x.replace(/^(spent|worked|did)\s+(?:the\s+)?(?:last|past)\s+(?:hour|60m)\b/i, '$1 60m').replace(/^(spent|worked|did)\s+(?:the\s+)?(?:last|past)\s+(?=\d)/i, '$1 '); if (y !== x) x = y; const r = new RegExp(`^(?:${DID})\\b`, 'i').test(x) && range(x, d === T && !day0Set ? new Date().getHours() * 60 + new Date().getMinutes() + 10 : 1440); if (r) { at0 = r.at; m = r.rest.match(new RegExp(`^(${DID})\\s*(?:(?:on|at|of|doing|with)\\s+)?(.*)$`, 'i')); z = [r.mins, 'm', 0, m[2], m[1]] } }
  if (!z && is(new RegExp(`^(${DID})\\s+(?:for\\s+)?${LEN}\\s*(?:on|at|of|doing|with|for)?\\s*(.*)$`, 'i'))) z = [m[2], m[3], m[4], m[5], m[1]]; else if (!z && is(new RegExp(`^(${DID})\\s+(?:on\\s+)?(.+?)\\s+(?:(?:for|in)\\s+)?${LEN}$`, 'i')) && !/^(?:ran|\d+:)/.test(m[2])) z = [m[3], m[4], m[5], m[2], m[1]];
  else if (!z && !later && is(new RegExp(`^${LEN}\\s*(?:(?:on|of|doing)\\s+(?=\\S)|(?=(?:${ING})\\b))(.+)$`, 'i')) && !ahead(m[4])) z = [m[1], m[2], m[3], m[4], ''] }
  if (z) {
    const n = mins(z[0], z[1]) + (+z[2] || 0), v = (z[4] || '').toLowerCase(), far = /^\d+(?:\.\d+)?\s*(?:km?|miles?|mi|m|metres|lengths?|laps?)\b/i.test(z[3]), q = far ? `${z[4]} ${z[3]}` : z[3] || NOUN[v] || ''; if (!(n > 0 && n <= 1440)) return null; const t = q && thing(q), h = t?.c === 'habits' ? t.o : null, sg = t ? tagsOf(t) : { s: MOVE.test(v) ? 'health' : guess(q), p: '', g: '' }, k = sg.s === 'health' ? 'move' : 'focus', words = t ? t.c === 'habits' ? lowerFirst(t.o.title) : `“${t.o.title}”` : lowerFirst(q);
    const l = far ? tally(x.replace(new RegExp(`\\s+(?:(?:for|in)\\s+)?${LEN}$`, 'i'), '')).filter(h => h.tick) : [], r = say(`${far && !t ? `${lowerFirst(q)} in ${howLong(n)}` : `${howLong(n)}${words ? ` on ${words}` : ' of focus'}`}${l.length ? `, and the goal “${l[0].g.title}” done` : ''}`, w => { const at = d === T && !day0Set ? new Date().getHours() * 60 + new Date().getMinutes() - n : -1; w.log(d, { c: t?.c || '', i: t?.i || '', m: n, at: at0 || (at > 0 ? toHM(at) : ''), k, ...sg, ...(!t && q && { t: up(q) }) }); if (h) tick(w.day(d), h); if (t?.c === 'tasks') { const o = w.get('tasks', t.i); plus(o, 'spent', n) } for (const { g } of l) w.put('goals', g.id, goalTick({ ...w.get('goals', g.id), id: g.id }, 1, d)) }); return r;
  }

  /* money */
  const by = (r, w) => r.replace(new RegExp(`^(?:${w})\\s+`, 'i'), ''), sure = (sign, r, w) => sign || !r || new RegExp(`^(?:${w})\\s`, 'i').test(r);
  if (is(new RegExp(`^(spent|paid)\\s+(£?)${AMT}(?![\\d.]*\\d)\\s*(.*)$`, 'i')) && !(/^paid/i.test(x) && /^(?:into|in|to|towards)\s/i.test(m[4]) && potName({ kind: 'saving', label: m[4], cat: '' })) && !/^(days?|weeks?|nights?|months?|years?|hours?|mins?|minutes?)\b/i.test(m[4]) && (/^s/i.test(m[1]) || sure(m[2], m[4], 'on|for|at|to'))) { const f = by(m[4], 'on|for|at|to'); return cash('expense', num(m[3]), f, `${gbp(num(m[3]))} spent${f ? ` on ${f}` : ''}`) }
  if (is(new RegExp(`^(?:bought|got|ordered|grabbed)\\s+(.+?),?\\s+(?:for|at)\\s+£${AMT}$`, 'i')) || is(new RegExp(`^paid\\s+(?:the\\s+|my\\s+)?([a-z].*?),?\\s+(?:of\\s+)?£${AMT}$`, 'i')) && !/\bfor$/i.test(m[1])) return cash('expense', num(m[2]), m[1].replace(/^(?:the|an?|my|some)\s+/i, ''), `${gbp(num(m[2]))} spent on ${m[1].replace(/^(?:the|my|some)\s+/i, '')}`);
  if (is(new RegExp(`^(?:gave|donated)\\s+£${AMT}\\s+to\\s+(.+)$`, 'i')) || is(new RegExp(`^£${AMT}\\s+on\\s+(.+)$`, 'i')) && !later && !ahead(x) && !potName({ kind: 'saving', label: m[2], cat: '' })) return cash('expense', num(m[1]), m[2], `${gbp(num(m[1]))} spent on ${m[2]}`);
  if (is(new RegExp(`^topped\\s+up\\s+(?:my\\s+|the\\s+)?(.+?)\\s+(?:with|by)\\s+£?${AMT}$`, 'i')) && potName({ kind: 'saving', label: m[1], cat: '' })) return cash('saving', num(m[2]), m[1], '');
  if (is(new RegExp(`^(?:put|set)\\s+£?${AMT}\\s+(?:aside|away|by)$`, 'i'))) return cash('saving', num(m[1]), '', `${gbp(num(m[1]))} put into savings`);
  if (is(new RegExp(`^(?:saved|put away|put aside)\\s+(£?)${AMT}\\s*(.*)$`, 'i')) && sure(m[1], m[3], 'to|into|in|for|from|towards')) return cash('saving', num(m[2]), by(m[3], 'to|into|in|for|from|towards').replace(/^(?:my|the)\s+/i, ''), `${gbp(num(m[2]))} put into savings`);
  if (is(new RegExp(`^(?:(?:put|moved|transferred|paid|added|deposited|invested|bought|popped|topped up)\\s+)?(£?)${AMT}\\s+(?:more\\s+)?(?:worth\\s+)?(?:into|in|to|of|on|towards|for)\\s+(?:my\\s+|the\\s+)?(.+)$`, 'i')) && (/^[a-z]/i.test(x) || m[1]) && (potName({ kind: 'saving', label: m[3], cat: '' }) || /^(?:savings?(?: account| pot)?|(?:s&s |cash |stocks and shares )?isa|pension|index funds?)$/i.test(m[3]))) return cash('saving', num(m[2]), m[3], `${gbp(num(m[2]))} put into savings`);
  const maker = projectIn(x), biz = /^(?:sold|earned|made)/i.test(x) || maker?.stat === 'wealth';
  if (is(new RegExp(`^(.+?)\\s+(?:paid|sent|gave|transferred)\\s+me\\s+£?${AMT}(?:\\s+(?:for|back for|towards)\\s+(.+))?$`, 'i')) && !ahead(x)) return cash('income', num(m[2]), `${up(m[1])}${m[3] ? `, ${m[3]}` : ''}`, `${gbp(num(m[2]))} came in from ${up(m[1])}`);
  if (is(new RegExp(`^(?:earned|got paid|was paid)\\s+(£?)${AMT}\\s*(.*)$`, 'i')) && (biz || sure(m[1], m[3], 'from|for|by|on')) || is(new RegExp(`^(?:received|won|made|sold|${maker ? maker.title.replace(/[^\w ]/g, '.') + '\\s+(?:made|earned|took|brought in)' : 'made'})\\s+(?:.*\\s)?(£)${AMT}\\s*(.*)$`, 'i'))) {
    const n = num(m[2]), f = by(m[3], 'from|for|by|on|of') || (/^sold/i.test(x) ? x.replace(/^sold\s*/i, '').replace(/\s*£[\d,.]+\s*/, '') : maker && !m[3] ? maker.title : ''), to = /^sold/i.test(x) ? tally(x.replace(/\s*(?:for\s+)?£[\d,.]+\s*/, ' '))[0] : null, sum1 = maker && biz && all('goals').find(g => !g.doneAt && how(g) === 'money' && (g.source || 'manual') === 'manual' && /\b(?:built|build|made|make)\b/i.test(g.title));
    const c = cash(biz ? 'business' : 'income', n, f.replace(/\s+for$/, ''), `${gbp(n)} ${biz ? 'of side income' : 'came in'}${f ? ` from ${f.replace(/\s+for$/, '')}` : ''}${to && !to.tick ? `, and one more for “${to.g.title}”` : ''}${sum1 ? `, and ${gbp(n)} for “${sum1.title}”` : ''}`); if (c) { const run = c.run; c.run = w => { run(w); if (to && !to.tick) w.goal(to.g.id, to.n, d, to.t); if (sum1) w.goal(sum1.id, n, d, maker.title) } } return c;
  }
  /* "£45 side income", "£45 from tutoring" */
  if (is(new RegExp(`^\\+?\\s*£\\s?${AMT}\\s+(?:(?:extra|more)\\s+)?(?:(from|for|towards|to|on|of|in)\\s+)?(.+)$`, 'i'))) {
    const n = num(m[1]), g = likely(m[3], all('goals').filter(g => !g.doneAt && (how(g) === 'money' || ['saved', 'revenue'].includes(g.source))), g => g.title); if (g) return g.source === 'revenue' ? cash('business', n, '', `${gbp(n)} of side income`) : g.source === 'saved' ? cash('saving', n, '', `${gbp(n)} put into savings`) : say(`${gbp(n)} for “${g.title}”`, w => w.goal(g.id, n, d));
    if (/^from$/i.test(m[2] || '')) return cash('business', n, m[3], `${gbp(n)} of side income from ${m[3]}`);
  }

  /* jobs */
  if (is(/^applied\s+((?:to|for|at)\s+)?(.+)$/i) && !(m[1] && /\b(?:passport|visa|loan|mortgage|grant|card|licen[cs]e|permit|refund|council tax|account|flat|overdraft|student finance|citizenship|allowance|benefits?|masters|msc|phd|course)\b/i.test(m[2]))) {
    const sure = m[1], q = m[2], some = sure && q.match(new RegExp(`^(${NUM})\\s+(?:(?:more|other|new|different|graduate)\\s+)*(?:jobs?|roles?|positions?|places|companies|firms|employers|schemes?|internships?)$`, 'i')), k = some && COUNT(some[1]);
    if (k > 1 && k <= 30) return say(`${plural(k, 'application')} sent. Their names can go in on Jobs`, w => w.sent(Array.from({ length: k }, () => ({ id: uid(), track: 'job', org: 'Not named yet', title: '', stage: 'saved' })), d));
    const l = q.split(/\s*(?:,|&|\+|\band\b)\s*/i).filter(Boolean).map(n => roleFor(n)), many = l.length > 1 && l.every(Boolean) && new Set(l).size === l.length ? l : null, p = many ? null : roleFor(q);
    if (many || p) return say(`applied to ${(many || [p]).map(p => `${p.org}${p.title ? `, ${p.title}` : ''}`).join(' and ')}`, w => w.sent(many || [p], d)); if (!sure) return null;      // "applied maths" is not an application
    const names = /,/.test(q) || /\s(?:and|&|\+)\s/i.test(q) && !/\b(?:and|&)\s+(?:co|company|sons|partners|associates|young|spencer|gamble|general|johnson|nephew|may|overy|poor['’]?s?|g|p|chase|webb|mccarthy)\b/i.test(q) ? q.split(/\s*(?:,\s*(?:and\s+)?|\band\b|&|\+)\s*/i).filter(Boolean) : [q], role = names.length > 1 && names.some(n => ROLE.test(n) || /\b(?:role|job|position|scheme|programme|analyst|associate|assistant|manager|graduate|intern\w*)\b/i.test(n)), who = (role ? [q] : names).map(n => roleFor(n) || { id: uid(), track: 'job', ...orgTitle(n), stage: 'saved', fresh: 1 }), fresh = who.filter(p => p.fresh);
    return say(`applied to ${both(who.map(p => `${p.org}${p.title && who.length < 3 ? `, ${p.title}` : ''}`))}${fresh.length < who.length ? `. ${both(fresh.map(p => p.org))} ${fresh.length > 1 ? 'are' : 'is'} new to your list` : who.length > 2 ? ', all new to your list' : who.length > 1 ? ', both new to your list' : ', which is new to your list'}`, w => w.sent(who.map(({ fresh, ...p }) => p), d));
  }

  /* running, and other ways of moving */
  if (m = y.match(/^(?:ran|jogged|went (?:for|on) a run)\b(.*)$/)) {
    let r = m[1], km = 0, sec = 0, k; const cut = re => { k = r.match(re); if (k) r = r.replace(k[0], ' '); return k };
    if (cut(/\b\d{1,3}(?::[0-5]\d){1,2}\b/)) sec = recParse({ unit: 'time' }, k[0]); if (cut(/(\d+(?:\.\d+)?)\s*(?:k|kms?|kilomet(?:re|er)s?)\b/i)) km = +k[1]; else if (cut(/(\d+(?:\.\d+)?)\s*(?:mi|miles?)\b/i)) km = Math.round(k[1] * 16.09) / 10; else if (cut(/\b(?:a |my first )?half marathon\b/i)) km = 21.1; else if (cut(/\b(?:a |my first )?marathon\b/i)) km = 42.2; if (!sec && cut(/(\d{1,3})\s*(?:m|mins?|minutes?)\b/i)) sec = k[1] * 60;
    r = r.trim().replace(/^(?:in|with|at|on|for)?\s*$/i, ''); if (/\d/.test(r) || r.split(/\s+/).length > 6 || /\b(?:out of|into|over|late|by|through|errands?|meetings?|calls?|numbers|reports?|tests?|sessions?|workshops?|events?|ads?|campaigns?|scripts?|models?)\b/i.test(r)) return me ? kept() : null;      // "ran out of milk", "ran late by 10 minutes"
    if (!km && !sec && !/^(?:this (?:morning|afternoon|evening)|outside|home|again|(?:with|in|along|around|round|to|by)\s.+|(?:an? )?(?:easy|slow|long|short|quick)(?: run| one)?)?$/i.test(r)) return me ? kept() : null; const h = habit(/\b(run|running|jog|cardio)\b/i) || habit(/work ?out|exercise|training/i); if (!km && !sec && !h) return kept(/^(?:ran|jogged)$/i.test(full) ? 'Went for a run' : full);
    const rec = km && sec && all('records').find(r => r.unit === 'time' && Math.abs(parseFloat(r.title.match(/(\d+(?:\.\d+)?)\s*k/i)?.[1]) - km) < .05), was = rec && recBest(recLog(rec)), g = km && all('goals').find(g => !g.doneAt && how(g) === 'tick' && /\brun\b/i.test(g.title) && +g.title.match(/(\d+(?:\.\d+)?)\s*\+?\s*k/i)?.[1] <= km);
    return say(`ran${km ? ` ${km} km` : ''}${sec ? `${km ? ' in' : ' for'} ${recVal({ unit: 'time' }, sec)}` : ''}${was && beats(rec, sec, was.v) ? `, your best ${rec.title}` : ''}${g ? `, and the goal “${g.title}” done` : ''}`, w => { const o = w.day(d); if (km) plus(o, 'km', km); if (sec) plus(o, 'move', Math.round(sec / 60)); if (h) tick(o, h); if (rec) { const v = w.get('records', rec.id); v.log = [...(v.log || []), { d, v: sec }] } if (g) w.put('goals', g.id, goalTick({ ...w.get('goals', g.id), id: g.id }, 1, d)) });
  }
  if (m = y.match(/^(walked|hiked|trekked|cycled)\s+(?:for\s+)?(\d+(?:\.\d+)?)\s*(k|kms?|kilomet(?:re|er)s?|miles?|mi)\b/)) { const km = m[2] * (/^mi/.test(m[3]) ? 1.609 : 1), g = !/^cyc/.test(m[1]) && all('goals').find(g => !g.doneAt && how(g) === 'tick' && /\b(?:hike|walk)\b/i.test(g.title) && +g.title.match(/(\d+(?:\.\d+)?)\s*\+?\s*k/i)?.[1] <= km); if (g) return goalHit([{ g, n: 1, tick: 1 }]) }
  if (is(new RegExp(`^(?:worked out|trained|exercised|lifted(?: weights)?|did (?:a |my |the )?(?:workout|gym|weights)|(?:went to|hit) the gym)\\s*(?:for\\s+)?(?:(\\d+(?:\\.\\d+)?)\\s*${UNIT})?$`, 'i'))) { const n = m[1] ? mins(m[1], m[2]) : 0, h = habit(/work ?out|gym|weights|strength|train/i); return h || n ? say(`worked out${n ? ` for ${howLong(n)}` : ''}`, w => { const o = w.day(d); if (n) plus(o, 'move', n); if (h) tick(o, h) }) : kept() }

  /* people, notes, records */
  if (is(/^(?:(?:talked|spoke|chatted|caught up|met(?: up)?|called|rang|phoned|messaged|texted|emailed|saw|hung out)\s+(?:up\s+)?(?:(?:to|with)\s+)?|(?:had|went for|went out for|grabbed|got)\s+(?:an?\s+)?(?:lunch|dinner|breakfast|brunch|coffee|drinks?|pints?|a?\s*walk|call|chat|catch-?up|tea|food)\s+with\s+)(.+)$/i)) { const q1 = m[1].replace(/\s+(?:for|at|in|about|on)\s+.+$/i, ''), who = q => likely(q, all('people'), p => p.title), l = q1.split(/\s*(?:,|&|\+|\band\b)\s*/i).filter(Boolean).map(who), hit = l.length > 1 && l.every(Boolean) ? [...new Set(l)] : [who(q1)].filter(Boolean); if (hit.length) return say(`caught up with ${hit.map(p => p.title).join(' and ')}`, w => hit.forEach(p => w.put('people', p.id, talkOps({ ...w.get('people', p.id), id: p.id }, d)[0][0][2]))) }
  if (is(/^win:\s*(.+)$/i)) { const t = up(m[1]); return say('a win', w => { const o = w.day(d); o.win = [o.win, t].filter(Boolean).join('\n') }) }
  if (is(/^note:\s*(.+)$/i)) { const t = up(m[1]); return say('a note', w => w.add('notes', { title: cutText(t, 60), body: t.length > 60 ? t : '', updated: new Date().toISOString() })) }
  if (is(/^idea:\s*(.+)$/i)) { const t = up(m[1]); return say(`“${cutText(t, 50)}” in Ideas`, w => w.add('tasks', { title: t, status: 'ideas', stat: '', size: 'M', project: '', order: Date.now() })) }
  for (const r of all('records')) if (r.title && x.toLowerCase().startsWith(r.title.toLowerCase() + ' ')) { const v = recParse(r, x.slice(r.title.length).trim().replace(/^(?:in|at|of)\s+/i, '').replace(/\s*(?:kgs?|kms?|reps?|min)$/i, '')); if (v > 0) { const was = recBest(recLog(r)); return say(`${r.title} ${recVal(r, v)}${was && beats(r, v, was.v) ? ', a new best' : ''}`, w => { const o = w.get('records', r.id); o.log = [...(o.log || []), { d, v }] }) } }
  for (const r of all('records')) if (r.unit === 'reps' && is(new RegExp(`^(did\\s+|managed\\s+|got\\s+|hit\\s+)?(?:(?:\\d+|${NUM})\\s*(?:sets?\\s+of|x|×)\\s*)?(${NUM})\\s+(.+)$`, 'i')) && (m[1] || !ahead(x))) { const n = COUNT(m[2]); if (likely(m[3], [r], r => r.title)) { const was = recBest(recLog(r)); return say(`${r.title}: ${recVal(r, n)}${was && beats(r, n, was.v) ? ', a new best' : ''}`, w => { const o = w.get('records', r.id); o.log = [...(o.log || []), { d, v: n }] }) } }

  /* goals, then your list, then anything else that is plainly over */
  const sl = slipFor(x); if (sl) return sl.none ? { t: sl.g.from ? `“${sl.g.title}” starts on ${fmt(sl.g.from)}, so nothing counts before that` : `“${sl.g.title}” has no first day yet, so nothing is counted. Open the goal to pick one`, run: w => w.get('goals', sl.g.id) } : sl.not ? { t: `“${sl.g.title}” counts that by itself, ${plural(freeOf(sl.g).days, 'day')} so far`, run: w => w.get('goals', sl.g.id) } : ({ t: `a slip on “${sl.g.title}”${on()}. The other days still count`, run: w => w.put('goals', sl.g.id, slipOn({ ...w.get('goals', sl.g.id), id: sl.g.id }, d)) });
  if (is(/^(?:finished|done) reading\s+(.+)$/i) && !PIECE.test(m[1])) { const g = all('goals').filter(g => !g.doneAt && how(g) === 'count' && /^books?$/i.test(g.unit || '')); if (g.length === 1) return goalHit([{ g: g[0], n: 1, t: cutText(up(m[1]), 60) }]) }
  const hit = tally(x), step = hit[0]?.tick && /^(?:finished|completed|did|done)\b/i.test(x) && likely(x.replace(/^\w+\s+/, ''), all('tasks').filter(open), t => t.title); if (hit.length && !step && !(FUTURE.test(x) && !me)) return goalHit(hit);
  if (is(/^(?:done|did|finished|completed|ticked off)[:\s]+(.+)$/i)) {
    const q = m[1].replace(/^with\s+/i, ''), h = likely(q, all('habits').filter(h => live(h)), h => h.title), t = likely(q, all('tasks').filter(open), t => t.title); if (h && !t) return say(`${lowerFirst(h.title)} ticked`, w => tick(w.day(d), h));
    if (!t && (/[,;]/.test(q) || FUTURE.test(q))) return null;      // "done with the forms, post them" is still to do
    return t ? say(`“${t.title}” done`, w => w.done(t.id, d)) : kept(/^(?:finished|completed|did)\s+(?!with\b)/i.test(x) ? full : q);
  }
  if (/^did(?:n['’]?t| not)\s+(?:drink|smoke|vape|spend|snooze|scroll|gamble|bet|order|buy|eat|use)\b/i.test(x)) return kept();
  const v0 = x.split(/\s/)[0].toLowerCase(), rest = x.slice(v0.length + 1), past = SURE.test(v0) || WAS.test(v0) || SAMEWORD.test(v0) || /^[a-z]{2,}ed$/.test(v0) && !NOTPAST.test(v0); if (!past || NAMED.test(x) || GOTTO.test(x)) return null;
  if (!rest) return me || ALONE.test(v0) ? kept() : null; if (FUTURE.test(x)) return null; if (me || SURE.test(v0) && !/^to\s+(?!the\b|a\b|my\b|our\b|[A-Z])/.test(rest)) return kept();
  return !SAMEWORD.test(v0) && !ahead(x.replace(/\bthis (?:week|month|year)\b/i, '')) && /^(?:the|an?|my|our|his|her|their|some|two|three|four|five|all|both|that|this|up|out|off|to|for|with|at|about|\d+)\b/i.test(rest) || dated ? kept() : null;
}
const WERE = { went: 'go', made: 'make', wrote: 'write', bought: 'buy', paid: 'pay', sent: 'send', took: 'take', gave: 'give', saw: 'see', met: 'meet', found: 'find', built: 'build', did: 'do', ate: 'eat', drank: 'drink', drove: 'drive', flew: 'fly', began: 'begin', broke: 'break', brought: 'bring', caught: 'catch', chose: 'choose', drew: 'draw', grew: 'grow', held: 'hold', kept: 'keep', lost: 'lose', rang: 'ring', rode: 'ride', sang: 'sing', sold: 'sell', spoke: 'speak', swam: 'swim', taught: 'teach', told: 'tell', threw: 'throw', won: 'win', learnt: 'learn', ran: 'run', got: 'get', had: 'have', hung: 'hang', dug: 'dig', fed: 'feed', led: 'lead', left: 'leave', spent: 'spend', slept: 'sleep' };

/* ---------- a whole line ---------- */
function capture(s) {
  s = M.digits(M.spoken(s.trim())); let day0 = today(), set0 = 0; const from = d => { day0 = d; set0 = 1; return '' }; if (/^yesterday\b/i.test(s) && GLAD.test(s)) from(add(day0, -1)); else s = s.replace(/^yesterday\b(?:\s+(?:morning|afternoon|evening|night)\b)?[:,]?\s*/i, () => from(add(day0, -1))).replace(new RegExp(`^(?:on|last)\\s+${WDAY}[,:]?\\s+(?=i\\b)`, 'i'), (_, w) => from(lastDay(w)));
  const HARD = '[;\\n]|,(?!\\d{3}\\b)|\\.\\s', hard = new RegExp(`\\s*(?:${HARD})\\s*`), soft = new RegExp(`\\s*(?:${HARD}|\\band\\b|\\bbut\\b|\\bthen\\b)\\s*`, 'i'), said = x => x.trim() && !EMPTY.test(x.trim()), done = x => readDone(x, day0, set0); let l = null;
  for (const cut of [soft, hard, null]) {
    if (cut === hard && (l = joined(s.split(new RegExp(`(${soft.source})`, 'i')), done))) break;
    const bits = (cut ? s.split(cut) : [s]).filter(said), r = bits.length && bits.length < 13 ? bits.map(done) : [null]; if (r.some(Boolean) && r.some(x => !x)) bits.forEach((x, i) => { r[i] ||= TODO.test(x) && still(x) });
    if (r.every(Boolean)) { l = r; break } if (cut && bits.some(x => TODO.test(x))) break;
  }
  return l && write(l);
}
const EMPTY = /^(?:um+|uh+|erm*|so|ok(?:ay)?|well|and|then|also|finally|after that|later(?: on)?|you know|anyway)[.!,]?$/i;
/* "applied to Acme and Beta and spent two hours on it": what can't stand alone belongs with what came before it. p has the pieces and, between them, what joined them */
function joined(p, read) {
  if (p.length > 25) return null; const at = {}, fit = i => { while (i < p.length && (!p[i].trim() || EMPTY.test(p[i].trim()))) i += 2; if (i >= p.length) return []; if (at[i] !== undefined) return at[i]; for (let j = i; j < p.length; j += 2) { const r = p[j].trim() && read(p.slice(i, j + 1).join('')), t = r && fit(j + 2); if (t) return at[i] = [r, ...t] } return at[i] = null };
  const l = fit(0); return l && l.length > 1 ? l : null;
}
/* "finished the deck and need to call the bank" is one thing done and one to do */
const TODO = /^(?:but\s+)?(?:i\s+)?(?:still\s+)?(?:need to|have to|have got to|(?:['’]?ve )?got to|want to|must|should|remember to|remind me to)\s+\S/i;
const still = x => { const o = M.parseQuick(x.replace(/^(?:but\s+)?(?:i\s+)?(?:still\s+)?/i, 'I '), { status: 'todo', size: 'M', stat: '', project: '', order: Date.now() }); if (!o.title) return null; o.stat ||= guess(o.title); return { t: `“${o.title}” to do${o.due ? ` ${lower(nice(o.due))}` : ''}`, run: w => w.add('tasks', o) } };
/* everything the phrases change, put together, so one undo takes it all back */
function write(l) {
  const at = {}, extra = [], sent = {};
  const w = { get: (c, id) => (at[c + '/' + id] ||= [c, id, { ...(S[c][id] || {}) }])[2], put: (c, id, v) => { at[c + '/' + id] = [c, id, v] }, day: d => w.get('days', d), log: (d, e) => { const o = w.day(d); Object.assign(o, logTo(o, e)) }, goal: (id, n, d, t) => w.put('goals', id, goalAdd({ ...w.get('goals', id), id }, n, d, t)), add: (c, v) => extra.push([c, uid(), v]), sent: (p, d) => { (sent[d] ||= []).push(...p.filter(p => !sent[d]?.includes(p))) },
    done: (id, d) => { const [a, ...more] = statusOps({ ...w.get('tasks', id), id }, 'done'); w.put('tasks', id, { ...a[2], doneAt: d }); extra.push(...more) } };
  for (const x of l) x.run(w); for (const d in sent) for (const o of applyOps(sent[d], d)[0]) at[o[0] + '/' + o[1]] = o;
  return { say: l.map(x => x.t).join(', '), ops: [...Object.values(at), ...extra] };
}

/* ---------- several things in one breath ----------
   "Ran 5k. Slept 8 hours. Call the bank tomorrow at 10, then email Sam" is four lines. Each part is { q }, a remark after something to do is its note,
   and a remark on its own is { q, left: 1 }, because it is neither a task nor something done. Inside a project or goal, todo is set and all of it is to do */
const SHORT = /(?:^|[\s(])(?:mr|mrs|ms|dr|prof|st|sr|jr|vs|etc|e\.g|i\.e|approx|no|ch|pt|vol|[a-z])\.$/i, REMARK = /^(?:it|its|it['’]s|that|that['’]s|this|they|he|she|we|i|i['’]m|you|there|today|feeling|felt|was|not|really|so|very|quite|the|my|his|her|their|our|which|because|but|good|great|bad|nice|tired|happy|love|loved)\b/i;
function sentences(s) {
  const out = []; let from = 0; for (const m of s.matchAll(/(?<=\S)[.!?]+["”’)]*\s+(?=\S)/g)) {
    const head = s.slice(from, m.index + 1), next = s.slice(m.index + m[0].length); if (/\b[ap]\.m\.$/i.test(head) ? !/^[A-Z]/.test(next) || /^(?:mon|tue|wed|thu|fri|sat|sun|on |at )/i.test(next) : SHORT.test(head)) continue;
    out.push(s.slice(from, m.index + m[0].trimEnd().length)); from = m.index + m[0].length;
  } return [...out, s.slice(from)].map(x => x.trim()).filter(x => x && !EMPTY.test(x));
}
/* "call mum on Sunday and book the dentist for Tuesday" is two tasks, "go to the shop and buy milk" is one */
const DAYS = `(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?s?`, SEVERAL = new RegExp(`^(.*?)\\b(on |every |each )?(${DAYS})((?:\\s*,\\s*(?:and\\s+)?(?:on\\s+)?${DAYS}\\b)*(?:\\s*,?\\s*(?:and|&)\\s+(?:on\\s+)?${DAYS}\\b))(?!\\s*,?\\s*(?:and\\s+)?${DAYS})(.*)$`, 'i');
function todos(s) {
  /* "gym on Monday, Wednesday and Friday at 7" is three of them */
  const e = s.match(SEVERAL); if (e && !/\b(?:between|from)\s*$/i.test(e[1]) && M.when(e[1] + ' x').title.length > 1 && e[1].trim()) { const l = [e[3], ...e[4].match(new RegExp(`\\b${DAYS}\\b`, 'gi'))]; return l.map(k => `${e[1]}${e[2] || 'on '}${k}${e[5]}`.replace(/\s+/g, ' ')) }
  const p = s.split(/(\s*[;,]\s*(?:(?:and|then|also|plus)\s+)*|\s+(?:(?:and|then|also|plus)\s+)+)/i); if (p.length < 3) return [s]; const own = x => { const w = M.when(x); return w.due || w.time }, two = x => x.trim().split(/\s+/).length > 1, verb = x => two(x) && (M.isTodo(x) || M.isTodo(M.when(x).title));
  const list = verb(p[0]) && p.some((x, i) => i && i % 2 === 0 && verb(x) && /[;,]|then/i.test(p[i - 1])), l = [p[0]], then = [0];
  for (let i = 2; i < p.length; i += 2) { const x = p[i], ok = two(x) && (M.leadIn(x) || verb(x) && (list || own(x) && own(l[l.length - 1]))); if (ok) { l.push(x); then.push(/then/i.test(p[i - 1])) } else l[l.length - 1] += p[i - 1] + x }
  if (l.length < 2) return [s]; const day = l.map(x => M.when(x).due || ''), first = new RegExp(`^(?:um,? |so,? )?(?:tomorrow|today|tonight|this|next|on|by)\\b`, 'i').test(l[0]) && day[0], end = day.filter(Boolean).length === 1 && day[l.length - 1];
  return l.map((x, i) => { const d = day[i] || end || first || then[i] && day[i - 1]; if (d) day[i] = d; return d && !M.when(x).due ? `${x} on ${d}` : x });
}
function parts(s, todo) {
  s = s.trim().replace(/^(?:[-*•–]|\d{1,2}[.)]|\[[ x]?\])\s+(?=\S)/i, ''); if (!s) return []; const l = sentences(s), out = [], read = x => !todo && capture(x), dated = x => { const w = M.when(x); return w.title && (w.due || w.time) }; let day = '';
  for (const x of l) {
    const q = day && !/\b(?:today|yesterday|ago|last|this|on)\b/i.test(x) ? `${day} ${x}` : x;
    if (!todo && l.length > 1 && M.isAsk(x)) { out.push({ q: x }); continue } if (read(x)) { out.push({ q: read(q) ? q : x }); day = x.match(new RegExp(`^(?:so,? |well,? )?(yesterday|on ${WDAY})\\b`, 'i'))?.[1] || day; continue }
    if (l.length === 1 || M.isTodo(x) || dated(x) && !REMARK.test(x)) { out.push(...todos(x).map(q => ({ q }))); continue }
    if (!REMARK.test(x) || x.split(/\s+/).length < 2) return [{ q: s }]; const was = out[out.length - 1]; if (was && !was.left && !read(was.q)) was.note = [was.note, x].filter(Boolean).join(' '); else out.push({ q: x, left: 1 });
  }
  return out.some(p => !p.left) ? out : [{ q: s }];
}
/* a phrase from the microphone that starts something new, rather than going on with what was being said */
const stands = x => { x = x.trim(); if (capture(x) || M.isTodo(x)) return true; const w = M.when(x); return !!(w.title && (w.due || w.time)) && !/^(?:at|on|by|for|with|to|from|in|and|or|of|about|tomorrow|today|tonight|next|this|every|before|after|until|around)\b/i.test(x) };
Object.assign(M, { likely, thing, roleFor, capture, parts, stands });
})();
