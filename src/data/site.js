import { unsplash } from '../utils/image.js'
import { isYouTubeUrl, parseYouTubeId, youTubeThumbnail } from '../utils/youtube.js'

/**
 * Site-wide copy and settings — edit the defaults below, or override the
 * deployment-specific values with VITE_* environment variables (.env.example).
 *
 * Everything here ships to the browser: never put tokens or secrets in this file.
 * (Relative imports only — vite.config.js also loads this file to build SEO tags.)
 */

const photo = (id, { width = 2400, ratio, color, alt }) => ({
  src: unsplash(id),
  width,
  height: Math.round(width * ratio),
  color,
  alt,
  // Sample imagery from Unsplash: replace with your own photographs.
  isSample: true,
})

/** The hero film used when VITE_HERO_VIDEO_URL isn't set. */
const DEFAULT_HERO_VIDEO = 'https://youtu.be/nZIhJCf6KTk'
/** Seconds the poster (the film's first frame) stays up before the film starts, unless VITE_HERO_VIDEO_DELAY is set. */
const DEFAULT_HERO_DELAY_SECONDS = 4
const MAX_HERO_DELAY_SECONDS = 30

/**
 * The hero's background film from VITE_HERO_VIDEO_URL: a YouTube link
 * (youtu.be/…, youtube.com/watch?v=…, /shorts/…) or a direct video file URL.
 * The poster (shown until the film plays) is VITE_HERO_VIDEO_POSTER — an image
 * URL, or a YouTube link to use that video's thumbnail — and defaults to the
 * film's own YouTube thumbnail. `delaySeconds` keeps the poster on screen that
 * long before the film starts playing (0–30).
 */
export function resolveHeroVideo(videoUrl, posterUrl, delaySeconds = 0) {
  const src = videoUrl?.trim()
  if (!src) return null
  const youTubeId = parseYouTubeId(src)
  // A YouTube link that isn't a single video (channel, playlist…) can't be played.
  if (!youTubeId && isYouTubeUrl(src)) return null

  const poster = posterUrl?.trim() || ''
  const posterVideoId = parseYouTubeId(poster) ?? (poster ? null : youTubeId)
  return {
    type: youTubeId ? 'youtube' : 'file',
    src,
    delayMs: Math.round(Math.min(Math.max(Number(delaySeconds) || 0, 0), MAX_HERO_DELAY_SECONDS) * 1000),
    youTubeId,
    poster: posterVideoId ? youTubeThumbnail(posterVideoId) : poster,
    // Used if the video has no HD thumbnail.
    posterFallback: posterVideoId ? youTubeThumbnail(posterVideoId, 'hqdefault') : null,
  }
}

export function resolveSite(env = {}) {

  const site = {
    name: env.VITE_SITE_NAME || 'Kamera8 Studios',
    logo: { primary: 'Kamera8', secondary: 'Studios' },
    tagline: 'Photography & Film',
    description:
      'Kamera8 Studios is a photography and film studio creating cinematic, editorial imagery for weddings, portraits, events and brands.',
    /** Public origin, e.g. https://www.example.com — enables canonical URLs, og:url and the sitemap. */
    url: (env.VITE_SITE_URL || '').trim().replace(/\/+$/, ''),
    email: env.VITE_CONTACT_EMAIL || 'hello@example.com',
    location: env.VITE_STUDIO_LOCATION || 'Based in Europe · Available worldwide',
    responseTime: 'We reply to every enquiry within two working days.',
    social: {
      instagram: env.VITE_INSTAGRAM_URL || 'https://www.instagram.com/kamera8studios/',
      facebook: env.VITE_FACEBOOK_URL || 'https://www.facebook.com/kamera8studios.ca/',
    },
    ogImage:
      env.VITE_OG_IMAGE || unsplash('photo-1492691527719-9d1e07e534b4', { w: 1200, h: 630, fit: 'crop', q: 80 }),
    ogImageAlt: 'Photographer on a rocky outcrop above a sea of clouds',

    hero: {
      eyebrow: 'Photography & Film Studio',
      title: 'Stories told in light & motion',
      subtitle:
        'Weddings, portraits, events and brand films — photographed and filmed with an editorial eye and a documentary heart.',
      /** Optional muted, looping background film: set VITE_HERO_VIDEO_URL to a YouTube link (or a video file URL). */
      // Set VITE_HERO_VIDEO_URL to another link, or to nothing (VITE_HERO_VIDEO_URL=) for the photo slideshow.
      video: resolveHeroVideo(
        env.VITE_HERO_VIDEO_URL ?? DEFAULT_HERO_VIDEO,
        env.VITE_HERO_VIDEO_POSTER,
        env.VITE_HERO_VIDEO_DELAY ?? DEFAULT_HERO_DELAY_SECONDS,
      ),
      slides: [
        photo('photo-1492691527719-9d1e07e534b4', {
          ratio: 2 / 3,
          color: '#8a8c8e',
          alt: 'Photographer on a rocky outcrop above a sea of clouds',
        }),
        photo('photo-1519741497674-611481863552', { ratio: 2 / 3, color: '#50463f', alt: 'Bride holding a bouquet in warm backlight' }),
        photo('photo-1470229722913-7c0e2dbbafd3', {
          ratio: 2 / 3,
          color: '#704b42',
          alt: 'Concert crowd silhouetted against bright stage lights',
        }),
        photo('photo-1478720568477-152d9b164e26', {
          ratio: 2 / 3,
          color: '#3f3b37',
          alt: 'Vintage film projector casting a beam of light',
        }),
      ],
    },

    about: {
      eyebrow: 'About the studio',
      statement: 'We make photographs that feel less like pictures and more like memories.',
      paragraphs: [
        'Kamera8 Studios is a small photography and film studio working across weddings, portraiture, events and commercial projects. We keep crews small, direction gentle and light natural — so people relax and real moments have room to unfold.',
        'Every project is shot, edited and colour graded in-house, from the first frame to the final film, so the work feels considered from start to finish.',
        'Established in 2016, Kamera8 Studios is a licensed wedding photography and videography business based in Calgary, Alberta, Canada 🇨🇦. Authorized to operate with the required business permits in Banff, Waterton Lakes, and Yoho National Parks.',
      ],
      services: ['Weddings & events', 'Portrait sessions', 'Brand & commercial', 'Short films & reels'],
      images: {
        primary: photo('photo-1554080353-a576cf803bda', {
          width: 1600,
          ratio: 1.5,
          color: '#385f73',
          alt: 'Photographer holding a camera in the city at blue hour',
        }),
        secondary: photo('photo-1471341971476-ae15ff5dd4ea', {
          ratio: 0.563,
          color: '#65646b',
          alt: 'Photography studio with softbox lights and a white backdrop',
        }),
      },
    },

    contact: {
      intro:
        "Planning a wedding, an event, a portrait session or a brand film? Tell us a little about it — the date, the place, the feeling you're after — and we'll be in touch.",
    },
  }

  site.usesSampleImagery = [...site.hero.slides, site.about.images.primary, site.about.images.secondary].some(
    (image) => image.isSample,
  )
  return site
}

export const site = resolveSite(import.meta.env)
