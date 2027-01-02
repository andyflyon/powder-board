# Ski Powder Board

**Ski powder finder and Tahoe ski traffic planner, totally free. An open-data alternative to OpenSnow for comparing ski resorts.**

Where is it going to snow, and can you get there? Ski Powder Board puts 15-day snow forecasts for 112 ski resorts in North America, Japan and Europe on one page, next to chain controls, road closures and road cameras for the drive to Tahoe.

### [Open Ski Powder Board →](https://andyflyon.github.io/powder-board/)

**Totally free:** no subscription, no account, no ads and nothing to install. It works on your phone.

[![Snow forecasts for Kirkwood and Heavenly: snow in the last day, snow depth, and the next 15 days](images/forecast.png)](https://andyflyon.github.io/powder-board/)

## Find ski powder

- **See who gets the most.** All 112 resorts are ranked by snow in the next 5 days. Filter by region, or by Ikon or Epic Pass.
- **Compare your mountains.** Star your favorites to see them side by side: new snow since yesterday morning, snow depth, and each of the next 15 days.
- **Know what it will feel like.** Read day and night forecasts in plain words, with hourly wind, temperature and chance of snow. 26 California and Nevada resorts also have base and summit forecasts.
- **Look back.** See the snow for every day since October 1. At 48 western U.S. resorts it is worked out from a real snow sensor nearby.

## Plan the drive

- **Chain controls:** R1, R2, R3 or closed, on the roads to Tahoe, Kirkwood, Bear Valley and Dodge Ridge, including I-80, US 50 and Highways 88, 89 and 267.
- **Road cameras:** new pictures about every minute from Donner Summit, Echo Summit and more.
- **Storm warnings:** National Weather Service alerts for your U.S. resorts.
- **Shortcuts:** Caltrans road conditions and live traffic map, CHP updates, and webcams for your resorts.

![Road cameras on the way to Kirkwood, and chain controls with one road closed](images/roads.png)

Pictures are from January 1, 2027. Ski Powder Board does not estimate drive times, and a closure can be missing, so check the official road page before you leave.

## Why another snow site?

- **It shows its work.** Every source, and how each number is worked out, is [explained below](#where-the-data-comes-from).
- **It was checked against real snow.** Forecasts for the lower 48 states average two leading models for the first 10 days. At 15 stations where people measure snow by hand, that missed 5-day totals by 2.3 inches on average. A standard single forecast missed by 3.2.
- **It is private.** There is no sign-up, and your favorites stay in your browser.

Ski Powder Board is an independent project and is not connected to OpenSnow. It has no human forecasters, and it links to each resort's OpenSnow page if you want a second opinion.

Know someone chasing storms this season? Send them [the link](https://andyflyon.github.io/powder-board/), and star this repo to find it again.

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

- **Snow, days 1 to 10:** in the U.S. except Alaska, and at Whistler, the average of two models: the National Weather Service's National Blend of Models and the European model, ECMWF IFS. Against hand-measured snow at 15 U.S. stations, this missed 5-day totals by 2.3 inches on average, and Open-Meteo's default by 3.2. Against snow measured on Whistler, the average missed by 4.5 inches and the default by 5.7. Other places use the default, which may read lower, so compare regions with care.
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
| `images/` | Pictures in this README |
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

## License

The code is free to use, change and share under the [MIT License](LICENSE). Keep the copyright line and license text with any copy. The license does not cover weather data or road camera pictures, which belong to their sources and have their own terms.
