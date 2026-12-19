import { AudioLines } from 'lucide-react'
import { cn } from '@/utils/cn'

/**
 * A small flag for each language the scenes' voices can speak (drawn here, as
 * Windows shows no emoji flags), all in one 3 : 2 box; for the original
 * voices, which speak none, a sound wave.
 */
const FLAGS = {
  en: (
    <>
      <rect width="30" height="20" fill="#012169" />
      <path d="M0 0 30 20M30 0 0 20" stroke="#fff" strokeWidth="4" />
      <path d="M0 0 30 20M30 0 0 20" stroke="#C8102E" strokeWidth="1.4" />
      <path d="M15 0v20M0 10h30" stroke="#fff" strokeWidth="6" />
      <path d="M15 0v20M0 10h30" stroke="#C8102E" strokeWidth="3.4" />
    </>
  ),
  fr: (
    <>
      <rect width="10" height="20" fill="#002395" />
      <rect x="10" width="10" height="20" fill="#fff" />
      <rect x="20" width="10" height="20" fill="#ED2939" />
    </>
  ),
  es: (
    <>
      <rect width="30" height="20" fill="#AA151B" />
      <rect y="5" width="30" height="10" fill="#F1BF00" />
    </>
  ),
  fil: (
    <>
      <rect width="30" height="10" fill="#0038A8" />
      <rect y="10" width="30" height="10" fill="#CE1126" />
      <path d="M0 0 17.3 10 0 20Z" fill="#fff" />
      <circle cx="6" cy="10" r="2.6" fill="#FCD116" />
    </>
  ),
  de: (
    <>
      <rect width="30" height="6.67" fill="#000" />
      <rect y="6.67" width="30" height="6.67" fill="#DD0000" />
      <rect y="13.33" width="30" height="6.67" fill="#FFCE00" />
    </>
  ),
  it: (
    <>
      <rect width="10" height="20" fill="#009246" />
      <rect x="10" width="10" height="20" fill="#fff" />
      <rect x="20" width="10" height="20" fill="#CE2B37" />
    </>
  ),
  pt: (
    <>
      <rect width="12" height="20" fill="#006600" />
      <rect x="12" width="18" height="20" fill="#FF0000" />
      <circle cx="12" cy="10" r="4" fill="#FFCC00" />
      <circle cx="12" cy="10" r="2.4" fill="#FF0000" stroke="#fff" strokeWidth="0.6" />
    </>
  ),
  ja: (
    <>
      <rect width="30" height="20" fill="#fff" />
      <circle cx="15" cy="10" r="6" fill="#BC002D" />
    </>
  ),
}

export function LanguageFlag({ code, className }) {
  const flag = FLAGS[code]
  if (!flag) return <AudioLines aria-hidden="true" className={cn('h-3.5 w-[21px] shrink-0', className)} strokeWidth={1.6} />
  return (
    <svg viewBox="0 0 30 20" aria-hidden="true" focusable="false" className={cn('h-3.5 w-[21px] shrink-0 overflow-hidden rounded-[2px] ring-1 ring-foreground/15', className)}>
      {flag}
    </svg>
  )
}
