import { createContext } from 'react'

/**
 * An element over the whole page, above its text and below the navigation, for
 * what an artwork draws outside its own box (see ContentPage). Null until it
 * is there, and on pages without one.
 */
export const ArtLayerContext = createContext(null)
