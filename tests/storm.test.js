// A wrong "none" here could send someone up a closed road, so most of these check that doubt is shown as unknown.
const test = require('node:test'), assert = require('node:assert/strict');
const Storm = require('../storm.js'), { serve, point, closure, alert, TODAY } = require('./fake.js');

const i80 = async (t, points, closures = []) => {
  serve(t, { '/d3/cc/': { data: points.map(point) }, '/d3/lcs/': { data: [closure({ facility: 'Off Ramp' }), ...closures.map(closure)] } });
  return Storm.road('80', (await Storm.chains())[3], (await Storm.closures())[3]);
};

test('the strictest control on a road wins', async t => {
  const x = await i80(t, [{ status: 'R-0' }, { status: 'R-2', place: 'CASTLE PEAK' }, { status: 'R-1' }]);
  assert.equal(x.level, 2);
  assert.deepEqual(x.ways.map(([way, places]) => [way, [...places]]), [['westbound', ['Castle Peak']]]);
});

test('no controls reads as level 0', async t => assert.equal((await i80(t, [{}, {}])).level, 0));

test('both Caltrans words for closed count', async t => assert.equal((await i80(t, [{ status: 'RC' }])).level, 5));
test('ROAD CLOSED counts too', async t => assert.equal((await i80(t, [{ status: 'Road Closed' }])).level, 5));

test('truck rules do not set the level for cars', async t => {
  const x = await i80(t, [{ status: 'R-0' }, { status: 'TTA' }, { status: 'MAX' }]);
  assert.equal(x.level, 0); assert.equal(x.trucks, true);
});

test('every truck code Caltrans uses leaves the car level alone', async t => {
  for (const status of ['MIN', 'MAX', 'TS', 'TTA', 'TTSD']) await t.test(status, async t => assert.equal((await i80(t, [{ status: 'R-2' }, { status }])).level, 2));
});

test('traffic held at a checkpoint is stricter than R3, and the chain level is kept', async t => {
  const x = await i80(t, [{ status: 'R-2' }, { status: 'HT', place: 'Echo Summit (Holding only)', direction: 'East' }]);
  assert.equal(x.level, 4); assert.equal(x.chain, 2);
  assert.deepEqual(x.ways.map(([way, places]) => [way, [...places]]), [['eastbound', ['Echo Summit']]]);
});

test('a closure outranks held traffic', async t => {
  await t.test('in the chain list', async t => assert.equal((await i80(t, [{ status: 'HT' }, { status: 'RC' }])).level, 5));
  await t.test('in the closure list', async t => assert.equal((await i80(t, [{ status: 'HT' }], [{}])).level, 5));
});

test('held traffic beside an unfamiliar status is unknown, because that could be a closure', async t => assert.equal((await i80(t, [{ status: 'HT' }, { status: 'R-9' }])).level, null));

test('missing, old, broken or unfamiliar data is unknown, never none', async t => {
  const why = async (name, points, want) => t.test(name, async t => { const x = await i80(t, points); assert.equal(x.level, null); assert.equal(x.why, want); });
  await why('no points', [], 'did not load');
  await why('out of service', [{ works: 'false' }], 'did not load');
  await why('over an hour old', [{ read: [TODAY, '11:00:00'] }], 'old');
  await why('an unfamiliar status', [{ status: 'R-0' }, { status: 'R-9' }], 'unclear');
});

test('a closure is still shown beside an unfamiliar status', async t => assert.equal((await i80(t, [{ status: 'RC' }, { status: 'R-9' }])).level, 5));

test('a district that fails to load is unknown', async t => {
  serve(t, { '/d3/cc/': 500 });
  const got = await Storm.chains();
  assert.equal(Storm.road('80', got[3], []).level, null);
  assert.equal(Storm.road('88', got[10], []).level, 2, 'the other district still works');
});

test('a full highway closure happening now closes the road', async t => {
  const x = await i80(t, [{}], [{}]);
  assert.equal(x.level, 5); assert.deepEqual(x.ways, [['westbound', ['Soda Springs']]]);
});

test('a closure that runs through a stretch counts even if both ends are outside it', async t => {
  serve(t, { '/d3/lcs/': { data: [closure({ route: 'SR-89', from: [39.0, -120.1], to: [39.5, -120.2] })] } });
  const closed = (await Storm.closures())[3];
  assert.equal(Storm.road('89n', (await Storm.chains())[3], closed).level, 5);
});

test('closures that are not happening now are skipped', async t => {
  for (const [name, entry] of Object.entries({ ramp: { facility: 'On Ramp' }, 'one lane': { type: 'Lane' }, 'not begun': { began: 'false' }, 'picked up': { ended: 'true' }, cancelled: { cancelled: 'true' },
    later: { start: [TODAY, '20:00:00'] }, over: { end: [TODAY, '11:00:00'] }, 'another road': { route: 'SR-20' }, 'the valley end of I-80': { from: [38.6, -121.5], to: [38.7, -121.4] } }))
    await t.test(name, async t => assert.equal((await i80(t, [{}], [entry])).level, 0));
});

test('a closure with no end date counts after its listed end', async t => assert.equal((await i80(t, [{}], [{ end: [TODAY, '11:00:00'], forever: 'true' }])).level, 5));

test('an old closure list is not trusted', async t => {
  serve(t, { '/d3/lcs/': { data: [closure({ read: [TODAY, '09:00:00'] })] } });
  assert.equal((await Storm.closures())[3], undefined);
});

const warnings = async (t, list) => { serve(t, { '/alerts/active': { features: list.map(alert) } }); return Storm.alerts({ lat: 38.672, lon: -120.068 }); };

test('warnings come first, then watches, then advisories', async t => {
  const list = await warnings(t, [{ event: 'Wind Advisory' }, { event: 'Winter Storm Watch' }, { event: 'Winter Storm Warning' }]);
  assert.deepEqual(list.map(a => a.kind), ['Warning', 'Watch', 'Advisory']);
  assert.match(list[0].text, /^Heavy snow expected\.\n\nStay home\.$/);
});

test('tests, cancelled, expired and minor notices are dropped', async t => assert.deepEqual(await warnings(t, [{ status: 'Test' }, { messageType: 'Cancel' },
  { ends: '2027-01-15T08:00:00-08:00' }, { event: 'Special Weather Statement' }]), []));

test('the newest copy of a repeated warning is kept', async t => {
  const list = await warnings(t, [{ sent: '2027-01-15T04:00:00-08:00', description: 'Old.' }, { sent: '2027-01-15T09:00:00-08:00', description: 'New.' }]);
  assert.equal(list.length, 1); assert.match(list[0].text, /^New\./);
});

test('the written forecast is asked for in the units shown', async t => {
  const asked = serve(t), got = await Storm.words({ id: 'kirkwood', lat: 38.672, lon: -120.068 }, true);
  assert.match(asked.at(-1), /units=si$/);
  assert.deepEqual(got.list.map(p => [p.name, p.day]), [['This Afternoon', true], ['Tonight', false]]);
});
