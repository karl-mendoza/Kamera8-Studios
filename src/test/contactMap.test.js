// @vitest-environment node
import { Camera, Cartesian3, GeographicProjection } from 'cesium'
import { describe, expect, it } from 'vitest'
import { centerGlobe } from '@/components/contact/map/cesiumMap'
import { createDriveSession, driveDistance, drivePath, measured, pointAt, rampSeconds, roadDistanceAt } from '@/components/contact/map/drivePath'
import { recolour, wateriness } from '@/components/contact/map/globe'
import { OVERVIEW, PLACES } from '@/components/contact/map/places'
import { decodePolyline, roadBetween, roadKey } from '@/components/contact/map/roadPaths'
import { ROADS } from '@/components/contact/map/roads'
import { skyPoints } from '@/components/contact/map/starfield'
import { DEFAULT_STYLE, MAP_STYLES, PREVIEW_TILE, nextStyle, styleOrDefault } from '@/components/contact/map/styles'
import { boxAround, metresBetween as metresApart, photoCredit, pickImage, placeNear, streetSpot } from '@/components/contact/map/streetView'
import { VAN_COLOURS, WHEEL_RADIUS, vanGltf } from '@/components/contact/map/van'
import { createVehicleMotion } from '@/components/contact/map/vehicleMotion'
import { driveTimeLabel, tripEstimate } from '@/components/contact/map/tripEstimate'

describe('SUV road trip estimates', () => {
  it('has a routed distance and a driving time for both directions of every pair', () => {
    for (const from of PLACES) for (const to of PLACES) {
      if (from.id === to.id) continue
      const estimate = tripEstimate(from.id, to.id)
      expect(estimate.metres).toBeGreaterThan(0)
      expect(estimate.seconds).toBeGreaterThan(0)
    }
  })

  it('uses the remaining fraction of each directed leg on a diversion', () => {
    const first = tripEstimate('calgary', 'canmore')
    const second = tripEstimate('canmore', 'banff')
    const estimate = tripEstimate(null, 'banff', [
      { road: { from: 'calgary', to: 'canmore', length: 100 }, from: 75, to: 100 },
      { road: { from: 'canmore', to: 'banff', length: 50 }, from: 0, to: 50 },
    ])
    expect(estimate.metres).toBe(first.metres / 4 + second.metres)
    expect(estimate.seconds).toBe(first.seconds / 4 + second.seconds)
    expect(driveTimeLabel(3599)).toBe('1 h')
    expect(driveTimeLabel(5022)).toBe('1 h 24 min')
  })
})

it('aims a tilted camera at the middle of Earth when zoomed out', () => {
  const camera = new Camera({ drawingBufferWidth: 960, drawingBufferHeight: 540, mapProjection: new GeographicProjection() })
  camera.lookUp(0.35)
  const inward = Cartesian3.negate(camera.positionWC, new Cartesian3())
  expect(Cartesian3.angleBetween(camera.directionWC, inward)).toBeGreaterThan(0.1)
  centerGlobe(camera)
  expect(Cartesian3.angleBetween(camera.directionWC, inward)).toBeLessThan(1e-8)
})

describe('Contact map places', () => {
  it('names each place once, with a short label for the map', () => {
    expect(new Set(PLACES.map((place) => place.id)).size).toBe(PLACES.length)
    for (const place of PLACES) {
      expect(place.label.length).toBeLessThanOrEqual(10)
      expect(place.name).toBeTruthy()
    }
  })

  it('keeps every place in Alberta and the Canadian Rockies', () => {
    for (const { lat, lon } of PLACES) {
      expect(lat).toBeGreaterThan(48.9)
      expect(lat).toBeLessThan(54)
      expect(lon).toBeGreaterThan(-118.5)
      expect(lon).toBeLessThan(-112)
    }
  })

  it('looks down at the ground from a sensible distance', () => {
    for (const { pitch, range } of [...PLACES.map((place) => place.view), { pitch: OVERVIEW.pitch, range: 5000 }]) {
      expect(pitch).toBeLessThan(0)
      expect(pitch).toBeGreaterThan(-90)
      expect(range).toBeGreaterThan(1000)
    }
  })
})

