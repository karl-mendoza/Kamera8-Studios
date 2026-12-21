import {
  ArcType,
  BoundingSphere,
  CallbackPositionProperty,
  CallbackProperty,
  Cartesian2,
  Cartesian3,
  Cartographic,
  CesiumWidget,
  Color,
  Credit,
  CreditDisplay,
  DirectionalLight,
  EasingFunction,
  Ellipsoid,
  GeometryInstance,
  GroundPolylineGeometry,
  GroundPolylinePrimitive,
  HeadingPitchRange,
  HeightReference,
  HorizontalOrigin,
  ImageryLayer,
  LabelStyle,
  Material,
  Math as CesiumMath,
  Matrix3,
  Matrix4,
  OpenStreetMapImageryProvider,
  PolylineGeometry,
  PolylineGlowMaterialProperty,
  PolylineMaterialAppearance,
  PostProcessStageLibrary,
  Primitive,
  Quaternion,
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
  ShadowMode,
  Transforms,
  TranslationRotationScale,
  VerticalOrigin,
  buildModuleUrl,
  defined,
} from 'cesium'
import 'cesium/Build/Cesium/Widgets/CesiumWidget/CesiumWidget.css'
import { createDriveSession, drivePath, measured, pointAt, roadDistanceAt } from './drivePath'
import { tripEstimate } from './tripEstimate'
import { OVERVIEW, PLACES } from './places'
import { roadBetween } from './roadPaths'
import { ROADS } from './roads'
import { DEFAULT_STYLE, styleOrDefault } from './styles'
import { EarthImageryProvider } from './globe'
import { createStarfield } from './starfield'
import { createSeasonalImageryProvider, normalizeSeason, resolveSeason } from './seasonalRendering'
import { VAN_DIAMETER, VAN_WHEELBASE, WHEELS, vanShadowUri, vanUri } from './van'
import { createVehicleMotion } from './vehicleMotion'
import {
  DEFAULT_RENDERING_SETTINGS,
  QUALITY_PRESETS,
  effectEnabled,
  normalizeRenderingSettings,
  qualityProfile,
} from './renderingSettings'

const MARKER = Color.fromCssColorString('#f4efe6')
const INK = Color.fromCssColorString('#1d1b18')
const ROUTE = Color.fromCssColorString('#e8891c')
const SPARK = Color.fromCssColorString('#fff4d6')
const FLIGHT = 2.4
// The opening: from the whole Earth among the stars down to the Rockies (seconds); the markers and routes
// start appearing LANDING_REVEAL seconds before the camera arrives.
const INTRO = 6.5
const LANDING_REVEAL = 1.8
const GLOBE_WAIT = 3
// Above SPACE (metres up) the Earth is the globe picture; below LAND, the chosen map style; between, a blend.
const SPACE = 6000000
const LAND = 2200000
const SEASON_PRELOAD_ALPHA = 0.001

const inward = new Cartesian3()
const turnAxis = new Cartesian3()

// Keep Earth's centre on the optical axis in space. Allow progressively more tilt
// closer to the surface, where the map needs to look across the landscape.
export function centerGlobe(camera) {
  const height = camera.positionCartographic.height
  if (height <= LAND) return
  Cartesian3.negate(camera.positionWC, inward)
  Cartesian3.normalize(inward, inward)
  const angle = Cartesian3.angleBetween(camera.directionWC, inward)
  const transition = clamp01((height - LAND) / (SPACE - LAND))
  const allowed = Math.PI / 2 * (1 - transition * transition * (3 - 2 * transition))
  if (angle <= allowed + 1e-8) return

  Cartesian3.cross(inward, camera.directionWC, turnAxis)
  if (Cartesian3.magnitudeSquared(turnAxis) < 1e-16) Cartesian3.clone(camera.rightWC, turnAxis)
  camera.worldToCameraCoordinatesVector(turnAxis, turnAxis)
  Cartesian3.normalize(turnAxis, turnAxis)
  camera.look(turnAxis, angle - allowed)
}
// The globe from space is open source through and through: Natural Earth II (public domain), which ships with
// CesiumJS, its seas recoloured a deeper blue (globe.js), under a starry sky drawn with three.js (starfield.js).
// Credited under "Data attribution".
const GLOBE_CREDIT =
  'Globe: <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener">Natural Earth</a> II (public domain), from CesiumJS, seas recoloured. ' +
  'Stars: drawn with <a href="https://threejs.org/" target="_blank" rel="noopener">three.js</a>, © 2010-2026 three.js authors, under the <a href="https://github.com/mrdoob/three.js/blob/dev/LICENSE" target="_blank" rel="noopener">MIT License</a>.'
// From space, nine small dots and a pin mark the Rockies, until the full markers come in near the ground.
const GLOBE_PIN_LABEL = 'Calgary & the Canadian Rockies'
const HOME = 'calgary'

// Timing of the opening, in seconds from when the descending camera nears the Rockies: a route draws out from Calgary to each
// place in turn (nearest first), then that place's marker pops in and its name rises into place.
const FIRST = 0.5
const STAGGER = 0.32
const DRAW = 1.1
const SETTLE = 0.9
// The overview sways a few degrees either side, once every SWAY seconds.
const SWAY = 38
const SWAY_DEGREES = 7

// The van: how big it is drawn (pixels, whatever the zoom), how long the camera takes to frame a trip before it
// sets off, and the camera's descent to the destination, which starts LANDING_LEAD seconds before it arrives.
const VAN_PIXELS = 80
const VAN_SCALE = 0.7
const FRAME = 1.3
const TRIP_PITCH = -43
const LANDING = 2.2
const LANDING_LEAD = 1.1
const FADE = 1.4
const BURST = 1.2
// The van pulls up this far short of a place along the road (metres), so it stands clear of the marker and name.
const PARK_GAP = 1400
/** Seconds to drive `metres` of road: long trips take longer, within limits. */
const DRIVE_SPEED = 0.52
const driveSeconds = (metres) => Math.min(13, Math.max(4.8, 3.2 + metres / 50000)) / DRIVE_SPEED
// How quickly the van's body swings round to a new heading (seconds): quick, but never a snap.
const STEER_EASE = 0.12
// The least room the map's buttons leave between the camera and the ground beneath it (metres).
const CLEARANCE = 250

// Map credits. The map is drawn with the free, open-source CesiumJS library and uses none of Cesium's paid ion
// services, so the library is credited by name in place of its default "Cesium ion" logo.
const CESIUMJS_CREDIT = '<a href="https://cesium.com/platform/cesiumjs/" target="_blank" rel="noopener">CesiumJS</a>'
// Its licence asks that copies of the library carry it: the build ships it at cesium/LICENSE.txt.
const cesiumLicenceCredit = () =>
  `CesiumJS © 2011-2026 CesiumJS Contributors, under the <a href="${buildModuleUrl('LICENSE.txt')}" target="_blank" rel="noopener">Apache License 2.0</a> (with the licences of the third-party code it includes).`
// OpenStreetMap's licence asks for its credit in plain sight, not behind Cesium's "Data attribution" link; the
// map and the van's roads both come from it.
const OSM_CREDIT = '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>'
// The trip's road, draped over the ground: a thin line ahead of the van, glowing like the routes behind it.
const TRIP_SHADER = `
uniform vec4 glowColor;
uniform vec4 lineColor;
uniform float progress;
uniform float fade;

czm_material czm_getMaterial(czm_materialInput materialInput)
{
    czm_material material = czm_getDefaultMaterial(materialInput);
    vec2 st = materialInput.st;
    float edge = abs(st.t - 0.5);
    vec4 colour;
    if (st.s <= progress) {
        float glow = 0.18 / max(edge, 0.001) - 0.36;
        colour = vec4(max(vec3(glow - 1.0) + glowColor.rgb, glowColor.rgb), clamp(glow, 0.0, 1.0) * glowColor.a);
    } else {
        colour = vec4(lineColor.rgb, (1.0 - smoothstep(0.1, 0.18, edge)) * lineColor.a);
    }
    colour = czm_gammaCorrect(colour);
    material.emission = colour.rgb;
    material.alpha = colour.a * fade;
    return material;
}
`

const clamp01 = (value) => Math.min(1, Math.max(0, value))
const easeOut = (value) => 1 - (1 - value) ** 3
const easeOutBack = (value) => 1 + 2.2 * (value - 1) ** 3 + 1.2 * (value - 1) ** 2
const rad = CesiumMath.toRadians

