// Opens the real page in Chromium, with the made-up weather from fake.js in place of the internet.
// Needs Playwright. Without it these are skipped, except on GitHub, where a missing browser is a failure.
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const { NOW, answer, point } = require('./fake.js');

let playwright;
try { playwright = require('playwright'); } catch (e) { if (process.env.CI) throw e; }

test('the page', { skip: !playwright && 'Playwright is not installed' }, async t => {
  const root = path.join(__dirname, '..'), types = { '.html': 'text/html', '.js': 'text/javascript' };
  const server = http.createServer((req, res) => {
    const name = req.url.split('?')[0].slice(1) || 'index.html';
    if (!/^[a-z]+\.(html|js)$/.test(name) || !fs.existsSync(path.join(root, name))) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': types[path.extname(name)] + '; charset=utf-8' }).end(fs.readFileSync(path.join(root, name)));
  });
  await new Promise(done => server.listen(0, '127.0.0.1', done));
  const home = `http://127.0.0.1:${server.address().port}/`;
  const browser = await playwright.chromium.launch({ channel: process.env.BROWSER_CHANNEL || undefined });
  t.after(async () => { await browser.close(); server.close(); });

  // A new visitor each time. Any error on the page fails the test.
  const visit = (name, { saved = { favs: ['kirkwood', 'niseko'] }, hash = '', change, viewport = { width: 1280, height: 900 } }, run) => t.test(name, async () => {
    const context = await browser.newContext({ timezoneId: 'America/Los_Angeles', viewport }), errors = [];
    await context.route(url => url.origin + '/' !== home, route => {
      const url = route.request().url();
      if (route.request().resourceType() === 'image') return route.abort();
      const { status, body } = answer(url, change);
      return route.fulfill({ status, json: body, headers: { 'access-control-allow-origin': '*' } });
    });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.clock.setFixedTime(NOW);
    await page.addInitScript(s => localStorage.getItem('powder-board') || localStorage.setItem('powder-board', s), JSON.stringify(saved));
    try { await page.goto(home + hash); page.setDefaultTimeout(8000); await run(page); assert.deepEqual(errors, []); } finally { await context.close(); }
  });
  const card = (page, name) => page.locator('article', { has: page.getByRole('heading', { name, exact: true }) });
  const shows = (place, text) => place.filter({ hasText: text }).first().waitFor();

  await visit('home shows each favorite with its snow, in inches', {}, async page => {
    await shows(card(page, 'Kirkwood'), 'Next 5 days 14″'); // 36 cm
    await shows(card(page, 'Kirkwood'), 'Days 11–15 about 4.7″');
    await shows(card(page, 'Kirkwood'), 'Sensor, 11 AM');
    await shows(card(page, 'Niseko United'), 'Next 5 days 4.7″');
    assert.deepEqual(await page.locator('article h2').allTextContents(), ['Kirkwood', 'Niseko United'], 'most snow first');
  });

  await visit('a new visitor starts with six favorites', { saved: {} }, async page => {
    await shows(card(page, 'Kirkwood'), 'Next 5 days');
    assert.deepEqual((await page.locator('article h2').allTextContents()).sort(), ['Heavenly', 'Kirkwood', 'Northstar', 'Park City', 'Vail', 'Whistler Blackcomb']);
  });

  await visit('chain controls and storm warnings show on the home page', {}, async page => {
    const road = part => page.locator('.chains > div', { hasText: part });
    await shows(road('Jackson to Kirkwood'), 'R2');
    await shows(road('Applegate to Reno'), 'None listed');
    await shows(page.locator('details.warn'), 'Winter Storm Warning');
  });

  await visit('held traffic is named, with the chain rule that also applies', { change: { '/d10/cc/': { data: [point({ route: 'SR-88', lat: 38.67, lon: -120.1, status: 'R-2' }), point({ route: 'SR-88', lat: 38.67, lon: -120.1, status: 'HT', place: 'Silver Lake' })] } } }, async page => {
    const road = page.locator('.chains > div', { hasText: 'Jackson to Kirkwood' });
    await shows(road, 'Held, no traffic through');
    await shows(road, 'All traffic held westbound at Silver Lake. R2 is also listed.');
    await shows(page.locator('#traffic'), 'R2: chains needed');
  });

  await visit('the held label fits on a small phone', { saved: { favs: ['kirkwood', 'heavenly'] }, viewport: { width: 320, height: 700 }, change: { '/d10/cc/': { data: [point({ route: 'SR-88', lat: 38.67, lon: -120.1, status: 'HT' })] }, '/d3/cc/': { data: [point({ route: 'US-50', lat: 38.78, lon: -120.24, status: 'HT' })] } } }, async page => {
    await shows(page.locator('.chains > div', { hasText: 'Jackson to Kirkwood' }), 'Held, no traffic through');
    await shows(page.locator('.chainline'), 'Held, no traffic through');
    const over = await page.locator('.lvl.l4').evaluateAll(list => list.filter(b => b.getBoundingClientRect().right > Math.min(innerWidth, b.parentElement.getBoundingClientRect().right) + 1).length);
    assert.equal(over, 0, 'no label runs past its column');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page does not scroll sideways');
  });

  await visit('when Caltrans fails, roads say Unknown', { change: { '/cc/': 500 } }, async page => {
    await shows(page.locator('.chains'), 'Unknown');
    assert.equal(await page.locator('.chains', { hasText: 'None listed' }).count(), 0);
  });

  await visit('units switch to metric and stay that way', {}, async page => {
    await shows(card(page, 'Kirkwood'), '14″');
    await page.locator('#unit').click();
    await shows(card(page, 'Kirkwood'), 'Next 5 days 36 cm');
    await page.reload();
    await shows(card(page, 'Kirkwood'), 'Next 5 days 36 cm');
  });

  await visit('each tab opens', {}, async page => {
    const tab = name => page.locator('.tabs button', { hasText: name }).click();
    await shows(card(page, 'Kirkwood'), '14″');
    await tab('Weather');
    await shows(card(page, 'Kirkwood'), 'Heavy snow at times.');
    await shows(card(page, 'Kirkwood').locator('tbody tr'), 'Summit');
    await shows(card(page, 'Niseko United'), 'Our wording');
    await tab('History');
    await shows(card(page, 'Kirkwood'), 'Nearby sensor.');
    await shows(card(page, 'Niseko United'), 'Model estimate.');
    await tab('Cams');
    await shows(card(page, 'Kirkwood'), 'Mountain cams on the resort’s site');
  });

  await visit('search finds a resort, and its star is remembered', {}, async page => {
    await page.locator('#q').fill('palisades');
    const row = page.locator('.li:not(.head)', { hasText: 'Palisades Tahoe' });
    await shows(row, '14″');
    assert.equal(await page.locator('.li:not(.head)').count(), 1);
    await row.locator('.star').click();
    await page.locator('#t-fav').click();
    await card(page, 'Palisades Tahoe').waitFor();
    await page.reload();
    await card(page, 'Palisades Tahoe').waitFor();
  });

  await visit('the list filters by pass', { hash: '#resorts' }, async page => {
    await page.locator('[data-pass="Epic"]').click();
    const passes = await page.locator('.li:not(.head) .meta').allTextContents();
    assert.ok(passes.length > 5 && passes.every(p => p.endsWith('Epic Pass')));
  });

  await visit('a resort page shows every section', { hash: '#r-kirkwood' }, async page => {
    for (const name of ['Weather', 'Season so far', 'Cams', 'Traffic info']) await page.getByRole('heading', { name, exact: true }).waitFor();
    await shows(page.locator('.hist'), 'since October 1');
  });

  await visit('a failed forecast says so, and trying again works', { change: { 'past_days=1': 500 } }, async page => {
    await shows(page.locator('.err'), 'Open-Meteo answered with error 500.');
    await page.context().unrouteAll();
    await page.context().route(url => url.origin + '/' !== home, route => route.fulfill({ json: answer(route.request().url()).body, headers: { 'access-control-allow-origin': '*' } }));
    await page.locator('.err [data-refresh]').click();
    await shows(card(page, 'Kirkwood'), '14″');
  });

  await visit('nothing runs off the side of a phone', { viewport: { width: 375, height: 800 } }, async page => {
    await shows(card(page, 'Kirkwood'), '14″');
    for (const hash of ['#favorites', '#resorts', '#r-kirkwood']) {
      await page.evaluate(h => { location.hash = h; }, hash);
      await page.locator('main h1').waitFor();
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), hash);
    }
  });
});
