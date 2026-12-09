const LABELS = { instagram: 'Instagram', facebook: 'Facebook' }

/** Shown when one connected source fails while others still work. */
export function SourceNotice({ errors }) {
  if (!errors?.length) return null
  const names = errors.map((error) => LABELS[error.source] ?? error.source).join(' and ')
  return (
    <p role="status" className="mb-10 border-l border-foreground/30 pl-4 text-sm text-muted-foreground">
      {names} posts are temporarily unavailable — showing everything else.
    </p>
  )
}

/** Development-only hint while the sample portfolio is displayed. */
export function SampleNotice() {
  if (!import.meta.env.DEV) return null
  return (
    <p className="mb-10 border-l border-foreground/30 pl-4 text-sm text-muted-foreground">
      Showing sample work. Connect Instagram and/or Facebook in <code className="text-foreground">.env.local</code> to
      display your own posts — see “Connecting Instagram & Facebook” in README.md. (This note is only visible in
      development.)
    </p>
  )
}
