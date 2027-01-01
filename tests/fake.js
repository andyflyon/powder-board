// Stand-ins for the services the site reads, so that tests need no internet and always see the same weather.
// Every answer has the shape the real service gives. Numbers are simple on purpose: each model has one value for every hour.
const NOW = '2027-01-15T20:30:00Z'; // 12:30 PM at Tahoe, on a Friday
const UTC = -8;
const TODAY = '2027-01-15';

// Snow in cm an hour, temperatures in °C.
const MODELS = {
  default: { snow: .1, temp: 0 },
  ncep_nbm_conus: { snow: .2, temp: -5, wind: 60, gust: 90 },
  ecmwf_ifs: { snow: .4 },
  ncep_gefs05_ensemble_mean: { snow: .05, temp: -10 },
  ecmwf_ifs025_ensemble_mean: { snow: .15, temp: -20 },
};
const LAST_BLEND_DAY = 10; // the blend covers today and the next 10 days

const addDays = (day, n) => new Date(Date.parse(day) + n * 864e5).toISOString().slice(0, 10);
const range = n => Array.from({ length: n }, (_, i) => i);

function openMeteo(q) {
  const models = q.get('models')?.split(',') || ['default'], many = models.length > 1;
  const start = q.get('start_date') || addDays(TODAY, -(q.get('past_days') || 0));
  const count = q.get('end_date') ? (Date.parse(q.get('end_date')) - Date.parse(start)) / 864e5 + 1 : +(q.get('past_days') || 0) + +q.get('forecast_days');
  const days = range(count).map(i => addDays(start, i)), hours = days.flatMap(d => range(24).map(h => `${d}T${String(h).padStart(2, '0')}:00`));
  const value = (name, m, day) => {
    const v = MODELS[m], n = (Date.parse(day) - Date.parse(TODAY)) / 864e5;
    if (m === 'ncep_nbm_conus' && n > LAST_BLEND_DAY) return null;
    return { snowfall: v.snow, snowfall_sum: v.snow * 24, temperature_2m: v.temp, apparent_temperature: v.temp - 4, temperature_2m_max: v.temp + 3, temperature_2m_min: v.temp - 3,
      snow_depth: 1.5, precipitation_probability: 60, cloud_cover: 90, relative_humidity_2m: 80, wind_speed_10m: v.wind ?? 20, wind_gusts_10m: v.gust ?? 30, wind_direction_10m: 270,
      weather_code: 3, sunrise: day + 'T07:15', sunset: day + 'T17:05' }[name];
  };
  const block = (names, times) => Object.fromEntries([['time', times], ...names.split(',').flatMap(n => models.map(m => [many ? `${n}_${m}` : n, times.map(t => value(n, m, t.slice(0, 10)))]))]);
  const place = () => ({ utc_offset_seconds: UTC * 3600, timezone_abbreviation: 'GMT-8',
    ...(q.get('current') && { current: { time: TODAY + 'T12:30', temperature_2m: MODELS[models[0]].temp, weather_code: 73, wind_speed_10m: 20 } }),
    ...(q.get('hourly') && { hourly: block(q.get('hourly'), hours) }), ...(q.get('daily') && { daily: block(q.get('daily'), days) }) });
  const all = q.get('latitude').split(',').map(place);
  return all.length > 1 ? all : all[0]; // one place comes back bare, not in a list
}

// A sensor gaining one inch of depth and 0.1 inch of water every 4 hours.
function snotel(q) {
  const daily = q.get('duration') === 'DAILY', from = q.get('beginDate').slice(0, 10), to = q.get('endDate').slice(0, 10), values = { SNWD: [], WTEQ: [], TAVG: [] };
  for (let day = from, n = 0; day <= to; day = addDays(day, 1)) for (const h of daily ? [0] : range(24)) {
    const date = daily ? day : `${day} ${String(h).padStart(2, '0')}:00`;
    if (!daily && date > TODAY + ' 11:00') continue;
    const step = daily ? n++ * 6 : Math.floor(n++ / 4);
    values.SNWD.push({ date, value: 40 + step }); values.WTEQ.push({ date, value: 12 + step / 10 }); values.TAVG.push({ date, value: 20 });
  }
  return q.get('stationTriplets').split(',').map(stationTriplet => ({ stationTriplet, data: q.get('elements').split(',').map(elementCode => ({ stationElement: { elementCode }, values: values[elementCode] })) }));
}

