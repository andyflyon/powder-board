// id, name, area, latitude, longitude, mid-mountain elevation (metres), pass
// Points are approximate forecast targets on the ski terrain, not base or summit.
const RESORTS = Object.entries({
  'U.S. West': `
mammoth|Mammoth Mountain|California|37.640|-119.030|2950|Ikon
palisades|Palisades Tahoe|California|39.191|-120.262|2500|Ikon
heavenly|Heavenly|California / Nevada|38.930|-119.910|2750|Epic
northstar|Northstar|California|39.258|-120.128|2300|Epic
kirkwood|Kirkwood|California|38.672|-120.068|2650|Epic
sierra-at-tahoe|Sierra-at-Tahoe|California|38.793|-120.080|2400|Ikon
sugar-bowl|Sugar Bowl|California|39.300|-120.340|2300|
mt-rose|Mt. Rose|Nevada|39.315|-119.888|2700|
bear-valley|Bear Valley|California|38.478|-120.045|2300|
alpine-meadows|Alpine Meadows|California|39.160|-120.242|2400|Ikon
donner-ski-ranch|Donner Ski Ranch|California|39.315|-120.332|2250|
tahoe-donner|Tahoe Donner|California|39.352|-120.262|2150|
boreal|Boreal|California|39.333|-120.350|2250|
soda-springs|Soda Springs|California|39.318|-120.380|2150|
homewood|Homewood|California|39.082|-120.178|2200|
diamond-peak|Diamond Peak|Nevada|39.246|-119.915|2300|
dodge-ridge|Dodge Ridge|California|38.188|-119.957|2300|
june-mountain|June Mountain|California|37.755|-119.085|2800|Ikon
china-peak|China Peak|California|37.228|-119.158|2400|
badger-pass|Badger Pass|California|37.660|-119.664|2300|
mt-shasta|Mt. Shasta Ski Park|California|41.322|-122.202|1950|
bear-mountain|Bear Mountain|California|34.220|-116.862|2450|Ikon
snow-summit|Snow Summit|California|34.226|-116.891|2350|Ikon
snow-valley|Snow Valley|California|34.218|-117.036|2250|Ikon
mountain-high|Mountain High|California|34.372|-117.692|2250|
mt-baldy|Mt. Baldy|California|34.271|-117.621|2300|
lee-canyon|Lee Canyon|Nevada|36.304|-115.680|2750|
bachelor|Mt. Bachelor|Oregon|43.988|-121.683|2300|Ikon
hood-meadows|Mt. Hood Meadows|Oregon|45.333|-121.665|1900|
crystal|Crystal Mountain|Washington|46.930|-121.490|1800|Ikon
stevens|Stevens Pass|Washington|47.740|-121.088|1500|Epic
snoqualmie|Summit at Snoqualmie|Washington|47.418|-121.418|1150|Ikon
baker|Mt. Baker|Washington|48.858|-121.668|1300|
alyeska|Alyeska|Alaska|60.964|-149.075|700|Ikon`,
  'U.S. Rockies': `
vail|Vail|Colorado|39.612|-106.362|3200|Epic
beaver-creek|Beaver Creek|Colorado|39.582|-106.517|3000|Epic
breckenridge|Breckenridge|Colorado|39.475|-106.082|3400|Epic
keystone|Keystone|Colorado|39.586|-105.945|3200|Epic
crested-butte|Crested Butte|Colorado|38.897|-106.948|3200|Epic
telluride|Telluride|Colorado|37.918|-107.835|3250|Epic
aspen|Aspen Mountain|Colorado|39.162|-106.820|3000|Ikon
snowmass|Snowmass|Colorado|39.185|-106.957|3200|Ikon
copper|Copper Mountain|Colorado|39.487|-106.158|3350|Ikon
winter-park|Winter Park|Colorado|39.873|-105.775|3200|Ikon
steamboat|Steamboat|Colorado|40.455|-106.760|2700|Ikon
a-basin|Arapahoe Basin|Colorado|39.635|-105.868|3550|Ikon
eldora|Eldora|Colorado|39.936|-105.590|3000|Ikon
loveland|Loveland|Colorado|39.680|-105.900|3550|
wolf-creek|Wolf Creek|Colorado|37.468|-106.795|3350|
monarch|Monarch|Colorado|38.512|-106.335|3450|
alta|Alta|Utah|40.582|-111.633|2950|Ikon
snowbird|Snowbird|Utah|40.569|-111.655|2900|Ikon
brighton|Brighton|Utah|40.592|-111.582|2900|Ikon
solitude|Solitude|Utah|40.612|-111.595|2800|Ikon
park-city|Park City|Utah|40.640|-111.535|2600|Epic
deer-valley|Deer Valley|Utah|40.622|-111.488|2600|Ikon
snowbasin|Snowbasin|Utah|41.207|-111.870|2400|Ikon
powder-mountain|Powder Mountain|Utah|41.379|-111.780|2500|
jackson-hole|Jackson Hole|Wyoming|43.597|-110.855|2600|Ikon
grand-targhee|Grand Targhee|Wyoming|43.788|-110.940|2650|
big-sky|Big Sky|Montana|45.280|-111.425|2700|Ikon
bridger-bowl|Bridger Bowl|Montana|45.816|-110.910|2200|
whitefish|Whitefish Mountain|Montana|48.485|-114.355|1700|
sun-valley|Sun Valley|Idaho|43.665|-114.395|2400|Ikon
schweitzer|Schweitzer|Idaho|48.370|-116.625|1650|Ikon
taos|Taos Ski Valley|New Mexico|36.585|-105.450|3300|Ikon`,
  'U.S. East': `
stowe|Stowe|Vermont|44.530|-72.790|850|Epic
killington|Killington|Vermont|43.612|-72.805|950|Ikon
sugarbush|Sugarbush|Vermont|44.135|-72.915|900|Ikon
stratton|Stratton|Vermont|43.105|-72.915|900|Ikon
okemo|Okemo|Vermont|43.402|-72.735|750|Epic
mount-snow|Mount Snow|Vermont|42.962|-72.915|850|Epic
jay-peak|Jay Peak|Vermont|44.930|-72.515|850|
sugarloaf|Sugarloaf|Maine|45.045|-70.313|900|Ikon
sunday-river|Sunday River|Maine|44.468|-70.870|600|Ikon
loon|Loon Mountain|New Hampshire|44.042|-71.627|650|Ikon
snowshoe|Snowshoe|West Virginia|38.405|-79.995|1350|Ikon`,
  'Canada': `
whistler|Whistler Blackcomb|British Columbia|50.085|-122.945|1650|Epic
revelstoke|Revelstoke|British Columbia|50.960|-118.140|1500|Ikon
sun-peaks|Sun Peaks|British Columbia|50.895|-119.905|1650|Ikon
red-mountain|RED Mountain|British Columbia|49.108|-117.838|1600|Ikon
fernie|Fernie|British Columbia|49.462|-115.100|1500|
kicking-horse|Kicking Horse|British Columbia|51.290|-117.075|1950|
big-white|Big White|British Columbia|49.728|-118.940|1950|
lake-louise|Lake Louise|Alberta|51.450|-116.150|2100|Ikon
sunshine|Banff Sunshine|Alberta|51.080|-115.780|2300|Ikon
tremblant|Tremblant|Quebec|46.218|-74.570|650|Ikon`,
  'Japan': `
niseko|Niseko United|Hokkaido|42.865|140.675|850|Ikon
rusutsu|Rusutsu|Hokkaido|42.735|140.905|650|Epic
furano|Furano|Hokkaido|43.325|142.335|700|Ikon
hakuba-happo|Hakuba Happo-One|Nagano|36.702|137.815|1400|Epic
shiga-kogen|Shiga Kogen|Nagano|36.725|138.505|1750|Ikon
nozawa|Nozawa Onsen|Nagano|36.915|138.460|1200|
myoko|Myoko Suginohara|Niigata|36.862|138.140|1300|Ikon
arai|Lotte Arai|Niigata|36.985|138.150|950|Ikon`,
  'Europe': `
zermatt|Zermatt|Switzerland|45.995|7.770|2600|Ikon
verbier|Verbier|Switzerland|46.095|7.250|2400|Epic
andermatt|Andermatt|Switzerland|46.630|8.610|2100|Epic
st-moritz|St. Moritz|Switzerland|46.508|9.820|2450|Ikon
st-anton|St. Anton|Austria|47.140|10.240|2000|Epic
lech|Lech Zürs|Austria|47.195|10.140|1950|Epic
ischgl|Ischgl|Austria|46.980|10.310|2250|Ikon
kitzbuhel|Kitzbühel|Austria|47.420|12.365|1600|Ikon
solden|Sölden|Austria|46.965|10.965|2400|Epic
chamonix|Chamonix|France|45.940|6.850|2150|Ikon
val-thorens|Val Thorens|France|45.290|6.585|2600|Epic
courchevel|Courchevel|France|45.395|6.640|2050|Epic
val-disere|Val d’Isère|France|45.440|6.960|2400|
val-gardena|Val Gardena|Italy|46.540|11.750|2100|Ikon
cortina|Cortina d’Ampezzo|Italy|46.535|12.100|2000|Ikon
cervinia|Cervinia|Italy|45.940|7.650|2550|Ikon
grandvalira|Grandvalira|Andorra|42.560|1.670|2250|Ikon`,
}).flatMap(([region, rows]) => rows.trim().split('\n').map(row => {
  const [id, name, area, lat, lon, elev, pass] = row.split('|');
  return { id, name, area, region, lat: +lat, lon: +lon, elev: +elev, pass };
}));

