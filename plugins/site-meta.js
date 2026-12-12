import { loadEnv } from 'vite'
import { resolveSite } from '../src/data/site.js'
import { buildSrcSet } from '../src/utils/image.js'
import { themeScript } from '../src/utils/theme.js'

const ROUTES = ['/', '/about', '/weddings', '/work', '/engagements', '/contact', '/disclaimer']
const PLACEHOLDER_EMAIL = /@example\.(com|org|net)$/i

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char])

/** Profile URLs that still point at the bare network homepage are placeholders. */
const isProfileUrl = (url) => {
  try {
    return new URL(url).pathname.replace(/\/+$/, '').length > 0
  } catch {
    return false
  }
}

function structuredData(site) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'ProfessionalService',
    name: site.name,
    description: site.description,
    image: site.ogImage,
    ...(site.url ? { url: `${site.url}/` } : {}),
    ...(PLACEHOLDER_EMAIL.test(site.email) ? {} : { email: site.email }),
    sameAs: Object.values(site.social).filter(isProfileUrl),
  }
  if (data.sameAs.length === 0) delete data.sameAs
  // Escape "<" so the JSON can never close the <script> element.
  return JSON.stringify(data).replace(/</g, '\\u003c')
}

/** Starts fetching the first hero image (photo or film poster) early — on the home page only. */
function heroPreloadScript(site, base) {
  const { video, slides } = site.hero
  const slide = video ? { src: video.poster || slides[0]?.src } : slides[0]
  if (!slide?.src) return null
  const attrs = JSON.stringify({ href: slide.src, srcset: (video ? null : buildSrcSet(slide)) ?? '' })
  const home = JSON.stringify(base)
  return `(function(){if(location.pathname!==${home})return;var a=${attrs.replace(/</g, '\\u003c')};var l=document.createElement('link');l.rel='preload';l.as='image';l.href=a.href;if(a.srcset){l.setAttribute('imagesrcset',a.srcset);l.setAttribute('imagesizes','100vw')}l.setAttribute('fetchpriority','high');document.head.appendChild(l)})()`
}

/**
 * Fills index.html from src/data/site.js (single source of truth), adds
 * canonical / og:url / JSON-LD when VITE_SITE_URL is set, and emits
 * robots.txt + sitemap.xml at build time.
 */
export function siteMeta() {
  let site = resolveSite({})
  let base = '/'

  return {
    name: 'kamera8-site-meta',
    configResolved(config) {
      site = resolveSite(loadEnv(config.mode, config.envDir || config.root, 'VITE_'))
      base = config.base
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        const title = `${site.name} — ${site.tagline}`
        const replacements = {
          '{{SITE_NAME}}': site.name,
          '{{SITE_TITLE}}': title,
          '{{SITE_DESCRIPTION}}': site.description,
          '{{OG_IMAGE}}': site.ogImage,
          '{{OG_IMAGE_ALT}}': site.ogImageAlt,
        }
        const output = Object.entries(replacements).reduce(
          (result, [token, value]) => result.replaceAll(token, escapeHtml(value)),
          html.replace('{{THEME_SCRIPT}}', () => themeScript),
        )

        const tags = [
          { tag: 'script', attrs: { type: 'application/ld+json' }, children: structuredData(site), injectTo: 'head' },
        ]
        if (site.url) {
          tags.push(
            { tag: 'link', attrs: { rel: 'canonical', href: `${site.url}/` }, injectTo: 'head' },
            { tag: 'meta', attrs: { property: 'og:url', content: `${site.url}/` }, injectTo: 'head' },
          )
        }
        if (site.hero.video?.type === 'youtube') {
          for (const href of ['https://www.youtube-nocookie.com', 'https://www.youtube.com', 'https://i.ytimg.com']) {
            tags.push({ tag: 'link', attrs: { rel: 'preconnect', href }, injectTo: 'head' })
          }
        }
        const preload = heroPreloadScript(site, base)
        if (preload) tags.push({ tag: 'script', children: preload, injectTo: 'head' })
        return { html: output, tags }
      },
    },
    generateBundle() {
      const robots = ['User-agent: *', 'Allow: /', site.url ? `Sitemap: ${site.url}/sitemap.xml` : null]
        .filter(Boolean)
        .join('\n')
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `${robots}\n` })

      if (site.url) {
        const urls = ROUTES.map((route) => `  <url><loc>${escapeHtml(`${site.url}${route}`)}</loc></url>`).join('\n')
        this.emitFile({
          type: 'asset',
          fileName: 'sitemap.xml',
          source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
        })
      }
    },
  }
}
