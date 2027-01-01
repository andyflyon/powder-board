// X accounts of resorts, shown on their pages.
for (const [id, handle] of [['heavenly', 'HVconditions'], ['northstar', 'northstarmtn'], ['kirkwood', 'KWconditions']])
  RESORTS.find(r => r.id === id).x = handle;

// Resorts' own pages, shown under the name. The resort cams link comes from cams.js.
for (const [id, site, park] of [['heavenly', 'skiheavenly', 'parkheavenly'], ['northstar', 'northstarcalifornia', 'parknorthstar'], ['kirkwood', 'kirkwood', 'parkkirkwood']]) {
  const now = `https://www.${site}.com/the-mountain/mountain-conditions/`;
  Object.assign(RESORTS.find(r => r.id === id), { report: now + 'snow-and-weather-report.aspx', lifts: now + 'terrain-and-lift-status.aspx',
    parking: `https://reserve.inflowparking.com/qr/${park}/welcome` });
}

// Caltrans road condition pages, by highway number.
const ROADS = [[80, 'I-80'], [50, 'CA50'], [88, 'CA88']];
// Caltrans live map, set to the Tahoe area with closures and traffic speeds.
const QUICKMAP = 'https://quickmap.dot.ca.gov/?view=38.7946%2C-119.8150%2C9&layers=full_closures%2Clane_closures%2Cspeed';
// Caltrans map of every road camera in California.
const CAMERA_MAP = 'https://cwwp2.dot.ca.gov/vm/iframemap.htm';

// Road accounts, and the resorts those roads lead to.
const TRAFFIC = [
  ['CaltransDist3', 'District 3', 'Interstate 80, Highway 50 and Highway 89 around Tahoe'],
  ['CaltransDist10', 'District 10', 'Highway 88 to Kirkwood, Highway 4 to Bear Valley, Highway 108 to Dodge Ridge'],
  ['CHP_Truckee', 'CHP Truckee', 'Interstate 80 over Donner Summit, Highway 89 and Highway 267'],
  ['CHPPlacerville', 'CHP Placerville', 'Highway 50 between Placerville and the Sierra'],
];
for (const id of ['palisades', 'alpine-meadows', 'heavenly', 'northstar', 'kirkwood', 'sierra-at-tahoe', 'sugar-bowl', 'mt-rose', 'bear-valley',
  'donner-ski-ranch', 'tahoe-donner', 'boreal', 'soda-springs', 'homewood', 'diamond-peak', 'dodge-ridge']) RESORTS.find(r => r.id === id).traffic = true;