// Nearest good SNOTEL snow sensor within 10 km, weighing distance against height difference.
// resort id|station|km from the resort point|metres above or below it|station name
for (const row of `
palisades|784:CA|0.3|-59|Palisades Tahoe
heavenly|518:CA|0.8|-147|Heavenly Valley
northstar|834:CA|6.8|-319|Truckee #2
kirkwood|1067:CA|6.2|-102|Carson Pass
sierra-at-tahoe|463:CA|6.2|-68|Echo Peak
sugar-bowl|428:CA|3.7|-200|Central Sierra Snow Lab
mt-rose|652:NV|0.6|-15|Mt Rose Ski Area
alpine-meadows|784:CA|3.9|41|Palisades Tahoe
donner-ski-ranch|428:CA|3.3|-150|Central Sierra Snow Lab
tahoe-donner|428:CA|9.6|-50|Central Sierra Snow Lab
boreal|428:CA|1.8|-150|Central Sierra Snow Lab
soda-springs|428:CA|1.3|-50|Central Sierra Snow Lab
homewood|848:CA|6.9|-143|Ward Creek #3
diamond-peak|615:NV|9.3|96|Marlette Lake
lee-canyon|1111:NV|1.9|-37|Bristlecone Trail
hood-meadows|651:OR|4.2|-260|Mt Hood Test Site
crystal|642:WA|2.7|-154|Morse Lake
stevens|791:WA|0.8|-299|Stevens Pass
snoqualmie|672:WA|5.2|72|Olallie Meadows
baker|909:WA|9|-69|Wells Creek
alyeska|1103:AK|1|-243|Mt. Alyeska
vail|842:CO|1.7|-64|Vail Mountain
beaver-creek|1040:CO|3.2|-104|McCoy Park
breckenridge|415:CO|7.8|-200|Copper Mountain
keystone|505:CO|9.3|186|Grizzly Peak
crested-butte|380:CO|0.5|-94|Butte
telluride|1344:CO|3.3|191|Alta Lakes
copper|415:CO|1.2|-150|Copper Mountain
winter-park|1186:CO|7.9|192|Fool Creek
steamboat|457:CO|8.9|-188|Dry Lake
a-basin|505:CO|1.3|-164|Grizzly Peak
eldora|564:CO|0.1|-43|Lake Eldora
loveland|602:CO|0.7|-72|Loveland Basin
wolf-creek|874:CO|1.4|-19|Wolf Creek Summit
monarch|701:CO|2.6|-161|Porphyry Creek
alta|766:UT|2.6|-155|Snowbird
snowbird|766:UT|0.3|-105|Snowbird
brighton|366:UT|0.8|-221|Brighton
solitude|366:UT|1.8|-121|Brighton
park-city|814:UT|1.8|222|Thaynes Canyon
deer-valley|814:UT|3.8|222|Thaynes Canyon
powder-mountain|1300:UT|1.2|88|Powder Mountain
jackson-hole|689:WY|10|-110|Phillips Bench
grand-targhee|1082:WY|1.4|172|Grand Targhee
big-sky|590:MT|0.7|-12|Lone Mountain
bridger-bowl|365:MT|8.6|46|Brackett Creek
schweitzer|738:ID|1.1|206|Schweitzer Basin
taos|1168:NM|0.6|59|Taos Powderhorn`.trim().split('\n')) {
  const [id, station, km, above, name] = row.split('|');
  RESORTS.find(r => r.id === id).sensor = { station: station + ':SNTL', km: +km, above: +above, name };
}

