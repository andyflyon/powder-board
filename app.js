{
const $ = id => document.getElementById(id), ok = Number.isFinite;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const byId = Object.fromEntries(RESORTS.map(r => [r.id, r]));
const KEY = 'powder-board', HALF_HOUR = 18e5;

// Saved in this browser only.
const saved = { favs: ['heavenly', 'northstar', 'kirkwood', 'vail', 'park-city', 'whistler'], metric: false, sort: 'five', tab: 'snow' };
try { Object.assign(saved, JSON.parse(localStorage.getItem(KEY))); } catch {}
saved.favs = saved.favs.filter(id => byId[id]);
if (!['snow', 'weather', 'history', 'cams'].includes(saved.tab)) saved.tab = 'snow';
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {} };

const data = {}, seasons = {}, depths = {}, heights = {}, words = {}, alerts = {}, FIVE_MIN = 3e5;
let chains = null, chainsAt = 0, closed = null, closedAt = 0;
const opened = new Set();
let ranks = null, ranksAt = 0, ranking = null, error = '', loading = false;
let region = 'All', pass = 'All', day = 0, metric = 'all';

// Units
const U = () => saved.metric ? { snow: ' cm', wind: 'km/h', temp: '°C' } : { snow: '″', wind: 'mph', temp: '°F' };
const snowNum = cm => {
  if (!ok(cm)) return '–';
  const v = saved.metric ? cm : cm / 2.54;
  return v === 0 ? '0' : v < .1 ? '<0.1' : v >= 10 ? String(Math.round(v)) : String(+v.toFixed(1));
};
const snow = cm => snowNum(cm) + (ok(cm) ? U().snow : '');
const temp = c => ok(c) ? Math.round(saved.metric ? c : c * 1.8 + 32) + '°' : '–';
const wind = k => ok(k) ? Math.round(saved.metric ? k : k / 1.609344) : '–';
const elev = m => saved.metric ? m.toLocaleString() + ' m' : (Math.round(m * 3.28084 / 50) * 50).toLocaleString() + ' ft';
const date = (d, o) => new Date(d + 'T12:00').toLocaleDateString('en-US', o);
const wd = d => date(d, { weekday: 'short' }), dom = d => +d.slice(8);
const hour = t => { const h = +t.slice(11, 13); return (h % 12 || 12) + (h < 12 ? 'a' : 'p'); };
const clock = t => t ? `${+t.slice(11, 13) % 12 || 12}:${t.slice(14, 16)} ${t.slice(11, 13) < '12' ? 'AM' : 'PM'}` : '–';
const compass = d => ok(d) ? ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(d / 45) % 8] : '';
const sky = c => c === 0 ? 'Clear' : c === 1 ? 'Mostly clear' : c === 2 ? 'Partly cloudy' : c === 3 ? 'Cloudy' : c <= 48 ? 'Fog'
  : c <= 57 ? 'Drizzle' : c <= 67 ? 'Rain' : c === 71 ? 'Light snow' : c === 73 ? 'Snow' : c === 75 ? 'Heavy snow' : c === 77 ? 'Snow grains'
  : c <= 82 ? 'Rain showers' : c <= 86 ? 'Snow showers' : c >= 95 ? 'Thunderstorm' : '–';

// Days 11 to 15 average many forecasts, so they have no single kind of weather to name.
const outlook = d => !d.far ? sky(d.code) : d.snow >= 2.5 ? 'Chance of snow' : d.snow >= .25 ? 'Small chance of snow' : 'Little or no snow';

