import { useContext, useEffect } from 'react'
import { MediaLibraryContext } from './mediaLibraryContext'

/**
 * Portfolio content for the UI: { status, mode, items, hasMore, loadMore, … }.
 * The first component that asks starts loading, so pages that don't show media
 * (e.g. Contact) never fetch it. Pass `{ load: false }` to only observe.
 */
export function useMediaLibrary({ load = true } = {}) {
  const library = useContext(MediaLibraryContext)
  if (!library) throw new Error('useMediaLibrary must be used inside <MediaLibraryProvider>.')
  const { ensureLoaded } = library
  useEffect(() => {
    if (load) ensureLoaded()
  }, [load, ensureLoaded])
  return library
}