// One Caltrans chain control point. Times are Pacific with no zone, as Caltrans gives them.
const point = ({ route = 'I-80', lat = 39.32, lon = -120.33, status = 'R-0', direction = 'West', place = 'Donner Summit', works = 'true', read = [TODAY, '12:28:00'], since = [TODAY, '06:00:00'] } = {}) => ({ cc: {
  recordTimestamp: { recordDate: read[0], recordTime: read[1] }, inService: works,
  location: { route, latitude: String(lat), longitude: String(lon), direction, locationName: place },
  statusData: { status, statusTimestamp: { statusDate: since[0], statusTime: since[1] } } } });

// One entry from the Caltrans lane closure list: by default, a full highway closure happening now on I-80.
const closure = ({ route = 'I-80', from = [39.32, -120.33], to = [39.33, -120.2], type = 'Full', facility = 'Mainline', began = 'true', ended = 'false', cancelled = 'false',
  start = [TODAY, '10:00:00'], end = [TODAY, '23:00:00'], forever = 'false', flow = 'West', read = [TODAY, '12:20:00'] } = {}) => ({ lcs: {
  recordTimestamp: { recordDate: read[0], recordTime: read[1] },
  location: { travelFlowDirection: flow, begin: { beginRoute: route, beginLocationName: 'Soda Springs', beginLatitude: String(from[0]), beginLongitude: String(from[1]) }, end: { endLatitude: String(to[0]), endLongitude: String(to[1]) } },
  closure: { typeOfClosure: type, facility, code1097: { isCode1097: began }, code1098: { isCode1098: ended }, code1022: { isCode1022: cancelled },
    closureTimestamp: { closureStartDate: start[0], closureStartTime: start[1], closureEndDate: end[0], closureEndTime: end[1], isClosureEndIndefinite: forever } } } });

const alert = more => ({ properties: { status: 'Actual', messageType: 'Alert', event: 'Winter Storm Warning', onset: '2027-01-15T10:00:00-08:00', ends: '2027-01-16T10:00:00-08:00',
  expires: '2027-01-15T22:00:00-08:00', sent: '2027-01-15T04:00:00-08:00', description: 'Heavy snow\nexpected.', instruction: 'Stay home.', ...more } });

const ROUTES = ['I-80', 'US-50', 'SR-89', 'SR-267', 'SR-28'];
// Answers any address the site asks for. `change` maps part of an address to another answer, or to an error status.
function answer(address, change = {}) {
  const url = new URL(address), q = url.searchParams;
  for (const [part, reply] of Object.entries(change)) if (decodeURIComponent(address).includes(part)) return typeof reply === 'number' ? { status: reply, body: {} } : { status: 200, body: reply };
  const body = url.hostname.endsWith('open-meteo.com') ? openMeteo(q)
    : url.hostname === 'wcc.sc.egov.usda.gov' ? snotel(q)
    : url.pathname.includes('/d3/cc/') ? { data: ROUTES.map(route => point({ route, lat: 39.2 })) }
    : url.pathname.includes('/d10/cc/') ? { data: [point({ route: 'SR-88', lat: 38.67, lon: -120.1, status: 'R-2', place: 'Silver Lake' })] }
    : url.pathname.includes('/lcs/') ? { data: [closure({ facility: 'Off Ramp' })] }
    : url.pathname === '/alerts/active' ? { features: [alert()] }
    : url.pathname.startsWith('/points/') ? { properties: { forecast: 'https://api.weather.gov/gridpoints/REV/1,2/forecast' } }
    : url.pathname.startsWith('/gridpoints/') ? { properties: { elevation: { value: 2400 }, periods: [
      { name: 'This Afternoon', startTime: '2027-01-15T12:00:00-08:00', endTime: '2027-01-15T18:00:00-08:00', isDaytime: true, temperature: 24, detailedForecast: 'Snow showers.' },
      { name: 'Tonight', startTime: '2027-01-15T18:00:00-08:00', endTime: '2027-01-16T06:00:00-08:00', isDaytime: false, temperature: 12, detailedForecast: 'Heavy snow at times.' }] } }
    : null;
  return body ? { status: 200, body } : { status: 404, body: {} };
}

// Replaces fetch for a Node test, and returns the addresses asked for.
function serve(t, change) {
  const asked = [];
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse(NOW) });
  t.mock.method(globalThis, 'fetch', async address => { asked.push(String(address)); const { status, body } = answer(String(address), change); return Response.json(body, { status }); });
  return asked;
}

module.exports = { NOW, TODAY, addDays, answer, serve, point, closure, alert };
