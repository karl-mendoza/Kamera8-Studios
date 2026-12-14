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
import { CONTACT_LIMITS, EVENT_TYPES, SERVICES, validateContact } from '@/utils/validation'
import { cn } from '@/utils/cn'

const EMPTY = { name: '', email: '', date: '', service: '', eventType: '', message: '' }
const FIELDS = ['name', 'email', 'service', 'date', 'eventType', 'message']
const EVERY_FIELD_TOUCHED = Object.fromEntries(FIELDS.map((field) => [field, true]))

const FAILURE_MESSAGES = {
  NOT_CONFIGURED: 'Our online form isn’t connected to an inbox yet — please send your inquiry by email instead.',
  API_UNAVAILABLE: 'Our online form isn’t available right now — please send your inquiry by email instead.',
  NETWORK_ERROR: 'We couldn’t reach the server. Check your connection and try again, or email us directly.',
  TIMEOUT: 'Sending took too long. Please try again, or email us directly.',
  RATE_LIMITED: 'You’ve sent several messages recently. Please try again later, or email us directly.',
}

/** Today in the visitor's own time zone, as a date field writes it (YYYY-MM-DD): the earliest date offered. */
const today = () => {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}

function FieldError({ id, error }) {
  return (
    <p id={`${id}-error`} className={cn('mt-2 min-h-5 text-sm text-destructive', !error && 'invisible')}>
      {error || ' '}
    </p>
  )
}

function Field({ id, label, error, className, children }) {
  return (
    <div className={cn('group/field', className)}>
      <Label htmlFor={id} className="transition-colors group-focus-within/field:text-foreground">
        {label}
      </Label>
      {children}
      <FieldError id={id} error={error} />
    </div>
  )
}

/** A small choice group: radio buttons keep the chips usable with arrow keys and assistive technology. */
function ChoiceGroup({ id, name, label, choices, value, error, disabled, onChange, onBlur, firstRef }) {
  return (
    <fieldset className="group/field min-w-0" aria-describedby={`${id}-error`} disabled={disabled}>
      <legend className="label-caps text-muted-foreground transition-colors group-focus-within/field:text-foreground">{label}</legend>
      <div className="mt-3 flex flex-wrap gap-2">
        {choices.map((choice, index) => (
          <label key={choice} className="relative cursor-pointer has-disabled:cursor-not-allowed">
            <input
              ref={index === 0 ? firstRef : undefined}
              type="radio"
              name={name}
              value={choice}
              checked={value === choice}
              onChange={() => onChange(choice)}
              onBlur={onBlur}
              aria-describedby={`${id}-error`}
              data-invalid={error ? '' : undefined}
              className="peer sr-only"
            />
            <span
              className={cn(
                'inline-flex h-10 items-center rounded-full border px-4 text-sm transition-[background-color,border-color,color] duration-300',
                'border-input text-foreground hover:border-foreground/60',
                'peer-checked:border-foreground peer-checked:bg-foreground peer-checked:text-background',
                'peer-focus-visible:ring-2 peer-focus-visible:ring-foreground/40 peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-background',
                'peer-data-invalid:border-destructive peer-disabled:opacity-50',
              )}
            >
              {choice}
            </span>
          </label>
        ))}
      </div>
      <FieldError id={id} error={error} />
    </fieldset>
  )
}

