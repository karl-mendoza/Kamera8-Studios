/** Suspense fallback while a page's code loads: a quiet hairline progress bar. */
export function PageLoader() {
  return (
    <div className="min-h-[70vh] pt-(--nav-height)" role="status" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <div className="fixed inset-x-0 top-0 z-[60] h-px overflow-hidden">
        <div className="h-full w-1/3 animate-shimmer bg-foreground/60" />
      </div>
    </div>
  )
}