// Loading
async function load(ids, force) {
  const need = ids.filter(id => force || !data[id] || Date.now() - data[id].at > HALF_HOUR);
  if (!need.length) return;
  loading = true; render();
  try {
    const rows = await Snow.forecast(need.map(id => byId[id]));
    rows.forEach((w, i) => data[need[i]] = { ...w, at: Date.now() });
    error = '';
  } catch (e) { error = e.name === 'TypeError' || e.name === 'TimeoutError' ? 'Could not reach Open-Meteo. Check your connection.' : e.message; }
  loading = false; render();
}
// Measured depth arrives on its own, so a slow or broken sensor service never holds up the forecast.
async function loadDepths(ids, force) {
  const need = ids.filter(id => byId[id].sensor && (force || !depths[id] || Date.now() - depths[id].at > HALF_HOUR));
  if (!need.length) return;
  const at = Date.now();
  let got = {};
  for (const id of need) depths[id] = { ...depths[id], at };
  try { got = await Snow.readings(need.map(id => byId[id])); } catch {}
  for (const id of need) depths[id] = { ...(got[id] || depths[id]), at, done: true };
  const v = view(), box = $('main').querySelector('.past');
  if (v === 'favorites') render(); else if (box && need.includes(v.slice(2))) box.outerHTML = past(v.slice(2));
}
// Base and summit are only fetched where the weather summary shows.
async function loadHeights(ids, force) {
  if (view() === 'favorites' && saved.tab !== 'weather') return;
  const need = ids.filter(id => byId[id].levels && (force || !heights[id] || Date.now() - heights[id].at > HALF_HOUR));
  if (!need.length) return;
  for (const id of need) heights[id] = { ...heights[id], at: Date.now(), failed: false };
  try { const got = await Snow.levels(need.map(id => byId[id])); for (const id of need) heights[id] = { ...got[id], at: Date.now() }; }
  catch { for (const id of need) heights[id] = { ...heights[id], failed: true }; }
  for (const b of $('main').querySelectorAll('[data-weather]')) drawHours(b);
}
// The National Weather Service's own day and night wording, in the units shown.
async function loadWords(ids, force) {
  if (view() === 'favorites' && saved.tab !== 'weather') return;
  const units = !!saved.metric, need = ids.filter(id => byId[id].region.startsWith('U.S.') && (force || words[id]?.units !== units || Date.now() - words[id].at > HALF_HOUR));
  await Promise.all(need.map(async id => {
    const mine = words[id] = { at: Date.now(), units, list: words[id]?.units === units ? words[id].list : undefined };
    try { Object.assign(mine, await Storm.words(byId[id], units)); } catch { mine.failed = true; }
    if (words[id] === mine) for (const b of $('main').querySelectorAll(`[data-weather="${id}"]`)) drawHours(b);
  }));
}
// Roads and warnings change fast in a storm, so they refresh every five minutes while the page is open.
async function loadStorm(ids, force) {
  if (view() === 'resorts') return;
  const old = at => force || Date.now() - at > FIVE_MIN - 5e3, us = ids.filter(id => byId[id].region.startsWith('U.S.') && old(alerts[id]?.at || 0)), jobs = [];
  if ((view() === 'favorites' || byId[ids[0]]?.traffic) && old(chainsAt)) {
    chainsAt = Date.now();
    jobs.push(Storm.chains().then(c => { chains = { 3: c[3] || chains?.[3], 10: c[10] || chains?.[10] }; }));
  }
  for (const id of us) { alerts[id] = { ...alerts[id], at: Date.now() };
    jobs.push(Storm.alerts(byId[id]).then(list => alerts[id] = { at: Date.now(), list }, () => alerts[id] = { at: Date.now(), failed: true })); }
  await Promise.all(jobs); drawStorm();
  // The closure list is large, so it comes last and only every half hour.
  if (chainsAt && (force || Date.now() - closedAt > 18e5)) { closedAt = Date.now(); closed = await Storm.closures(); drawStorm(); }
}
// What to show for a resort: a recent sensor reading, else the model, else nothing we would trust.
function depthOf(id) {
  const w = data[id], d = depths[id];
  if (!w) return { cm: null };
  const now = w.current.time, read = ok(d?.cm) && Snow.resortTime(d.time, w, d);
  if (read && Date.parse(now) - Date.parse(read) < 864e5)
    return { cm: d.cm, from: `Sensor, ${read.slice(0, 10) === now.slice(0, 10) ? '' : date(read.slice(0, 10), { month: 'short', day: 'numeric' }) + ' '}${clock(read).replace(':00', '')}` };
  if (byId[id].sensor && !d?.done) return { cm: null, from: 'Loading…' };
  // In midwinter the model often has almost no snow on mountains that are well covered.
  return [12, 1, 2, 3, 4].includes(+now.slice(5, 7)) && !(w.depth >= 10) ? { cm: null, from: 'No reliable reading' } : { cm: w.depth, from: 'Model estimate' };
}
function loadRanks() {
  if (ranking || Date.now() - ranksAt < 2 * HALF_HOUR) return;
  ranksAt = Date.now(); // also spaces out retries after a failure
  ranking = Snow.totals(RESORTS).then(r => ranks = r, () => ranks = ranks || {}).finally(() => { ranking = null; if (view() === 'resorts') list(); });
}
async function loadSeason(id) {
  if (seasons[id] || !data[id]) return;
  seasons[id] = 'wait';
  const r = byId[id], { today, past } = data[id];
  const [model, sensor] = await Promise.allSettled([Snow.season(r, today), r.sensor ? Snow.measured(r, today) : new Map()]);
  // The archive runs slightly behind, so the last five days match the figures shown above.
  const live = new Map(past.map(d => [d.date, d.snow])), guess = new Map((model.value || []).map(d => [d.date, live.get(d.date) ?? d.snow]));
  const days = [], real = sensor.value || new Map();
  for (let d = Snow.seasonStart(today); d < today; d = Snow.addDays(d, 1)) days.push(d);
  // Mostly missing sensor data would make a patchwork, so then the whole season stays on the model.
  const use = real.size > 0 && real.size >= days.length * .7;
  seasons[id] = model.value || use ? days.map(date => ({ date, snow: (use ? real.get(date) : null) ?? guess.get(date) ?? null, measured: use && real.has(date) })) : 'fail';
  drawSeason(id);
}

// Pieces
const star = id => { const on = saved.favs.includes(id);
  return `<button class="star" type="button" data-star="${id}" aria-pressed="${on}" aria-label="${on ? 'Remove' : 'Add'} ${esc(byId[id].name)} ${on ? 'from' : 'to'} favorites">${on ? '★' : '☆'}</button>`; };
const meta = r => `${esc(r.area)}, ${elev(r.elev)}${r.pass ? ', ' + r.pass + ' Pass' : ''}`;
const nowLine = w => `${temp(w.current.temperature_2m)} ${sky(w.current.weather_code)}, wind ${wind(w.current.wind_speed_10m)} ${U().wind}`;
const failure = () => error ? `<div class="err" role="alert">${esc(error)} <button class="btn" type="button" data-refresh>Try again</button></div>` : '';

const LEVELS = ['None listed', 'R1', 'R2', 'R3', 'Held, no traffic through', 'Closed'];
const RULES = { 1: 'R1: chains needed, unless a car or light truck has snow tires on at least two drive wheels. Carry chains anyway.', 2: 'R2: chains needed, unless you have 4WD or AWD with snow tires on all four wheels. Carry chains anyway.', 3: 'R3: every vehicle needs chains, with no exceptions.' };
const routesFor = ids => Object.keys(Storm.ROADS).filter(k => ids.some(id => Storm.ROUTES[id]?.split(' ').includes(k)));
// Roads in map order: the two big ones first, then the rest.
const ORDER = ['80', '50', '88', '88e', '89n', '89w', '89e', '89s', '267', '28', '4', '108'];
const badge = x => `<b class="lvl l${x.level ?? 'x'}">${x.level === null ? 'Unknown' : LEVELS[x.level]}</b>`;
const stamp = t => `${date(t.slice(0, 10), { weekday: 'short' })} ${clock(t)}`;
const roadNow = k => { const { d } = Storm.ROADS[k]; return Storm.road(k, chains[d], closed?.[d]); };
function chainBox(ids) {
  if (!chains) return '<p class="note">Loading chain controls…</p>';
  const keys = new Set([...(view() === 'favorites' ? ['80', '50', '88'] : []), ...routesFor(ids)]);
  const list = ORDER.filter(k => keys.has(k)).map(k => ({ ...roadNow(k), n: parseInt(k) })), read = list.map(x => x.read).filter(Boolean).sort()[0];
  const say = x => x.level === null ? { old: `The last Caltrans reading, ${x.read && stamp(x.read)}, is too old to trust.`, unclear: 'Caltrans lists something we can’t read.' }[x.why] || 'Caltrans data did not load.'
    : x.level >= 4 ? (x.level === 4 ? 'All traffic held ' : 'Closed ') + x.ways.map(([w, at]) => `${w} at ${at.map(esc).join(' and ')}`).join(', ') + `.${x.level === 4 && x.chain ? ` R${x.chain} is also listed.` : ''}` : x.level ? 'Strictest level listed.' : 'No chain controls or closures listed.';
  return `<p class="full"><b>A closed road can be missing here.</b> Caltrans’s data can leave out closures, such as after a crash. Tap a road to check its current conditions before you drive.</p>
<div class="chains">${list.map(x => `<div><p><a href="https://roads.dot.ca.gov/roadscell.php?roadnumber=${x.n}" target="_blank" rel="noopener"><b>${x.name}</b> ↗</a> ${badge(x)}</p><p class="note">${x.part}. ${say(x)}${x.trucks ? ' Trucks with trailers are being turned around.' : ''}</p></div>`).join('')}</div>
<p class="note">${[1, 2, 3].filter(n => list.some(x => x.level === n || x.level === 4 && x.chain === n)).map(n => RULES[n]).join(' ')} ${read ? `Caltrans, read ${stamp(read)} Pacific. Closures can be partial or lift quickly.` : ''}${list.some(x => x.level === null) ? ' Unknown does not mean clear.' : ''}${closed && list.some(x => !closed[x.d]) ? ' Caltrans’s list of closed highways did not load, so more closures than usual may be missing.' : ''}${ids.some(id => id === 'mt-rose' || id === 'diamond-peak') ? ' Nevada roads, including Mt. Rose Highway, are not covered: see <a href="https://www.nvroads.com/" target="_blank" rel="noopener">nvroads.com</a>.' : ''}</p>`;
}
const chainLine = id => { const keys = ORDER.filter(k => Storm.ROUTES[id]?.split(' ').includes(k));
  return keys.length && chains ? 'Chain controls: ' + keys.map(k => { const x = roadNow(k); return `<span>${x.name}${/^(88e|89[wes])$/.test(k) ? ' ' + x.part.split(',')[0] : ''} ${badge(x)}</span>`; }).join(' ') + '<span class="note">A closure can be missing.</span>' : ''; };
