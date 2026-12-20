/**
 * The wind's pull on the 3D scenes' trees, grass and scrub: one uniform their shaders share, and their swaying code
 * reads, 1 for each scene's own breeze (weather.js swayGain). The 3D weather sets it each frame (sceneWeather.js
 * createSceneWeather, stepped by useSceneWeather); with no weather it stays 1, so every scene sways as it always has.
 */
export const windGain = { value: 1 }
