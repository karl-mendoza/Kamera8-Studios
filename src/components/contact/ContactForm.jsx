import { ArrowRight, Check, Mail } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useId, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { PrefetchLink } from '@/components/navigation/PrefetchLink'
import { Input, Textarea } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { EASE_OUT_EXPO } from '@/utils/motion'
import { Marked } from '@/components/ui/marked'
import { Spinner } from '@/components/ui/spinner'
import { site } from '@/data/site'
import { buildMailtoLink, sendContactMessage } from '@/services/contact'
import { CONTACT_LIMITS, EVENT_TYPES, SERVICES, validateContact } from '@/utils/validation'
import { cn } from '@/utils/cn'
import { useI18n } from '@/i18n/useI18n'

const EMPTY = { name: '', email: '', date: '', service: '', eventType: '', message: '' }
const FIELDS = ['name', 'email', 'service', 'date', 'eventType', 'message']
const EVERY_FIELD_TOUCHED = Object.fromEntries(FIELDS.map((field) => [field, true]))

const FAILURE_KEYS = {
  NOT_CONFIGURED: 'contact.failure.notConfigured',
  API_UNAVAILABLE: 'contact.failure.unavailable',
  NETWORK_ERROR: 'contact.failure.network',
  TIMEOUT: 'contact.failure.timeout',
  RATE_LIMITED: 'contact.failure.rateLimited',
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
function ChoiceGroup({ id, name, label, choices, value, error, disabled, onChange, onBlur, firstRef, choiceLabel }) {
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
              {choiceLabel ? choiceLabel(choice) : choice}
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
  const { t } = useI18n()
  const id = useId()
  const [values, setValues] = useState(EMPTY)
  const [touched, setTouched] = useState({})
  const [serverErrors, setServerErrors] = useState({})
  const [status, setStatus] = useState('idle') // idle | submitting | success | error
  const [failure, setFailure] = useState(null)
  const refs = useRef({})

  const errors = validateContact(values)
  const errorFor = (field) => {
    const message = serverErrors[field] || (touched[field] ? errors[field] : undefined)
    if (!message) return undefined
    if (message === 'Please enter your name.') return t('contact.error.name')
    if (message.startsWith('Please keep your name under')) return t('contact.error.nameLong', { max: CONTACT_LIMITS.name })
    if (message === 'Please enter a valid email address.') return t('contact.error.email')
    if (message === 'Please enter a valid date.') return t('contact.error.date')
    if (message === 'Please choose a service.') return t('contact.error.service')
    if (message === 'Please choose a valid event type.') return t('contact.error.event')
    if (message === 'Please write a message of at least 10 characters.') return t('contact.error.messageShort')
    if (message.startsWith('Please keep your message under')) return t('contact.error.messageLong', { max: CONTACT_LIMITS.message })
    return message
  }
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
      setFailure(t(FAILURE_KEYS[error?.code] ?? 'contact.failure.generic'))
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
            {t('contact.thankYou', { person: values.name.trim() ? `, ${values.name.trim().split(/\s+/)[0]}` : '' })}
          </h2>
          <p className="mt-4 max-w-md leading-relaxed text-muted-foreground">
            {t('contact.sent', { responseTime: t('contact.responseTime') })}
          </p>
          <Button variant="outline" className="mt-10" onClick={reset}>
            {t('contact.sendAnother')}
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
          aria-label={t('contact.form')}
          className={cn('@container space-y-4', className)}
        >
          <div className="grid gap-x-8 gap-y-4 @[26rem]:grid-cols-2">
            <Field id={fieldId('name')} label={t('contact.name')} error={errorFor('name')}>
              <Input autoComplete="name" placeholder={t('contact.fullName')} {...fieldProps('name')} />
            </Field>
            <Field id={fieldId('email')} label={t('contact.email')} error={errorFor('email')}>
              <Input type="email" inputMode="email" autoComplete="email" placeholder="you@example.com" {...fieldProps('email')} />
            </Field>
          </div>
          <div className="grid gap-x-8 gap-y-4 @[34rem]:grid-cols-[auto_minmax(12rem,1fr)] @[34rem]:items-start">
            <ChoiceGroup
              id={fieldId('service')}
              name="service"
              label={t('contact.service')}
              choices={SERVICES}
              choiceLabel={(choice) => t(`contact.service.${choice === 'Photography' ? 'photo' : choice === 'Videography' ? 'video' : 'both'}`)}
              value={values.service}
              error={errorFor('service')}
              disabled={status === 'submitting'}
              onChange={(service) => change('service', service)}
              onBlur={() => touch('service')}
              firstRef={(node) => {
                refs.current.service = node
              }}
            />
            <Field id={fieldId('date')} label={t('contact.date')} error={errorFor('date')}>
              <Input type="date" min={today()} data-empty={values.date ? undefined : ''} className="data-empty:text-muted-foreground" {...fieldProps('date')} />
            </Field>
          </div>
          <ChoiceGroup
            id={fieldId('eventType')}
            name="eventType"
            label={t('contact.eventType')}
            choices={EVENT_TYPES}
            choiceLabel={(choice) => t(`contact.event.${choice === 'Wedding' ? 'wedding' : choice === 'Elopement' ? 'elopement' : 'engagement'}`)}
            value={values.eventType}
            error={errorFor('eventType')}
            disabled={status === 'submitting'}
            onChange={(eventType) => change('eventType', eventType)}
            onBlur={() => touch('eventType')}
            firstRef={(node) => {
              refs.current.eventType = node
            }}
          />
          <Field id={fieldId('message')} label={t('contact.message')} error={errorFor('message')}>
            <Textarea placeholder={t('contact.messagePlaceholder')} rows={4} className="min-h-32" {...fieldProps('message')} />
          </Field>

          {/* Honeypot for bots — hidden from people and assistive technology. */}
          <div className="hidden" aria-hidden="true">
            <label htmlFor={`${id}-website`}>{t('contact.website')}</label>
            <input id={`${id}-website`} type="text" name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
          </div>

          <div aria-live="polite">
            {status === 'error' && failure ? (
              <div role="alert" className="flex flex-col gap-3 border-l border-destructive pl-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-foreground">{failure}</p>
                <a href={mailto} className="label-caps link-underline inline-flex shrink-0 items-center gap-2">
                  <Mail className="size-3.5" /> {t('contact.emailInstead')}
                </a>
              </div>
            ) : null}
          </div>

          <div className="flex flex-col-reverse gap-5 @[30rem]:flex-row @[30rem]:items-center @[30rem]:justify-between">
            <p className="text-xs leading-relaxed text-muted-foreground">
              <Marked
                text={t('contact.privacy', { studio: site.name })}
                render={(words) => (
                  <PrefetchLink to="/privacy-policy" className="text-foreground underline underline-offset-2">
                    {words}
                  </PrefetchLink>
                )}
              />
            </p>
            <Button type="submit" size="lg" disabled={status === 'submitting'} className="sm:min-w-48">
              {status === 'submitting' ? (
                <>
                  <Spinner className="size-4" /> {t('contact.sending')}
                </>
              ) : (
                <>
                  {t('contact.send')} <ArrowRight />
                </>
              )}
            </Button>
          </div>
        </motion.form>
      )}
    </AnimatePresence>
  )
}