// Warnings and watches are shown for every favorite together. Advisories are only on the resort's own page.
function warnBox(ids) {
  const us = ids.filter(id => byId[id].region.startsWith('U.S.')), all = new Map(), home = view() === 'favorites';
  for (const id of us) for (const a of alerts[id]?.list || []) if (!home || a.kind !== 'Advisory') { if (!all.has(a.key)) all.set(a.key, { ...a, at: [] }); all.get(a.key).at.push(id); }
  const failed = us.filter(id => alerts[id]?.failed), names = l => l.map(id => esc(byId[id].name)).join(', ');
  const spot = id => `https://forecast.weather.gov/MapClick.php?lat=${byId[id].lat}&amp;lon=${byId[id].lon}`;
  const rank = ['Warning', 'Watch', 'Advisory'], rows = [...all.values()].sort((a, b) => rank.indexOf(a.kind) - rank.indexOf(b.kind) || b.at.length - a.at.length);
  return rows.map(a => `<details class="warn ${a.kind === 'Warning' ? 'hot' : ''}" data-warn="${esc(a.key)}"${opened.has(a.key) ? ' open' : ''}><summary><b>${esc(a.event)}</b>${a.backcountry ? ' for the backcountry,' : ''} ${a.start && Date.parse(a.start) > Date.now() ? `from ${stamp(a.start)} ` : ''}${a.end ? `until ${stamp(a.end)}` : `issued ${stamp(a.sent)}`}${home ? `<span>${names(a.at)}</span>` : ''}</summary><p class="full">${esc(a.text)}</p><p><a href="${spot(a.at[0])}" target="_blank" rel="noopener">National Weather Service forecast ↗</a></p></details>`).join('') +
    (failed.length ? `<p class="note">National Weather Service warnings did not load for ${names(failed)}. Check <a href="https://www.weather.gov/" target="_blank" rel="noopener">weather.gov</a>.</p>` : '') +
    (!home && us.length && alerts[us[0]]?.list && !rows.length ? '<p class="note">No National Weather Service warnings here right now.</p>' : '');
}
function drawStorm() {
  const ids = wanted();
  for (const b of $('main').querySelectorAll('[data-storm]')) b.innerHTML = b.dataset.storm === 'warn' ? warnBox(ids) : chainBox(ids);
  for (const b of $('main').querySelectorAll('[data-chain]')) b.innerHTML = chainLine(b.dataset.chain);
}

const roads = () => `<section id="traffic"><h2>Traffic info</h2><p class="links conditions">Road conditions: ${ROADS.map(([n, name]) => `<a href="https://roads.dot.ca.gov/roadscell.php?roadnumber=${n}" target="_blank" rel="noopener">${name} ↗</a>`).join('')}<a href="${esc(QUICKMAP)}" target="_blank" rel="noopener">QuickMap ↗</a><a href="${CAMERA_MAP}" target="_blank" rel="noopener">Camera map ↗</a></p><h3>Chain controls</h3><div data-storm="chains"></div><div class="roads">${TRAFFIC.map(([x, name, what]) =>
  `<p><a href="https://x.com/${x}" target="_blank" rel="noopener">${name} ↗</a><br><span class="note">${what}</span></p>`).join('')}</div></section>`;

function bars(w) {
  const top = Math.max(12, ...w.ahead.map(d => d.snow || 0));
  return `<div class="groups">${['Next 5 days', 'Days 6–10', 'Days 11–15'].map((t, g) => `<div class="g"><p>${t} <b>${w.ahead[g * 5]?.far && w.five[g] >= .254 ? 'about ' : ''}${snow(w.five[g])}</b></p><div class="cols">${
    w.ahead.slice(g * 5, g * 5 + 5).map((d, i) => `<div><b>${snowNum(d.snow)}</b><i style="height:${(d.snow || 0) / top * 50}%"></i><span>${g + i ? wd(d.date) : 'Today'}<br>${dom(d.date)}</span></div>`).join('')}</div></div>`).join('')}</div>`;
}
function past(id) {
  const w = data[id], d = depthOf(id), dawn = Snow.morning(w, depths[id]), since = Snow.since(w, depths[id]);
  const from = s => s.sensor ? 'Sensor and model' : 'Model estimate', six = `6 AM${w.six.slice(0, 10) === w.today ? '' : ' ' + wd(w.six.slice(0, 10))}`;
  return `<div class="past"><p>24 hours to ${six}<br><b class="num">${snow(dawn.cm)}</b><small>${from(dawn)}</small></p><div><span>Since ${six}<small>${from(since)}</small></span> <b>${snow(since.cm)}</b></div><div><span>5 days before today<small>Model estimate</small></span> <b>${snow(Snow.sum(w.past.map(d => d.snow)))}</b></div><div><span>Snow depth<small>${d.from ?? ''}</small></span> <b>${snow(d.cm)}</b></div></div>`;
}
const links = r => `<p class="links">${[['openSnow', 'OpenSnow'], ['x', 'X'], ['report', 'Snow report'], ['lifts', 'Lifts'], ['cams', 'Cams'], ['parking', 'Parking']]
  // Cams are listed here only beside the resort's other pages. Every resort has them under Cams.
  .filter(([k]) => r[k] && (k !== 'cams' || r.report)).map(([k, t]) => `<a href="${k === 'x' ? 'https://x.com/' + r.x : r[k]}"${k === 'x' ? ` aria-label="${esc(r.name)} on X"` : ''} target="_blank" rel="noopener">${t} ↗</a>`).join('')}</p>${Storm.ROUTES[r.id] ? `<p class="chainline" data-chain="${r.id}"></p>` : ''}`;

