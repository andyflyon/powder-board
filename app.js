{
const $ = id => document.getElementById(id), ok = Number.isFinite;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`);
const byId = Object.fromEntries(RESORTS.map(r => [r.id, r]));
const KEY = 'powder-board', HALF_HOUR = 18e5;

// Saved in this browser only.
const saved = { favs: ['mammoth', 'palisades', 'alta', 'jackson-hole', 'vail', 'whistler'], metric: false, sort: 'five' };
try { Object.assign(saved, JSON.parse(localStorage.getItem(KEY))); } catch {}
saved.favs = saved.favs.filter(id => byId[id]);
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {} };

const data = {}, seasons = {};
let ranks = null, ranksAt = 0, ranking = null, error = '', loading = false;
let region = 'All', pass = 'All', day = 0, metric = 'snow';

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
  if (view() === 'r-' + id) drawSeason(id);
}

// Pieces
const star = id => { const on = saved.favs.includes(id);
  return `<button class="star" type="button" data-star="${id}" aria-pressed="${on}" aria-label="${on ? 'Remove' : 'Add'} ${esc(byId[id].name)} ${on ? 'from' : 'to'} favorites">${on ? '★' : '☆'}</button>`; };
const meta = r => `${esc(r.area)}, ${elev(r.elev)}${r.pass ? ', ' + r.pass + ' Pass' : ''}`;
const nowLine = w => `${temp(w.current.temperature_2m)} ${sky(w.current.weather_code)}, wind ${wind(w.current.wind_speed_10m)} ${U().wind}`;
const failure = () => error ? `<div class="err" role="alert">${esc(error)} <button class="btn" type="button" data-refresh>Try again</button></div>` : '';

const roads = () => `<section id="traffic"><h2>Traffic info</h2><p class="note">Road closures, chain controls and delays, posted on X.</p><div class="roads">${TRAFFIC.map(([x, name, what]) =>
  `<p><b>${name}</b><br>${what}<br><a href="https://x.com/${x}" target="_blank" rel="noopener">@${x} ↗</a></p>`).join('')}</div></section>`;

function bars(w) {
  const top = Math.max(12, ...w.ahead.map(d => d.snow || 0));
  return `<div class="groups">${['Next 5 days', 'Days 6–10', 'Days 11–15'].map((t, g) => `<div class="g"><p>${t} <b>${snow(w.five[g])}</b></p><div class="cols">${
    w.ahead.slice(g * 5, g * 5 + 5).map((d, i) => `<div><b>${snowNum(d.snow)}</b><i style="height:${(d.snow || 0) / top * 50}%"></i><span>${g + i ? wd(d.date) : 'Today'}<br>${dom(d.date)}</span></div>`).join('')}</div></div>`).join('')}</div>`;
}
function past(w) {
  return `<div class="past"><p>Last 24 hours<br><b class="num">${snow(w.last24)}</b></p><div>5 days before today <b>${snow(Snow.sum(w.past.map(d => d.snow)))}</b></div><div>Snow depth <b>${snow(w.depth)}</b></div></div>`;
}

// The favorite with the most snow ahead, drawn as a range: each peak's height is that day's snowfall.
function hero() {
  const have = saved.favs.filter(id => data[id] && ok(data[id].five[0]));
  if (view() !== 'favorites' || !have.length) { $('hero').innerHTML = ''; return; }
  const id = have.reduce((a, b) => data[b].five[0] > data[a].five[0] ? b : a), w = data[id], r = byId[id];
  const five = w.five[0], at = new Date(w.at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  $('hero').innerHTML = `<div class="wrap"><h1>${five >= 1 ? `${esc(r.name)} leads with ${snow(five)} in five days` : 'No real snow at your favorites for five days'}</h1>
<p>Each peak is one day’s forecast snowfall at ${esc(r.name)}. Updated ${at}.</p></div><svg role="img" aria-label="Daily snowfall at ${esc(r.name)} for 15 days: ${w.ahead.map(d => wd(d.date) + ' ' + snow(d.snow)).join(', ')}"></svg>`;
  drawRange();
}
function drawRange() {
  const svg = $('hero').querySelector('svg'); if (!svg) return;
  const id = saved.favs.filter(i => data[i] && ok(data[i].five[0])).reduce((a, b) => data[b].five[0] > data[a].five[0] ? b : a), w = data[id];
  const W = svg.clientWidth, H = svg.clientHeight, pad = Math.max(12, (W - 1240) / 2 + 30), c = (W - 2 * pad) / 15, base = H - 46;
  const top = Math.max(12, ...w.ahead.map(d => d.snow || 0)), small = c < 34;
  let far = `M0 ${base}`; // a plain backdrop ridge, not data
  for (let i = 0; i <= 24; i++) far += `L${W * i / 24} ${base - H * (.16 + .13 * Math.abs(Math.sin(i * 2.3)) + .08 * (i % 2))}`;
  const peaks = w.ahead.map((d, i) => ({ d, i, x: pad + c * (i + .5), h: (d.snow || 0) / top * (base - 34) }));
  svg.innerHTML = `<path d="${far}L${W} ${base}z" fill="var(--ridge)"/>` +
    [...peaks].sort((a, b) => b.h - a.h).filter(p => p.h > 0).map(({ x, h }) => { const y = base - h, b = c * .5 + Math.min(c * .45, h * .5);
      return `<path d="M${x - b} ${base}Q${x - b * .35} ${base - h * .42} ${x} ${y}Q${x + b * .3} ${base - h * .5} ${x + b} ${base}z" fill="var(--peak)"/><path d="M${x} ${y}Q${x + b * .3} ${base - h * .5} ${x + b} ${base}H${x + b * .12}L${x + b * .22} ${base - h * .34}L${x - b * .04} ${base - h * .62}z" fill="var(--shade)"/>`; }).join('') +
    `<rect y="${base - 1}" width="${W}" height="${H}" fill="var(--bg)"/>` +
    peaks.map(({ d, i, x, h }) => `${small && !(d.snow >= top * .3) ? '' : `<text x="${x}" y="${base - h - 8}" text-anchor="middle">${snowNum(d.snow)}</text>`}<text class="k" x="${x}" y="${base + 19}" text-anchor="middle">${small ? wd(d.date)[0] : i ? wd(d.date) : 'Today'}</text><text class="k" x="${x}" y="${base + 37}" text-anchor="middle">${dom(d.date)}</text>`).join('');
}

// Views
const view = () => { const h = location.hash.slice(1); return h === 'resorts' || (h.startsWith('r-') && byId[h.slice(2)]) ? h : 'favorites'; };

function favorites() {
  const val = { five: w => w.five[0], all: w => Snow.sum(w.ahead.map(d => d.snow)), last: w => w.last24, depth: w => w.depth }[saved.sort];
  const ids = [...saved.favs].sort((a, b) => saved.sort === 'name' || !val ? byId[a].name.localeCompare(byId[b].name)
    : (data[b] ? val(data[b]) ?? -1 : -1) - (data[a] ? val(data[a]) ?? -1 : -1));
  $('main').innerHTML = `<div class="bar"><h2>Your mountains</h2>
<select id="sort" aria-label="Sort by">${[['five', 'Most snow, 5 days'], ['all', 'Most snow, 15 days'], ['last', 'Most snow, last 24 hours'], ['depth', 'Deepest snow'], ['name', 'Name']].map(([v, t]) => `<option value="${v}"${v === saved.sort ? ' selected' : ''}>${t}</option>`).join('')}</select>
<button class="btn" type="button" data-refresh>${loading ? 'Loading…' : 'Refresh'}</button><a class="btn go" href="#resorts">Add resort</a></div>${failure()}` +
    (ids.map(id => { const r = byId[id], w = data[id];
      return `<article class="res"><div class="top">${star(id)}<div><h2><a href="#r-${id}">${esc(r.name)}</a></h2><p class="meta">${meta(r)}</p></div>${w ? `<p class="now">${nowLine(w)}</p>` : ''}</div>${w ? `<div class="row">${past(w)}${bars(w)}</div>` : `<p class="note">${loading ? 'Loading forecast…' : 'No forecast yet.'}</p>`}</article>`; }).join('') ||
      '<p>No favorites yet. Open <a href="#resorts">all resorts</a> and tap a star to add one.</p>') + (ids.some(id => byId[id].traffic) ? roads() : '');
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

const METRICS = { snow: 'Snow', temp: 'Temperature', feels: 'Feels like', wind: 'Wind', chance: 'Chance of precip', cloud: 'Cloud', humid: 'Humidity' };
function detail(id) {
  const r = byId[id], w = data[id];
  $('main').innerHTML = `<div class="top">${star(id)}<div><h1 style="font-size:clamp(32px,5vw,48px)">${esc(r.name)}</h1><p class="meta">${meta(r)}</p></div>${w ? `<p class="now">${nowLine(w)}</p>` : ''}</div>${failure()}
${r.openSnow ? `<p class="out"><a class="btn" href="${r.openSnow}" target="_blank" rel="noopener">See it on OpenSnow ↗</a></p>` : ''}` + (w ? `
<div class="row">${past(w)}${bars(w)}</div>
${r.x ? `<p class="links"><a class="btn" href="https://x.com/${r.x}" target="_blank" rel="noopener">Resort updates on X: @${r.x} ↗</a></p>` : ''}<section><h2>Hour by hour</h2><div class="days">${w.ahead.map((d, i) => `<button type="button" data-day="${i}" aria-pressed="${i === day}">${i ? wd(d.date) + ' ' + dom(d.date) : 'Today'}<b>${temp(d.hi)} <small>${temp(d.lo)}</small></b><em>${snow(d.snow)}</em><small>${sky(d.code)}</small></button>`).join('')}</div>
<div class="chips" role="group" aria-label="Measure">${Object.entries(METRICS).map(([k, t]) => `<button type="button" data-metric="${k}" aria-pressed="${k === metric}">${t}</button>`).join('')}</div>
<div class="scroll"><svg id="hours" role="img"></svg></div>
<p class="note" id="hnote"></p></section>
<section id="hist"><h2>Season so far</h2><div><p class="note">Loading season…</p></div></section>${r.traffic ? roads() : ''}` : `<p class="note">${loading ? 'Loading forecast…' : ''}</p>`);
  if (w) { drawHours(id); drawSeason(id); loadSeason(id); }
}
function drawHours(id) {
  const svg = $('hours'); if (!svg) return;
  const w = data[id], d = w.ahead[day], hs = w.hours.filter(h => h.time.slice(0, 10) === d.date);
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
  $('hnote').textContent = `${date(d.date, { weekday: 'long', month: 'long', day: 'numeric' })}. ${unit}. Resort time${w.tz ? ' (' + w.tz + ')' : ''}. Sunrise ${clock(d.rise)}, sunset ${clock(d.set)}.`;
}
function drawSeason(id) {
  const box = $('hist')?.lastElementChild, s = seasons[id]; if (!box || !s || s === 'wait') return;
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
  box.querySelector('.facts').innerHTML = `<p><b class="num">${snow(total)}</b>since October 1</p><p><b class="num">${snow(best.snow)}</b>biggest day${best.snow > 0 ? ', ' + date(best.date, md) : ''}</p><p><b class="num">${known.filter(d => d.snow >= 15.24).length}</b>days over ${saved.metric ? '15 cm' : '6″'}</p>`;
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
  box.lastElementChild.textContent = `${saved.metric ? 'Centimeters' : 'Inches'} each day. Point at or tap a day for its date. ${W > strip.clientWidth ? 'Scroll sideways for earlier days. ' : ''}` + (real ? `Worked out from snow depth and water readings at a USDA SNOTEL sensor, not reported by the resort, and big storm days can read high. Last 24 hours and the 5-day total above are model estimates, so they can differ.${filled ? ` ${filled} day${filled > 1 ? 's' : ''} without a reading use${filled > 1 ? '' : 's'} the model.` : ''}` : 'Daily model estimates from Open-Meteo’s forecast archive, not resort measurements.') + (known.length < s.length ? ` ${s.length - known.length} days are missing.` : '');
}

function render() {
  const v = view();
  $('unit').textContent = saved.metric ? '°C, cm' : '°F, in';
  $('unit').setAttribute('aria-label', `Units: ${saved.metric ? 'metric' : 'U.S.'}. Switch to ${saved.metric ? 'U.S.' : 'metric'}`);
  for (const [t, name] of [['t-fav', 'favorites'], ['t-all', 'resorts']]) v === name ? $(t).setAttribute('aria-current', 'page') : $(t).removeAttribute('aria-current');
  hero();
  if (v === 'favorites') favorites(); else if (v === 'resorts') resorts(); else detail(v.slice(2));
}
const wanted = () => view() === 'favorites' ? saved.favs : view() === 'resorts' ? [] : [view().slice(2)];
function open() { day = 0; error = ''; scrollTo(0, 0); render(); load(wanted()); }

addEventListener('hashchange', () => { if (view() !== 'resorts') $('q').value = ''; open(); });
$('q').addEventListener('input', () => { if (view() === 'resorts') list(); else location.hash = 'resorts'; });
addEventListener('keydown', e => { if (e.key === '/' && !/INPUT|SELECT/.test(e.target.tagName)) { e.preventDefault(); $('q').focus(); } });
$('unit').addEventListener('click', () => { saved.metric = !saved.metric; save(); render(); });
$('main').addEventListener('change', e => { if (e.target.id === 'sort') { saved.sort = e.target.value; save(); render(); $('sort').focus(); } });
$('main').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const s = b.dataset, v = view();
  if (s.star) {
    saved.favs = saved.favs.includes(s.star) ? saved.favs.filter(i => i !== s.star) : [...saved.favs, s.star];
    save(); v === 'resorts' ? list() : render();
    $('main').querySelector(`[data-star="${s.star}"]`)?.focus();
  } else if ('refresh' in s) load(wanted(), true);
  else if ('season' in s) { delete seasons[v.slice(2)]; loadSeason(v.slice(2)); }
  else if (s.region || s.pass) { if (s.region) region = s.region; else pass = s.pass; press(b); list(); }
  else if (s.day) { day = +s.day; press(b); drawHours(v.slice(2)); }
  else if (s.metric) { metric = s.metric; press(b); drawHours(v.slice(2)); }
});
const press = b => { for (const o of b.parentElement.children) o.setAttribute('aria-pressed', o === b); };
let width = innerWidth;
addEventListener('resize', () => { if (width === innerWidth) return; width = innerWidth; drawRange(); const v = view(); if (v.startsWith('r-') && data[v.slice(2)]) { drawHours(v.slice(2)); drawSeason(v.slice(2)); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden) load(wanted()); });
open();
}