/** Where a place's name sits around its marker: above it, or beside it to keep close neighbours apart. */
function labelPlacement(side) {
  if (side === 'left') return { horizontalOrigin: HorizontalOrigin.RIGHT, verticalOrigin: VerticalOrigin.CENTER, offset: [-11, 0] }
  if (side === 'right') return { horizontalOrigin: HorizontalOrigin.LEFT, verticalOrigin: VerticalOrigin.CENTER, offset: [11, 0] }
  if (side === 'below') return { horizontalOrigin: HorizontalOrigin.CENTER, verticalOrigin: VerticalOrigin.TOP, offset: [0, 11] }
  return { horizontalOrigin: HorizontalOrigin.CENTER, verticalOrigin: VerticalOrigin.BOTTOM, offset: [0, -12] }
}

/** Points along an arc from `from` to `to`, rising off the ground and back, higher for longer journeys. */
function arcBetween(from, to) {
  const ground = Cartesian3.distance(Cartesian3.fromDegrees(from.lon, from.lat), Cartesian3.fromDegrees(to.lon, to.lat))
  const peak = Math.min(ground * 0.16, 55000)
  const points = []
  for (let i = 0; i <= 64; i++) {
    const t = i / 64
    points.push(Cartesian3.fromDegrees(from.lon + (to.lon - from.lon) * t, from.lat + (to.lat - from.lat) * t, peak * Math.sin(Math.PI * t)))
  }
  return points
}

/** The point `fraction` of the way along `points`. */
function along(points, fraction, result = new Cartesian3()) {
  const at = clamp01(fraction) * (points.length - 1)
  const i = Math.min(Math.floor(at), points.length - 2)
  return Cartesian3.lerp(points[i], points[i + 1], at - i, result)
}

/** The part of a path between two distances along it. */
function slice(path, from, to) {
  const part = [pointAt(path, from)]
  for (let i = 0; i < path.points.length; i++) if (path.cum[i] > from && path.cum[i] < to) part.push(path.points[i])
  part.push(pointAt(path, to))
  return part
}

/** Nearest distance along a route to a picked ground point, with a coarse scan before refining the segment. */
function nearestRouteDistance(path, target) {
  const count = path.points.length
  if (count < 2) return 0
  const stride = Math.max(1, Math.ceil(count / 1200))
  let nearest = 0
  let best = Infinity
  for (let i = 0; i < count; i += stride) {
    const distance = Cartesian3.distanceSquared(path.points[i], target)
    if (distance < best) {
      best = distance
      nearest = i
    }
  }
  let nearestAlong = path.cum[nearest]
  const first = Math.max(0, nearest - stride)
  const last = Math.min(count - 2, nearest + stride)
  const direction = new Cartesian3()
  const offset = new Cartesian3()
  const closest = new Cartesian3()
  for (let i = first; i <= last; i++) {
    Cartesian3.subtract(path.points[i + 1], path.points[i], direction)
    const lengthSquared = Cartesian3.magnitudeSquared(direction)
    if (!lengthSquared) continue
    Cartesian3.subtract(target, path.points[i], offset)
    const along = clamp01(Cartesian3.dot(offset, direction) / lengthSquared)
    Cartesian3.multiplyByScalar(direction, along, closest)
    Cartesian3.add(path.points[i], closest, closest)
    const distance = Cartesian3.distanceSquared(closest, target)
    if (distance < best) {
      best = distance
      nearestAlong = path.cum[i] + along * (path.cum[i + 1] - path.cum[i])
    }
  }
  return nearestAlong
}

/** `point` moved straight up or down to `metres` above the ellipsoid. */
function atHeight(point, metres) {
  const place = Cartographic.fromCartesian(point)
  place.height = metres
  return Cartographic.toCartesian(place)
}

/**
 * Builds the Contact page's map of the Canadian Rockies in `container`.
 *
 * The map is OpenStreetMap (see styles.js) on CesiumJS's smooth Earth, with no elevation data; from space,
 * the Earth is Natural Earth II under a three.js sky. Nothing needs an account or a key.
 *
 * The first time it is seen, the camera glides down from high above while routes draw out from Calgary and
 * each place's name rises into view; then the overview sways gently, markers pulse and a light travels each
 * route. Choosing a place brings its name forward and sends the studio's van there by road: the camera frames
 * the trip, the van drives it, and the camera comes down to the place as the van arrives. It animates only
 * while on screen, and not at all for visitors who prefer reduced motion: then the van and camera simply
 * appear at the place, and the map renders only when something changes.
 *
 * @param {HTMLElement} container
 * @param {{ style?: string, reduceMotion?: boolean, font?: string, onPick?: (id: string) => void }} options
 */
