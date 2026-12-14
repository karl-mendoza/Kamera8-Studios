import { EVENT_TYPES, formatDate, inquiryTopic, serviceName } from '@/utils/validation'
import { requestJson } from './http'

/** POST the contact form to /api/contact (delivered by email server-side). */
export function sendContactMessage(values, { signal } = {}) {
  return requestJson('/api/contact', { method: 'POST', body: values, signal })
}

/** Pre-filled mailto: link — the fallback when the form can't be delivered. */
export function buildMailtoLink(email, { name = '', eventType = '', service = '', date = '', message = '' } = {}) {
  const topic = inquiryTopic({ eventType, service, date })
  const details = [EVENT_TYPES.includes(eventType) && `Event type: ${eventType}`, service && `Service: ${serviceName(service)}`, formatDate(date) && `Date: ${formatDate(date)}`]
  const body = [message.trim(), details.filter(Boolean).join('\n'), name.trim() && `— ${name.trim()}`].filter(Boolean).join('\n\n')
  const query = [topic && `subject=${encodeURIComponent(`Inquiry: ${topic}`)}`, body && `body=${encodeURIComponent(body)}`]
    .filter(Boolean)
    .join('&')
  return query ? `mailto:${email}?${query}` : `mailto:${email}`
}
