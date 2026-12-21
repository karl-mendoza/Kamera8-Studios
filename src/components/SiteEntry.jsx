import { useState } from 'react'
import { useI18n } from '@/i18n/useI18n'

const sessionKey = 'kamera8-studios:entry:' + import.meta.env.BASE_URL

export default function SiteEntry({ children }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(() => {
    try {
      return sessionStorage.getItem(sessionKey) === 'open'
    } catch {
      return false
    }
  })
  const [error, setError] = useState(false)

  function enter(event) {
    event.preventDefault()
    const input = event.currentTarget.elements.password
    if (input.value !== 'canada') {
      setError(true)
      input.focus()
      input.select()
      return
    }
    try {
      sessionStorage.setItem(sessionKey, 'open')
    } catch {
      // The current page still opens when browser storage is unavailable.
    }
    setOpen(true)
  }

  if (open) return children

  return (
    <main className="grid min-h-svh place-items-center px-6">
      <form className="w-full max-w-sm" onSubmit={enter}>
        <h1 className="font-serif text-5xl">Kamera8 Studios</h1>
        <p className="mt-3 text-muted-foreground">{t('entry.description')}</p>
        <label className="mt-8 block text-sm font-medium" htmlFor="entry-password">{t('entry.password')}</label>
        <input id="entry-password" name="password" type="password" required autoComplete="current-password"
          aria-invalid={error} aria-describedby={error ? 'entry-error' : undefined}
          onChange={() => setError(false)} className="mt-2 w-full rounded border border-input bg-background px-3 py-3" />
        {error && <p id="entry-error" role="alert" className="mt-2 text-sm text-destructive">{t('entry.incorrect')}</p>}
        <button type="submit" className="mt-5 w-full rounded bg-primary px-4 py-3 text-primary-foreground">{t('entry.submit')}</button>
      </form>
    </main>
  )
}
