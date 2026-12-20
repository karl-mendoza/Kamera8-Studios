/**
 * Where the studio works: based in Calgary, licensed in Banff, Yoho and Waterton Lakes National Parks, and
 * working in Canmore, Kananaskis, Drumheller, Lethbridge and Edmonton. `label` is the short name drawn on the map, above
 * the marker unless `side` puts it left, right or below (where neighbours stand close together on a phone). Each place has a close view: the direction the camera faces (heading,
 * degrees from north), how steeply it looks down (pitch) and how far away it stands (metres).
 */
export const PLACES = [
  {
    id: 'calgary',
    label: 'Calgary',
    side: 'below',
    name: 'Calgary',
    note: 'Studio base',
    lat: 51.0447,
    lon: -114.0719,
    view: { heading: 285, pitch: -28, range: 26000 },
  },
  {
    id: 'canmore',
    label: 'Canmore',
    side: 'right',
    name: 'Canmore',
    note: 'Bow Valley',
    lat: 51.0884,
    lon: -115.3479,
    view: { heading: 290, pitch: -18, range: 14000 },
  },
  {
    id: 'kananaskis',
    label: 'Kananaskis',
    side: 'left',
    name: 'Kananaskis Country',
    note: 'Kananaskis Village',
    lat: 50.93,
    lon: -115.144,
    view: { heading: 340, pitch: -18, range: 14000 },
  },
  {
    id: 'banff',
    label: 'Banff',
    side: 'left',
    name: 'Banff National Park',
    note: 'Banff townsite',
    lat: 51.1784,
    lon: -115.5708,
    view: { heading: 300, pitch: -18, range: 16000 },
  },
  {
    id: 'yoho',
    label: 'Yoho',
    name: 'Yoho National Park',
    note: 'Emerald Lake',
    lat: 51.443,
    lon: -116.532,
    view: { heading: 320, pitch: -20, range: 9000 },
  },
  {
    id: 'waterton',
    label: 'Waterton',
    name: 'Waterton Lakes National Park',
    note: 'Waterton townsite',
    lat: 49.0517,
    lon: -113.915,
    view: { heading: 200, pitch: -18, range: 14000 },
  },
  {
    id: 'drumheller',
    label: 'Drumheller',
    side: 'right',
    name: 'Drumheller',
    note: 'Red Deer River badlands',
    lat: 51.4635,
    lon: -112.7086,
    view: { heading: 320, pitch: -22, range: 15000 },
  },
  {
    id: 'lethbridge',
    label: 'Lethbridge',
    name: 'Lethbridge',
    note: 'Oldman River coulees',
    lat: 49.6956,
    lon: -112.8451,
    view: { heading: 300, pitch: -28, range: 20000 },
  },
  {
    id: 'edmonton',
    label: 'Edmonton',
    name: 'Edmonton',
    note: 'North Saskatchewan River valley',
    lat: 53.5461,
    lon: -113.4938,
    view: { heading: 330, pitch: -30, range: 28000 },
  },
]

/** The overview: every place in frame, seen from the south-east, looking north-west across the Rockies. */
export const OVERVIEW = { heading: 330, pitch: -48 }
