import { ArrowRight, Check, Mail } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useId, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input, Textarea } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { EASE_OUT_EXPO } from '@/utils/motion'
import { Spinner } from '@/components/ui/spinner'
import { site } from '@/data/site'
import { buildMailtoLink, sendContactMessage } from '@/services/contact'
import { CONTACT_LIMITS, validateContact } from '@/utils/validation'
import { cn } from '@/utils/cn'

const EMPTY = { name: '', email: '', subject: '', message: '' }
const FIELDS = ['name', 'email', 'subject', 'message']

const FAILURE_MESSAGES = {
  NOT_CONFIGURED: 'Our online form isn’t connected to an inbox yet — please send your message by email instead.',
  API_UNAVAILABLE: 'Our online form isn’t available right now — please send your message by email instead.',
  NETWORK_ERROR: 'We couldn’t reach the server. Check your connection and try again, or email us directly.',
  TIMEOUT: 'Sending took too long. Please try again, or email us directly.',
  RATE_LIMITED: 'You’ve sent several messages recently. Please try again later, or email us directly.',
}

function Field({ id, label, error, counter, children }) {
  return (
    <div className="group/field">
      <div className="flex items-baseline justify-between gap-4">
        <Label htmlFor={id} className="transition-colors group-focus-within/field:text-foreground">
          {label}
        </Label>
        {counter}
      </div>
      {children}
      <p id={`${id}-error`} className={cn('mt-2 min-h-5 text-sm text-destructive', !error && 'invisible')}>
        {error || ' '}
      </p>
    </div>
  )
}

/** Contact form: client + server validation, honeypot, and an email fallback. */
export function ContactForm() {
  const id = useId()
  const [values, setValues] = useState(EMPTY)
  const [touched, setTouched] = useState({})
  const [serverErrors, setServerErrors] = useState({})
  const [status, setStatus] = useState('idle') // idle | submitting | success | error
  const [failure, setFailure] = useState(null)
  const refs = useRef({})

  const errors = validateContact(values)
  const errorFor = (field) => serverErrors[field] || (touched[field] ? errors[field] : undefined)
  const fieldId = (field) => `${id}-${field}`

  const fieldProps = (field) => ({
    id: fieldId(field),
    name: field,
    value: values[field],
    maxLength: CONTACT_LIMITS[field],
    'aria-invalid': errorFor(field) ? true : undefined,
    'aria-describedby': `${fieldId(field)}-error`,
    ref: (node) => {
      refs.current[field] = node
    },
    onChange: (event) => {
      const { value } = event.target
      setValues((current) => ({ ...current, [field]: value }))
      if (serverErrors[field]) setServerErrors((current) => ({ ...current, [field]: undefined }))
    },
    onBlur: () => setTouched((current) => ({ ...current, [field]: true })),
    disabled: status === 'submitting',
  })

  const focusFirstInvalid = (fieldErrors) => {
    const first = FIELDS.find((field) => fieldErrors[field])
    if (first) refs.current[first]?.focus()
  }

  const onSubmit = async (event) => {
    event.preventDefault()
    if (status === 'submitting') return
    const currentErrors = validateContact(values)
    if (Object.keys(currentErrors).length > 0) {
      setTouched({ name: true, email: true, subject: true, message: true })
      focusFirstInvalid(currentErrors)
      return
    }

    const website = new FormData(event.currentTarget).get('website') ?? ''
    setStatus('submitting')
    setFailure(null)
    try {
      await sendContactMessage({ ...values, website })
      setStatus('success')
    } catch (error) {
      if (error?.code === 'VALIDATION_ERROR' && error.fields) {
        setServerErrors(error.fields)
        setStatus('idle')
        // Wait for the fields to be re-enabled before moving focus.
        requestAnimationFrame(() => focusFirstInvalid(error.fields))
        return
      }
      setFailure(FAILURE_MESSAGES[error?.code] ?? error?.message ?? 'Your message could not be sent.')
      setStatus('error')
    }
  }

  const reset = () => {
    setValues(EMPTY)
    setTouched({})
    setServerErrors({})
    setFailure(null)
    setStatus('idle')
  }

  const mailto = buildMailtoLink(site.email, values)

  return (
    <AnimatePresence mode="wait" initial={false}>
      {status === 'success' ? (
        <motion.div
          key="success"
          role="status"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.7, ease: EASE_OUT_EXPO }}
          className="flex min-h-[28rem] flex-col items-start justify-center"
        >
          <span className="mb-8 flex size-14 items-center justify-center rounded-full border border-foreground">
            <Check className="size-6" strokeWidth={1.25} />
          </span>
          <h2 className="font-display text-4xl leading-tight md:text-5xl">
            Thank you{values.name.trim() ? `, ${values.name.trim().split(/\s+/)[0]}` : ''}.
          </h2>
          <p className="mt-4 max-w-md leading-relaxed text-muted-foreground">
            Your message is on its way. {site.responseTime}
          </p>
          <Button variant="outline" className="mt-10" onClick={reset}>
            Send another message
          </Button>
        </motion.div>
      ) : (
        <motion.form
          key="form"
          noValidate
          onSubmit={onSubmit}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.35 }}
          aria-label="Contact form"
          className="space-y-6"
        >
          <div className="grid gap-x-8 gap-y-6 md:grid-cols-2">
            <Field id={fieldId('name')} label="Name" error={errorFor('name')}>
              <Input autoComplete="name" placeholder="Your full name" {...fieldProps('name')} />
            </Field>
            <Field id={fieldId('email')} label="Email" error={errorFor('email')}>
              <Input type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" {...fieldProps('email')} />
            </Field>
          </div>
          <Field id={fieldId('subject')} label="Subject" error={errorFor('subject')}>
            <Input autoComplete="off" placeholder="Wedding, portrait session, brand film…" {...fieldProps('subject')} />
          </Field>
          <Field
            id={fieldId('message')}
            label="Message"
            error={errorFor('message')}
            counter={
              <span className="text-xs text-muted-foreground tabular-nums" aria-hidden="true">
                {values.message.length} / {CONTACT_LIMITS.message}
              </span>
            }
          >
            <Textarea placeholder="Tell us about the date, the place and what you have in mind." rows={6} {...fieldProps('message')} />
          </Field>

          {/* Honeypot for bots — hidden from people and assistive technology. */}
          <div className="hidden" aria-hidden="true">
            <label htmlFor={`${id}-website`}>Website</label>
            <input id={`${id}-website`} type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
          </div>

          <div aria-live="polite">
            {status === 'error' && failure ? (
              <div role="alert" className="flex flex-col gap-3 border-l border-destructive pl-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-foreground">{failure}</p>
                <a href={mailto} className="label-caps link-underline inline-flex shrink-0 items-center gap-2">
                  <Mail className="size-3.5" /> Email us instead
                </a>
              </div>
            ) : null}
          </div>

          <div className="flex flex-col-reverse gap-6 pt-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs leading-relaxed text-muted-foreground">
              Your details are only used to reply to your enquiry.
            </p>
            <Button type="submit" size="lg" disabled={status === 'submitting'} className="sm:min-w-48">
              {status === 'submitting' ? (
                <>
                  <Spinner className="size-4" /> Sending…
                </>
              ) : (
                <>
                  Send Message <ArrowRight />
                </>
              )}
            </Button>
          </div>
        </motion.form>
      )}
    </AnimatePresence>
  )
}
