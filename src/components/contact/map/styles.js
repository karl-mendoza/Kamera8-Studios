/**
 * The looks the Contact page's map can take, all free to use and free of NASA data. The first is the default.
 * The map's Layers button appears once there are two or more to choose from.
 *
 * - street: OpenStreetMap's standard map.
 *
 * `preview` is the style's picture for the Layers button: one map tile over Banff and Lake Minnewanka.
 */
export const PREVIEW_TILE = { z: 10, x: 183, y: 341 }
const tile = (base) => `${base}/${PREVIEW_TILE.z}/${PREVIEW_TILE.x}/${PREVIEW_TILE.y}.png`

export const MAP_STYLES = [
  { id: 'street', name: 'Street', note: 'Street map', preview: tile('https://tile.openstreetmap.org') },
]

export const DEFAULT_STYLE = MAP_STYLES[0].id

/** `id` if it names a style, otherwise the default. */
export const styleOrDefault = (id) => (MAP_STYLES.some((style) => style.id === id) ? id : DEFAULT_STYLE)

/** The style after `id`, round again after the last: the one the Layers button offers. */
export const nextStyle = (id) => MAP_STYLES[(MAP_STYLES.findIndex((style) => style.id === styleOrDefault(id)) + 1) % MAP_STYLES.length]
