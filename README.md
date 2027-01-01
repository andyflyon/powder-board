# powder-board

Compare 15-day snow forecasts across 112 ski resorts in North America, Japan and Europe.

Open `index.html` in a browser. There is nothing to install or build, and it needs internet access for forecasts.

- `index.html`: page and styles
- `resorts.js`: resort list, its snow sensors and OpenSnow links. Add a line to the first list to add a resort; the other two are optional.
- `cams.js`: links to resort webcam pages, and Caltrans road cameras
- `storm.js`: Caltrans chain controls and highway closures, and National Weather Service warnings and day and night forecasts
- `snow.js`: Open-Meteo and SNOTEL requests and snowfall totals
- `app.js`: views, charts, favorites and units
- `links.js`: X accounts, resort pages and road links

Weather data comes from [Open-Meteo](https://open-meteo.com/) (CC BY 4.0). U.S. temperatures, except in Alaska, for about the next 11 days use its copy of the National Weather Service's National Blend of Models. Snowfall there for the next 10 days is the average of that blend and ECMWF's IFS model; other places use Open-Meteo's default and may read lower. Snowfall everywhere for days 11 to 15, and temperatures the blend does not reach, are the average of the GEFS and ECMWF ensemble means. Open-Meteo's free service is for noncommercial use. Season totals and snow depth at 48 western U.S. resorts come from nearby USDA SNOTEL snow sensors, which also feed into the snow since yesterday morning. Everything else is a model estimate. None are resort measurements. Pass labels can change each season.
