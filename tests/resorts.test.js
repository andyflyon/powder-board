// The lists in resorts.js, links.js and cams.js are typed by hand, so these catch a slip in an entry.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const file = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');

// Loaded together in the page's order, because links.js and cams.js add to the same list.
const { RESORTS, ROAD_CAMS, Storm } = vm.runInNewContext(['resorts.js', 'links.js', 'cams.js', 'storm.js'].map(file).join('\n') + '\n;({ RESORTS, ROAD_CAMS, Storm })', { URL });
const ids = new Set(RESORTS.map(r => r.id));

test('every resort has an id of its own, a name, a region and a believable place', () => {
  assert.equal(ids.size, RESORTS.length);
  for (const r of RESORTS) {
    assert.match(r.id, /^[a-z0-9-]+$/);
    assert.ok(r.name && r.area && r.region, r.id);
    assert.ok(Math.abs(r.lat) <= 90 && r.lat !== 0 && Math.abs(r.lon) <= 180 && r.lon !== 0, r.id);
    assert.ok(r.elev > 100 && r.elev < 4500, `${r.id} is at ${r.elev} m`);
    assert.ok(['', 'Ikon', 'Epic', undefined].includes(r.pass), `${r.id} has pass ${r.pass}`);
  }
});

test('sensors are SNOTEL stations near their resort', () => {
  for (const r of RESORTS.filter(r => r.sensor)) {
    assert.match(r.sensor.station, /^\d+:[A-Z]{2}:SNTL$/, r.id);
    assert.ok(r.sensor.name, r.id);
    assert.ok(r.sensor.km >= 0 && r.sensor.km <= 10, `${r.id} is ${r.sensor.km} km from its sensor`);
  }
});

test('the base is below the middle, and the middle below the summit', () => {
  const some = RESORTS.filter(r => r.levels);
  assert.ok(some.length > 0);
  for (const { id, elev, levels: [base, summit] } of some) assert.ok(base < elev && elev < summit, `${id}: ${base}, ${elev}, ${summit}`);
});

test('every link is a full https address', () => {
  for (const r of RESORTS) for (const k of ['openSnow', 'cams', 'report', 'lifts', 'parking']) if (r[k]) assert.equal(new URL(r[k]).protocol, 'https:', `${r.id} ${k}`);
});

test('road cameras and chain control routes point to things that exist', () => {
  for (const r of RESORTS) for (const k of r.roadCams || []) assert.ok(ROAD_CAMS[k], `${r.id} uses camera ${k}`);
  for (const [id, keys] of Object.entries(Storm.ROUTES)) {
    assert.ok(ids.has(id), id);
    for (const k of keys.split(' ')) assert.ok(Storm.ROADS[k], `${id} uses road ${k}`);
  }
});

test('the README and the page give the right number of resorts and sensors', () => {
  const sensors = RESORTS.filter(r => r.sensor).length, readme = file('README.md');
  assert.ok(readme.includes(`${RESORTS.length} ski resorts`), `README should say ${RESORTS.length} ski resorts`);
  assert.ok(readme.includes(`${sensors} western U.S. resorts`), `README should say ${sensors} western U.S. resorts`);
  assert.ok(file('index.html').includes(`${sensors} western U.S. resorts`), `index.html should say ${sensors} western U.S. resorts`);
});
