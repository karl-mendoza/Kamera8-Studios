import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useState } from 'react'
import { createSceneWeather } from './sceneWeather'
import { subscribeWeather } from './weatherStore'

/**
 * The weather for a scene's 3D view (sceneWeather.js createSceneWeather): the chosen settings and the numbers easing
 * toward them, stepped each frame before the scene's own lighting (which grades its light by them: atmosphere.js,
 * mood.js), and lightning on the clock the drawing keeps, so a strike flashes the drawing and the 3D view at once.
 * Settled at once and never striking if `still`.
 */
export function useSceneWeather(still) {
  const invalidate = useThree((state) => state.invalidate)
  const [weather] = useState(createSceneWeather)
  // A still scene draws only on demand: a new weather is a reason to.
  useEffect(() => subscribeWeather(() => invalidate()), [invalidate])
  useEffect(() => () => weather.release(), [weather])
  useFrame((_, dt) => weather.step(dt, still), -2)
  return weather
}
