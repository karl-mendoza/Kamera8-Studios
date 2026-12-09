/**
 * Contact form validation — shared by the browser form and the /api/contact
 * handler so both sides enforce exactly the same rules.
 */
export const CONTACT_LIMITS = { name: 100, email: 254, subject: 150, message: 5000 }

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function normalizeContact(values = {}) {
  return {
    name: String(values.name ?? '').trim(),
    email: String(values.email ?? '').trim(),
    // Subjects end up in email headers: strip line breaks.
    subject: String(values.subject ?? '').replace(/[\r\n]+/g, ' ').trim(),
    message: String(values.message ?? '').trim(),
  }
}

/** @returns {Record<string, string>} field → error message (empty object when valid) */
export function validateContact(values = {}) {
  const { name, email, subject, message } = normalizeContact(values)
  const errors = {}

  if (name.length < 2) errors.name = 'Please enter your name.'
  else if (name.length > CONTACT_LIMITS.name) errors.name = `Please keep your name under ${CONTACT_LIMITS.name} characters.`

  if (!EMAIL_PATTERN.test(email) || email.length > CONTACT_LIMITS.email) errors.email = 'Please enter a valid email address.'

  if (subject.length < 3) errors.subject = 'Please add a short subject.'
  else if (subject.length > CONTACT_LIMITS.subject) errors.subject = `Please keep the subject under ${CONTACT_LIMITS.subject} characters.`

  if (message.length < 10) errors.message = 'Please write a message of at least 10 characters.'
  else if (message.length > CONTACT_LIMITS.message) errors.message = `Please keep your message under ${CONTACT_LIMITS.message} characters.`

  return errors
}