const TABS = { snow: 'Snowfall', weather: 'Weather', history: 'History', cams: 'Cams' };
const METRICS = { all: 'Summary', snow: 'Snow', temp: 'Temperature', feels: 'Feels like', wind: 'Wind', chance: 'Chance of precip', cloud: 'Cloud', humid: 'Humidity' };
const weather = id => `<div data-weather="${id}"><div class="days">${data[id].ahead.map((d, i) => `<button type="button" data-day="${i}" aria-pressed="${i === day}">${i ? wd(d.date) + ' ' + dom(d.date) : 'Today'}<b>${temp(d.hi)} <small>${temp(d.lo)}</small></b><em>${snow(d.snow)}</em><small>${outlook(d)}</small></button>`).join('')}</div>
<div class="chips" role="group" aria-label="Measure">${Object.entries(METRICS).map(([k, t]) => `<button type="button" data-metric="${k}" aria-pressed="${k === metric}">${t}</button>`).join('')}</div>
<div class="scroll"></div><p class="note hnote"></p></div>`;
const history = id => `<div class="hist" data-hist="${id}"><p class="note">Loading season…</p></div>`;
// The minute in the address makes the browser fetch a new picture instead of reusing an old one.
const camUrl = ([district, name]) => `https://cwwp2.dot.ca.gov/data/d${district}/cctv/image/${name}/${name}.jpg?t=${Math.floor(Date.now() / 6e4)}`;
function cams(r) {
  const spare = r.openSnow?.includes('/location/') ? r.openSnow.replace('/snow-summary', '/cams') : null, url = r.cams || spare, roadCams = r.roadCams || [];
  return `<div class="cams">${url ? `<p><a class="btn" href="${url}" target="_blank" rel="noopener">${r.cams ? 'Mountain cams on the resort’s site' : 'Mountain cams on OpenSnow'} ↗</a></p>` : '<p class="note">We have no cam page for this resort yet.</p>'}${
    roadCams.length ? `<h3>On the road there</h3><div class="shots">${roadCams.map(k => { const c = ROAD_CAMS[k];
      return `<figure><a href="${camUrl(c)}" target="_blank" rel="noopener"><img data-cam="${k}" src="${camUrl(c)}" width="320" height="260" loading="lazy" referrerpolicy="no-referrer" alt="Live view of ${esc(c[2])}"></a><figcaption>${esc(c[2])}</figcaption></figure>`; }).join('')}</div><p class="note">Caltrans cameras. New picture about every minute. The time is printed on each one. Snow on the lens or darkness can hide the view.</p>` : ''}</div>`;
}
function draw() {
  for (const b of $('main').querySelectorAll('[data-weather]')) drawHours(b);
  for (const b of $('main').querySelectorAll('[data-hist]')) drawSeason(b.dataset.hist);
}

// Views
const view = () => { const h = location.hash.slice(1); return h === 'resorts' || (h.startsWith('r-') && byId[h.slice(2)]) ? h : 'favorites'; };