// OpenSnow pages: resort id, then |their name for it where it differs. Links only, no OpenSnow data is used.
for (const row of `
mammoth|mammothmountain
palisades|palisadestahoe
heavenly
northstar
kirkwood
sierra-at-tahoe|sierraattahoe
sugar-bowl|sugarbowl
mt-rose|mtrose
bear-valley|bearvalley
alpine-meadows|alpinemeadows
donner-ski-ranch|donnerskiranch
tahoe-donner|tahoedonner
boreal
soda-springs|sodasprings
homewood
diamond-peak|diamondpeak
dodge-ridge|dodgeridge
june-mountain|junemountain
china-peak|chinapeak
badger-pass|badgerpass
mt-shasta|mtshastaskipark
bear-mountain|bearmountain
snow-summit|snowsummit
snow-valley|snowvalley
mountain-high|mountainhigh
lee-canyon|leecanyon
bachelor|mountbachelor
hood-meadows|mthoodmeadows
crystal|crystalmountain
stevens|stevenspass
snoqualmie|summitatsnoqualmiecentral
baker|mtbaker
alyeska
vail
beaver-creek|beavercreek
breckenridge
keystone
crested-butte|crestedbutte
telluride
aspen|aspenmountain
snowmass
copper
winter-park|winterpark
steamboat
a-basin|arapahoebasin
eldora
loveland
wolf-creek|wolfcreekcolorado
monarch
alta
snowbird
brighton
solitude
park-city|parkcity
deer-valley|deervalley
snowbasin
powder-mountain|powmow
jackson-hole|jacksonhole
grand-targhee|grandtarghee
big-sky|bigsky
bridger-bowl|bridgerbowl
whitefish
sun-valley|sunvalley
schweitzer
taos
stowe
killington
sugarbush
stratton
okemo
mount-snow|mountsnow
jay-peak|jaypeak
sugarloaf
sunday-river|sundayriver
loon|loonmountain
snowshoe
whistler|cawhistler
revelstoke|carevelstoke
sun-peaks|casunpeaks
red-mountain|caredmtn
fernie|cafernie
kicking-horse|cakicking
big-white|cabigwhite
lake-louise|calouise
sunshine|casunshine
tremblant|catremblant
rusutsu|jprusutsu
furano|jpfurano
hakuba-happo|jphakubahappoone
shiga-kogen|jpshigayakebitaiyama
nozawa|jpnozawaonsen
myoko|jpmyokosuginohara
arai|jplottearai
zermatt|chzermatt
verbier|chverbier
andermatt|chandermatt
st-moritz|chstmoritz
st-anton|atstanton
lech|atlech
ischgl|atischgl
kitzbuhel|atkitzbuhel
solden|atsolden
chamonix|frchamonix
val-thorens|frvalthorens
courchevel|frcourchevel
val-disere|frvaldisere
val-gardena|itvalgardena
cortina|itcortina
cervinia|itbreuil
grandvalira`.trim().split('\n')) {
  const [id, slug = id] = row.split('|');
  RESORTS.find(r => r.id === id).openSnow = `https://opensnow.com/location/${slug}/snow-summary`;
}
// These two have no page of their own that we could find, so they open the regional report.
RESORTS.find(r => r.id === 'niseko').openSnow = 'https://opensnow.com/explore/regions/niseko/snow-summary';
RESORTS.find(r => r.id === 'mt-baldy').openSnow = 'https://opensnow.com/explore/regions/socal/snow-summary';
if (typeof module !== 'undefined') module.exports = RESORTS;

