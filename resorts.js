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
if (typeof module !== 'undefined') module.exports = RESORTS;
