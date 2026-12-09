import { Link, NavLink } from 'react-router'
import { prefetchPage } from '@/pages'

const withPrefetch = (to, { onMouseEnter, onFocus, onTouchStart }) => ({
  onMouseEnter: (event) => {
    prefetchPage(to)
    onMouseEnter?.(event)
  },
  onFocus: (event) => {
    prefetchPage(to)
    onFocus?.(event)
  },
  onTouchStart: (event) => {
    prefetchPage(to)
    onTouchStart?.(event)
  },
})

/** Router <Link> that prefetches the destination page's code on intent. */
export function PrefetchLink({ to, ...props }) {
  return <Link to={to} {...props} {...withPrefetch(to, props)} />
}

/** Router <NavLink> that prefetches the destination page's code on intent. */
export function PrefetchNavLink({ to, ...props }) {
  return <NavLink to={to} {...props} {...withPrefetch(to, props)} />
}
