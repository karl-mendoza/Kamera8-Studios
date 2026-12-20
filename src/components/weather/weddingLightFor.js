/**
 * The theme and moment whose light the Weddings scene takes at a time of day: the cool clear morning of the vows
 * (warmed at sunrise, see mood.js createMoodGrade), the celebration's afternoon, golden hour, or the moment's own by
 * moonlight. Auto keeps the scene's own. Free of three.js, so the 2D drawing can light itself by it too.
 */
export function weddingLightFor(theme, moment, time) {
  if (time === 'sunrise' || time === 'morning') return { theme: 'light', moment: 'vows' }
  if (time === 'afternoon') return { theme: 'light', moment: 'celebration' }
  if (time === 'sunset') return { theme: 'light', moment: 'golden' }
  if (time === 'night') return { theme: 'dark', moment }
  return { theme, moment }
}
