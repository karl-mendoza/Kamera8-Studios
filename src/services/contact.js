import { requestJson } from './http'

/** POST the contact form to /api/contact (delivered by email server-side). */
export function sendContactMessage(values, { signal } = {}) {
  return requestJson('/api/contact', { method: 'POST', body: values, signal })
}

/** Pre-filled mailto: link — the fallback when the form can't be delivered. */
export function buildMailtoLink(email, { name = '', subject = '', message = '' } = {}) {
  const body = [message.trim(), name.trim() ? `\n— ${name.trim()}` : ''].join('')
  const query = [
    subject.trim() && `subject=${encodeURIComponent(subject.trim())}`,
    body.trim() && `body=${encodeURIComponent(body)}`,
  ]
    .filter(Boolean)
    .join('&')
  return `mailto:${email}${query ? `?${query}` : ''}`
}
