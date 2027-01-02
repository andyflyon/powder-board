// Open-Meteo requests and the sums made from them.
// Kept in °C, cm, km/h. Times are the resort's local ISO strings, so a day is its first 10 characters.
const Snow = (() => {
  const LIVE = 'https://api.open-meteo.com/v1/forecast';
  const ARCHIVE = 'https://historical-forecast-api.open-meteo.com/v1/forecast';
  const ENSEMBLE = 'https://ensemble-api.open-meteo.com/v1/ensemble';
  const SNOTEL = 'https://wcc.sc.egov.usda.gov/awdbRestApi/services/v1/data';
  const ok = Number.isFinite;

  // A gap in the data makes the total unknown rather than too low.
  const sum = list => list.length && list.every(ok) ? list.reduce((a, b) => a + b, 0) : null;
  const addDays = (day, n) => new Date(Date.parse(day) + n * 864e5).toISOString().slice(0, 10);
  const seasonStart = day => (+day.slice(0, 4) - (day.slice(5) < '10-01' ? 1 : 0)) + '-10-01';

  async function get(url, params) {
    const res = await fetch(url + '?' + new URLSearchParams(params), { signal: AbortSignal.timeout(20000) });
    if (res.status === 429) throw Error('Open-Meteo’s free limit is used up for now. Try again in a few minutes.');
    if (!res.ok) throw Error('Open-Meteo answered with error ' + res.status + '.');
    const body = await res.json();
    return Array.isArray(body) ? body : [body];
  }
  const where = list => ({
    latitude: list.map(r => r.lat).join(), longitude: list.map(r => r.lon).join(),
    elevation: list.map(r => r.elev).join(), timezone: 'auto',
  });

  function parse({ current, hourly, daily, timezone_abbreviation: tz, utc_offset_seconds: utc }, before) {
    const today = current.time.slice(0, 10), t0 = daily.time.indexOf(today);
    if (t0 < 0) throw Error('The forecast has no entry for today.');
    const days = daily.time.map((date, i) => ({
      date, snow: daily.snowfall_sum[i], hi: daily.temperature_2m_max[i], lo: daily.temperature_2m_min[i],
      code: daily.weather_code[i], rise: daily.sunrise[i], set: daily.sunset[i], far: !!daily.far?.[i],
    }));
    const now = hourly.time.indexOf(current.time.slice(0, 13) + ':00');
    // Resorts measure once each morning, so the day's snow is counted to the latest 6 AM there.
    const hour = current.time.slice(0, 13) + ':00', six = (hour.slice(11) < '06:00' ? addDays(today, -1) : today) + 'T06:00';
    const fell = Object.fromEntries(before.hourly.time.map((t, i) => [t, before.hourly.snowfall[i]])); // stamped at the end of its hour
    const depth = ok(hourly.snow_depth[now]) ? hourly.snow_depth[now] * 100 : null;
    const hours = hourly.time.map((time, i) => ({
      time, temp: hourly.temperature_2m[i], feels: hourly.apparent_temperature[i], cloud: hourly.cloud_cover[i],
      humid: hourly.relative_humidity_2m[i], wind: hourly.wind_speed_10m[i], dir: hourly.wind_direction_10m[i],
      // Hour-long amounts belong to the hour that the next stamp closes.
      snow: hourly.snowfall[i + 1], chance: hourly.precipitation_probability[i + 1], gust: hourly.wind_gusts_10m[i + 1],
    })).filter(h => h.time >= today);
    const ahead = days.slice(t0, t0 + 15);
    return { today, tz, utc: utc / 3600, current, hour, six, fell, depth, hours, ahead,
      past: before.daily.time.map((date, i) => ({ date, snow: before.daily.snowfall_sum[i] })).filter(d => d.date < today).slice(-5),
      five: [0, 5, 10].map(i => sum(ahead.slice(i, i + 5).map(d => d.snow))) };
  }

  // Open-Meteo's default model for the U.S. can drop far too low on clear evenings, so temperatures there come from the
  // National Weather Service blend of many models. It ends after about 11 days. A day it only partly covers is left alone.
  function useBlend(row, blend) {
    const { hourly, daily, current } = row, b = blend.hourly, at = new Map(b.time.map((t, i) => [t, i]));
    daily.time.forEach((date, d) => {
      const pairs = hourly.time.flatMap((t, i) => t.startsWith(date) ? [[i, at.get(t)]] : []), e = blend.daily.time.indexOf(date);
      const hi = blend.daily.temperature_2m_max[e], lo = blend.daily.temperature_2m_min[e];
      if (![hi, lo, ...pairs.flatMap(([, j]) => [b.temperature_2m[j], b.apparent_temperature[j]])].every(ok)) return;
      (daily.blended ??= [])[d] = true;
      daily.temperature_2m_max[d] = hi;
      daily.temperature_2m_min[d] = lo;
      for (const [i, j] of pairs) for (const k of ['temperature_2m', 'apparent_temperature']) hourly[k][i] = b[k][j];
    });
    if (ok(blend.current?.temperature_2m)) current.temperature_2m = blend.current.temperature_2m;
  }

  // The blend leaves out Alaska, and one place it lacks would fail the whole request.
  const lower48 = list => list.filter(r => r.region.startsWith('U.S.') && r.area !== 'Alaska');

  // Snowfall for the next 10 days in the lower 48 is the plain average of the National Weather Service blend and the
  // European model. Against hand-measured snow at 15 stations, 5-day totals missed by 2.3" on average, and Open-Meteo's
  // default missed by 3.2" because it forecast only half of the snow. The blend alone runs too high in the Northwest.
  // Whistler, just inside the blend's area, uses it too. Against snow measured on the mountain, 5-day totals missed by 4.5"
  // and the default by 5.7", with 96% and 60% of the snow that fell. Other places in Canada are untested and keep the default.
  const PAIR = ['ncep_nbm_conus', 'ecmwf_ifs'], paired = list => { const us = lower48(list); return list.filter(r => us.includes(r) || r.id === 'whistler'); };
  const pair = (list, more) => get(LIVE, { ...where(list), forecast_days: 10, models: PAIR.join(), daily: 'snowfall_sum', ...more });
  const mean = (values, name, i) => { const [a, b] = PAIR.map(m => values[name + '_' + m]?.[i]); return ok(a) && ok(b) ? (a + b) / 2 : null; };

  // Days that either model lacks keep the default.
  function useSnow({ hourly, daily }, two) {
    const at = new Map(two.hourly.time.map((t, i) => [t, i]));
    two.daily.time.forEach((date, i) => {
      const d = daily.time.indexOf(date), total = mean(two.daily, 'snowfall_sum', i);
      const hours = hourly.time.flatMap((t, h) => t.startsWith(date) ? [[h, mean(two.hourly, 'snowfall', at.get(t))]] : []);
      if (d < 0 || total === null || !hours.every(([, v]) => v !== null)) return;
      daily.snowfall_sum[d] = total;
      // The day's wording comes from the default model, which can say rain or fog on a day these two expect snow.
      if (total >= 2.5 && ![71, 73, 75, 77, 85, 86].includes(daily.weather_code[d])) daily.weather_code[d] = total < 5 ? 71 : total < 15 ? 73 : 75;
      for (const [h, v] of hours) hourly.snowfall[h] = v;
    });
  }

  // Days 11 to 15 are the average of two large groups of forecasts, the U.S. GEFS and the European ensemble. One forecast
  // that far out puts a storm on the wrong day or misses it: against hand-measured snow at 15 stations over three winters,
  // 5-day totals missed by 4.3" and a single U.S. forecast by 4.9" (5" fell on average). Scaling the groups up fixed the total in some winters and overshot in others, so they
  // are used as they are and still read somewhat low.
  const GROUPS = ['ncep_gefs05_ensemble_mean', 'ecmwf_ifs025_ensemble_mean'], FAR = [10, 11, 12, 13, 14];
  const groups = (list, more) => get(ENSEMBLE, { ...where(list), forecast_days: 16, models: GROUPS.join(), daily: 'snowfall_sum', ...more });
  // The average of whichever groups reach a day, since the European one can stop a day short in Asia.
  const reach = (values, name, i) => GROUPS.filter(m => ok(values[name + '_' + m]?.[i]));
  const average = (values, name, i, from) => from.length ? sum(from.map(m => values[name + '_' + m]?.[i])) / from.length : null;

  function useGroups({ hourly, daily, current }, far) {
    const t0 = daily.time.indexOf(current.time.slice(0, 10)), at = new Map(far.hourly.time.map((t, i) => [t, i]));
    for (const d of FAR.map(n => t0 + n)) {
      const date = daily.time[d], i = far.daily.time.indexOf(date), hours = hourly.time.flatMap((t, h) => t.startsWith(date) ? [[h, at.get(t)]] : []);
      const copy = (day, hour, least) => {
        const from = reach(far.daily, day[0], i), values = hours.map(([h, j]) => [h, hour.map(k => average(far.hourly, k, j, from))]);
        if (from.length < least || !values.every(([, v]) => v.every(ok))) return false;
        for (const k of day) daily[k][d] = average(far.daily, k, i, from);
        for (const [h, v] of values) hour.forEach((k, n) => hourly[k][h] = v[n]);
        return true;
      };
      if (copy(['snowfall_sum'], ['snowfall'], 1)) (daily.far ??= [])[d] = true;
      if (!daily.blended?.[d]) copy(['temperature_2m_max', 'temperature_2m_min'], ['temperature_2m', 'apparent_temperature'], 2); // one group alone would jump
    }
  }

  async function forecast(list) {
    const us = lower48(list), mix = paired(list);
    // Without the blend the page still works on the default temperatures.
    const blends = us.length ? get(LIVE, { ...where(us), forecast_days: 16, models: 'ncep_nbm_conus', current: 'temperature_2m',
      hourly: 'temperature_2m,apparent_temperature', daily: 'temperature_2m_max,temperature_2m_min' }).catch(() => []) : [];
    const pairs = mix.length ? pair(mix, { hourly: 'snowfall' }).catch(() => []) : [];
    const fars = groups(list, { hourly: 'snowfall,temperature_2m,apparent_temperature', daily: 'snowfall_sum,temperature_2m_max,temperature_2m_min' }).catch(() => []);
    // Asking for current conditions makes Open-Meteo switch to different snowfall for the hours just gone, up to a third
    // lower in a storm. So the past comes from its own request, which also matches the season archive.
    const [rows, before] = await Promise.all([get(LIVE, { ...where(list), past_days: 1, forecast_days: 16,
      current: 'temperature_2m,weather_code,wind_speed_10m',
      hourly: 'snowfall,snow_depth,temperature_2m,apparent_temperature,precipitation_probability,cloud_cover,relative_humidity_2m,wind_speed_10m,wind_gusts_10m,wind_direction_10m',
      daily: 'snowfall_sum,temperature_2m_max,temperature_2m_min,weather_code,sunrise,sunset' }),
    get(LIVE, { ...where(list), past_days: 5, forecast_days: 1, hourly: 'snowfall', daily: 'snowfall_sum' })]);
    if (rows.length !== list.length || before.length !== list.length) throw Error('Some resorts are missing from the forecast.');
    (await blends).forEach((blend, i) => useBlend(rows[list.indexOf(us[i])], blend));
    (await pairs).forEach((two, i) => useSnow(rows[list.indexOf(mix[i])], two));
    (await fars).forEach((far, i) => useGroups(rows[i], far));
    return rows.map((row, i) => parse(row, before[i]));
  }

  // The same forecast at the base and the summit. Summit wind comes from the National Weather Service blend: over the week
  // to 2026-12-31 its gusts came closest to two ridge stations at Mammoth (off by 17 to 19 km/h on average). At Slide
  // Mountain above Mt. Rose every source ran high, this one by 20. Days it does not reach keep the default model.
  async function levels(list) {
    const spots = list.flatMap(r => r.levels.map(elev => ({ ...r, elev }))), us = lower48(spots.filter((_, i) => i % 2));
    const wind = us.length ? get(LIVE, { ...where(us), forecast_days: 16, models: 'ncep_nbm_conus', hourly: 'wind_speed_10m,wind_gusts_10m,wind_direction_10m' }).catch(() => []) : [];
    const rows = await forecast(spots);
    (await wind).forEach(({ hourly: b }, i) => {
      const at = new Map(b.time.map((t, j) => [t, j]));
      for (const h of rows[spots.indexOf(us[i])].hours) {
        const j = at.get(h.time), now = [b.wind_speed_10m[j], b.wind_direction_10m[j], b.wind_gusts_10m[j]];
        if (now.every(ok)) [h.wind, h.dir, h.gust] = now;
      }
    });
    return Object.fromEntries(list.map((r, i) => [r.id, { base: rows[i * 2], summit: rows[i * 2 + 1] }]));
  }

  // Snow totals only, for ranking every resort at once. Open-Meteo returns slightly different
  // snowfall when no current conditions are requested, so ask for one to match forecast().
  async function totals(list) {
    const split = all => Array.from({ length: Math.ceil(all.length / 50) }, (_, i) => all.slice(i * 50, i * 50 + 50)), mix = paired(list);
    const [main, pairs, fars] = await Promise.all([
      Promise.all(split(list).map(p => get(LIVE, { ...where(p), forecast_days: 15, current: 'temperature_2m', daily: 'snowfall_sum' }))),
      Promise.all(split(mix).map(p => pair(p))).catch(() => []),
      Promise.all(split(list).map(p => groups(p))).catch(() => [])]);
    const rows = main.flat();
    pairs.flat().forEach(({ daily }, i) => {
      const own = rows[list.indexOf(mix[i])].daily;
      daily.time.forEach((date, j) => { const d = own.time.indexOf(date), v = mean(daily, 'snowfall_sum', j); if (d >= 0 && v !== null) own.snowfall_sum[d] = v; });
    });
    fars.flat().forEach(({ daily }, i) => {
      const own = rows[i].daily;
      for (const d of FAR) { const j = daily.time.indexOf(own.time[d]), v = average(daily, 'snowfall_sum', j, reach(daily, 'snowfall_sum', j)); if (v !== null) own.snowfall_sum[d] = v; }
    });
    return Object.fromEntries(rows.map(({ daily: { snowfall_sum: s } }, i) =>
      [list[i].id, { five: sum(s.slice(0, 5)), all: sum(s) }]));
  }

  async function season(resort, today) {
    const from = seasonStart(today), to = addDays(today, -1);
    if (to < from) return [];
    const [{ daily }] = await get(ARCHIVE, { ...where([resort]), start_date: from, end_date: to, daily: 'snowfall_sum' });
    return daily.time.map((date, i) => ({ date, snow: daily.snowfall_sum[i] }));
  }

  // New snow per day, in cm, worked out from a SNOTEL sensor's readings in inches. SNOTEL does not report snowfall.
  // On freezing days it is the gain in depth or ten times the gain in water content, whichever is larger,
  // because fresh snow settles before the day ends. Days without usable readings are left out.
  function newSnow(readings, from, to) {
    const { SNWD: depth = {}, WTEQ: water = {}, TAVG: temp = {} } = readings, out = new Map();
    for (let day = from; day <= to; day = addDays(day, 1)) {
      const prev = addDays(day, -1), deep = depth[day], wet = water[day];
      if (![deep, wet, depth[prev], water[prev]].every(v => ok(v) && v >= 0)) continue;
      const rise = Math.max(0, deep - depth[prev]);
      // A scale that dips and recovers is not new snow, so compare with the highest of the last three days.
      const gain = Math.max(0, wet - Math.max(...[1, 2, 3].map(n => water[addDays(day, -n)]).filter(ok)));
      if (rise >= 10 && wet <= water[prev] || rise > 72 || gain > 8) continue; // a bad reading, not a storm
      out.set(day, (temp[day] <= 32 && deep > 0 ? Math.max(rise, gain * 10) : rise) * 2.54);
    }
    return out;
  }

  async function measured(resort, today) {
    const from = seasonStart(today), to = addDays(today, -1);
    if (to < from) return new Map();
    const res = await fetch(SNOTEL + '?' + new URLSearchParams({ stationTriplets: resort.sensor.station, elements: 'SNWD,WTEQ,TAVG',
      duration: 'DAILY', beginDate: addDays(from, -3), endDate: to }), { signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw Error('SNOTEL answered with error ' + res.status + '.');
    const readings = {};
    for (const { stationElement: e, values } of (await res.json())[0]?.data || [])
      readings[e.elementCode] ??= Object.fromEntries(values.map(v => [v.date, v.value]));
    return newSnow(readings, from, to);
  }

  const addHours = (time, n) => new Date(Date.parse(time + 'Z') + n * 36e5).toISOString().slice(0, 16);
  // Sensor clocks run on Pacific standard time all year, even in the Rockies. Alaska's run an hour behind that.
  const sensorTime = (time, w, sensor) => addHours(time, -(w.utc - sensor.utc));
  const resortTime = (time, w, sensor) => addHours(time, w.utc - sensor.utc);

  // Snow in cm between two resort-time hours: the middle of three estimates, so that one bad reading cannot set the number.
  // They are the model, the change in measured depth, and ten times the change in measured water content.
  // Against hand-measured snow at 22 stations this missed by 1.7" on average on snowy days; the model alone missed by 2.6".
  function between(w, sensor, from, to) {
    const model = (a, b) => { const list = []; for (let t = addHours(a, 1); t <= b; t = addHours(t, 1)) list.push(w.fell[t]); return a === b ? 0 : sum(list); };
    const all = { cm: model(from, to), sensor: false };
    if (!sensor?.depth || all.cm === null) return all;
    const read = (kind, t) => sensor[kind][sensorTime(t, w, sensor)], has = t => ok(read('depth', t)) && ok(read('water', t));
    // Readings run an hour or two late. The model covers the hours after the last one.
    let end = to;
    while (end > from && !has(end) && addHours(end, 4) > to) end = addHours(end, -1);
    if (end <= from || !has(from) || !has(end)) return all;
    const change = kind => Math.max(0, read(kind, end) - read(kind, from)) * 2.54;
    return { cm: [model(from, end), change('depth'), change('water') * 10].sort((a, b) => a - b)[1] + model(end, to), sensor: true };
  }
  const morning = (w, sensor) => between(w, sensor, addHours(w.six, -24), w.six);
  const since = (w, sensor) => between(w, sensor, w.six, w.hour);

  // The last few days of hourly readings at each resort's sensor, in inches by sensor time, and its latest depth in cm.
  async function readings(list) {
    const stations = [...new Set(list.map(r => r.sensor.station))], day = new Date().toISOString().slice(0, 10);
    const res = await fetch(SNOTEL + '?' + new URLSearchParams({ stationTriplets: stations.join(), elements: 'SNWD,WTEQ', duration: 'HOURLY',
      beginDate: addDays(day, -2) + ' 00:00', endDate: addDays(day, 1) + ' 00:00' }), { signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw Error('SNOTEL answered with error ' + res.status + '.');
    const found = {};
    for (const { stationTriplet, data } of await res.json()) {
      const good = code => ((data || []).find(d => d.stationElement?.elementCode === code)?.values || []).filter(v => ok(v.value) && v.value >= 0);
      const byTime = list => Object.fromEntries(list.map(v => [v.date.replace(' ', 'T'), v.value]));
      const deep = good('SNWD'), last = deep.slice(-3);
      // The middle of the last three readings drops a stray spike.
      if (last.length) found[stationTriplet] = { cm: last.map(v => v.value).sort((a, b) => a - b)[last.length >> 1] * 2.54, time: last.at(-1).date.replace(' ', 'T'),
        utc: stationTriplet.includes(':AK:') ? -9 : -8, depth: byTime(deep), water: byTime(good('WTEQ')) };
    }
    return Object.fromEntries(list.filter(r => found[r.sensor.station]).map(r => [r.id, found[r.sensor.station]]));
  }

  return { newSnow, measured, readings, resortTime, morning, since, sum, addDays, seasonStart, parse, forecast, levels, totals, season };
})();
if (typeof module !== 'undefined') module.exports = Snow;
