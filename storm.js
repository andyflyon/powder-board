// Chain controls from Caltrans and warnings from the National Weather Service. Both are free public feeds that need no key.
const Storm = (() => {
  // Each stretch of road, and which Caltrans control points belong to it. Seasonal pass closures beyond the resorts are left out.
  const between = (v, a, b) => v >= a && v <= b;
  const ROADS = {
    80: { d: 3, route: 'I-80', name: 'I-80', part: 'Applegate to Reno', west: -121, on: () => true },
    50: { d: 3, route: 'US-50', name: 'CA50', part: 'Placerville to South Lake Tahoe', west: -120.82, on: () => true },
    88: { d: 10, route: 'SR-88', name: 'CA88', part: 'Jackson to Kirkwood', on: p => between(p.lon, -120.7, -120.065) },
    '88e': { d: 10, route: 'SR-88', name: 'CA88', part: 'Carson Pass, east of Kirkwood', on: p => between(p.lon, -120.065, -119.77) },
    '89n': { d: 3, route: 'SR-89', name: 'CA89', part: 'Truckee to Tahoe City', on: p => between(p.lat, 39.16, 39.33) },
    '89w': { d: 3, route: 'SR-89', name: 'CA89', part: 'Tahoe City to Tahoma', on: p => between(p.lat, 39.06, 39.16) || p.lat >= 39.16 && p.lat < 39.17 },
    '89e': { d: 3, route: 'SR-89', name: 'CA89', part: 'Emerald Bay', on: p => between(p.lat, 38.92, 39.05) },
    '89s': { d: 3, route: 'SR-89', name: 'CA89', part: 'Luther Pass', on: p => between(p.lat, 38.78, 38.82) },
    267: { d: 3, route: 'SR-267', name: 'CA267', part: 'Truckee to Kings Beach', on: () => true },
    28: { d: 3, route: 'SR-28', name: 'CA28', part: 'Tahoe City to Nevada', on: () => true },
    4: { d: 10, route: 'SR-4', name: 'CA4', part: 'Murphys to Bear Valley', on: p => between(p.lon, -120.47, -120.018) },
    108: { d: 10, route: 'SR-108', name: 'CA108', part: 'Sonora to Pinecrest', on: p => between(p.lon, -120.4, -120.006) },
  };
  const ROUTES = { palisades: '80 89n', 'alpine-meadows': '80 89n', homewood: '80 89n 89w 89e', northstar: '80 267', 'sugar-bowl': '80', 'donner-ski-ranch': '80',
    boreal: '80', 'soda-springs': '80', 'tahoe-donner': '80', heavenly: '50', 'sierra-at-tahoe': '50', kirkwood: '88 88e 89s', 'mt-rose': '80 267 28',
    'diamond-peak': '80 267 28', 'bear-valley': '4', 'dodge-ridge': '108' };
  // HT means all traffic is held at the checkpoint. The truck codes say nothing about cars.
  const HELD = 4, CLOSED = 5, LEVEL = { 'R-0': 0, 'R-1': 1, 'R-2': 2, 'R-3': 3, HT: HELD, RC: CLOSED, 'ROAD CLOSED': CLOSED }, TRUCKS = ['MIN', 'MAX', 'TS', 'TTA', 'TTSD'];
  // Caltrans times have no zone. They are Pacific, so compare them with Pacific clock time.
  const pacific = () => Date.parse(new Date().toLocaleString('sv-SE', { timeZone: 'America/Los_Angeles' }).replace(' ', 'T') + 'Z');
  const HOUR = 36e5;

  async function json(url) {
    const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw Error(url + ' answered ' + res.status);
    return res.json();
  }
  async function district(d) {
    const { data } = await json(`https://cwwp2.dot.ca.gov/data/d${d}/cc/ccStatusD${String(d).padStart(2, '0')}.json?t=${Math.floor(Date.now() / 6e4)}`);
    return data.map(({ cc }) => ({ route: cc.location.route, lat: +cc.location.latitude, lon: +cc.location.longitude, works: cc.inService === 'true', way: cc.location.direction.toLowerCase() + 'bound',
      place: cc.location.locationName.replace(/\s*\(.*|\s+-\s.*/g, '').toLowerCase().replace(/(^|[\s./])[a-z]/g, c => c.toUpperCase()).replace(/\bRd\b/, 'Road').replace(/\bWo\b/, 'West of').replace(/\bOf\b/, 'of').replace('Ca / Nv Stateline', 'the Nevada line'),
      status: cc.statusData.status.trim().toUpperCase(), since: `${cc.statusData.statusTimestamp.statusDate}T${cc.statusData.statusTimestamp.statusTime}`,
      read: `${cc.recordTimestamp.recordDate}T${cc.recordTimestamp.recordTime}` }));
  }
  // Full highway closures happening now, from the lane closure list. It holds ramps and planned roadwork too, which are skipped.
  // It is about 1 MB for both districts, so it is read less often than chain controls.
  async function shut(d) {
    const { data } = await json(`https://cwwp2.dot.ca.gov/data/d${d}/lcs/lcsStatusD${String(d).padStart(2, '0')}.json?t=${Math.floor(Date.now() / 18e5)}`), now = pacific();
    const at = (day, time) => Date.parse(`${day}T${time}Z`);
    if (!data.some(({ lcs: { recordTimestamp: t } }) => now - at(t.recordDate, t.recordTime) < 2 * HOUR)) throw Error('Old lane closure list');
    return data.filter(({ lcs: { closure: c } }) => { const t = c.closureTimestamp;
      return c.typeOfClosure === 'Full' && /^(Mainline|Conventional Hwy)$/.test(c.facility) && c.code1097.isCode1097 === 'true' && c.code1098.isCode1098 !== 'true' && c.code1022.isCode1022 !== 'true'
        && at(t.closureStartDate, t.closureStartTime) <= now && (t.isClosureEndIndefinite === 'true' || at(t.closureEndDate, t.closureEndTime) >= now);
    }).map(({ lcs: { location: { begin: b, end: e, travelFlowDirection }, closure: c } }) => ({ route: b.beginRoute, ways: travelFlowDirection.toLowerCase().split(/\s*\/\s*/).map(w => w + 'bound'),
      place: b.beginLocationName, since: `${c.closureTimestamp.closureStartDate}T${c.closureTimestamp.closureStartTime}`,
      // Points along the closure, so one that runs through a stretch counts even if both ends are outside it.
      path: Array.from({ length: 21 }, (_, i) => ({ lat: +b.beginLatitude + (e.endLatitude - b.beginLatitude) * i / 20, lon: +b.beginLongitude + (e.endLongitude - b.beginLongitude) * i / 20 })) }));
  }
  const closures = async () => {
    const got = await Promise.allSettled([shut(3), shut(10)]);
    return { 3: got[0].value, 10: got[1].value };
  };
  // Chain controls plus listed closures. Neither list has every closure: a crash can close a road and appear only on Caltrans's road conditions page.
  function road(key, points, closed) {
    const x = controls(key, points), ways = new Map(x.level === CLOSED ? x.ways.map(([w, at]) => [w, [...at]]) : []), since = [];
    for (const c of (closed || []).filter(c => c.route === x.route && c.path.some(p => x.on(p) && (!x.west || p.lon > x.west))))
      for (const w of c.ways) if (!ways.has(w)) { ways.set(w, [c.place]); since.push(c.since); }
    return since.length ? { ...x, level: CLOSED, why: undefined, ways: [...ways], since: [x.level === CLOSED && x.since, ...since].filter(Boolean).sort()[0] } : x;
  }
  // The strictest control anywhere on a stretch. Anything missing, old or unfamiliar is "unknown", never "none".
  function controls(key, points) {
    const r = ROADS[key], on = (points || []).filter(p => p.route === r.route && r.on(p) && p.works);
    const read = on.map(p => p.read).sort().at(-1) || null;
    if (!read) return { ...r, level: null, why: 'did not load' };
    if (!(pacific() - Date.parse(read + 'Z') < HOUR)) return { ...r, level: null, read, why: 'old' };
    const cars = on.filter(p => !TRUCKS.includes(p.status)), known = cars.filter(p => p.status in LEVEL);
    const level = known.length ? Math.max(...known.map(p => LEVEL[p.status])) : null;
    if (level === null || cars.length > known.length && level < CLOSED) return { ...r, level: null, read, why: 'unclear' };
    const at = level ? known.filter(p => LEVEL[p.status] === level) : [], ways = {};
    for (const p of at) (ways[p.way] ??= new Set()).add(p.place);
    const chain = Math.max(0, ...known.map(p => LEVEL[p.status]).filter(n => n < HELD)); // still listed while traffic is held
    return { ...r, level, chain, read, ways: Object.entries(ways).map(([w, s]) => [w, [...s]]), since: at.map(p => p.since).sort()[0], trucks: on.some(p => p.status === 'TTA') };
  }
  const chains = async () => {
    const got = await Promise.allSettled([district(3), district(10)]);
    return { 3: got[0].value, 10: got[1].value };
  };

  // Warnings, watches and advisories at a point. A cancelled, expired or test notice is dropped, and repeats are merged.
  async function alerts({ lat, lon }) {
    const { features } = await json(`https://api.weather.gov/alerts/active?point=${lat},${lon}`), out = new Map();
    for (const { properties: p } of features) {
      if (p.status !== 'Actual' || p.messageType === 'Cancel' || !/ (Warning|Watch|Advisory)$/.test(p.event) || Date.parse(p.ends || p.expires) < Date.now()) continue;
      const key = p.event + (p.ends || ''), old = out.get(key);
      if (!old || p.sent > old.sent) out.set(key, { key, event: p.event, kind: p.event.split(' ').at(-1), start: p.onset, end: p.ends, sent: p.sent, backcountry: /backcountry/i.test(p.description || ''),
        text: [p.description, p.instruction].filter(Boolean).join('\n\n').replace(/([^\n])\n(?![\n*-])/g, '$1 ') });
    }
    const order = ['Warning', 'Watch', 'Advisory'];
    return [...out.values()].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
  }
  // The Weather Service's written forecast: about seven days of day and night periods for the map square a resort is in.
  const squares = {};
  async function words({ id, lat, lon }, metric) {
    const again = f => f().catch(f); // this service fails now and then, and a second try usually works
    squares[id] ??= (await again(() => json(`https://api.weather.gov/points/${lat.toFixed(4)},${lon.toFixed(4)}`))).properties.forecast;
    const { elevation, periods } = (await again(() => json(`${squares[id]}?units=${metric ? 'si' : 'us'}`))).properties;
    return { elev: elevation?.value, list: periods.map(p => ({ name: p.name, start: p.startTime, end: p.endTime, day: p.isDaytime, temp: p.temperature, text: p.detailedForecast })) };
  }
  return { ROADS, ROUTES, chains, closures, road, alerts, words };
})();
if (typeof module !== 'undefined') module.exports = Storm;
