import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react'
import { MediaLibraryContext } from '@/hooks/mediaLibraryContext'
import {
  DEFAULT_FETCHERS,
  hasMorePages,
  loadLibrary,
  loadMoreSources,
  mergeSources,
  toPlainError,
} from '@/services/media'

const initialState = {
  status: 'idle', // idle → loading → ready | error
  mode: null, // 'sample' (nothing connected) | 'live'
  sources: {},
  sampleItems: [],
  error: null,
  loadingMore: false,
  loadMoreError: null,
}

function reducer(state, action) {
  switch (action.type) {
    case 'load:start':
      return { ...state, status: 'loading', error: null }
    case 'load:success':
      return {
        ...initialState,
        status: 'ready',
        mode: action.mode,
        sources: action.sources,
        sampleItems: action.sampleItems ?? [],
      }
    case 'load:error':
      return { ...state, status: 'error', error: action.error }
    case 'more:start':
      return { ...state, loadingMore: true, loadMoreError: null }
    case 'more:done':
      return { ...state, loadingMore: false, sources: action.sources ?? state.sources, loadMoreError: action.error ?? null }
    default:
      return state
  }
}

const isAbort = (error) => error?.name === 'AbortError'

/**
 * Owns the portfolio content (Instagram + Facebook, or the sample set) for the
 * whole app, so navigating between pages never refetches it.
 */
export function MediaLibraryProvider({ children, fetchers = DEFAULT_FETCHERS }) {
  const [state, dispatch] = useReducer(reducer, initialState)
  const startedRef = useRef(false)
  const controllerRef = useRef(null)
  const loadingMoreRef = useRef(false)

  const load = useCallback(async () => {
    controllerRef.current?.abort()
    const controller = new AbortController()
    controllerRef.current = controller
    startedRef.current = true
    loadingMoreRef.current = false
    dispatch({ type: 'load:start' })
    try {
      const result = await loadLibrary({ signal: controller.signal, fetchers })
      if (!controller.signal.aborted) dispatch({ type: 'load:success', ...result })
    } catch (error) {
      if (!controller.signal.aborted && !isAbort(error)) dispatch({ type: 'load:error', error: toPlainError(error) })
    }
  }, [fetchers])

  const ensureLoaded = useCallback(() => {
    if (!startedRef.current) load()
  }, [load])

  const loadMore = useCallback(async () => {
    if (state.mode !== 'live' || loadingMoreRef.current || !hasMorePages(state.sources)) return
    loadingMoreRef.current = true
    const controller = controllerRef.current
    dispatch({ type: 'more:start' })
    try {
      const result = await loadMoreSources(state.sources, { signal: controller?.signal, fetchers })
      if (controller === controllerRef.current) dispatch({ type: 'more:done', ...result })
    } catch (error) {
      if (controller === controllerRef.current && !isAbort(error)) dispatch({ type: 'more:done', error: toPlainError(error) })
    } finally {
      if (controller === controllerRef.current) loadingMoreRef.current = false
    }
  }, [state.mode, state.sources, fetchers])

  // Abort in-flight requests on unmount; allow a clean restart (React StrictMode remounts).
  useEffect(
    () => () => {
      controllerRef.current?.abort()
      startedRef.current = false
    },
    [],
  )

  const items = useMemo(() => {
    if (state.mode === 'sample') return state.sampleItems
    if (state.mode === 'live') return mergeSources(state.sources)
    return []
  }, [state.mode, state.sources, state.sampleItems])

  const value = useMemo(() => {
    const entries = Object.entries(state.sources)
    return {
      status: state.status,
      mode: state.mode,
      items,
      error: state.error,
      hasMore: state.mode === 'live' && hasMorePages(state.sources),
      loadingMore: state.loadingMore,
      loadMoreError: state.loadMoreError,
      /** Connected sources that failed while others worked: [{ source, code, message }]. */
      sourceErrors: entries
        .filter(([, source]) => source.configured && source.error)
        .map(([name, source]) => ({ source: name, ...source.error })),
      profiles: Object.fromEntries(entries.map(([name, source]) => [name, source.profile ?? null])),
      ensureLoaded,
      reload: load,
      loadMore,
    }
  }, [state, items, ensureLoaded, load, loadMore])

  return <MediaLibraryContext.Provider value={value}>{children}</MediaLibraryContext.Provider>
}
