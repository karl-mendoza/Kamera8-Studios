import { lazy } from 'react'

/**
 * Route-level code splitting. Home is bundled eagerly (it's the landing
 * page); the rest load on demand and are prefetched when a link is hovered,
 * focused or touched.
 */
const importers = {
  '/about': () => import('./About.jsx'),
  '/weddings': () => import('./Weddings.jsx'),
  '/engagements': () => import('./Engagements.jsx'),
  '/work': () => import('./Work.jsx'),
  '/contact': () => import('./Contact.jsx'),
  '/disclaimer': () => import('./Disclaimer.jsx'),
}

export const AboutPage = lazy(importers['/about'])
export const WeddingsPage = lazy(importers['/weddings'])
export const EngagementsPage = lazy(importers['/engagements'])
export const WorkPage = lazy(importers['/work'])
export const ContactPage = lazy(importers['/contact'])
export const DisclaimerPage = lazy(importers['/disclaimer'])
export const NotFoundPage = lazy(() => import('./NotFound.jsx'))

const requested = new Set()

/** Start downloading a page's code (no-op if already requested or eager). */
export function prefetchPage(to) {
  const pathname = String(to).split(/[?#]/)[0]
  const load = importers[pathname]
  if (!load || requested.has(pathname)) return
  requested.add(pathname)
  load().catch(() => requested.delete(pathname))
}