/** Inquiry form: client + server validation, honeypot, and an email fallback. */
export function ContactForm({ className }) {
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

  const change = (field, value) => {
    setValues((current) => ({ ...current, [field]: value }))
    if (serverErrors[field]) setServerErrors((current) => ({ ...current, [field]: undefined }))
  }
  const touch = (field) => setTouched((current) => ({ ...current, [field]: true }))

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
    onChange: (event) => change(field, event.target.value),
    onBlur: () => touch(field),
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
      setTouched(EVERY_FIELD_TOUCHED)
      focusFirstInvalid(currentErrors)
      return
    }

    const website = new FormData(event.currentTarget).get('website') ?? ''
    setStatus('submitting')
    setFailure(null)
    try {
      const { eventType, ...contactValues } = values
      await sendContactMessage({ ...contactValues, ...(eventType ? { eventType } : {}), website })
      setStatus('success')
    } catch (error) {
      if (error?.code === 'VALIDATION_ERROR' && error.fields) {
        setServerErrors(error.fields)
        setStatus('idle')
        // Wait for the fields to be re-enabled before moving focus.
        requestAnimationFrame(() => focusFirstInvalid(error.fields))
        return
      }
      setFailure(FAILURE_MESSAGES[error?.code] ?? error?.message ?? 'Your inquiry could not be sent.')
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
          className={cn('flex min-h-[26rem] flex-col items-start justify-center', className)}
        >
          <span className="mb-8 flex size-14 items-center justify-center rounded-full border border-foreground">
            <Check className="size-6" strokeWidth={1.25} />
          </span>
          <h2 className="font-display text-4xl leading-tight md:text-5xl">
            Thank you{values.name.trim() ? `, ${values.name.trim().split(/\s+/)[0]}` : ''}.
          </h2>
          <p className="mt-4 max-w-md leading-relaxed text-muted-foreground">
            Your inquiry is on its way. {site.responseTime}
          </p>
          <Button variant="outline" className="mt-10" onClick={reset}>
            Send another inquiry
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
          aria-label="Inquiry form"
          className={cn('@container space-y-4', className)}
        >
          <div className="grid gap-x-8 gap-y-4 @[26rem]:grid-cols-2">
            <Field id={fieldId('name')} label="Name" error={errorFor('name')}>
              <Input autoComplete="name" placeholder="Your full name" {...fieldProps('name')} />
            </Field>
            <Field id={fieldId('email')} label="Email" error={errorFor('email')}>
              <Input type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" {...fieldProps('email')} />
            </Field>
          </div>
          <div className="grid gap-x-8 gap-y-4 @[34rem]:grid-cols-[auto_minmax(12rem,1fr)] @[34rem]:items-start">
            <ChoiceGroup
              id={fieldId('service')}
              name="service"
              label="Service"
              choices={SERVICES}
              value={values.service}
              error={errorFor('service')}
              disabled={status === 'submitting'}
              onChange={(service) => change('service', service)}
              onBlur={() => touch('service')}
              firstRef={(node) => {
                refs.current.service = node
              }}
            />
            <Field id={fieldId('date')} label="Wedding or event date" error={errorFor('date')}>
              <Input type="date" min={today()} data-empty={values.date ? undefined : ''} className="data-empty:text-muted-foreground" {...fieldProps('date')} />
            </Field>
          </div>
          <ChoiceGroup
            id={fieldId('eventType')}
            name="eventType"
            label="Type of event"
            choices={EVENT_TYPES}
            value={values.eventType}
            error={errorFor('eventType')}
            disabled={status === 'submitting'}
            onChange={(eventType) => change('eventType', eventType)}
            onBlur={() => touch('eventType')}
            firstRef={(node) => {
              refs.current.eventType = node
            }}
          />
          <Field id={fieldId('message')} label="Message" error={errorFor('message')}>
            <Textarea placeholder="Tell us about your day, the place and what you have in mind." rows={4} className="min-h-32" {...fieldProps('message')} />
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

          <div className="flex flex-col-reverse gap-5 @[30rem]:flex-row @[30rem]:items-center @[30rem]:justify-between">
            <p className="text-xs leading-relaxed text-muted-foreground">Your details are only used to reply to your inquiry.</p>
            <Button type="submit" size="lg" disabled={status === 'submitting'} className="sm:min-w-48">
              {status === 'submitting' ? (
                <>
                  <Spinner className="size-4" /> Sending…
                </>
              ) : (
                <>
                  Send Inquiry <ArrowRight />
                </>
              )}
            </Button>
          </div>
        </motion.form>
      )}
    </AnimatePresence>
  )
}