// Base and summit in feet, from the resorts' own pages for Heavenly, Northstar, Kirkwood and both sides of Palisades Tahoe, and from
// https://en.wikipedia.org/wiki/Comparison_of_California_ski_resorts and its North American version for the others.
for (const [id, base, summit] of [['heavenly', 6657, 10067], ['northstar', 6330, 8610], ['kirkwood', 7800, 9800], ['palisades', 6200, 9050], ['alpine-meadows', 6835, 8637],
  ['mammoth', 7953, 11053], ['june-mountain', 7545, 10090], ['sierra-at-tahoe', 6640, 8852], ['sugar-bowl', 6883, 8383], ['mt-rose', 8260, 9700], ['diamond-peak', 6700, 8540],
  ['bear-valley', 6600, 8500], ['dodge-ridge', 6600, 8200], ['homewood', 6223, 7881], ['boreal', 7200, 7700], ['donner-ski-ranch', 7031, 7781], ['soda-springs', 6673, 7325],
  ['tahoe-donner', 6750, 7350], ['china-peak', 7030, 8709], ['badger-pass', 7200, 8000], ['mt-shasta', 5500, 7536], ['bear-mountain', 7104, 8805], ['snow-summit', 6965, 8174],
  ['snow-valley', 6800, 7841], ['mountain-high', 6600, 8200], ['mt-baldy', 6500, 8600]]) RESORTS.find(r => r.id === id).levels = [base, summit].map(ft => Math.round(ft * .3048));
