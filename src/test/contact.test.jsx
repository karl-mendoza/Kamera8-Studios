import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { jsonResponse, routeFetch } from './fetchMock'
import { mockReducedMotion } from './reducedMotion'
import { renderApp } from './renderApp'

async function fillForm(user) {
  await user.type(await screen.findByLabelText('Name'), 'Ada Lovelace')
  await user.type(screen.getByLabelText('Email'), 'ada@example.com')
  await user.click(screen.getByRole('radio', { name: 'Photography' }))
  fireEvent.change(screen.getByLabelText('Wedding or event date'), { target: { value: '2027-06-14' } })
  await user.type(screen.getByLabelText('Message'), 'We would love to talk about our wedding photography.')
}

const contactCalls = () => fetch.mock.calls.filter(([url]) => String(url) === '/api/contact')

describe('contact page', () => {
  it('responds to reduced motion changes without replaying the drawing', async ({ onTestFinished }) => {
    const reduce = mockReducedMotion(onTestFinished)

    renderApp('/contact')
    const lake = await screen.findByRole('img', { name: /two kayakers/i }, { timeout: 5000 })
    await waitFor(() => expect(lake).toHaveAttribute('data-play', 'on'))
    expect(lake).not.toHaveAttribute('data-drawn')
    reduce(true)
    expect(lake).toHaveAttribute('data-play', 'static')
    reduce(false)
    expect(lake).toHaveAttribute('data-play', 'on')
    expect(lake).toHaveAttribute('data-drawn')
  })

  it('validates the form before sending', async () => {
    const user = userEvent.setup()
    renderApp('/contact')

    expect(await screen.findByRole('heading', { level: 1, name: /capture your story/i }, { timeout: 5000 })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: /send inquiry/i }))

    expect(screen.getByLabelText('Name')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Name')).toHaveFocus()
    expect(screen.getByText('Please enter your name.')).toBeInTheDocument()
    expect(screen.getByText('Please enter a valid email address.')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Photography' })).toHaveAccessibleDescription('Please choose a service.')
    expect(screen.getByLabelText('Wedding or event date')).not.toHaveAttribute('aria-invalid') // optional
    expect(contactCalls()).toHaveLength(0)

    await user.type(screen.getByLabelText('Email'), 'not-an-email')
    await user.tab()
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Please enter a valid email address.')
  })

  it('sends the message and confirms', async () => {
    const user = userEvent.setup()
    fetch.mockImplementation(routeFetch({ '/api/contact': () => jsonResponse({ ok: true }) }))
    renderApp('/contact')

    await fillForm(user)
    await user.click(screen.getByRole('button', { name: /send inquiry/i }))

    expect(await screen.findByRole('heading', { name: 'Thank you, Ada.' })).toBeInTheDocument()
    const [, init] = contactCalls()[0]
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body)).toEqual({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      date: '2027-06-14',
      service: 'Photography',
      message: 'We would love to talk about our wedding photography.',
      website: '',
    })

    await user.click(screen.getByRole('button', { name: /send another inquiry/i }))
    expect(await screen.findByLabelText('Name')).toHaveValue('')
    expect(screen.getByRole('radio', { name: 'Photography' })).not.toBeChecked()
  })

  it('includes the selected event type in the inquiry and resets it after sending', async () => {
    const user = userEvent.setup()
    fetch.mockImplementation(routeFetch({ '/api/contact': () => jsonResponse({ ok: true }) }))
    renderApp('/contact')
    await fillForm(user)
    const event = screen.getByRole('radio', { name: 'Engagement Session' })
    await user.click(event)
    await user.click(screen.getByRole('button', { name: /send inquiry/i }))
    await user.click(await screen.findByRole('button', { name: /send another inquiry/i }))
    expect(JSON.parse(contactCalls()[0][1].body).eventType).toBe('Engagement Session')
    expect(await screen.findByRole('radio', { name: 'Engagement Session' })).not.toBeChecked()
  })

  it('offers a pre-filled email when the form is not connected', async () => {
    const user = userEvent.setup()
    renderApp('/contact') // default mock: 503 NOT_CONFIGURED

    await fillForm(user)
    await user.click(screen.getByRole('button', { name: /send inquiry/i }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/isn’t connected to an inbox/i)
    const link = within(alert).getByRole('link', { name: /email us instead/i })
    expect(link.getAttribute('href')).toBe(
      `mailto:hello@example.com?subject=${encodeURIComponent('Inquiry: Photography · 14 June 2027')}&body=${encodeURIComponent(
        'We would love to talk about our wedding photography.\n\nService: Photography\nDate: 14 June 2027\n\n— Ada Lovelace',
      )}`,
    )
  })

  it('shows field errors returned by the server', async () => {
    const user = userEvent.setup()
    fetch.mockImplementation(
      routeFetch({
        '/api/contact': () =>
          jsonResponse(
            { error: { code: 'VALIDATION_ERROR', message: 'Check the fields.', fields: { email: 'This address bounced.' } } },
            422,
          ),
      }),
    )
    renderApp('/contact')
    await fillForm(user)
    await user.click(screen.getByRole('button', { name: /send inquiry/i }))
    expect(await screen.findByText('This address bounced.')).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true')
  })
})