/** Metres between two [lat, lon] points (flat approximation, fine within a few kilometres). */
const metresBetween = ([lat1, lon1], [lat2, lon2]) => Math.hypot((lat2 - lat1) * 110540, (lon2 - lon1) * 111320 * Math.cos((lat1 * Math.PI) / 180))

describe('Contact map globe', () => {
  // Natural Earth II colours: its sea, shallow sea, deep sea, sea ice, forest, desert and snow.
  const SEA = [[56, 104, 152], [72, 120, 168], [40, 88, 120]]
  const DRY = [[200, 216, 216], [120, 152, 104], [184, 184, 168], [240, 240, 236]]

  it('finds the sea and only the sea', () => {
    for (const colour of SEA) expect(wateriness(colour)).toBe(1)
    for (const colour of DRY) expect(wateriness(colour)).toBe(0)
  })

  it('turns the sea a richer blue, keeping deep water darker than shallow', () => {
    for (const colour of SEA) {
      const [r, g, b] = recolour(colour)
      expect(b).toBeGreaterThan(g)
      expect(g).toBeGreaterThan(r)
      expect(b / (r + 1)).toBeGreaterThan(colour[2] / (colour[0] + 1))
    }
    expect(recolour([40, 88, 120])[2]).toBeLessThan(recolour([72, 120, 168])[2])
  })

  it('keeps land its own colour, a little darker', () => {
    for (const colour of DRY) {
      const after = recolour(colour)
      // The same colour order, toned down a little but never far.
      expect(after.indexOf(Math.max(...after))).toBe(colour.indexOf(Math.max(...colour)))
      for (let i = 0; i < 3; i++) {
        expect(after[i]).toBeLessThanOrEqual(colour[i])
        expect(after[i]).toBeGreaterThan(colour[i] * 0.7)
      }
    }
  })

  it('makes the sea a dark navy', () => {
    for (const colour of SEA) {
      const [r, g, b] = recolour(colour)
      expect(b).toBeLessThan(130)
      expect(b).toBeGreaterThan(2 * g)
      expect(r).toBeLessThan(20)
    }
  })
})

describe('Contact map stars', () => {
  it('draws the same sky every time, all of it on the sky sphere', () => {
    const sky = skyPoints()
    expect(skyPoints()).toEqual(sky)
    const count = sky.size.length
    expect(count).toBeGreaterThan(10000)
    for (const list of [sky.colour, sky.position]) expect(list.length).toBe(count * 3)
    for (const list of [sky.brightness, sky.phase]) expect(list.length).toBe(count)
    for (let i = 0; i < count; i++) {
      const [x, y, z] = sky.position.slice(i * 3, i * 3 + 3)
      expect(Math.hypot(x, y, z)).toBeCloseTo(1, 5)
      expect(sky.size[i]).toBeGreaterThan(0)
      expect(sky.brightness[i]).toBeGreaterThan(0)
      expect(sky.brightness[i]).toBeLessThanOrEqual(1)
    }
  })
})

describe("Contact map van's roads", () => {
  it('decodes encoded polylines', () => {
    // Google's documented example.
    expect(decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@')).toEqual([
      [38.5, -120.2],
      [40.7, -120.95],
      [43.252, -126.453],
    ])
  })

  it('has a road between every two places (run `npm run map:roads` after adding a place)', () => {
    PLACES.forEach((a, i) =>
      PLACES.slice(i + 1).forEach((b) => {
        expect(ROADS[roadKey(a.id, b.id)], `${a.id} ↔ ${b.id}`).toBeTruthy()
      }),
    )
    expect(Object.keys(ROADS)).toHaveLength((PLACES.length * (PLACES.length - 1)) / 2)
  })

  it('starts each road at the place the van leaves and ends it where it arrives, both ways', () => {
    for (const a of PLACES) {
      for (const b of PLACES) {
        if (a === b) continue
        const road = roadBetween(ROADS, a.id, b.id)
        expect(road.length, `${a.id} → ${b.id}`).toBeGreaterThan(5)
        expect(metresBetween(road[0], [a.lat, a.lon]), `${a.id} → ${b.id} starts`).toBeLessThan(3000)
        expect(metresBetween(road[road.length - 1], [b.lat, b.lon]), `${a.id} → ${b.id} ends`).toBeLessThan(3000)
      }
    }
  })
})

