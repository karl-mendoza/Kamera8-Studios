import { useEffect } from 'react'
import { site } from '@/data/site'

function setMeta(attribute, key, content) {
  let element = document.head.querySelector(`meta[${attribute}="${key}"]`)
  if (content == null) {
    element?.remove()
    return
  }
  if (!element) {
    element = document.createElement('meta')
    element.setAttribute(attribute, key)
    document.head.append(element)
  }
  element.setAttribute('content', content)
}

function setCanonical(href) {
  let element = document.head.querySelector('link[rel="canonical"]')
  if (!element) {
    element = document.createElement('link')
    element.rel = 'canonical'
    document.head.append(element)
  }
  element.href = href
}

/** Per-page <title>, description, Open Graph / Twitter tags and canonical URL. */
export function useDocumentMeta({ title, description, path, noindex = false } = {}) {
  useEffect(() => {
    const fullTitle = title ? `${title} — ${site.name}` : `${site.name} — ${site.tagline}`
    const summary = description ?? site.description
    document.title = fullTitle
    setMeta('name', 'description', summary)
    setMeta('property', 'og:title', fullTitle)
    setMeta('property', 'og:description', summary)
    setMeta('name', 'twitter:title', fullTitle)
    setMeta('name', 'twitter:description', summary)
    setMeta('name', 'robots', noindex ? 'noindex' : null)
    if (site.url && path != null) {
      setMeta('property', 'og:url', `${site.url}${path}`)
      setCanonical(`${site.url}${path}`)
    }
  }, [title, description, path, noindex])
}
