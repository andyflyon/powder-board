// X accounts of resorts, shown on their pages.
for (const [id, handle] of [['heavenly', 'HVconditions'], ['northstar', 'northstarmtn'], ['kirkwood', 'KWconditions']])
  RESORTS.find(r => r.id === id).x = handle;

// Road accounts, and the resorts those roads lead to.
const TRAFFIC = [
  ['CaltransDist3', 'Caltrans District 3', 'Interstate 80, Highway 50 and Highway 89 around Tahoe'],
  ['CaltransDist10', 'Caltrans District 10', 'Highway 88 to Kirkwood, Highway 4 to Bear Valley, Highway 108 to Dodge Ridge'],
  ['CHPPlacerville', 'CHP Placerville', 'Highway 50 between Placerville and the Sierra'],
];
for (const id of ['palisades', 'alpine-meadows', 'heavenly', 'northstar', 'kirkwood', 'sierra-at-tahoe', 'sugar-bowl', 'mt-rose', 'bear-valley',
  'donner-ski-ranch', 'tahoe-donner', 'boreal', 'soda-springs', 'homewood', 'diamond-peak', 'dodge-ridge']) RESORTS.find(r => r.id === id).traffic = true;
