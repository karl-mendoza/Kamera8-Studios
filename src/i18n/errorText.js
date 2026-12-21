/** The API's error codes that have their own words; anything else gets the general advice. */
const EXPLAINED = new Set(['TOKEN_EXPIRED', 'TOKEN_INVALID', 'RATE_LIMITED', 'PERMISSION_DENIED'])

/** Why the gallery could not load, in the chosen language (the API itself answers in English). */
export const galleryErrorText = (error, t) => t(EXPLAINED.has(error?.code) ? `gallery.apiError.${error.code}` : 'gallery.errorHelp')
