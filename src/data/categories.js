/** Portfolio filters, in display order. */
export const CATEGORIES = [
  { id: 'all', label: 'All Work' },
  { id: 'photography', label: 'Photography' },
  { id: 'videography', label: 'Videography' },
  { id: 'events', label: 'Events' },
  { id: 'portraits', label: 'Portraits' },
  { id: 'lifestyle', label: 'Lifestyle' },
]

export const CATEGORY_IDS = new Set(CATEGORIES.map((category) => category.id))

/**
 * How Instagram / Facebook posts are sorted into categories: hashtags in the
 * caption (and Facebook album names) are matched against these keywords.
 * "Photography" and "Videography" are derived from the media type.
 * Tag your posts — e.g. #portrait, #wedding, #lifestyle — or add your own words here.
 */
export const CATEGORY_KEYWORDS = {
  events: [
    'event', 'events', 'wedding', 'weddings', 'weddingday', 'weddingphotography', 'weddingfilm', 'engagement',
    'elopement', 'bride', 'ceremony', 'reception', 'concert', 'concerts', 'festival', 'gig', 'party', 'gala',
    'conference', 'livemusic', 'eventphotography',
  ],
  portraits: [
    'portrait', 'portraits', 'portraiture', 'portraitphotography', 'headshot', 'headshots', 'model', 'editorialportrait',
    'familyportrait', 'selfportrait',
  ],
  lifestyle: [
    'lifestyle', 'lifestylephotography', 'travel', 'family', 'friends', 'couple', 'couples', 'everyday', 'home',
    'adventure', 'outdoors', 'street', 'documentary', 'storytelling',
  ],
}
