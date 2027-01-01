// Webcams. Resorts' own cams are only linked, because their sites do not offer them for use elsewhere.
for (const [id, url] of Object.entries({
  mammoth: 'https://www.mammothmountain.com/on-the-mountain/mammoth-webcam',
  palisades: 'https://www.palisadestahoe.com/mountain-information/webcams',
  'alpine-meadows': 'https://www.palisadestahoe.com/mountain-information/webcams',
  heavenly: 'https://www.skiheavenly.com/the-mountain/mountain-conditions/mountain-cams.aspx',
  northstar: 'https://www.northstarcalifornia.com/the-mountain/mountain-conditions/mountain-cams.aspx',
  kirkwood: 'https://www.kirkwood.com/the-mountain/mountain-conditions/mountain-cams.aspx',
  'sierra-at-tahoe': 'https://sierraattahoe.com/live-cams/',
  'sugar-bowl': 'https://www.sugarbowl.com/webcams',
  'mt-rose': 'https://skirose.com/the-mountain-web-cams/',
  'bear-valley': 'https://www.bearvalley.com/webcam',
  'donner-ski-ranch': 'https://www.donnerskiranch.com/webcams',
  'tahoe-donner': 'https://www.tahoedonner.com/community/webcams/',
  boreal: 'https://www.rideboreal.com/explore/webcams/',
  homewood: 'https://skihomewood.com/webcams/',
  'diamond-peak': 'https://www.diamondpeak.com/the-mountain/web-cams/',
  'dodge-ridge': 'https://dodgeridge.com/mountain-web-cams/',
  vail: 'https://www.vail.com/the-mountain/mountain-conditions/mountain-cams.aspx',
  'jackson-hole': 'https://www.jacksonhole.com/live-mountain-cams',
})) RESORTS.find(r => r.id === id).cams = url;

// Caltrans road cameras, which it offers free for use in other apps: https://cwwp2.dot.ca.gov/documentation/cctv/cctv.htm
// key: [Caltrans district, image name, road and place]
const ROAD_CAMS = {
  donner: [3, 'hwy80atdonnersummit', 'I-80 at Donner Summit'],
  castle: [3, 'hwy80atcastlepeak', 'I-80 at Castle Peak'],
  soda: [3, 'hwy80atsodaspringseb', 'I-80 at Soda Springs'],
  lake: [3, 'hwy80atdonnerlake', 'I-80 at Donner Lake'],
  truckee: [3, 'hwy80athwy89', 'I-80 at Highway 89, Truckee'],
  olympic: [3, 'hwy89atolympicvalley', 'Highway 89 at Olympic Valley'],
  alpine: [3, 'hwy89atalpinemeadows', 'Highway 89 at Alpine Meadows'],
  tahoeCity: [3, 'hwy89athwy28', 'Highway 89 at Tahoe City'],
  granlibakken: [3, 'hwy89atgranlibakken', 'Highway 89 at Granlibakken'],
  northstar: [3, 'hwy267atnorthstar', 'Highway 267 at Northstar'],
  brockway: [3, 'hwy267atbrockwaysummit', 'Highway 267 at Brockway Summit'],
  kings: [3, 'hwy28athwy267kingsbeach', 'Highway 28 at Kings Beach'],
  twin: [3, 'hwy50attwinbridges', 'Highway 50 at Twin Bridges'],
  sierra: [3, 'hwy50atsierraeb', 'Highway 50 at Sierra-at-Tahoe'],
  echo: [3, 'hwy50atechosummit', 'Highway 50 at Echo Summit'],
  meyers: [3, 'hwy50atmeyers', 'Highway 50 at Meyers'],
  skiRun: [3, 'hwy50atskirun', 'Highway 50 at Ski Run, South Lake Tahoe'],
  pine: [10, '133ebsr88pinegrove', 'Highway 88 at Pine Grove'],
  soulsbyville: [10, '179eb108wosoulsbyvillerd', 'Highway 108 near Soulsbyville'],
};
for (const [id, keys] of Object.entries({
  palisades: 'olympic donner truckee', 'alpine-meadows': 'alpine olympic donner', homewood: 'tahoeCity granlibakken donner',
  northstar: 'northstar brockway donner', 'sugar-bowl': 'soda donner castle', 'donner-ski-ranch': 'soda donner castle',
  boreal: 'castle donner soda', 'soda-springs': 'soda donner castle', 'tahoe-donner': 'lake donner truckee',
  heavenly: 'echo meyers skiRun', 'sierra-at-tahoe': 'sierra twin echo', kirkwood: 'pine echo meyers',
  'mt-rose': 'donner brockway kings', 'diamond-peak': 'donner brockway kings', 'dodge-ridge': 'soulsbyville',
})) RESORTS.find(r => r.id === id).roadCams = keys.split(' ');
