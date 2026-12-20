import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo } from 'react'
import { createWeatherEffects, createWeatherFog } from './sceneWeather'

/**
 * The weather in a scene's 3D view (sceneWeather.js makes it): rain and snow falling round the camera, a deck of cloud
 * far off, lightning and the flash of a strike, placed by the scene's own measure (scenes.js). `weather` is the
 * scene's (useSceneWeather), `tones` the scene's light for the cloud (`lit`, `shaded`, `air`: Colors it keeps up to
 * date, and `night`, 0 … 1), `flashing` the scene's own sky colours a flash brightens, where the 3D view draws its
 * own sky. Nothing falls, drifts or strikes while `still`.
 */
export function WeatherEffects({ weather, place, quality, still, tones, flashing }) {
  const scene = useThree((state) => state.scene)
  const tier = quality?.tier ?? 'medium'
  const effects = useMemo(() => createWeatherEffects(place, tier), [place, tier])
  useEffect(() => () => effects.dispose(), [effects])
  useEffect(() => effects.attach(scene), [effects, scene])
  useEffect(() => {
    effects.flashing(flashing)
  }, [effects, flashing])
  useFrame((frame) => effects.update(frame, weather, tones, still))
  return <primitive object={effects.group} />
}

/**
 * Fog for a scene with no air of its own (Contact's), thickening with the weather's toward `colour` (a Color the
 * scene keeps up to date); none in clear air. `scale` is how deep the scene is where the camera looks. In place
 * before the scene's shaders are first compiled, so they never need making again.
 */
export function WeatherFog({ weather, colour, scale }) {
  const scene = useThree((state) => state.scene)
  const fog = useMemo(() => createWeatherFog(), [])
  useLayoutEffect(() => fog.attach(scene), [fog, scene])
  useFrame(({ camera }) => fog.update(camera, weather.live.fog, colour, scale))
  return null
}
