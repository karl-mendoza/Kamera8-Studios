/**
 * Contact form validation — shared by the browser form and the /api/contact
 * handler so both sides enforce exactly the same rules.
 */
export const CONTACT_LIMITS = { name: 100, email: 254, message: 5000 }

/** What an inquiry can be for, as the form offers it. */
export const SERVICES = ['Photography', 'Videography', 'Both']
export const EVENT_TYPES = ['Wedding', 'Elopement', 'Engagement Session']
const SERVICE_NAMES = { Photography: 'Photography', Videography: 'Videography', Both: 'Photography & videography' }

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/** Whether `value` is a day on the calendar written as a date field gives it (YYYY-MM-DD). */
export function isCalendarDate(value) {
  if (!DATE_PATTERN.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
}

export function normalizeContact(values = {}) {
  const normalized = {
    name: String(values.name ?? '').trim(),
    email: String(values.email ?? '').trim(),
    date: String(values.date ?? '').trim(),
    service: String(values.service ?? '').trim(),
    message: String(values.message ?? '').trim(),
  }
  const eventType = String(values.eventType ?? '').trim()
  if (eventType) normalized.eventType = eventType
  return normalized
}

/** @returns {Record<string, string>} field → error message (empty object when valid) */
export function validateContact(values = {}) {
  const { name, email, date, service, eventType, message } = normalizeContact(values)
  const errors = {}

  if (name.length < 2) errors.name = 'Please enter your name.'
  else if (name.length > CONTACT_LIMITS.name) errors.name = `Please keep your name under ${CONTACT_LIMITS.name} characters.`

  if (!EMAIL_PATTERN.test(email) || email.length > CONTACT_LIMITS.email) errors.email = 'Please enter a valid email address.'

  // The date is optional: not every couple has one yet.
  if (date && !isCalendarDate(date)) errors.date = 'Please enter a valid date.'

  if (!SERVICES.includes(service)) errors.service = 'Please choose a service.'
  if (eventType && !EVENT_TYPES.includes(eventType)) errors.eventType = 'Please choose a valid event type.'

  if (message.length < 10) errors.message = 'Please write a message of at least 10 characters.'
  else if (message.length > CONTACT_LIMITS.message) errors.message = `Please keep your message under ${CONTACT_LIMITS.message} characters.`

  return errors
}

/** A date field's value (YYYY-MM-DD) as people write it: 14 June 2027. */
export function formatDate(value) {
  if (!isCalendarDate(value)) return ''
  const [year, month, day] = value.split('-').map(Number)
  return `${day} ${MONTHS[month - 1]} ${year}`
}

/** A service as an email names it: "Both" reads as "Photography & videography". */
export const serviceName = (service) => SERVICE_NAMES[service] ?? service

/** What an inquiry is for, in a few words, for its email's subject. */
export function inquiryTopic({ eventType = '', service = '', date = '' } = {}) {
  return [EVENT_TYPES.includes(eventType) ? eventType : '', SERVICE_NAMES[service], formatDate(date)].filter(Boolean).join(' · ')
}