export function createRockiesMap(container, {
  style = DEFAULT_STYLE,
  reduceMotion = false,
  font = 'system-ui, sans-serif',
  renderingSettings = DEFAULT_RENDERING_SETTINGS,
  season = 'auto',
  onPick,
} = {}) {
  let activeRenderingSettings = normalizeRenderingSettings(renderingSettings)
  let seasonPreference = normalizeSeason(season)
  let activeSeason = resolveSeason(seasonPreference)
  let autoLevel = 0
  let fps = 0
  let lowFpsSeconds = 0
  let highFpsSeconds = 0
  let framesInWindow = 0
  let fpsWindowStart = performance.now()
  const renderingWatchers = new Set()
  const initialQuality = qualityProfile(activeRenderingSettings)
  CreditDisplay.cesiumCredit = new Credit(CESIUMJS_CREDIT, true)
  const widget = new CesiumWidget(container, {
    baseLayer: false,
    scene3DOnly: true,
    requestRenderMode: true,
    maximumRenderTimeChange: Infinity,
    shadows: false,
    msaaSamples: 4,
    // No sky box (and so no Sun or Moon pictures): the stars are three.js's, seen through a see-through canvas.
    skyBox: false,
    contextOptions: { webgl: { alpha: true } },
  })
  const { scene, camera } = widget
  widget.useBrowserRecommendedResolution = false
  const pixelRatio = window.devicePixelRatio || 1
  widget.resolutionScale = Math.min(1, initialQuality.resolutionBudget / pixelRatio)
  const stars = createStarfield(container, { twinkle: !reduceMotion, pixelRatio: Math.min(2, window.devicePixelRatio || 1) })
  // From space the Earth shows its own deep blue, with no pale haze laid over it and no glow round it.
  scene.globe.showGroundAtmosphere = false
  // A clear blue rim of sky round the Earth.
  if (scene.skyAtmosphere) {
    scene.skyAtmosphere.saturationShift = 0.25
    scene.skyAtmosphere.brightnessShift = 0.06
  }
  scene.globe.enableLighting = false
  // While a map tile loads, the ground shows a quiet stone colour rather than Cesium's blue.
  scene.globe.baseColor = Color.fromCssColorString('#cfc9b6')
  // Markers, routes and the van are an overlay: drawn over the ground, never hidden by it.
  scene.globe.depthTestAgainstTerrain = false
  scene.backgroundColor = Color.TRANSPARENT
  widget.creditDisplay.addStaticCredit(new Credit(OSM_CREDIT, true))

  const renderingSupport = {
    miniatureFocus: false,
    dynamicShadows: Boolean(scene.shadowMap && 'enabled' in scene.shadowMap),
    ambientOcclusion: false,
  }
  const ambientOcclusionStage = scene.postProcessStages.ambientOcclusion
  let miniatureFocusStage = null
  try {
    renderingSupport.miniatureFocus = PostProcessStageLibrary.isDepthOfFieldSupported(scene)
    if (renderingSupport.miniatureFocus) {
      miniatureFocusStage = scene.postProcessStages.add(PostProcessStageLibrary.createDepthOfFieldStage())
      miniatureFocusStage.enabled = false
    }
  } catch {
    renderingSupport.miniatureFocus = false
    miniatureFocusStage = null
  }
  try {
    renderingSupport.ambientOcclusion = Boolean(
      ambientOcclusionStage && PostProcessStageLibrary.isAmbientOcclusionSupported(scene),
    )
  } catch {
    renderingSupport.ambientOcclusion = false
  }

  const rendererName = () => {
    try {
      const gl = scene.context?._gl
      if (!gl) return 'Graphics renderer unavailable'
      const debug = gl.getExtension('WEBGL_debug_renderer_info')
      const renderer = gl.getParameter(debug?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER)
      const vendor = gl.getParameter(debug?.UNMASKED_VENDOR_WEBGL ?? gl.VENDOR)
      return renderer && vendor && renderer !== vendor ? `${vendor} · ${renderer}` : renderer || vendor || 'Graphics renderer unavailable'
    } catch {
      return 'Graphics renderer unavailable'
    }
  }
  const renderingInfo = () => {
    const quality = qualityProfile(activeRenderingSettings, autoLevel)
    const effects = Object.fromEntries(Object.keys(renderingSupport).map((id) => [
      id,
      renderingSupport[id] && effectEnabled(activeRenderingSettings, quality, id),
    ]))
    return {
      renderer: rendererName(),
      backend: scene.context?.webgl2 ? 'WebGL 2' : 'WebGL 1',
      quality: QUALITY_PRESETS[activeRenderingSettings.preset].label,
      season: seasonPreference,
      resolvedSeason: activeSeason,
      autoLevel,
      fps,
      active: visible && !reduceMotion,
      resolution: {
        cssWidth: scene.canvas.clientWidth,
        cssHeight: scene.canvas.clientHeight,
        width: scene.drawingBufferWidth,
        height: scene.drawingBufferHeight,
      },
      supported: { ...renderingSupport },
      effects,
    }
  }
  const publishRenderingInfo = () => {
    if (!renderingWatchers.size) return
    const info = renderingInfo()
    for (const watcher of renderingWatchers) watcher(info)
  }
  const applyRenderingSettings = () => {
    const quality = qualityProfile(activeRenderingSettings, autoLevel)
    const effects = Object.fromEntries(Object.keys(renderingSupport).map((id) => [
      id,
      renderingSupport[id] && effectEnabled(activeRenderingSettings, quality, id),
    ]))
    widget.resolutionScale = Math.min(1, quality.resolutionBudget / pixelRatio)
    widget.targetFrameRate = quality.targetFrameRate
    stars.setPixelRatio(Math.min(2, pixelRatio, quality.resolutionBudget))
    stars.setTwinkle(!reduceMotion && quality.starTwinkle)
    scene.globe.maximumScreenSpaceError = quality.screenSpaceError
    scene.globe.tileCacheSize = quality.tileCacheSize
    scene.globe.loadingDescendantLimit = quality.loadingDescendantLimit
    scene.postProcessStages.fxaa.enabled = quality.fxaa
    if (ambientOcclusionStage) ambientOcclusionStage.enabled = effects.ambientOcclusion
    if (renderingSupport.dynamicShadows) {
      scene.shadowMap.enabled = effects.dynamicShadows
      scene.shadowMap.softShadows = effects.dynamicShadows && quality.softShadows
      scene.shadowMap.size = quality.shadowSize
    }
    scene.globe.enableLighting = effects.dynamicShadows
    if (miniatureFocusStage) {
      miniatureFocusStage.enabled = effects.miniatureFocus
      miniatureFocusStage.uniforms.focalDistance = Math.max(5, camera.positionCartographic.height)
    }
    if (vanParts[1]?.model) vanParts[1].model.shadows = effects.dynamicShadows ? ShadowMode.ENABLED : ShadowMode.DISABLED
    scene.requestRender()
    publishRenderingInfo()
  }
  const resetAutoQuality = () => {
    autoLevel = 0
    lowFpsSeconds = 0
    highFpsSeconds = 0
  }

  const controls = scene.screenSpaceCameraController
  controls.minimumZoomDistance = 600
  controls.enableInputs = false

  // ── Map styles ─────────────────────────────────────────────────────────────────────────────────────────
  // Each season's imagery uses Cesium's existing OSM provider with only mapped green areas recoloured.
  const layers = new Map()
  // OpenStreetMap is the one style for now (styles.js lists them).
  const styleProvider = () => new OpenStreetMapImageryProvider({ url: 'https://tile.openstreetmap.org/', maximumLevel: 18 })
  let shownStyle = null
  let activeSeasonLayer = null
  let seasonTransition = null
  const seasonLayerKey = (styleId, seasonId) => `${styleId}:${seasonId}`
  const seasonLayerFor = (styleId, seasonId) => {
    const key = seasonLayerKey(styleId, seasonId)
    if (layers.has(key)) return layers.get(key)
    const provider = createSeasonalImageryProvider(styleProvider(styleId), seasonId)
    const layer = new ImageryLayer(provider, { show: false })
    scene.imageryLayers.add(layer)
    const entry = { key, provider, layer, season: seasonId, seasonAlpha: 0 }
    layers.set(key, entry)
    return entry
  }
  const cancelSeasonTransition = () => {
    if (seasonTransition?.timer !== null && seasonTransition?.timer !== undefined) clearTimeout(seasonTransition.timer)
    seasonTransition = null
  }
  const advanceSeasonTransition = () => {
    const transition = seasonTransition
    if (!transition) return
    if (transition.startedAt === null) {
      const loaded = transition.target.provider.requestedTiles && transition.target.provider.pendingTileRequests === 0
      if (!loaded && !transition.forceStart) return
      transition.startedAt = performance.now()
    }

    const progress = clamp01((performance.now() - transition.startedAt) / 650)
    transition.target.seasonAlpha = transition.startAlpha + (1 - transition.startAlpha) * progress
    for (const { entry, alpha } of transition.from) entry.seasonAlpha = alpha * (1 - progress)

    if (progress >= 1) {
      for (const entry of [...layers.values()]) {
        if (entry === transition.target) continue
        entry.layer.show = false
        entry.layer.alpha = 1
        scene.imageryLayers.remove(entry.layer, true)
        layers.delete(entry.key)
      }
      transition.target.seasonAlpha = 1
      transition.target.layer.show = true
      activeSeasonLayer = transition.target
      cancelSeasonTransition()
    }
    scene.requestRender()
  }
  const setStyle = (id) => {
    const next = styleOrDefault(id)
    if (next === shownStyle) return
    shownStyle = next
    cancelSeasonTransition()
    for (const entry of layers.values()) {
      entry.layer.show = false
      entry.layer.alpha = 1
      entry.seasonAlpha = 0
    }
    activeSeasonLayer = seasonLayerFor(next, activeSeason)
    activeSeasonLayer.seasonAlpha = 1
    activeSeasonLayer.layer.alpha = 1
    activeSeasonLayer.layer.show = true
    scene.requestRender()
  }
  const setSeason = (next) => {
    const preference = normalizeSeason(next)
    const resolved = resolveSeason(preference)
    seasonPreference = preference
    if (resolved === activeSeason) {
      scene.requestRender()
      publishRenderingInfo()
      return
    }
    activeSeason = resolved
    const target = seasonLayerFor(shownStyle, resolved)
    const targetWasVisible = target.layer.show
    const startAlpha = targetWasVisible ? Math.max(SEASON_PRELOAD_ALPHA, target.seasonAlpha) : SEASON_PRELOAD_ALPHA
    const from = [...layers.values()]
      .filter((entry) => entry !== target && entry.layer.show)
      .map((entry) => ({ entry, alpha: entry.seasonAlpha }))
    target.layer.show = true
    if (!targetWasVisible) target.seasonAlpha = SEASON_PRELOAD_ALPHA
    cancelSeasonTransition()
    const transition = { target, startAlpha, from, startedAt: null, forceStart: false, timer: null }
    transition.timer = setTimeout(() => {
      if (seasonTransition !== transition) return
      transition.timer = null
      if (transition.target.provider.pendingTileRequests > 0) return
      transition.forceStart = true
      scene.requestRender()
    }, 1800)
    seasonTransition = transition
    scene.requestRender()
    publishRenderingInfo()
  }
  setStyle(style)

  // ── The globe ──────────────────────────────────────────────────────────────────────────────────────────
  // Seen from space, the Earth wears Natural Earth II with deep blue seas; the chosen style fades in over it as
  // the camera comes down.
  const earth = new ImageryLayer(new EarthImageryProvider())
  scene.imageryLayers.add(earth, 0)
  widget.creditDisplay.addStaticCredit(new Credit(GLOBE_CREDIT, false))
  widget.creditDisplay.addStaticCredit(new Credit(cesiumLicenceCredit(), false))
  let previousLayerShare = -1
  const blendLayers = () => {
    const share = clamp01((SPACE - camera.positionCartographic.height) / (SPACE - LAND))
    let changed = Math.abs(share - previousLayerShare) > 0.0001
    previousLayerShare = share
    for (const entry of layers.values()) {
      if (entry === activeSeasonLayer || entry.layer.show) {
        const alpha = share * entry.seasonAlpha
        if (Math.abs(entry.layer.alpha - alpha) > 0.001) {
          entry.layer.alpha = alpha
          changed = true
        }
        const show = share > 0
        if (entry.layer.show !== show) {
          entry.layer.show = show
          changed = true
        }
      }
    }
    const showEarth = share < 1
    if (earth.show !== showEarth) {
      earth.show = showEarth
      changed = true
    }
    if (changed) scene.requestRender()
  }

  // ── Animation state ────────────────────────────────────────────────────────────────────────────────────
  // `time` runs only while the map is on screen, so nothing is missed while the visitor reads elsewhere.
  let time = 0
  let introAt = reduceMotion ? -Infinity : Infinity
  let introFlightEnds = -Infinity
  let visible = false
  let steering = false
  let swaying = false
  let swayTime = 0
  let selected = null
  let last = performance.now()
  // The van: the trip it is on (or null), the last trip's road while it fades, the place it last went to and
  // where it stands there (on that road, or at the place itself), and when it first appeared (null until a
  // place is first chosen).
  let trip = null
  let lastDrive = { elapsed: 0, metres: 0 }
  let estimate = null
  let fading = null
  let parkedAt = HOME
  let parkedOn = null
  let parkedPoint = null
  let vanSince = null
  let tripFade = 0
  const burstAt = new Map()
  const facing = new Cartesian3()

  const byId = (id) => PLACES.find((place) => place.id === id)
  const home = byId(HOME)
  const spot = (place) => Cartesian3.fromDegrees(place.lon, place.lat)
  // Warm, high side light over the Rockies keeps the paint and rims legible at any local time.
  const sunlight = Matrix4.multiplyByPointAsVector(Transforms.eastNorthUpToFixedFrame(spot(home)), new Cartesian3(0.6, -0.4, -0.9), new Cartesian3())
  scene.light = new DirectionalLight({ direction: Cartesian3.normalize(sunlight, sunlight), color: Color.fromCssColorString('#fff7eb'), intensity: 2 })
  const fromHome = (place) => Cartesian3.distance(spot(home), spot(place))
  const order = [...PLACES].sort((a, b) => fromHome(a) - fromHome(b))
  const timing = new Map(
    order.map((place, i) => {
      const drawn = place === home ? FIRST : FIRST + STAGGER * i
      return [place.id, { drawFrom: drawn - DRAW * 0.6, appear: drawn + (place === home ? 0 : DRAW * 0.4) }]
    }),
  )
  // How far each place has come into view (0 → 1), and how much it is in focus (-1 dimmed, 0 normal, 1 chosen).
  const reveal = (id) => (reduceMotion ? 1 : clamp01((time - introAt - timing.get(id).appear) / SETTLE))
  const drawn = (id) => (reduceMotion ? 1 : clamp01((time - introAt - timing.get(id).drawFrom) / DRAW))
  const focus = new Map(PLACES.map((place) => [place.id, 0]))
  const focusTarget = (id) => (selected === null ? 0 : id === selected ? 1 : -1)
  const dimmed = (id) => Math.max(0, -focus.get(id))
  const chosen = (id) => Math.max(0, focus.get(id))
  /** How much the globe's markers show (0 → 1): fully from space, fading as the full markers come in. */
  const fromAfar = () => 1 - reveal(HOME)
  const burst = (id) => clamp01((time - (burstAt.get(id) ?? -Infinity)) / BURST)

  // The routes from Calgary, which start and end on the ground.
  const routes = new Map(PLACES.filter((place) => place !== home).map((place) => [place.id, arcBetween(home, place)]))

  PLACES.forEach((place, index) => {
    const { offset, ...placement } = labelPlacement(place.side)
    const position = spot(place)

    // A soft ring that swells and fades from each marker, out of step with its neighbours.
    widget.entities.add({
      id: `${place.id}:ring`,
      position,
      point: {
        pixelSize: new CallbackProperty(() => 12 + 26 * ((time / 2.6 + index * 0.17) % 1), false),
        color: new CallbackProperty(() => {
          const wave = (time / 2.6 + index * 0.17) % 1
          return (chosen(place.id) > 0.5 ? ROUTE : MARKER).withAlpha((1 - wave) * 0.22 * reveal(place.id) * (1 - 0.7 * dimmed(place.id)))
        }, false),
        outlineColor: new CallbackProperty(() => {
          const wave = (time / 2.6 + index * 0.17) % 1
          return (chosen(place.id) > 0.5 ? ROUTE : MARKER).withAlpha((1 - wave) * 0.75 * reveal(place.id) * (1 - 0.7 * dimmed(place.id)))
        }, false),
        outlineWidth: 1.5,
        show: new CallbackProperty(() => !reduceMotion && visible, false),
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
      },
    })

    // When the van arrives, a wider ring bursts once from the place.
    widget.entities.add({
      id: `${place.id}:burst`,
      position,
      point: {
        pixelSize: new CallbackProperty(() => 14 + 70 * easeOut(burst(place.id)), false),
        color: Color.TRANSPARENT,
        outlineColor: new CallbackProperty(() => ROUTE.withAlpha(0.9 * (1 - burst(place.id))), false),
        outlineWidth: 3,
        show: new CallbackProperty(() => burstAt.has(place.id) && burst(place.id) < 1, false),
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
      },
    })

    widget.entities.add({
      id: place.id,
      name: place.name,
      position,
      point: {
        // Pops in with a little overshoot, and grows when chosen.
        pixelSize: new CallbackProperty(() => (11 + 4 * chosen(place.id)) * easeOutBack(reveal(place.id)), false),
        color: new CallbackProperty(() => Color.lerp(MARKER, ROUTE, chosen(place.id), new Color()).withAlpha(clamp01(reveal(place.id) * 3) * (1 - 0.45 * dimmed(place.id))), false),
        outlineColor: INK,
        outlineWidth: 2,
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
      },
      label: {
        text: place.label,
        font: `600 14px ${font}`,
        style: LabelStyle.FILL_AND_OUTLINE,
        outlineWidth: 4,
        ...placement,
        // Rises 12px into place as it fades in; the chosen name grows, the others step back.
        pixelOffset: new CallbackProperty(() => new Cartesian2(offset[0] * (1 + 0.2 * chosen(place.id)), offset[1] * (1 + 0.2 * chosen(place.id)) + 12 * (1 - easeOut(reveal(place.id)))), false),
        scale: new CallbackProperty(() => (0.82 + 0.18 * easeOut(reveal(place.id))) * (1 + 0.24 * chosen(place.id)) * (1 - 0.08 * dimmed(place.id)), false),
        fillColor: new CallbackProperty(() => Color.lerp(MARKER, SPARK, chosen(place.id), new Color()).withAlpha(easeOut(reveal(place.id)) * (1 - 0.55 * dimmed(place.id))), false),
        outlineColor: new CallbackProperty(() => INK.withAlpha(easeOut(reveal(place.id)) * (1 - 0.55 * dimmed(place.id))), false),
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
      },
    })

    // Seen from space: a small dot for each place, all together marking the Rockies.
    widget.entities.add({
      id: `${place.id}:globe`,
      position,
      point: {
        pixelSize: 6,
        color: new CallbackProperty(() => MARKER.withAlpha(fromAfar()), false),
        outlineColor: new CallbackProperty(() => INK.withAlpha(fromAfar()), false),
        outlineWidth: 1.5,
        show: new CallbackProperty(() => fromAfar() > 0, false),
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
      },
    })

    if (place === home) {
      // And a pin at the studio, with a ring that swells from it and the region's name.
      widget.entities.add({
        id: 'globe-pin',
        position,
        point: {
          pixelSize: new CallbackProperty(() => 14 + 34 * ((time / 2.2) % 1), false),
          color: new CallbackProperty(() => ROUTE.withAlpha((1 - ((time / 2.2) % 1)) * 0.3 * fromAfar()), false),
          outlineColor: new CallbackProperty(() => ROUTE.withAlpha((1 - ((time / 2.2) % 1)) * 0.9 * fromAfar()), false),
          outlineWidth: 2,
          show: new CallbackProperty(() => fromAfar() > 0, false),
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
        label: {
          text: GLOBE_PIN_LABEL,
          font: `600 15px ${font}`,
          style: LabelStyle.FILL_AND_OUTLINE,
          outlineWidth: 4,
          horizontalOrigin: HorizontalOrigin.LEFT,
          verticalOrigin: VerticalOrigin.CENTER,
          pixelOffset: new Cartesian2(22, 0),
          fillColor: new CallbackProperty(() => MARKER.withAlpha(fromAfar()), false),
          outlineColor: new CallbackProperty(() => INK.withAlpha(fromAfar()), false),
          show: new CallbackProperty(() => fromAfar() > 0, false),
          disableDepthTestDistance: Number.POSITIVE_INFINITY,
        },
      })
      return
    }
    // A route from the studio, drawn out during the opening; then a light travels along it. Both step back
    // while the van is on the road.
    widget.entities.add({
      id: `${place.id}:route`,
      polyline: {
        positions: new CallbackProperty(() => {
          const route = routes.get(place.id)
          const share = easeOut(drawn(place.id))
          const count = Math.max(2, Math.ceil(share * (route.length - 1)) + 1)
          const points = route.slice(0, count)
          points[points.length - 1] = along(route, share)
          return points
        }, false),
        arcType: ArcType.NONE,
        width: new CallbackProperty(() => 8 + 4 * chosen(place.id), false),
        material: new PolylineGlowMaterialProperty({
          glowPower: 0.16,
          taperPower: 1,
          color: new CallbackProperty(() => ROUTE.withAlpha(0.95 * (1 - 0.7 * dimmed(place.id)) * (1 - 0.65 * tripFade)), false),
        }),
        show: new CallbackProperty(() => drawn(place.id) > 0, false),
      },
    })
    widget.entities.add({
      id: `${place.id}:spark`,
      position: new CallbackProperty((_, result) => along(routes.get(place.id), (time / 3.4 + index * 0.21) % 1, result), false),
      point: {
        pixelSize: 7,
        color: new CallbackProperty(() => SPARK.withAlpha((1 - 0.8 * dimmed(place.id)) * (1 - tripFade)), false),
        outlineColor: new CallbackProperty(() => ROUTE.withAlpha(0.6 * (1 - 0.8 * dimmed(place.id)) * (1 - tripFade)), false),
        outlineWidth: 3,
        show: new CallbackProperty(() => !reduceMotion && visible && drawn(place.id) >= 1 && tripFade < 0.98, false),
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
      },
    })
  })

  // ── Roads and the van ──────────────────────────────────────────────────────────────────────────────────
  // Roads are traced on the ellipsoid: the van and the trip's line follow the ground over them.
  const roads = new Map()
  /** The road from one place to another, in the direction of travel. */
  const road = (from, to) => {
    const key = `${from}>${to}`
    if (!roads.has(key)) {
      const a = byId(from)
      const b = byId(to)
      // A place added without running `npm run map:roads` still gets a road: a straight one.
      const latLon = roadBetween(ROADS, from, to) ?? Array.from({ length: 33 }, (_, i) => [a.lat + ((b.lat - a.lat) * i) / 32, a.lon + ((b.lon - a.lon) * i) / 32])
      roads.set(key, { from, to, ...measured(latLon.map(([lat, lon]) => Cartesian3.fromDegrees(lon, lat))) })
    }
    return roads.get(key)
  }

  // A trip is one or more legs, each part of a road between two places, and the smooth path along them that
  // the van drives at a steady speed.
  /** Where the van is: at a place, or somewhere along a road between two. */
  const whereIsVan = () => {
    if (!trip) return parkedOn ? { road: parkedOn.road, x: parkedOn.x } : { place: parkedAt }
    const distance = roadDistanceAt(trip, trip.drive.progress)
    let leg = trip.legs[0]
    for (const each of trip.legs) if (each.start <= distance) leg = each
    return { road: leg.road, x: leg.from + (distance - leg.start) }
  }
  /** The shortest way from where the van is to a place. Mid-trip it may go on, or turn back. */
  const planTrip = (target) => {
    if (!trip && parkedAt === target) return null
    const at = whereIsVan()
    let choices
    if (at.place) {
      if (at.place === target) return null
      const way = road(at.place, target)
      choices = [[{ road: way, from: 0, to: way.length }]]
    } else {
      const { road: way, x } = at
      const back = road(way.to, way.from)
      const ahead = [{ road: way, from: x, to: way.length }]
      if (way.to !== target) ahead.push({ road: road(way.to, target), from: 0, to: road(way.to, target).length })
      const behind = [{ road: back, from: back.length - x, to: back.length }]
      if (way.from !== target) behind.push({ road: road(way.from, target), from: 0, to: road(way.from, target).length })
      choices = [ahead, behind]
    }
    const total = (legs) => legs.reduce((sum, leg) => sum + leg.to - leg.from, 0)
    const legs = choices.reduce((best, each) => (total(each) < total(best) ? each : best))
    const origin = trip ? (trip.drive.metres > 0 ? null : trip.origin) : parkedAt
    const routeEstimate = tripEstimate(origin, target, legs)
    // Pull up short of the place on a long enough last leg.
    const end = legs[legs.length - 1]
    if (end.to - end.from > PARK_GAP * 3) end.to -= PARK_GAP
    const points = []
    let start = 0
    for (const leg of legs) {
      leg.start = start
      const part = slice(leg.road, leg.from, leg.to)
      points.push(...(points.length ? part.slice(1) : part))
      start += leg.to - leg.from
    }
    // Round the road's corners into bends, starting exactly where the van stands.
    const path = drivePath(points, vanPoint(new Cartesian3()))
    if (!path.length) return null
    // A turn round on the way (see drivePath) takes a little longer, as it would on the road.
    path.duration = driveSeconds(path.length) + 0.4 * path.stops.length
    return { target, origin, routeEstimate, legs, ...path, drive: createDriveSession(path), startedAt: undefined, landing: false }
  }

  const scratch = { ahead: new Cartesian3(), behind: new Cartesian3(), turn: new Matrix3(), sphere: new BoundingSphere(), wanted: new Cartesian3() }
  function vanPoint(result) {
    if (trip) return Cartesian3.clone(trip.drive.position, result)
    return parkedOn ? pointAt(parkedOn.road, parkedOn.x, result) : Cartesian3.clone(parkedPoint, result)
  }
  /** Scale the SUV for the current zoom and viewport, including its initial appearance. */
  const vanScale = () => {
    if (vanSince === null) return 0
    scratch.sphere.center = vanPoint(scratch.sphere.center)
    scratch.sphere.radius = VAN_DIAMETER / 2
    const metresPerPixel = camera.getPixelSize(scratch.sphere, Math.max(1, scene.canvas.clientWidth), Math.max(1, scene.canvas.clientHeight))
    const pop = reduceMotion ? 1 : easeOutBack(clamp01((time - vanSince) / 0.55))
    // Never quite nothing: a model scaled to zero has no shape for Cesium to work with.
    const pixels = Math.min(VAN_PIXELS, scene.canvas.clientWidth * 0.16)
    return Math.max(0.001, Math.max(1, (pixels * metresPerPixel) / VAN_DIAMETER) * pop * VAN_SCALE)
  }
  /**
   * Turn the van like a vehicle: its body lies along the line between its rear and front wheels on the road,
   * so it follows the bends and never slides sideways. The wheels are as far apart as the van looks on screen,
   * so twists in the road smaller than the van don't jiggle it, and each turn is eased over a few frames.
   */
  const motion = createVehicleMotion()
  const up = new Cartesian3()
  const incoming = new Cartesian3()
  const outgoing = new Cartesian3()
  const cross = new Cartesian3()
  const orientation = new Quaternion()
  const wantedOrientation = new Quaternion()
  const steer = (dt, metres) => {
    if (!trip) {
      motion.update(dt, 0, 1, 0)
      return
    }
    const distance = trip.drive.progress
    const scale = Math.max(VAN_SCALE, vanScale())
    const wheelbase = VAN_WHEELBASE * scale
    const rear = pointAt(trip, distance - wheelbase / 2, scratch.behind)
    const front = pointAt(trip, distance + wheelbase / 2, scratch.ahead)
    const wanted = Cartesian3.subtract(front, rear, scratch.wanted)
    const centre = trip.drive.position
    if (Cartesian3.magnitudeSquared(wanted) > 0.0001) {
      Cartesian3.normalize(wanted, wanted)
      Transforms.rotationMatrixFromPositionVelocity(centre, wanted, Ellipsoid.WGS84, scratch.turn)
      Quaternion.fromRotationMatrix(scratch.turn, wantedOrientation)
      Quaternion.slerp(orientation, wantedOrientation, 1 - Math.exp(-dt / STEER_EASE), orientation)
    }
    Cartesian3.subtract(centre, rear, incoming)
    Cartesian3.subtract(front, centre, outgoing)
    Cartesian3.normalize(centre, up)
    const bend = Math.atan2(Cartesian3.dot(Cartesian3.cross(incoming, outgoing, cross), up), Cartesian3.dot(incoming, outgoing))
    motion.update(dt, metres, scale, bend)
  }
  // The van starts out at the studio, facing east.
  Cartesian3.normalize(Cartesian3.cross(Cartesian3.UNIT_Z, spot(home), facing), facing)
  Transforms.rotationMatrixFromPositionVelocity(spot(home), facing, Ellipsoid.WGS84, scratch.turn)
  Quaternion.fromRotationMatrix(scratch.turn, orientation)

  const vanPosition = new CallbackPositionProperty((_, result) => vanPoint(result ?? new Cartesian3()), false)
  const vanOrientation = new CallbackProperty((_, result) => Quaternion.clone(orientation, result), false)
  const nodePose = (rotation, sprung = false) => new CallbackProperty((_, result = new TranslationRotationScale()) => {
    Quaternion.clone(rotation, result.rotation)
    result.translation.y = sprung ? motion.lift : 0
    return result
  }, false)
  const nodeTransformations = { chassis: nodePose(motion.chassis, true) }
  for (const wheel of WHEELS) nodeTransformations[wheel.name] = nodePose(wheel.front ? motion.front : motion.rear)
  const vanSize = new CallbackProperty(() => vanScale(), false)
  // The van and its shadow: the same place, heading and size, so they move as one. The van alone has a thin
  // ivory outline, which keeps it clear of dark ground as its dark paint keeps it clear of light ground.
  const vanParts = [
    widget.entities.add({
      id: 'van:shadow',
      show: false,
      position: vanPosition,
      orientation: vanOrientation,
      model: { uri: vanShadowUri(), heightReference: HeightReference.CLAMP_TO_GROUND, scale: vanSize, environmentMapOptions: { enabled: false } },
    }),
    widget.entities.add({
      id: 'van',
      show: false,
      position: vanPosition,
      orientation: vanOrientation,
      model: {
        uri: vanUri(),
        nodeTransformations,
        environmentMapOptions: { mipmapLevels: 5, maximumPositionEpsilon: 100000 },
        // Sits on the road over hill and valley.
        heightReference: HeightReference.CLAMP_TO_GROUND,
        scale: vanSize,
        silhouetteColor: MARKER,
        silhouetteSize: 0.65,
      },
    }),
  ]
  applyRenderingSettings()
  const appear = () => {
    if (vanSince !== null) return
    vanSince = time
    for (const part of vanParts) part.show = true
  }

  // The trip's road, draped over the ground: one line per trip, whose shader shows how far the van has got.
  // It fades once the van arrives.
  const tripMaterial = new Material({
    fabric: { uniforms: { glowColor: ROUTE, lineColor: INK.withAlpha(0.8), progress: 0, fade: 0 }, source: TRIP_SHADER },
    translucent: true,
  })
  const draped = GroundPolylinePrimitive.isSupported(scene)
  const lineLayer = draped ? scene.groundPrimitives : scene.primitives
  let tripLine = null
  let linedPath = null
  const showTripLine = (path) => {
    if (path === linedPath) return
    if (tripLine) lineLayer.remove(tripLine)
    tripLine = null
    linedPath = path
    if (!path) return
    const appearance = new PolylineMaterialAppearance({ material: tripMaterial })
    const geometry = draped
      ? new GroundPolylineGeometry({ positions: path.points, width: 10 })
      : // Where the graphics chip cannot drape lines, it floats over the map like the routes.
        new PolylineGeometry({ positions: path.points, width: 10, arcType: ArcType.NONE, vertexFormat: PolylineMaterialAppearance.VERTEX_FORMAT })
    const geometryInstances = new GeometryInstance({ geometry })
    tripLine = lineLayer.add(draped ? new GroundPolylinePrimitive({ geometryInstances, appearance }) : new Primitive({ geometryInstances, appearance }))
  }
  const lineAlpha = () => (trip ? 1 : fading ? 1 - clamp01((time - fading.since) / FADE) : 0)

  // ── Camera ─────────────────────────────────────────────────────────────────────────────────────────────
  const overviewPoints = PLACES.map(spot)
  const everywhere = BoundingSphere.fromPoints(overviewPoints)
  // Fit and aim at the surface centre of the places. The raw sphere centre sits below the ellipsoid,
  // which makes the region drift down as the camera leaves its Earth-centred space view.
  everywhere.center = atHeight(everywhere.center, 0)
  everywhere.radius = Math.max(...overviewPoints.map((point) => Cartesian3.distance(point, everywhere.center)))
  const duration = (seconds) => (reduceMotion ? 0 : seconds)
  // Stand far enough back that a sphere fits the narrower side of the frame, whatever the map's shape.
  const fitRange = (radius, margin) => {
    const { width, height } = scene.canvas
    const aspect = Math.max(width, 1) / Math.max(height, 1)
    const half = camera.frustum.fov / 2
    const narrow = aspect >= 1 ? Math.atan(Math.tan(half) / aspect) : Math.atan(Math.tan(half) * aspect)
    return (radius * margin) / Math.sin(narrow)
  }
  // The zoom controls measure from the surface; fitRange measures from the centre.
  const globeAltitude = () => {
    const radius = Ellipsoid.WGS84.maximumRadius
    return fitRange(radius, 1.25) - radius
  }
  controls.maximumZoomDistance = globeAltitude()
  const overviewOffset = (headingOffset = 0) => new HeadingPitchRange(rad(OVERVIEW.heading + headingOffset), rad(OVERVIEW.pitch), fitRange(everywhere.radius, 1.2))
  const overview = (seconds, options = {}) => {
    swaying = false
    camera.flyToBoundingSphere(everywhere, {
      offset: overviewOffset(),
      duration: duration(seconds),
      complete: () => {
        swayTime = 0
        swaying = !steering && selected === null
      },
      ...options,
    })
  }
  const flyToPlace = (place, seconds) => {
    const { heading, pitch, range } = place.view
    camera.flyToBoundingSphere(new BoundingSphere(spot(place), 1500), {
      offset: new HeadingPitchRange(rad(heading), rad(pitch), range),
      duration: duration(seconds),
      easingFunction: EasingFunction.QUADRATIC_IN_OUT,
    })
  }
  /** Frame the whole trip, then set the van off (even if the visitor interrupts the camera). */
  const frameTrip = (planned) => {
    const step = Math.max(1, Math.ceil(planned.points.length / 80))
    const sphere = BoundingSphere.fromPoints(planned.points.filter((_, i, all) => i % step === 0 || i === all.length - 1))
    // Aim at the ground the trip crosses, not at a point deep beneath it.
    sphere.center = atHeight(sphere.center, 0)
    const go = () => {
      if (trip === planned && planned.startedAt === undefined && !draggingVehicle) planned.startedAt = performance.now()
    }
    camera.flyToBoundingSphere(sphere, {
      offset: new HeadingPitchRange(rad(OVERVIEW.heading), rad(TRIP_PITCH), Math.max(fitRange(sphere.radius, 1.35), 16000)),
      duration: FRAME,
      easingFunction: EasingFunction.QUADRATIC_IN_OUT,
      complete: go,
      cancel: go,
    })
  }

  parkedPoint = spot(home)

  if (reduceMotion) overview(0)
  else {
    // Start above the overview centre so the globe and the region share the same centred sightline.
    camera.setView({
      destination: atHeight(everywhere.center, globeAltitude()),
      orientation: { heading: 0, pitch: rad(-90), roll: 0 },
    })
  }

  const animating = () => visible && !reduceMotion
  const refreshLoop = () => {
    // Draw every frame while animating; otherwise only when something changes.
    scene.requestRenderMode = !animating()
    scene.requestRender()
  }

  const tick = () => {
    const now = performance.now()
    const previous = last
    // Slow devices still see the drive at about its real pace; a long stall never jumps far ahead.
    const dt = Math.min((now - last) / 1000, 0.25)
    last = now
    blendLayers()
    advanceSeasonTransition()
    if (!visible) return
    time += dt
    // The opening plays the first time the map is on screen, once the Earth has drawn (or after GLOBE_WAIT
    // seconds, if its tiles are slow), so it never dives out of an empty sky.
    if (introAt === Infinity && (scene.globe.tilesLoaded || time > GLOBE_WAIT)) {
      introAt = time + INTRO - LANDING_REVEAL
      introFlightEnds = time + INTRO
      overview(INTRO, { easingFunction: EasingFunction.QUINTIC_IN_OUT })
    }
    const ease = reduceMotion ? 1 : 1 - Math.exp(-dt * 6)
    for (const place of PLACES) focus.set(place.id, focus.get(place.id) + (focusTarget(place.id) - focus.get(place.id)) * ease)
    const vanScene = trip || fading || (selected !== null && vanSince !== null && parkedAt === selected)
    tripFade += ((vanScene ? 1 : 0) - tripFade) * ease

    if (trip && trip.startedAt !== undefined && !draggingVehicle) {
      const drivingSeconds = Math.max(0, (now - Math.max(previous, trip.startedAt)) / 1000)
      const metres = trip.drive.advance(drivingSeconds)
      steer(drivingSeconds, metres)
      const elapsed = trip.drive.elapsed
      // Come down to the destination as the van pulls in, unless the visitor has since chosen elsewhere.
      if (!trip.landing && trip.target === selected && trip.duration - elapsed <= LANDING_LEAD) {
        trip.landing = true
        flyToPlace(byId(trip.target), LANDING)
      }
      if (elapsed >= trip.duration) {
        lastDrive = { elapsed, metres: trip.drive.metres }
        estimate = { ...trip.routeEstimate, metres: 0, seconds: 0 }
        const end = trip.legs[trip.legs.length - 1]
        parkedAt = trip.target
        parkedOn = { road: end.road, x: end.to }
        burstAt.set(trip.target, time)
        fading = { path: trip, since: time }
        trip = null
      }
    } else if (vanSince !== null && !reduceMotion) steer(dt, 0)
    if (fading && time - fading.since > FADE) fading = null

    showTripLine(trip ?? fading?.path ?? null)
    tripMaterial.uniforms.progress = trip ? trip.drive.progress / Math.max(trip.length, 1) : 1
    tripMaterial.uniforms.fade = lineAlpha()

    if (swaying && !steering && !reduceMotion) {
      swayTime += dt
      camera.lookAt(everywhere.center, overviewOffset(SWAY_DEGREES * Math.sin((2 * Math.PI * swayTime) / SWAY)))
      camera.lookAtTransform(Matrix4.IDENTITY)
    }
  }
  scene.preUpdate.addEventListener(tick)
  // Apply after Cesium updates flights, wheel zoom and pinch gestures for this frame.
  const centerCamera = () => {
    // `flyToBoundingSphere` already steers toward the map region. Correcting its view toward the Earth's
    // centre at the same time pulls against that flight and makes the descent wobble.
    if (time >= introFlightEnds) centerGlobe(camera)
    if (miniatureFocusStage?.enabled) miniatureFocusStage.uniforms.focalDistance = Math.max(5, camera.positionCartographic.height)
  }
  scene.preRender.addEventListener(centerCamera)

  // ── Map controls ───────────────────────────────────────────────────────────────────────────────────────
  /** The ground in the middle of the view (or the region's centre, if the view looks at the sky). */
  const centreOfView = () => {
    const middle = new Cartesian2(scene.canvas.clientWidth / 2, scene.canvas.clientHeight / 2)
    const ray = camera.getPickRay(middle)
    return (ray && scene.globe.pick(ray, scene)) ?? camera.pickEllipsoid(middle) ?? everywhere.center
  }
  const standing = { point: new Cartesian3(), frame: new Matrix4(), where: new Cartographic() }
  /** Where the camera stands to see `target` from `view`, as flyToBoundingSphere places it. */
  const cameraFor = (target, { heading, pitch, range }) => {
    const across = range * Math.cos(pitch)
    const offset = Cartesian3.fromElements(-across * Math.sin(heading), -across * Math.cos(heading), -range * Math.sin(pitch), standing.point)
    return Matrix4.multiplyByPoint(Transforms.eastNorthUpToFixedFrame(target, Ellipsoid.WGS84, standing.frame), offset, standing.point)
  }
  /** Whether a camera there would be inside (or brushing) the ground loaded so far. */
  const inGround = (point) => {
    const where = Cartographic.fromCartesian(point, Ellipsoid.WGS84, standing.where)
    const height = where && scene.globe.getHeight(where)
    return height !== undefined && where.height < height + CLEARANCE
  }
  // Where the last button press is taking the camera: a press before it gets there adds to it, so pressing
  // + twice zooms twice.
  let goal = null
  /** Move the camera round the middle of the view: `change` adjusts its heading, pitch or range. */
  const reframe = (change, seconds) => {
    swaying = false
    const target = goal?.target ?? centreOfView()
    const view = goal ? { ...goal.view } : { heading: camera.heading, pitch: camera.pitch, range: Cartesian3.distance(camera.positionWC, target) }
    change(view)
    // Never into the ground: stand back until the camera is clear of it.
    for (let tries = 0; tries < 8 && inGround(cameraFor(target, view)); tries++) view.range *= 1.3
    const next = { target, view }
    const arrived = () => {
      if (goal === next) goal = null
    }
    camera.flyToBoundingSphere(new BoundingSphere(target, 0), {
      offset: new HeadingPitchRange(view.heading, view.pitch, view.range),
      duration: duration(seconds),
      easingFunction: EasingFunction.QUADRATIC_OUT,
      complete: arrived,
      cancel: arrived,
    })
    if (duration(seconds) > 0) goal = next
    scene.requestRender()
  }
  // Which way the view faces and whether it is tilted, for the compass and the 3D button.
  const viewers = new Set()
  let lastView = null
  const reportPerformance = () => {
    if (!visible || reduceMotion) return
    framesInWindow++
    const now = performance.now()
    const span = now - fpsWindowStart
    if (span < 1000) return
    const measured = Math.round((framesInWindow * 1000) / span)
    fps = fps ? Math.round(fps * 0.65 + measured * 0.35) : measured
    framesInWindow = 0
    fpsWindowStart = now

    let adjusted = false
    if (activeRenderingSettings.preset === 'auto') {
      if (fps < 30) {
        lowFpsSeconds++
        highFpsSeconds = 0
        if (lowFpsSeconds >= 3 && autoLevel < 2) {
          autoLevel++
          lowFpsSeconds = 0
          adjusted = true
        }
      } else if (fps > 52) {
        highFpsSeconds++
        lowFpsSeconds = 0
        if (highFpsSeconds >= 12 && autoLevel > 0) {
          autoLevel--
          highFpsSeconds = 0
          adjusted = true
        }
      } else {
        lowFpsSeconds = 0
        highFpsSeconds = 0
      }
    }
    if (adjusted) applyRenderingSettings()
    else publishRenderingInfo()
  }
  scene.postRender.addEventListener(reportPerformance)
  const reportView = () => {
    if (!viewers.size) return
    const view = { heading: CesiumMath.toDegrees(camera.heading), tilted: camera.pitch > rad(-80) }
    if (lastView && Math.abs(view.heading - lastView.heading) < 0.5 && view.tilted === lastView.tilted) return
    lastView = view
    for (const viewer of viewers) viewer(view)
  }
  scene.postRender.addEventListener(reportView)
  // The stars behind the globe turn with the camera, drawn each time the map is.
  const drawStars = () => stars.draw({ direction: camera.directionWC, up: camera.upWC, fovy: camera.frustum.fovy }, time)
  scene.postRender.addEventListener(drawStars)

  const clicks = new ScreenSpaceEventHandler(scene.canvas)
  let draggingVehicle = false
  let movedVehicle = false
  let cameraInputsBeforeDrag = false
  let suppressPlaceClickUntil = 0
  const moveVehicleTo = (distance) => {
    if (!trip) return null
    const position = trip.drive.moveTo(distance)
    if (!draggingVehicle) trip.startedAt = performance.now() - position.elapsed * 1000
    if (trip.duration - position.elapsed > LANDING_LEAD) trip.landing = false
    tripMaterial.uniforms.progress = position.progress / Math.max(trip.length, 1)
    scene.requestRender()
    return { ...position, length: trip.length }
  }
  clicks.setInputAction(({ position }) => {
    if (!trip) return
    const picked = scene.pick(position)
    const id = typeof picked?.id === 'string' ? picked.id : picked?.id?.id
    if (id !== 'van' && id !== 'van:shadow') return
    draggingVehicle = true
    movedVehicle = false
    trip.startedAt = undefined
    cameraInputsBeforeDrag = controls.enableInputs
    controls.enableInputs = false
    scene.canvas.style.cursor = 'grabbing'
    swaying = false
  }, ScreenSpaceEventType.LEFT_DOWN)
  clicks.setInputAction(({ endPosition }) => {
    if (!draggingVehicle) {
      if (!trip) {
        scene.canvas.style.cursor = ''
        return
      }
      const picked = scene.pick(endPosition)
      const id = typeof picked?.id === 'string' ? picked.id : picked?.id?.id
      scene.canvas.style.cursor = id === 'van' || id === 'van:shadow' ? 'grab' : ''
      return
    }
    if (!trip) return
    const ray = camera.getPickRay(endPosition)
    const ground = (ray && scene.globe.pick(ray, scene)) ?? camera.pickEllipsoid(endPosition, Ellipsoid.WGS84)
    if (!ground) return
    const previous = trip.drive.progress
    const position = moveVehicleTo(nearestRouteDistance(trip, ground))
    movedVehicle ||= Math.abs(position.progress - previous) > 0.5
  }, ScreenSpaceEventType.MOUSE_MOVE)
  clicks.setInputAction(() => {
    if (!draggingVehicle) return
    draggingVehicle = false
    controls.enableInputs = cameraInputsBeforeDrag
    scene.canvas.style.cursor = ''
    if (movedVehicle) suppressPlaceClickUntil = performance.now() + 250
    if (trip) trip.startedAt = performance.now() - trip.drive.elapsed * 1000
    scene.requestRender()
  }, ScreenSpaceEventType.LEFT_UP)
  clicks.setInputAction(({ position }) => {
    if (performance.now() < suppressPlaceClickUntil) return
    const picked = scene.pick(position)
    const id = defined(picked) && typeof picked.id?.id === 'string' ? picked.id.id.split(':')[0] : null
    if (id && byId(id)) onPick?.(id)
  }, ScreenSpaceEventType.LEFT_CLICK)

  return {
    setRenderingSettings(next) {
      const normalized = normalizeRenderingSettings(next)
      if (normalized.preset !== activeRenderingSettings.preset) resetAutoQuality()
      activeRenderingSettings = normalized
      applyRenderingSettings()
      return renderingInfo()
    },
    getRenderingInfo: renderingInfo,
    watchRenderingInfo(listener) {
      renderingWatchers.add(listener)
      listener(renderingInfo())
      return () => renderingWatchers.delete(listener)
    },
    watchVehicle(listener) {
      const world = new Cartesian3()
      const eye = new Cartesian3()
      const normal = new Cartesian3()
      const pixel = new Cartesian2()
      const update = () => {
        if (!selected || !estimate || estimate.to !== selected) return listener(null)
        vanPoint(world)
        Cartesian3.subtract(camera.positionWC, world, eye)
        Ellipsoid.WGS84.geodeticSurfaceNormal(world, normal)
        if (Cartesian3.dot(eye, normal) <= 0 || Cartesian3.dot(eye, camera.directionWC) >= 0) return listener(null)
        const { clientWidth: width, clientHeight: height } = scene.canvas
        if (!scene.cartesianToCanvasCoordinates(world, pixel) || pixel.x < 0 || pixel.x > width || pixel.y < 0 || pixel.y > height) return listener(null)
        const driving = trip?.target === selected ? trip : null
        const remaining = driving ? clamp01(1 - driving.drive.progress / Math.max(driving.length, 1)) : 1
        const metres = estimate.metres * remaining
        const seconds = estimate.metres > 0 ? metres * estimate.seconds / estimate.metres : 0
        listener({ ...estimate, metres, seconds }, pixel.x, pixel.y, width, Math.min(VAN_PIXELS, width * 0.16) / 2)
      }
      const remove = scene.postRender.addEventListener(update)
      scene.requestRender()
      return remove
    },
    getDriveStats() {
      const { elapsed, metres } = trip?.drive ?? lastDrive
      return { elapsed, metres }
    },
    /** Move the van to an absolute distance (metres) along its current route. */
    moveVehicleTo(distance) {
      return moveVehicleTo(distance)
    },
    /** Send the van to a place by id and follow it there, or show every place with no id. */
    show(id) {
      const place = byId(id)
      selected = place ? place.id : null
      swaying = false
      scene.requestRender()
      if (!place) return overview(FLIGHT)
      if (reduceMotion) {
        if (place.id !== parkedAt || !estimate) estimate = tripEstimate(parkedAt, place.id)
        lastDrive = { elapsed: 0, metres: 0 }
        trip = null
        fading = null
        parkedAt = place.id
        parkedOn = null
        parkedPoint = spot(place)
        appear()
        return flyToPlace(place, 0)
      }
      // Already on its way there: let it carry on (the camera will come down as it arrives).
      if (trip && trip.target === place.id) return
      appear()
      const planned = planTrip(place.id)
      if (!planned) {
        if (!estimate || estimate.to !== place.id) estimate = tripEstimate(parkedAt, place.id)
        return flyToPlace(place, FLIGHT)
      }
      estimate = planned.routeEstimate
      trip = planned
      fading = null
      frameTrip(planned)
    },
    /** Change how the map looks: one of the ids in styles.js. */
    setStyle,
    /** Change the simulated seasonal colour treatment for mapped green areas. */
    setSeason,
    /** Zoom in (1) or out (-1) on the middle of the view: twice as close, or twice as far. */
    zoom(direction) {
      const farthest = controls.maximumZoomDistance
      reframe((view) => {
        view.range = Math.min(farthest, Math.max(800, view.range * (direction > 0 ? 0.5 : 2)))
      }, 0.45)
    },
    /** Come back to the chosen place, or to the whole region when none is chosen. */
    recenter() {
      const place = byId(selected)
      if (place) flyToPlace(place, FLIGHT)
      else overview(FLIGHT)
      scene.requestRender()
    },
    /** Turn the view to face north. */
    faceNorth() {
      reframe((view) => {
        view.heading = 0
      }, 0.8)
    },
    /** Tilt the view for a 3D look across the land, or look straight down like a paper map. */
    setTilted(on) {
      reframe((view) => {
        view.pitch = rad(on ? -40 : -89.5)
      }, 0.8)
    },
    /** The ground in the middle of the view, `{ lat, lon }` in degrees, and the camera's `range` from it (metres). */
    centre() {
      const middle = centreOfView()
      const where = Cartographic.fromCartesian(middle, Ellipsoid.WGS84, new Cartographic())
      return { lat: CesiumMath.toDegrees(where.latitude), lon: CesiumMath.toDegrees(where.longitude), range: Cartesian3.distance(camera.positionWC, middle) }
    },
    /** Calls `listener` with `{ heading, tilted }` (degrees, and whether it is 3D) whenever the view turns. */
    watchView(listener) {
      viewers.add(listener)
      lastView = null
      scene.requestRender()
      return () => viewers.delete(listener)
    },
    /** Let the visitor drag, zoom and tilt the map (off until they ask, so the page scrolls past it). */
    steer(on) {
      steering = on
      controls.enableInputs = on
      if (on) swaying = false
    },
    /** Tell the map whether it is on screen: it animates only then, and plays its opening the first time. */
    setVisible(on) {
      visible = on
      last = performance.now()
      framesInWindow = 0
      fpsWindowStart = last
      refreshLoop()
    },
    resize() {
      widget.resize()
      controls.maximumZoomDistance = globeAltitude()
      scene.requestRender()
      publishRenderingInfo()
    },
    destroy() {
      cancelSeasonTransition()
      viewers.clear()
      scene.preUpdate.removeEventListener(tick)
      scene.preRender.removeEventListener(centerCamera)
      scene.postRender.removeEventListener(reportPerformance)
      scene.postRender.removeEventListener(reportView)
      scene.postRender.removeEventListener(drawStars)
      stars.destroy()
      clicks.destroy()
      if (!widget.isDestroyed()) widget.destroy()
    },
  }
}
