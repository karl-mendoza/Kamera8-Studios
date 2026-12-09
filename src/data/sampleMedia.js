import { unsplash } from '@/utils/image'

/**
 * Sample portfolio shown until Instagram and/or Facebook are connected.
 * Same shape as the items returned by /api/instagram and /api/facebook, so
 * swapping in real content needs no UI changes.
 *
 * Images: Unsplash (https://unsplash.com/license) · Films: Mixkit (https://mixkit.co/license/)
 */

const DAY = 86_400_000
const START = Date.UTC(2026, 10, 28)

const photo = (id, ratio) => ({ type: 'image', src: unsplash(id), width: 2400, height: Math.round(2400 * ratio) })

const film = (id) => {
  const poster = `https://assets.mixkit.co/videos/${id}/${id}-thumb-720-0.jpg`
  return {
    type: 'video',
    src: poster,
    poster,
    videoUrl: `https://assets.mixkit.co/videos/${id}/${id}-720.mp4`,
    width: 1280,
    height: 720,
  }
}

const entries = [
  { slug: 'blue-hour', title: 'Blue Hour', categories: ['portraits'], featured: true, color: '#6b6d9f', ...photo('photo-1534528741775-53994a69daeb', 1.25), alt: 'Woman photographed against a soft blue-violet backdrop', caption: 'Studio portrait shaped with a single gelled light.' },
  { slug: 'something-borrowed', title: 'Something Borrowed', categories: ['events'], featured: true, color: '#50463f', ...photo('photo-1519741497674-611481863552', 0.667), alt: 'Bride holding a bouquet in warm backlight', caption: 'Late-afternoon light before the ceremony.' },
  { slug: 'open-road', title: 'Open Road', featured: true, color: '#5a748e', ...film(41576), alt: 'Winding road beneath a stormy sky', caption: 'Atmospheric b-roll for a travel brand campaign.' },
  { slug: 'teal-room', title: 'Teal Room', featured: true, color: '#158979', ...photo('photo-1509631179647-0177331693ae', 1.498), alt: 'Model in striped trousers against a teal wall lit by a neon sign', caption: 'Lookbook editorial with a single colour story.' },
  { slug: 'summit-friends', title: 'Summit Friends', categories: ['lifestyle'], featured: true, color: '#b7aa9d', ...photo('photo-1529156069898-49953e39b3ac', 0.563), alt: 'Friends sitting arm in arm overlooking a mountain valley', caption: 'A reunion weekend, documented without direction.' },
  { slug: 'stage-light', title: 'Stage Light', categories: ['events'], color: '#704b42', ...photo('photo-1470229722913-7c0e2dbbafd3', 0.667), alt: 'Concert crowd silhouetted against bright stage lights', caption: 'Festival main stage, last song of the night.' },
  { slug: 'shadow-study', title: 'Shadow Study', categories: ['portraits'], color: '#2e2721', ...photo('photo-1506794778202-cad84cf45f1d', 1.5), alt: 'Man in a grey knit sweater against a black backdrop', caption: 'Low-key portrait for an actor’s headshot series.' },
  { slug: 'time-pieces', title: 'Time Pieces', color: '#d5d3d4', ...photo('photo-1523275335684-37898b6baf30', 0.728), alt: 'Minimal white watch on a white background', caption: 'Product still life in soft, shadowless light.' },
  { slug: 'golden-hour-crew', title: 'Golden Hour Crew', categories: ['lifestyle'], color: '#c6af9d', ...photo('photo-1511632765486-a01980e01a18', 0.667), alt: 'Four friends embracing at sunset', caption: 'The last light of a long summer day.' },
  { slug: 'portrait-in-motion', title: 'Portrait in Motion', categories: ['portraits'], color: '#8a7265', ...film(4883), alt: 'Close-up of a young woman looking into the lens', caption: 'A moving portrait — stillness, held for a few seconds longer.' },
  { slug: 'ever-after', title: 'Ever After', categories: ['events'], color: '#bfb2b1', ...photo('photo-1511285560929-80b456fea0bc', 0.667), alt: 'Wedding couple at an outdoor ceremony decorated with red flowers', caption: 'Poolside vows under a sky full of balloons.' },
  { slug: 'rose', title: 'Rose', categories: ['portraits'], color: '#9d796a', ...photo('photo-1531746020798-e6953c6e8e04', 1.25), alt: 'Woman with her hair in a bun against a dusty pink wall', caption: 'Natural light, a painted wall and nothing else.' },
  { slug: 'sound-in-yellow', title: 'Sound in Yellow', color: '#e2bb32', ...photo('photo-1505740420928-5e560c06d30e', 0.667), alt: 'Black headphones on a yellow background', caption: 'Bold colour-blocked product photography.' },
  { slug: 'holi', title: 'Holi', categories: ['lifestyle', 'events'], color: '#86b1a2', ...photo('photo-1496024840928-4c417adf211d', 0.667), alt: 'Crowd throwing coloured powder at a Holi festival', caption: 'Colour, noise and joy at a spring festival.' },
  { slug: 'golden-stripes', title: 'Golden Stripes', categories: ['portraits'], color: '#5a564f', ...photo('photo-1544005313-94ddf0286df2', 1.498), alt: 'Woman in a striped shirt at dusk', caption: 'Outdoor portrait session as the sun dipped.' },
  { slug: 'confetti-hour', title: 'Confetti Hour', categories: ['events'], color: '#363b56', ...photo('photo-1492684223066-81342ee5ff30', 0.667), alt: 'Confetti falling over a crowd at a concert', caption: 'The moment the confetti cannons went off.' },
  { slug: 'stride', title: 'Stride', color: '#9fa3ac', ...film(32807), alt: 'Athlete running towards the camera', caption: 'Sportswear campaign film, shot in a single morning.' },
  { slug: 'sun-suit', title: 'Sun Suit', color: '#acb396', ...photo('photo-1515886657613-9f3515b0c78f', 1.385), alt: 'Woman in a yellow tracksuit under a blue sky', caption: 'Streetwear campaign in hard midday sun.' },
  { slug: 'barrel', title: 'Barrel', categories: ['lifestyle'], color: '#8dbfbf', ...photo('photo-1502680390469-be75c86b636f', 0.667), alt: 'Surfer riding inside a turquoise wave', caption: 'Shot from the water at first light.' },
  { slug: 'wanderer', title: 'Wanderer', categories: ['portraits'], color: '#8b847f', ...photo('photo-1539571696357-5a69c17a67c6', 1.5), alt: 'Young man with curly hair wearing a black hat', caption: 'Musician portrait for an album release.' },
  { slug: 'promise', title: 'Promise', categories: ['events'], color: '#b1a199', ...photo('photo-1465495976277-4387d4b0b4c6', 0.667), alt: 'Newlyweds’ hands with wedding rings and a bouquet', caption: 'Details that are gone in a second.' },
  { slug: 'green-bowl', title: 'Green Bowl', color: '#c4baab', ...photo('photo-1546069901-ba9599a7e63c', 1), alt: 'Salad bowl with salmon, egg and greens seen from above', caption: 'Menu photography for a neighbourhood kitchen.' },
  { slug: 'bedtime-stories', title: 'Bedtime Stories', categories: ['lifestyle'], color: '#402720', ...film(23188), alt: 'Children and their mother looking at a tablet under the covers', caption: 'A family film made at home, after dark.' },
  { slug: 'lakeside', title: 'Lakeside', categories: ['portraits'], color: '#868f95', ...photo('photo-1438761681033-6461ffad8d80', 0.667), alt: 'Red-haired woman by a lake', caption: 'Cool tones and soft overcast light.' },
  { slug: 'front-row', title: 'Front Row', categories: ['events'], color: '#6f413b', ...photo('photo-1501281668745-f7f57925c3b4', 0.667), alt: 'Concert-goer filming the stage on a phone', caption: 'Everyone wants to keep the moment.' },
  { slug: 'shoreline', title: 'Shoreline', categories: ['lifestyle'], color: '#bbb9b4', ...photo('photo-1507525428034-b723cf961d3e', 0.665), alt: 'Calm beach at sunset', caption: 'Quiet frames between sessions.' },
  { slug: 'wardrobe', title: 'Wardrobe', color: '#d2c9c2', ...photo('photo-1490481651871-ab68de25d43d', 0.667), alt: 'Neutral clothes on a hanging rail', caption: 'Still life for a slow-fashion label.' },
  { slug: 'character', title: 'Character', categories: ['portraits'], color: '#7f7f7f', ...photo('photo-1552058544-f2b08422138a', 1.455), alt: 'Black-and-white portrait of a smiling bearded man', caption: 'Black and white, because some faces ask for it.' },
  { slug: 'the-long-table', title: 'The Long Table', categories: ['events'], color: '#aca397', ...photo('photo-1519225421980-715cb0215aed', 0.667), alt: 'Long reception table set with flowers and candles', caption: 'Reception styling, minutes before the guests arrived.' },
  { slug: 'neon-nights', title: 'Neon Nights', color: '#2a1f6f', ...film(1238), alt: 'Man lit by a neon tube in violet light', caption: 'Music video lit entirely with practical neon.' },
  { slug: 'morning-ritual', title: 'Morning Ritual', categories: ['lifestyle'], color: '#635244', ...photo('photo-1495474472287-4d71bcdd2085', 0.667), alt: 'Friends holding cups of coffee with latte art', caption: 'Slow mornings for a café brand story.' },
  { slug: 'late-light', title: 'Late Light', categories: ['portraits'], color: '#827e70', ...photo('photo-1508214751196-bcfd4ca60f91', 0.667), alt: 'Smiling woman in late-afternoon light', caption: 'Garden portrait at golden hour.' },
  { slug: 'encore', title: 'Encore', categories: ['events'], color: '#886c5b', ...photo('photo-1429962714451-bb934ecdc4ec', 0.667), alt: 'Crowd making heart shapes with their hands at a concert', caption: 'One more song.' },
  { slug: 'weekend-edit', title: 'Weekend Edit', categories: ['lifestyle'], color: '#a39b92', ...photo('photo-1483985988355-763728e1935b', 0.667), alt: 'Woman in sunglasses carrying shopping bags', caption: 'Seasonal campaign for a department store.' },
  { slug: 'still-water', title: 'Still Water', categories: ['lifestyle'], color: '#7b7871', ...photo('photo-1476514525535-07fb3b4ae5f1', 0.667), alt: 'Wooden boat on a still alpine lake', caption: 'Travel story from the mountains.' },
  { slug: 'noir', title: 'Noir', categories: ['portraits'], color: '#363031', ...photo('photo-1524504388940-b1c1722653e1', 1.5), alt: 'Woman in a sheer black top against a dark backdrop', caption: 'Moody studio portrait in black on black.' },
  { slug: 'sunday-stack', title: 'Sunday Stack', color: '#5e4d3e', ...photo('photo-1484723091739-30a097e8f929', 1.292), alt: 'Stack of French toast with banana and blueberries', caption: 'Brunch menu photography, styled on set.' },
]

export const SAMPLE_MEDIA = entries.map(({ slug, ...entry }, index) => ({
  id: `sample-${slug}`,
  source: 'sample',
  tags: [],
  permalink: null,
  featured: false,
  ...entry,
  date: new Date(START - index * 4 * DAY).toISOString(),
}))
