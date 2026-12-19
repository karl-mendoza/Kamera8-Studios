export function handleCameraKey(event, controls) {
  if (!controls || event.ctrlKey || event.metaKey || event.altKey) return
  const step = event.shiftKey ? 15 : 6
  const keys = {
    ArrowLeft: () => controls.turn(step),
    ArrowRight: () => controls.turn(-step),
    ArrowUp: () => controls.tilt(step * 0.6),
    ArrowDown: () => controls.tilt(-step * 0.6),
    '+': () => controls.zoom(1.25),
    '=': () => controls.zoom(1.25),
    '-': () => controls.zoom(0.8),
    Home: () => controls.setView('front'),
  }
  if (keys[event.key]) {
    event.preventDefault()
    keys[event.key]()
  }
}