function favorites() {
  const { tab } = saved, body = { snow: id => `<div class="row">${past(id)}${bars(data[id])}</div>`, weather, history }[tab];
  const val = { five: w => w.five[0], all: w => Snow.sum(w.ahead.map(d => d.snow)), last: (w, id) => Snow.morning(w, depths[id]).cm }[saved.sort];
  const score = id => (saved.sort === 'depth' ? depthOf(id).cm : data[id] && val?.(data[id], id)) ?? -1;
  const ids = [...saved.favs].sort((a, b) => saved.sort === 'name' ? byId[a].name.localeCompare(byId[b].name) : score(b) - score(a));
  const at = Math.min(...ids.map(id => data[id]?.at).filter(ok));
  $('main').innerHTML = `<div data-storm="warn"></div>${roads()}<div class="bar"><h1>Your mountains</h1>${ok(at) ? `<span class="note">Updated ${new Date(at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}</span>` : ''}
${tab === 'cams' ? '' : `<select id="sort" aria-label="Sort by">${[['five', 'Most snow, 5 days'], ['all', 'Most snow, 15 days'], ['last', 'Most snow, 24 hours to 6 AM'], ['depth', 'Deepest snow'], ['name', 'Name']].map(([v, t]) => `<option value="${v}"${v === saved.sort ? ' selected' : ''}>${t}</option>`).join('')}</select>`}
<button class="btn" type="button" data-refresh>${loading ? 'Loading…' : 'Refresh'}</button><a class="btn go" href="#resorts">Add resort</a></div>
<div class="tabs" role="group" aria-label="Show">${Object.entries(TABS).map(([k, t]) => `<button type="button" data-tab="${k}" aria-pressed="${k === tab}">${t}</button>`).join('')}</div>${failure()}` +
    (ids.map(id => { const r = byId[id], w = data[id];
      return `<article class="res"><div class="top">${star(id)}<div><h2><a href="#r-${id}">${esc(r.name)}</a></h2><p class="meta">${meta(r)}</p>${links(r)}</div>${w ? `<p class="now">${nowLine(w)}</p>` : ''}</div>${tab === 'cams' ? cams(r) : w ? body(id) : `<p class="note">${loading ? 'Loading forecast…' : 'No forecast yet.'}</p>`}</article>`; }).join('') ||
      '<p>No favorites yet. Open <a href="#resorts">all resorts</a> and tap a star to add one.</p>');
  draw(); drawStorm();
  if (tab === 'history') ids.forEach(loadSeason);
}

const plain = s => s.normalize('NFKD').replace(/\p{M}/gu, '').replace(/[’'.]/g, '').toLowerCase();
function resorts() {
  const chips = (name, now, all) => `<div class="chips" role="group" aria-label="${name}">${all.map(v => `<button type="button" data-${name}="${v}" aria-pressed="${v === now}">${v === 'All' ? (name === 'pass' ? 'Any pass' : 'Everywhere') : v}</button>`).join('')}</div>`;
  $('main').innerHTML = `<div class="bar"><h1>Where the snow is going</h1></div>${chips('region', region, ['All', ...new Set(RESORTS.map(r => r.region))])}${chips('pass', pass, ['All', 'Ikon', 'Epic'])}<div id="list" aria-live="polite"></div>`;
  loadRanks(); list();
}
function list() {
  const words = plain($('q').value).split(/\s+/).filter(Boolean), rank = id => ranks?.[id]?.five ?? -1;
  const rows = RESORTS.filter(r => (region === 'All' || r.region === region) && (pass === 'All' || r.pass === pass) &&
    words.every(q => plain([r.name, r.area, r.region, r.pass].join(' ')).includes(q)))
    .sort((a, b) => rank(b.id) - rank(a.id) || a.name.localeCompare(b.name));
  const top = Math.max(12, ...RESORTS.map(r => rank(r.id)));
  const failed = ranks && !Object.keys(ranks).length;
  $('list').innerHTML = (ranks ? failed ? '<p class="err">Snow totals did not load, so this list is in name order. Reload the page to try again.</p>' : '' : '<p class="note">Loading snow totals…</p>') +
    (rows.length ? `<div class="li head"><span></span><span>${rows.length} resort${rows.length > 1 ? 's' : ''}, most snow first</span><span class="track"></span><span>5 days</span><span>15 days</span></div>` : '<p>No resorts match. Try a shorter name or another region.</p>') +
    rows.map(r => `<div class="li">${star(r.id)}<div><a href="#r-${r.id}">${esc(r.name)}</a><p class="meta">${meta(r)}</p></div><div class="track"><i style="width:${Math.max(0, rank(r.id)) / top * 100}%"></i></div><b class="num">${snow(ranks?.[r.id]?.five)}</b><b class="num">${snow(ranks?.[r.id]?.all)}</b></div>`).join('');
}

function detail(id) {
  const r = byId[id], w = data[id];
  $('main').innerHTML = `<div class="top">${star(id)}<div><h1 style="font-size:clamp(32px,5vw,48px)">${esc(r.name)}</h1><p class="meta">${meta(r)}</p>${links(r)}</div>${w ? `<p class="now">${nowLine(w)}</p>` : ''}</div><div data-storm="warn"></div>${failure()}` + (w ? `
<div class="row">${past(id)}${bars(w)}</div>
<section><h2>Weather</h2>${weather(id)}</section>
<section><h2>Season so far</h2>${history(id)}</section>` : `<p class="note">${loading ? 'Loading forecast…' : ''}</p>`) +
    // These need no forecast, so they stay when it is slow or fails.
    `<section><h2>Cams</h2>${cams(r)}</section>${r.traffic ? roads() : ''}`;
  drawStorm();
  if (w) { draw(); loadSeason(id); }
}
// The chosen day at the base, the middle and the summit.
function heightTable(id, d) {
  const { levels, elev: mid } = byId[id], got = heights[id];
  if (!levels) return '';
  if (!got?.base) return `<p class="note tall">${got?.failed ? 'The base and summit forecast did not load. Use Refresh on the home page, or reload, to try again.' : 'Loading base and summit…'}</p>`;
  const row = (name, m, w) => { const x = w.ahead.find(a => a.date === d.date), hs = w.hours.filter(h => h.time.slice(0, 10) === d.date), top = k => { const v = hs.map(h => h[k]).filter(ok); return v.length ? Math.max(...v) : null; };
    const cold = hs.map(h => h.feels).filter(ok);
    return x ? `<tr><th scope="row">${name} <small>${elev(m)}</small></th><td>${temp(x.hi)} <small>${temp(x.lo)}</small></td><td>${temp(cold.length ? Math.min(...cold) : null)}</td><td>${snow(x.snow)}</td><td>${wind(top('wind'))}</td><td>${wind(top('gust'))}</td></tr>` : ''; };
  return `<div class="tall"><table><thead><tr><th scope="col">Mountain</th><th scope="col">High, low</th><th scope="col">Feels, coldest</th><th scope="col">Snow</th><th scope="col">Wind, ${U().wind}</th><th scope="col">Gusts, ${U().wind}</th></tr></thead><tbody>${row('Summit', levels[1], got.summit)}${row('Middle', mid, data[id])}${row('Base', levels[0], got.base)}</tbody></table><p class="note">Strong summit wind can close upper lifts. These are forecasts, and summit gusts can be off by ${saved.metric ? '20 to 30 km/h' : '10 to 20 mph'}.</p></div>`;
}
// Day and night in words. U.S. resorts get the National Weather Service's text for about a week. Elsewhere, later, or if that
// fails, the same kind of sentence is made from our own hours. Days run 6 AM to 6 PM, as the Weather Service has them.
function dayNight(w, d, id) {
  const r = byId[id], nws = words[id]?.units === !!saved.metric ? words[id] : null, us = r.region.startsWith('U.S.'), block = (name, t, text) => `<div><h3>${esc(name)} ${t}</h3><p>${esc(text)}</p></div>`;
  if (us && !nws?.list && !nws?.failed) return '<p class="note dn">Loading day and night…</p>';
  const list = (nws?.list || []).filter(p => p.start.slice(0, 10) === d.date && Date.parse(p.end) > Date.now());
  if (list.length) return `<div class="dn">${list.map(p => block(p.name, `<small>${p.day ? 'high' : 'low'}</small> ${Math.round(p.temp)}°`, p.text)).join('')}<p class="note"><a href="https://forecast.weather.gov/MapClick.php?lat=${r.lat}&amp;lon=${r.lon}" target="_blank" rel="noopener">National Weather Service ↗</a>${nws.elev ? `, for about ${elev(Math.round(nws.elev / 10) * 10)}` : ''}. It is a separate forecast, so it can differ from the numbers below.</p></div>`;
  const next = Snow.addDays(d.date, 1), now = w.hour, name = date(d.date, { weekday: 'long' }), today = d.date === w.today;
  const parts = [[today ? 'Overnight' : '', d.date + 'T00:00', d.date + 'T06:00'], [today ? 'Today' : name, d.date + 'T06:00', d.date + 'T18:00', true], [today ? 'Tonight' : name + ' night', d.date + 'T18:00', next + 'T06:00']];
  const made = parts.map(([title, from, to, sun]) => {
    const hs = w.hours.filter(h => h.time >= from && h.time < to && h.time >= now), v = k => hs.map(h => h[k]).filter(ok), top = k => v(k).length ? Math.max(...v(k)) : null;
    // A night cut short by the end of the forecast would give a wrong low.
    if (!title || !v('temp').length || w.hours.at(-1).time < (sun ? d.date + 'T17:00' : to.slice(0, 11) + '05:00')) return '';
    const fell = Snow.sum(hs.map(h => h.snow)), cloud = v('cloud').length ? Snow.sum(v('cloud')) / v('cloud').length : null, blow = hs.find(h => ok(h.wind) && h.wind === top('wind')), u = U().wind;
    const clouds = !ok(cloud) || fell >= .254 && cloud < 50 ? '' : cloud < 20 ? (sun ? 'Sunny.' : 'Clear.') : cloud < 50 ? (sun ? 'Mostly sunny.' : 'Mostly clear.') : cloud < 85 ? 'Mostly cloudy.' : 'Cloudy.';
    return block(title, `<small>${sun ? 'high' : 'low'}</small> ${temp(sun ? top('temp') : Math.min(...v('temp')))}`, [clouds, !ok(fell) ? '' : fell < .254 ? 'Little or no snow.' : `${snow(fell)} of new snow.`,
      blow ? `Wind from the ${compass(blow.dir)} up to ${wind(blow.wind)} ${u}${top('gust') > blow.wind ? `, gusts to ${wind(top('gust'))} ${u}` : ''}.` : '', ok(top('chance')) ? `Chance of precipitation up to ${Math.round(top('chance'))}%.` : ''].filter(Boolean).join(' '));
  }).join('');
  return made && `<div class="dn">${made}<p class="note">Our wording, from the same forecast as the numbers below.${nws?.failed && !nws.list ? ' The National Weather Service text did not load.' : ''}${d.far ? ' This far out, it is only a rough guide.' : ''}</p></div>`;
}
function summary(w, d, hs, id) {
  const all = k => hs.map(h => h[k]).filter(ok), most = k => all(k).length ? Math.max(...all(k)) : null, least = k => all(k).length ? Math.min(...all(k)) : null;
  const mean = k => all(k).length ? Snow.sum(all(k)) / all(k).length : null, pct = v => ok(v) ? Math.round(v) + '%' : '–', u = ` ${U().wind}`;
  const windiest = hs.find(h => ok(h.wind) && h.wind === most('wind'));
  const facts = [['High and low', `${temp(d.hi)} <small>${temp(d.lo)}</small>`, outlook(d)], ['Feels like', `${temp(most('feels'))} <small>${temp(least('feels'))}</small>`, 'warmest and coldest'],
    ['Snow', snow(d.snow), 'all day'], ['Wind', `${wind(most('wind'))}<small>${u}</small>`, `${windiest ? 'strongest, from ' + compass(windiest.dir) + ', ' : ''}gusts to ${wind(most('gust'))}`],
    ['Chance of precip', pct(most('chance')), 'at its highest'], ['Cloud', pct(mean('cloud')), 'average'], ['Humidity', pct(mean('humid')), 'average']];
  return `${dayNight(w, d, id)}<dl class="sum">${facts.map(([t, v, n]) => `<div><dt>${t}</dt><dd><b class="num">${v}</b>${n}</dd></div>`).join('')}</dl>${heightTable(id, d)}`;
}
function drawHours(box) {
  const w = data[box.dataset.weather], d = w.ahead[day], hs = w.hours.filter(h => h.time.slice(0, 10) === d.date), area = box.querySelector('.scroll');
  const when = `${date(d.date, { weekday: 'long', month: 'long', day: 'numeric' })}.`, where = `Resort time${w.tz ? ' (' + w.tz + ')' : ''}. Sunrise ${clock(d.rise)}, sunset ${clock(d.set)}.`;
  box.querySelectorAll('.sum, .tall, .dn').forEach(e => e.remove());
  if (metric === 'all') {
    area.innerHTML = '';
    area.insertAdjacentHTML('beforebegin', summary(w, d, hs, box.dataset.weather));
    box.querySelector('.hnote').textContent = `${when} ${where}`;
    return;
  }
  if (!area.querySelector('svg')) area.innerHTML = '<svg class="hours" role="img"></svg>';
  const svg = area.firstElementChild;
  const conv = { snow: v => saved.metric ? v : v / 2.54, temp: v => saved.metric ? v : v * 1.8 + 32, wind: v => saved.metric ? v : v / 1.609344 };
  conv.feels = conv.temp;
  const f = conv[metric] || (v => v), get = h => ok(h[metric]) ? f(h[metric]) : null, gust = h => ok(h.gust) ? f(h.gust) : null;
  const W = svg.clientWidth, H = 240, c = W / Math.max(1, hs.length), base = 208, x = i => c * (i + .5);
  const isWind = metric === 'wind', line = ['temp', 'feels', 'cloud', 'humid'].includes(metric), degrees = metric === 'temp' || metric === 'feels';
  const vals = hs.flatMap(h => isWind ? [get(h), gust(h)] : [get(h)]).filter(ok);
  let lo = 0, hi = Math.max(...vals, metric === 'snow' ? f(2) : isWind ? f(30) : 0);
  if (degrees) { lo = Math.min(...vals) - 4; hi = Math.max(...vals) + 2; } else if (!isWind && metric !== 'snow') hi = 100;
  const y = v => base - (v - lo) / (hi - lo) * (base - (isWind ? 58 : 30));
  const label = v => metric === 'snow' ? (v === 0 ? '0' : v < .1 ? '<.1' : v.toFixed(1)) : Math.round(v) + (degrees ? '°' : '');
  let out = '';
  if (vals.length) {
    if (line) out += `<polyline fill="none" stroke="var(--snow)" stroke-width="3" stroke-linejoin="round" points="${hs.map((h, i) => ok(get(h)) ? x(i) + ',' + y(get(h)) : '').join(' ')}"/>`;
    hs.forEach((h, i) => {
      const v = get(h), g = isWind ? gust(h) : null; if (!ok(v)) return;
      if (line) out += `<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="var(--snow)"/>`;
      else { if (ok(g) && g > v) out += `<rect x="${x(i) - c * .36}" y="${y(g)}" width="${c * .72}" height="${base - y(g)}" fill="var(--far)"/>`;
        out += `<rect x="${x(i) - c * .36}" y="${y(v)}" width="${c * .72}" height="${base - y(v)}" fill="var(--snow)"/>`; }
      const ty = Math.min(y(v), ok(g) ? y(g) : 999) - 9;
      out += isWind ? `<text class="s" x="${x(i)}" y="${ty - 32}" text-anchor="middle">${compass(h.dir)}</text><text x="${x(i)}" y="${ty - 16}" text-anchor="middle">${label(v)}</text><text class="s" x="${x(i)}" y="${ty}" text-anchor="middle">${ok(g) ? Math.round(g) : ''}</text>`
        : `<text x="${x(i)}" y="${ty}" text-anchor="middle">${label(v)}</text>`;
    });
  } else out = `<text x="16" y="100">No hourly values for this day.</text>`;
  svg.innerHTML = out + `<path d="M0 ${base}H${W}" stroke="var(--line)"/>` + hs.map((h, i) => `<text class="s" x="${x(i)}" y="230" text-anchor="middle">${hour(h.time)}</text>`).join('');
  svg.setAttribute('aria-label', `${METRICS[metric]} by hour: ` + hs.map(h => hour(h.time) + ' ' + (ok(get(h)) ? label(get(h)) : 'unknown')).join(', '));
  const unit = { snow: saved.metric ? 'Centimeters each hour' : 'Inches each hour', wind: `${U().wind}. Short bar and upper number: steady wind. Tall bar and lower number: gusts`, temp: U().temp, feels: U().temp }[metric] || 'Percent';
  box.querySelector('.hnote').textContent = `${when} ${unit}. ${where}`;
}
function drawSeason(id) {
  const box = $('main').querySelector(`[data-hist="${id}"]`), s = seasons[id]; if (!box || !s || s === 'wait') return;
  if (s === 'fail') { box.innerHTML = '<p class="err">Season history did not load. <button class="btn" type="button" data-season>Try again</button></p>'; return; }
  const known = s.filter(d => ok(d.snow));
  if (!known.length) { box.innerHTML = '<p>No history for this season yet.</p>'; return; }
  const total = known.reduce((a, d) => a + d.snow, 0), best = known.reduce((a, d) => d.snow > a.snow ? d : a), md = { month: 'short', day: 'numeric' };
  if (!box.querySelector('svg')) box.innerHTML = '<p class="src"></p><div class="facts"></div><div class="strip"><svg role="img"></svg></div><p class="note"></p>';
  const { sensor } = byId[id], real = known.filter(d => d.measured).length, filled = known.length - real;
  const away = km => saved.metric ? Math.max(1, Math.round(km)) + ' km' : km < 1.6 ? 'under 1 mile' : Math.round(km / 1.609) + ' miles';
  const rise = Math.abs(sensor?.above), gap = saved.metric ? Math.round(rise / 10) * 10 + ' m' : (Math.round(rise * 3.28084 / 50) * 50).toLocaleString() + ' ft';
  box.querySelector('.src').innerHTML = real ? `<b>Nearby sensor.</b> ${esc(sensor.name)}, ${away(sensor.km)} away${rise >= 100 ? ` and ${gap} ${sensor.above < 0 ? 'lower' : 'higher'} than our mid-mountain point` : ''}.${sensor.above <= -250 ? ' It sits well below the ski terrain, so this total probably reads low.' : ''}`
    : `<b>Model estimate.</b> ${sensor ? 'The nearby snow sensor has no usable data right now.' : 'There is no government snow sensor close to this resort.'}`;
  const lately = n => s.slice(-n).filter(d => ok(d.snow)).reduce((a, d) => a + d.snow, 0);
  box.querySelector('.facts').innerHTML = `<p><b class="num">${snow(total)}</b>since October 1</p>${s.length > 30 ? `<p><b class="num">${snow(lately(30))}</b>last 30 days</p>` : ''}<p><b class="num">${snow(lately(7))}</b>last 7 days</p><p><b class="num">${snow(best.snow)}</b>biggest day${best.snow > 0 ? ', ' + date(best.date, md) : ''}</p><p><b class="num">${known.filter(d => d.snow >= 15.24).length}</b>days over ${saved.metric ? '15 cm' : '6″'}</p>`;
  const svg = box.querySelector('svg'), strip = svg.parentElement;
  // Each day needs 12px for its number, so a long season or a phone scrolls sideways, newest days first.
  const W = Math.max(strip.clientWidth, s.length * 12), base = 190, c = W / s.length, top = Math.max(12, best.snow);
  svg.setAttribute('aria-label', `Daily snowfall since October 1, ${snow(total)} in total`);
  const bars = s.map((d, i) => ({ d, x: (i + .5) * c, h: (d.snow || 0) / top * 160 }));
  svg.style.width = W + 'px';
  svg.innerHTML = bars.map(({ d, x, h }, i) => (h ? `<rect data-i="${i}" x="${x - c / 2}" y="${base - h}" width="${Math.max(1, c * .8)}" height="${h}" fill="var(--snow)"/>` : '') +
      (d.date.endsWith('-01') ? `<text class="s" x="${x - c / 2}" y="212">${date(d.date, { month: 'short' })}</text>` : '')).join('') +
    `<path d="M0 ${base}H${W}" stroke="var(--line)"/><g class="marks">${bars.filter(b => b.h).map(({ d, x, h }) => `<text transform="translate(${x - c * .1 + 4} ${base - h - 5}) rotate(-90)">${snowNum(d.snow)}</text>`).join('')}</g><g class="pick"></g>`;
  // Point at, tap or arrow to any day to read it. The whole column responds, not just the thin bar.
  let at = -1;
  const pick = i => {
    at = i;
    svg.querySelector('.marks').style.display = i < 0 ? '' : 'none';
    svg.querySelectorAll('rect[data-i]').forEach(r => r.setAttribute('fill', i < 0 || +r.dataset.i === i ? 'var(--snow)' : 'var(--far)'));
    if (i < 0) { svg.querySelector('.pick').innerHTML = ''; return; }
    if (bars[i].x < strip.scrollLeft || bars[i].x > strip.scrollLeft + strip.clientWidth) strip.scrollLeft = bars[i].x - strip.clientWidth / 2;
    const { d, x } = bars[i], h = Math.max(...bars.filter(b => Math.abs(b.x - x) < 56).map(b => b.h)), said = `${date(d.date, md)}: ${ok(d.snow) ? snow(d.snow) : 'no data'}`;
    svg.querySelector('.pick').innerHTML = `<path d="M${x} ${base}v5" stroke="var(--ink)" stroke-width="2"/><text style="font-size:16px" x="${Math.min(strip.scrollLeft + strip.clientWidth - 56, Math.max(strip.scrollLeft + 56, x))}" y="${base - h - 9}" text-anchor="middle">${said}</text>`;
    svg.setAttribute('aria-label', said);
  };
  const spot = e => pick(Math.min(s.length - 1, Math.max(0, Math.floor((e.clientX - svg.getBoundingClientRect().left) / c))));
  strip.scrollLeft = W;
  svg.tabIndex = 0;
  svg.onpointermove = svg.onpointerdown = spot;
  svg.onpointerleave = e => { if (e.pointerType === 'mouse') pick(-1); };
  svg.onblur = () => pick(-1);
  svg.onkeydown = e => { const n = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (n) { e.preventDefault(); pick(Math.min(s.length - 1, Math.max(0, (at < 0 ? s.length : at) + n))); } };
  box.lastElementChild.textContent = `${saved.metric ? 'Centimeters' : 'Inches'} each day. Point at or tap a day for its date. ${W > strip.clientWidth ? 'Scroll sideways for earlier days. ' : ''}` + (real ? `Worked out from snow depth and water readings at a USDA SNOTEL sensor, not reported by the resort, and big storm days can read high. “5 days before today” is a model estimate and “24 hours to 6 AM” covers different hours, so those can differ from this.${filled ? ` ${filled} day${filled > 1 ? 's' : ''} without a reading use${filled > 1 ? '' : 's'} the model.` : ''}` : 'Daily model estimates from Open-Meteo’s forecast archive, not resort measurements.') + (known.length < s.length ? ` ${s.length - known.length} days are missing.` : '');
}

function render() {
  const v = view();
  $('unit').textContent = saved.metric ? '°C, cm' : '°F, in';
  $('unit').setAttribute('aria-label', `Units: ${saved.metric ? 'metric' : 'U.S.'}. Switch to ${saved.metric ? 'U.S.' : 'metric'}`);
  for (const [t, name] of [['t-fav', 'favorites'], ['t-all', 'resorts']]) v === name ? $(t).setAttribute('aria-current', 'page') : $(t).removeAttribute('aria-current');
  if (v === 'favorites') favorites(); else if (v === 'resorts') resorts(); else detail(v.slice(2));
}
const wanted = () => view() === 'favorites' ? saved.favs : view() === 'resorts' ? [] : [view().slice(2)];
const more = force => { loadHeights(wanted(), force); loadWords(wanted(), force); loadStorm(wanted(), force); };
function open() { day = 0; error = ''; scrollTo(0, 0); render(); load(wanted()); loadDepths(wanted()); more(); }

addEventListener('hashchange', () => { if (view() !== 'resorts') $('q').value = ''; open(); });
$('q').addEventListener('input', () => { if (view() === 'resorts') list(); else location.hash = 'resorts'; });
addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|SELECT/.test(e.target.tagName)) { e.preventDefault(); $('q').focus(); } });
$('unit').addEventListener('click', () => { saved.metric = !saved.metric; save(); render(); loadWords(wanted()); });
$('main').addEventListener('change', e => { if (e.target.id === 'sort') { saved.sort = e.target.value; save(); render(); $('sort').focus(); } });
$('main').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const s = b.dataset, v = view();
  if (s.star) {
    saved.favs = saved.favs.includes(s.star) ? saved.favs.filter(i => i !== s.star) : [...saved.favs, s.star];
    save(); v === 'resorts' ? list() : render();
    $('main').querySelector(`[data-star="${s.star}"]`)?.focus();
  } else if ('refresh' in s) { load(wanted(), true); loadDepths(wanted(), true); more(true); }
  else if ('season' in s) { const { hist } = b.closest('[data-hist]').dataset; delete seasons[hist]; loadSeason(hist); }
  else if (s.tab) { saved.tab = s.tab; save(); render(); loadHeights(wanted()); loadWords(wanted()); $('main').querySelector(`[data-tab="${s.tab}"]`).focus(); }
  else if (s.region || s.pass) { if (s.region) region = s.region; else pass = s.pass; press(b); list(); }
  // One tap changes every mountain on the page, so the same day and measure can be compared.
  else if (s.day || s.metric) {
    if (s.day) day = +s.day; else metric = s.metric;
    for (const o of $('main').querySelectorAll(s.day ? `[data-day="${s.day}"]` : `[data-metric="${s.metric}"]`)) press(o);
    for (const box of $('main').querySelectorAll('[data-weather]')) drawHours(box);
  }
});
const press = b => { for (const o of b.parentElement.children) o.setAttribute('aria-pressed', o === b); };
let width = innerWidth;
addEventListener('resize', () => { if (width === innerWidth) return; width = innerWidth; draw(); });
const freshCams = () => { if (!document.hidden) for (const i of $('main').querySelectorAll('[data-cam]')) { i.src = camUrl(ROAD_CAMS[i.dataset.cam]); i.parentElement.href = i.src; } };
setInterval(freshCams, 6e4);
setInterval(() => { if (!document.hidden) { drawStorm(); loadStorm(wanted()); } }, 6e4);
$('main').addEventListener('toggle', e => { const k = e.target.dataset?.warn; if (k) e.target.open ? opened.add(k) : opened.delete(k); }, true);
$('main').addEventListener('error', e => { if (e.target.dataset?.cam) e.target.closest('figure').classList.add('off'); }, true);
$('main').addEventListener('load', e => { if (e.target.dataset?.cam) e.target.closest('figure').classList.remove('off'); }, true);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { freshCams(); load(wanted()); loadDepths(wanted()); more(); } });
open();
}
