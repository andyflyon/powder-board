const test = require('node:test'), assert = require('node:assert/strict');
const Snow = require('../snow.js'), RESORTS = require('../resorts.js'), { serve, addDays, TODAY } = require('./fake.js');
const find = id => RESORTS.find(r => r.id === id);
const near = (got, want, why) => assert.ok(Number.isFinite(got) && Math.abs(got - want) < 1e-6, `${why || ''} got ${got}, expected ${want}`);

test('a total with a gap is unknown, not too low', () => {
  assert.equal(Snow.sum([1, 2, 3]), 6);
  assert.equal(Snow.sum([0, 0]), 0);
  assert.equal(Snow.sum([1, null, 3]), null);
  assert.equal(Snow.sum([]), null);
});

test('the season starts on the latest October 1', () => {
  assert.equal(Snow.seasonStart('2027-01-15'), '2026-10-01');
  assert.equal(Snow.seasonStart('2026-09-30'), '2025-10-01');
  assert.equal(Snow.seasonStart('2026-10-01'), '2026-10-01');
  assert.equal(Snow.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(Snow.addDays('2028-03-01', -1), '2028-02-29');
});

test('a U.S. forecast averages two models, then two groups, and never mixes up the days', async t => {
  serve(t);
  const [w] = await Snow.forecast([find('kirkwood')]);
  assert.equal(w.today, TODAY);
  assert.deepEqual(w.ahead.map(d => d.date), Array.from({ length: 15 }, (_, i) => addDays(TODAY, i)));
  w.ahead.forEach((d, i) => near(d.snow, i < 10 ? .3 * 24 : .1 * 24, `day ${i + 1}`)); // (.2 + .4) / 2, then (.05 + .15) / 2
  assert.deepEqual(w.ahead.map(d => d.far), [...Array(10).fill(false), ...Array(5).fill(true)]);
  near(w.five[0], 36); near(w.five[1], 36); near(w.five[2], 12);
  // The Weather Service blend reaches day 11. After that, both groups.
  w.ahead.forEach((d, i) => near(d.hi, i < 11 ? -2 : -12, `high on day ${i + 1}`));
  near(w.current.temperature_2m, -5);
});

test('snow wording replaces a cloudy day when the models expect snow', async t => {
  serve(t);
  const [w] = await Snow.forecast([find('kirkwood')]);
  assert.equal(w.ahead[0].code, 73);
  assert.equal(w.ahead[12].code, 3);
});

test('outside the lower 48 the first 10 days use the default model', async t => {
  const asked = serve(t), [alaska, japan] = await Snow.forecast([find('alyeska'), find('niseko')]);
  for (const w of [alaska, japan]) {
    near(w.ahead[0].snow, 2.4); near(w.ahead[0].hi, 3); near(w.ahead[12].snow, 2.4);
    assert.equal(w.ahead[12].far, true);
  }
  // One place outside the blend's area would fail the whole request.
  assert.ok(!asked.some(a => a.includes('ncep_nbm_conus')));
});

test('a mixed list gives each resort its own forecast', async t => {
  const asked = serve(t), [japan, tahoe] = await Snow.forecast([find('niseko'), find('kirkwood')]);
  near(japan.ahead[0].snow, 2.4); near(tahoe.ahead[0].snow, 7.2);
  const blend = new URL(asked.find(a => a.includes('ncep_nbm_conus')));
  assert.equal(blend.searchParams.get('latitude'), String(find('kirkwood').lat));
});

test('Whistler averages the two models for snow and keeps the default temperatures', async t => {
  serve(t);
  const [whistler, other] = await Snow.forecast([find('whistler'), RESORTS.find(r => r.region === 'Canada' && r.id !== 'whistler')]);
  whistler.ahead.forEach((d, i) => near(d.snow, i < 10 ? 7.2 : 2.4, `day ${i + 1}`));
  near(whistler.ahead[0].hi, 3); near(other.ahead[0].snow, 2.4);
});

test('the page still works when only the main forecast loads', async t => {
  serve(t, { 'models=': 500 });
  const [w] = await Snow.forecast([find('kirkwood')]);
  w.ahead.forEach(d => { near(d.snow, 2.4); near(d.hi, 3); assert.equal(d.far, false); });
});

test('a failed main forecast says why', async t => {
  serve(t, { 'past_days=1': 429 });
  await assert.rejects(Snow.forecast([find('kirkwood')]), /free limit/);
});

test('past snow is asked for without current conditions, which would change it', async t => {
  const asked = serve(t);
  await Snow.forecast([find('kirkwood')]);
  const past = new URL(asked.find(a => a.includes('past_days=5')));
  assert.equal(past.searchParams.get('current'), null);
  assert.equal(past.searchParams.get('hourly'), 'snowfall');
});

test('the summit gets Weather Service wind, and the base does not', async t => {
  serve(t);
  const { kirkwood: { base, summit } } = await Snow.levels([find('kirkwood')]);
  assert.equal(base.hours[0].wind, 20);
  assert.equal(summit.hours[0].wind, 60);
  assert.equal(summit.hours[0].gust, 90);
  assert.equal(summit.hours.at(-1).wind, 20, 'past the blend’s last day');
});

test('the ranking matches the resort pages, for every resort', async t => {
  const asked = serve(t), totals = await Snow.totals(RESORTS);
  assert.equal(Object.keys(totals).length, RESORTS.length);
  near(totals.kirkwood.five, 36); near(totals.kirkwood.all, 84);
  near(totals.whistler.five, 36); near(totals.whistler.all, 84);
  near(totals.niseko.five, 12); near(totals.niseko.all, 36);
  for (const a of asked) assert.ok(new URL(a).searchParams.get('latitude').split(',').length <= 50);
});

const readings = list => { // [depth, water, temperature] in inches and °F, from January 1
  const out = { SNWD: {}, WTEQ: {}, TAVG: {} };
  list.forEach((row, i) => Object.keys(out).forEach((k, n) => out[k][addDays('2027-01-01', i)] = row[n]));
  return out;
};
const onDay4 = row => Snow.newSnow(readings([[40, 10, 20], [40, 10, 20], [40, 10, 20], row]), '2027-01-04', '2027-01-04').get('2027-01-04');

test('new snow from a sensor is the larger of depth gain and ten times the water gain', () => {
  near(onDay4([46, 10.3, 20]), 6 * 2.54);
  near(onDay4([42, 10.8, 20]), 8 * 2.54);
  near(onDay4([38, 10, 20]), 0, 'settling snow');
});

test('on a warm day water gain is rain, so only depth counts', () => near(onDay4([42, 12, 40]), 2 * 2.54));

test('bad sensor readings are left out', () => {
  assert.equal(onDay4([60, 10, 20]), undefined, 'deep snow with no water');
  assert.equal(onDay4([140, 15, 20]), undefined, 'over 6 feet in a day');
  assert.equal(onDay4([40, 19, 20]), undefined, 'over 8 inches of water in a day');
  assert.equal(onDay4([null, 10, 20]), undefined);
  assert.equal(onDay4([-99, 10, 20]), undefined);
});

test('a scale that dips and recovers is not new snow', () => {
  const r = readings([[40, 10, 20], [40, 10, 20], [40, 9, 20], [40, 10, 20]]);
  near(Snow.newSnow(r, '2027-01-04', '2027-01-04').get('2027-01-04'), 0);
});

test('a season of sensor readings starts on October 1 and stops yesterday', async t => {
  const asked = serve(t), days = await Snow.measured(find('kirkwood'), TODAY);
  assert.equal([...days.keys()][0], '2026-10-01');
  assert.equal([...days.keys()].at(-1), '2027-01-14');
  near(days.get('2027-01-14'), 6 * 2.54);
  assert.equal(new URL(asked[0]).searchParams.get('stationTriplets'), find('kirkwood').sensor.station);
});

// A resort where it is noon, the model has 1 cm an hour, and the sensor clock matches the resort's.
function noon({ depth = 0, water = 0, utc = -8, upTo = 12 } = {}) {
  const w = { utc, six: '2027-01-15T06:00', hour: '2027-01-15T12:00', fell: {} }, sensor = { utc: -8, depth: {}, water: {} };
  for (let h = -48; h <= 12; h++) {
    const t = new Date(Date.parse('2027-01-15T00:00Z') + h * 36e5).toISOString().slice(0, 16);
    w.fell[t] = 1;
    if (h <= upTo) { sensor.depth[t] = 50 + depth * h; sensor.water[t] = 10 + water * h; }
  }
  return [w, sensor];
}

test('snow since yesterday morning is the middle of model, depth and water', () => {
  const inch = 1 / 2.54; // depth gain of 1 cm an hour
  near(Snow.morning(...noon({ depth: 2 * inch, water: .3 * inch })).cm, 48, 'depth is in the middle');
  near(Snow.morning(...noon({ depth: 3 * inch, water: .2 * inch })).cm, 48, 'water is in the middle');
  near(Snow.morning(...noon({ depth: 0, water: .2 * inch })).cm, 24, 'the model is in the middle');
  near(Snow.since(...noon({ depth: 2 * inch, water: .3 * inch })).cm, 12);
});

test('the model fills the hours after a late sensor reading', () => {
  const inch = 1 / 2.54, got = Snow.since(...noon({ depth: 2 * inch, water: .3 * inch, upTo: 10 }));
  near(got.cm, 4 * 2 + 2); assert.equal(got.sensor, true);
});

test('without a usable sensor the model stands alone, and a gap is unknown', () => {
  const [w, sensor] = noon({ upTo: 5 });
  assert.deepEqual(Snow.since(w, undefined), { cm: 6, sensor: false });
  assert.deepEqual(Snow.since(w, sensor), { cm: 6, sensor: false }, 'sensor stopped hours ago');
  delete w.fell['2027-01-15T09:00'];
  assert.equal(Snow.since(w, sensor).cm, null);
});

test('sensor clocks stay on Pacific standard time, even for the Rockies', () => {
  assert.equal(Snow.resortTime('2027-01-15T23:00', { utc: -7 }, { utc: -8 }), '2027-01-16T00:00');
  assert.equal(Snow.resortTime('2027-01-15T11:00', { utc: -8 }, { utc: -8 }), '2027-01-15T11:00');
});

test('before 6 AM the morning count ends the day before', () => {
  const at = time => { const days = [-1, 0, 1].map(n => addDays(TODAY, n)), none = days.map(() => 0);
    const daily = { time: days, ...Object.fromEntries(['snowfall_sum', 'temperature_2m_max', 'temperature_2m_min', 'weather_code', 'sunrise', 'sunset'].map(k => [k, none])) };
    const names = ['snow_depth', 'temperature_2m', 'apparent_temperature', 'cloud_cover', 'relative_humidity_2m', 'wind_speed_10m', 'wind_direction_10m', 'snowfall', 'precipitation_probability', 'wind_gusts_10m'];
    return Snow.parse({ current: { time: TODAY + time }, hourly: { time: [], ...Object.fromEntries(names.map(k => [k, []])) }, daily, utc_offset_seconds: -28800 }, { hourly: { time: [], snowfall: [] }, daily: { time: [], snowfall_sum: [] } }).six; };
  assert.equal(at('T05:45'), '2027-01-14T06:00');
  assert.equal(at('T06:00'), '2027-01-15T06:00');
});

test('an hour’s snow comes from the stamp that closes it, and its temperature from the stamp that opens it', async t => {
  serve(t);
  const hours = [0, 1, 2, 3].map(h => `${TODAY}T0${h}:00`), list = [0, 1, 2, 3], flat = Object.fromEntries(['temperature_2m', 'apparent_temperature', 'cloud_cover', 'relative_humidity_2m',
    'wind_speed_10m', 'wind_direction_10m', 'snow_depth', 'snowfall', 'precipitation_probability', 'wind_gusts_10m'].map(k => [k, list]));
  const day = { time: [TODAY], ...Object.fromEntries(['snowfall_sum', 'temperature_2m_max', 'temperature_2m_min', 'weather_code', 'sunrise', 'sunset'].map(k => [k, [0]])) };
  const w = Snow.parse({ current: { time: TODAY + 'T02:15' }, hourly: { time: hours, ...flat }, daily: day, utc_offset_seconds: -28800 }, { hourly: { time: [], snowfall: [] }, daily: { time: [], snowfall_sum: [] } });
  const one = w.hours[1];
  assert.deepEqual([one.time, one.temp, one.wind, one.snow, one.chance, one.gust], [TODAY + 'T01:00', 1, 1, 2, 2, 2]);
  assert.equal(w.depth, 200, 'depth is read at the current hour');
});

test('the newest sensor depth ignores one stray spike', async t => {
  const values = list => list.map((value, i) => ({ date: `${TODAY} ${String(8 + i).padStart(2, '0')}:00`, value }));
  const station = find('kirkwood').sensor.station;
  serve(t, { 'duration=HOURLY': [{ stationTriplet: station, data: [{ stationElement: { elementCode: 'SNWD' }, values: values([50, 50, 200, 51]) }, { stationElement: { elementCode: 'WTEQ' }, values: values([10, 10, 10, 10]) }] }] });
  const { kirkwood } = await Snow.readings([find('kirkwood')]);
  near(kirkwood.cm, 51 * 2.54);
  assert.equal(kirkwood.time, TODAY + 'T11:00');
});
