# Powder board

**Live site: https://andyflyon.github.io/powder-board/**

Compare 15-day snow forecasts across 112 ski resorts in North America, Japan and Europe. Star the mountains you care about and see them side by side.

- **Snowfall:** snow since yesterday morning, snow depth, and the next 15 days
- **Weather:** day and night in words, charts by the hour, and the base and summit at 26 California and Nevada resorts
- **History:** snow for each day since October 1
- **Cams:** links to resort webcams, and Caltrans road cameras on the way to Tahoe
- **Traffic info:** chain controls and highway closures on the roads to Tahoe, Bear Valley and Dodge Ridge, and storm warnings for U.S. resorts

## Where the data comes from

The page has no server of its own and needs no keys. Your browser asks each free public service directly, then does the math. Favorites and units are saved only in your browser.

| What you see | Source | Checked again after |
| --- | --- | --- |
| Snow and weather forecast | [Open-Meteo forecast](https://open-meteo.com/en/docs) | 30 minutes |
| Days 11 to 15 | [Open-Meteo ensemble forecast](https://open-meteo.com/en/docs/ensemble-api) | 30 minutes |
| Model snow for the season | [Open-Meteo historical forecast](https://open-meteo.com/en/docs/historical-forecast-api) | Once a visit |
| Measured snow depth and water | [USDA SNOTEL sensors](https://wcc.sc.egov.usda.gov/awdbRestApi/swagger-ui/index.html) | 30 minutes, or once a visit for the season |
| Warnings, and day and night text | [National Weather Service](https://www.weather.gov/documentation/services-web-api) | 5 minutes for warnings, 30 for text |
| Chain controls | [Caltrans](https://cwwp2.dot.ca.gov/) | 5 minutes |
| Highway closures | [Caltrans](https://cwwp2.dot.ca.gov/) | 30 minutes |
| Road cameras | [Caltrans](https://cwwp2.dot.ca.gov/documentation/cctv/cctv.htm) | 1 minute |

Warnings, chain controls, closures and cameras update while the page is open. The others update when you open a page or come back to the tab, if they are older than the time shown. The ranking of all resorts is kept for an hour.

### How the numbers are worked out

- **Snow, days 1 to 10:** in the U.S. except Alaska, the average of two models: the National Weather Service's National Blend of Models and the European model, ECMWF IFS. Against hand-measured snow at 15 U.S. stations, this missed 5-day totals by 2.3 inches on average, and Open-Meteo's default by 3.2. Other places use the default, which may read lower, so compare regions with care.
- **Snow, days 11 to 15:** the average of two large groups of forecasts, the U.S. GEFS and the European ensemble. This far out, treat it as a rough guide.
- **Temperature:** the same National Weather Service blend in the U.S. except Alaska, for about 11 days. Other places use Open-Meteo's default through day 10. Days the blend does not reach use the two groups from day 11.
- **Snow since yesterday morning:** at the 48 western U.S. resorts with a SNOTEL sensor within 10 km, the middle of three estimates: the model, the gain in measured depth, and ten times the gain in measured water. Counts run from 6 AM to 6 AM, close to when resorts measure. Other resorts use the model alone.
- **Season total:** SNOTEL does not report snowfall, so at those 48 resorts each day's snow is worked out from the sensor. On freezing days it is the gain in depth or ten times the gain in water, whichever is larger. Days with bad readings use the model, and so do all other resorts.
- **Base and summit:** the same forecast, run again at each height. Summit wind comes from the National Weather Service blend where it reaches.
- **Chain controls:** the strictest level on each stretch of road. Missing, old or unfamiliar data shows as Unknown.

### Limits

- Nothing here is measured by a resort. Each resort is one approximate mid-mountain point.
- Caltrans's data can leave out a closure, such as after a crash, and Nevada roads are not covered. Check the official road pages before you drive.
- Open-Meteo's free service is for noncommercial use and has a daily limit. Its data is licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- Pass labels can change each season.

## Run it yourself

Download the files and open `index.html` in a browser. There is nothing to install or build. It needs internet access for the data.

GitHub Pages publishes the `main` branch, so a change merged there is on the live site about a minute later.

| File | What it holds |
| --- | --- |
| `index.html` | Page and styles |
| `app.js` | Views, charts, favorites and units |
| `snow.js` | Open-Meteo and SNOTEL requests, and snowfall math |
| `storm.js` | Caltrans chain controls and closures, and National Weather Service warnings and text |
| `resorts.js` | Resort list, snow sensors, OpenSnow links, base and summit heights |
| `links.js` | X accounts, resort pages and road links |
| `cams.js` | Webcam links and Caltrans road cameras |
| `tests/` | Tests |

To add a resort, add a line to the first list in `resorts.js`. The sensor, links and heights are optional. Then run the tests, which will remind you to update the count above.

## Tests

With [Node.js](https://nodejs.org/) 22 or newer, from this folder:

```
node --test
```

The tests use made-up weather, so they need no internet and give the same answer every time. They do not notice if a real service changes or goes down.

- `tests/snow.test.js`: forecast averages, sensor math and snow totals
- `tests/storm.test.js`: chain controls, closures and warnings
- `tests/resorts.test.js`: mistakes in the resort, link and camera lists
- `tests/page.test.js`: the real page in a browser
- `tests/fake.js`: the made-up weather

The page tests are skipped unless Playwright is installed:

```
npm install --no-save --no-package-lock playwright
npx playwright install chromium
```

GitHub runs all of them on every pull request and every change to `main`.