describe('Contact map styles', () => {
  it('offers each style once, and the default for anything else', () => {
    expect(new Set(MAP_STYLES.map((style) => style.id)).size).toBe(MAP_STYLES.length)
    expect(styleOrDefault('street')).toBe('street')
    expect(styleOrDefault('satellite')).toBe(DEFAULT_STYLE)
    expect(styleOrDefault(null)).toBe(DEFAULT_STYLE)
  })

  it('offers every style in turn on the Layers button', () => {
    const seen = new Set()
    let id = DEFAULT_STYLE
    for (let i = 0; i < MAP_STYLES.length; i++) {
      id = nextStyle(id).id
      seen.add(id)
    }
    expect(seen.size).toBe(MAP_STYLES.length)
    expect(id).toBe(DEFAULT_STYLE)
    expect(nextStyle('satellite').id).toBe(nextStyle(DEFAULT_STYLE).id)
  })

  it('pictures each style with the same tile', () => {
    for (const { id, preview } of MAP_STYLES) {
      expect(id).toBeTruthy()
      expect(preview).toMatch(new RegExp(`^https://[a-z.]+/${PREVIEW_TILE.z}/${PREVIEW_TILE.x}/${PREVIEW_TILE.y}\\.png$`))
    }
  })
})

/** WCAG 2.2 contrast ratio between two colours, each '#rrggbb' or [r, g, b] (0 … 255). */
function contrast(a, b) {
  const channels = (colour) => (typeof colour === 'string' ? [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16)) : colour)
  const luminance = (colour) => {
    const [r, g, b] = channels(colour).map((c) => {
      const s = c / 255
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (light + 0.05) / (dark + 0.05)
}

describe('Contact map van colours', () => {
  it('keeps its two tones apart, and apart from the amber road it drives', () => {
    // 9:1 apart, one tone or the other has 3:1 against any colour at all.
    expect(contrast(VAN_COLOURS.body, VAN_COLOURS.ivory)).toBeGreaterThanOrEqual(9)
    expect(contrast(VAN_COLOURS.body, '#e8891c')).toBeGreaterThanOrEqual(3)
  })

  it('stands out at 3:1 or more from the street map', () => {
    // OpenStreetMap's land, forest, park, grass, farmland, residential streets, glacier and water.
    const grounds = ['#f2efe9', '#add19e', '#c8facc', '#cdebb0', '#eef0d5', '#e0dfdf', '#ddecec', '#aad3df']
    for (const ground of grounds) expect(Math.max(contrast(VAN_COLOURS.body, ground), contrast(VAN_COLOURS.ivory, ground))).toBeGreaterThanOrEqual(3)
  })
})

/** A road near Banff as Cesium positions, from [east, north] steps in metres. */
function roadFrom(steps) {
  const metresPerDegree = { lat: 111200, lon: 111200 * Math.cos((51.18 * Math.PI) / 180) }
  let [east, north] = [0, 0]
  return [[0, 0], ...steps].map(([de, dn]) => {
    east += de
    north += dn
    return Cartesian3.fromDegrees(-115.57 + east / metresPerDegree.lon, 51.18 + north / metresPerDegree.lat)
  })
}

/** The sharpest change of direction over `span` metres of a path, in degrees. */
function sharpestTurn(path, span = 5) {
  const heading = (d) => Cartesian3.normalize(Cartesian3.subtract(pointAt(path, d + 0.5), pointAt(path, d - 0.5), new Cartesian3()), new Cartesian3())
  let sharpest = 0
  for (let d = 1; d + span < path.length - 1; d += 1) {
    sharpest = Math.max(sharpest, (Math.acos(Math.min(1, Cartesian3.dot(heading(d), heading(d + span)))) * 180) / Math.PI)
  }
  return sharpest
}

/** How far a point is from the nearest piece of a polyline, in metres. */
function offRoad(point, road) {
  let nearest = Infinity
  for (let i = 1; i < road.length; i++) {
    const along = Cartesian3.subtract(road[i], road[i - 1], new Cartesian3())
    const share = Math.min(1, Math.max(0, Cartesian3.dot(Cartesian3.subtract(point, road[i - 1], new Cartesian3()), along) / Cartesian3.magnitudeSquared(along)))
    nearest = Math.min(nearest, Cartesian3.distance(point, Cartesian3.add(road[i - 1], Cartesian3.multiplyByScalar(along, share, along), along)))
  }
  return nearest
}

/** Checks a trip's speed, frame by frame: never backwards or past cruising, and never a lurch. */
function expectSmoothDrive(trip, cruise) {
  const step = 1 / 240
  let last = driveDistance(trip, 0)
  let lastSpeed = 0
  expect(last).toBe(0)
  const speeds = []
  for (let t = step; t <= trip.duration + 1e-9; t += step) {
    const now = driveDistance(trip, t)
    const speed = (now - last) / step
    expect(speed).toBeGreaterThanOrEqual(-1e-6)
    expect(speed).toBeLessThanOrEqual(cruise * 1.0001)
    // No lurch: speed changes by a sliver each frame, however long the trip.
    expect(Math.abs(speed - lastSpeed)).toBeLessThan(cruise * 0.02)
    speeds.push({ t, at: now, speed })
    last = now
    lastSpeed = speed
  }
  expect(driveDistance(trip, trip.duration)).toBeCloseTo(trip.length, 6)
  expect(driveDistance(trip, trip.duration + 3)).toBeCloseTo(trip.length, 6)
  return speeds
}

describe("Contact map van's drive", () => {
  // East 2 km, a right-angle bend north for 1.5 km, then east again.
  const road = roadFrom([
    [2000, 0],
    [0, 1500],
    [1000, 0],
  ])
  const path = drivePath(road)

  it('counts the driven bends even across slow frames, and starts each session at zero', () => {
    const trip = { ...path, duration: 6 }
    const drive = createDriveSession(trip)
    for (const seconds of [0.2, 3.5, 2.8]) drive.advance(seconds)
    expect(drive.metres).toBeCloseTo(path.length, 6)
    expect(drive.metres).toBeGreaterThan(Cartesian3.distance(road[0], road.at(-1)))
    expect(drive.position).toEqual(path.points.at(-1))
    expect(drive.advance(10)).toBe(0)
    expect(drive.elapsed).toBe(6)
    expect(createDriveSession(trip)).toMatchObject({ elapsed: 0, metres: 0, position: road[0] })
  })

  it('rolls the wheels by the travelled fraction of their displayed circumference', () => {
    const motion = createVehicleMotion()
    motion.update(0.1, 10 * WHEEL_RADIUS * Math.PI / 2, 10, 0.1)
    expect(motion.rear.x).toBeCloseTo(Math.SQRT1_2)
    expect(motion.front.angleTo(motion.rear)).toBeGreaterThan(0)
    const stopped = motion.rear.clone()
    motion.update(1, 0, 100, 0)
    expect(motion.rear.angleTo(stopped)).toBeCloseTo(0)
  })

  it('rounds every bend instead of turning on the spot', () => {
    expect(sharpestTurn(measured(road))).toBeGreaterThan(85)
    // A right angle swept over tens of metres, not turned in one step.
    expect(sharpestTurn(path)).toBeLessThan(10)
    expect(path.stops).toEqual([])
  })

  it('keeps to the road, from its start to its end', () => {
    expect(Cartesian3.distance(path.points[0], road[0])).toBeLessThan(0.01)
    expect(Cartesian3.distance(path.points[path.points.length - 1], road[road.length - 1])).toBeLessThan(0.01)
    for (const point of path.points) expect(offRoad(point, road)).toBeLessThanOrEqual(31)
    // Cutting the corners a little, as a vehicle does.
    expect(path.length).toBeLessThan(measured(road).length)
    expect(path.length).toBeGreaterThan(measured(road).length * 0.97)
  })

  it('maps distance on the curve back onto the road, never backwards', () => {
    let before = 0
    for (let d = 0; d <= path.length; d += path.length / 200) {
      const onRoad = roadDistanceAt(path, d)
      expect(onRoad).toBeGreaterThanOrEqual(before - 1e-6)
      before = onRoad
    }
    expect(roadDistanceAt(path, path.length)).toBeCloseTo(measured(road).length, 3)
  })

  it('starts from wherever the van stands', () => {
    const standing = Cartesian3.add(road[0], new Cartesian3(5, 5, 0), new Cartesian3())
    const from = drivePath(road, standing)
    expect(Cartesian3.distance(pointAt(from, 0), standing)).toBeLessThan(0.01)
    expect(Cartesian3.distance(pointAt(from, from.length + 50), road[road.length - 1])).toBeLessThan(0.01)
  })

  it('pulls away and stops gently, at a steady speed between', () => {
    const trip = { ...path, duration: 4 }
    const ramp = rampSeconds(trip.duration)
    const cruise = trip.length / (trip.duration - ramp)
    for (const { t, speed } of expectSmoothDrive(trip, cruise)) {
      if (t > ramp + 0.01 && t < trip.duration - ramp - 0.01) expect(speed).toBeCloseTo(cruise, 3)
    }
  })

  it('slows to a stop where the road doubles back, then pulls away', () => {
    // East 1.5 km to a place, then back the way it came and on north.
    const back = drivePath(roadFrom([[1500, 0], [-800, 0], [0, 1200]]))
    for (const point of back.points) expect(Number.isFinite(point.x + point.y + point.z)).toBe(true)
    expect(back.stops).toHaveLength(1)
    expect(back.stops[0]).toBeCloseTo(back.knotDistances[1], 6)
    const trip = { ...back, duration: 4 }
    const ramp = Math.min(rampSeconds(trip.duration), trip.duration / 4)
    const speeds = expectSmoothDrive(trip, trip.length / (trip.duration - 2 * ramp))
    // Barely moving as it passes the turn.
    const atTurn = speeds.reduce((best, each) => (Math.abs(each.at - back.stops[0]) < Math.abs(best.at - back.stops[0]) ? each : best))
    expect(atTurn.speed).toBeLessThan(Math.max(...speeds.map((each) => each.speed)) * 0.05)
  })
})

describe('Contact map van model', () => {
  const gltf = vanGltf()
  const buffer = Buffer.from(gltf.buffers[0].uri.split(',')[1], 'base64')

  it('embeds a buffer as long as it says', () => {
    expect(buffer.length).toBe(gltf.buffers[0].byteLength)
    for (const view of gltf.bufferViews) {
      expect(view.byteOffset % 4).toBe(0)
      expect(view.byteOffset + view.byteLength).toBeLessThanOrEqual(buffer.length)
    }
  })

  it('only points at vertices that exist', () => {
    for (const { attributes, indices } of gltf.meshes.flatMap((mesh) => mesh.primitives)) {
      const vertices = gltf.accessors[attributes.POSITION].count
      for (const name of ['NORMAL', 'COLOR_0']) expect(gltf.accessors[attributes[name]].count).toBe(vertices)
      const accessor = gltf.accessors[indices]
      const view = gltf.bufferViews[accessor.bufferView]
      const values = new Uint16Array(buffer.buffer, buffer.byteOffset + view.byteOffset, accessor.count)
      expect(Math.max(...values)).toBeLessThan(vertices)
      expect(accessor.count % 3).toBe(0)
    }
  })

  it('sits on the ground and faces forward along +Z', () => {
    const body = gltf.accessors[gltf.meshes[0].primitives[0].attributes.POSITION]
    const wheels = gltf.nodes.filter((node) => node.mesh !== 0)
    expect(wheels).toHaveLength(4)
    for (const wheel of wheels) {
      const tyre = gltf.accessors[gltf.meshes[wheel.mesh].primitives[0].attributes.POSITION]
      expect(tyre.min[1] + wheel.translation[1]).toBeCloseTo(0)
    }
    expect(body.min[1]).toBeGreaterThan(0)
    expect(body.max[2] - body.min[2]).toBeGreaterThan(body.max[0] - body.min[0])
  })
})

describe('Contact map Street View', () => {
  const banff = PLACES.find(({ id }) => id === 'banff')
  const photo = (id, lat, lon, extra = {}) => ({ id, computed_geometry: { type: 'Point', coordinates: [lon, lat] }, ...extra })

  it('measures short distances on the ground', () => {
    expect(metresApart({ lat: 51, lon: -115 }, { lat: 51.001, lon: -115 })).toBeCloseTo(110.6, 0)
    // A degree of longitude is shorter this far north.
    expect(metresApart({ lat: 51, lon: -115 }, { lat: 51, lon: -114.999 })).toBeCloseTo(70, 0)
  })

  it('opens on the nearest photo, preferring a 360° one a little farther away', () => {
    const here = { lat: 51.178, lon: -115.571 }
    expect(pickImage([photo('far', 51.18, -115.571), photo('near', 51.1781, -115.571)], here)).toBe('near')
    expect(pickImage([photo('flat', 51.1781, -115.571), photo('round', 51.1785, -115.571, { is_pano: true })], here)).toBe('round')
    expect(pickImage([photo('flat', 51.1781, -115.571), photo('round', 51.19, -115.571, { is_pano: true })], here)).toBe('flat')
    // Without a computed position, the photo's own GPS will do; with neither, it is skipped.
    expect(pickImage([{ id: 'gps', geometry: { coordinates: [-115.571, 51.1782] } }, { id: 'lost' }], here)).toBe('gps')
    expect(pickImage([], here)).toBeNull()
    expect(pickImage(undefined, here)).toBeNull()
  })

  it('credits each photo as CC BY-SA asks: who took it and a link to it', () => {
    expect(photoCredit({ id: '123', creatorUsername: 'Byter3', capturedAt: 1696300000000 })).toEqual({
      by: 'Byter3',
      page: 'https://www.mapillary.com/app/?pKey=123&focus=photo',
      takenAt: 1696300000000,
    })
    expect(photoCredit({ id: '9', creatorUsername: '' }).by).toBe('a Mapillary contributor')
    expect(photoCredit(null)).toBeNull()
  })

  it('keeps each search box small and round the spot', () => {
    const [west, south, east, north] = boxAround({ lat: 51.178, lon: -115.571 }, 0.028).split(',').map(Number)
    expect(west).toBeLessThan(-115.571)
    expect(east).toBeGreaterThan(-115.571)
    expect((east - west) * (north - south)).toBeLessThan(0.01)
  })

  it('opens where the map looks once it is close, else at the chosen place or Calgary', () => {
    expect(streetSpot({ lat: 51.18, lon: -115.57, range: 3000 }, null)).toEqual({ lat: 51.18, lon: -115.57, name: banff.name })
    expect(streetSpot({ lat: 55, lon: -100, range: 3000 }, null).name).toBeNull()
    expect(streetSpot({ lat: 52, lon: -112, range: 400000 }, banff)).toEqual({ lat: banff.lat, lon: banff.lon, name: banff.name })
    expect(streetSpot(undefined, undefined).name).toBe('Calgary')
    expect(placeNear({ lat: 51.05, lon: -114.07 })?.id).toBe('calgary')
  })
})
