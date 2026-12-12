import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { renderApp } from './renderApp'

const desktopNav = () => screen.getAllByRole('navigation', { name: 'Main' })[0]

describe('site shell', () => {
  it('renders the home page: hero, featured work, about and social sections', async () => {
    renderApp('/')
    expect(screen.getByRole('heading', { level: 1, name: 'Stories told in light & motion' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /explore work/i })).toHaveAttribute('href', '/work')

    expect(await screen.findByRole('link', { name: 'Blue Hour — view photo' })).toHaveAttribute(
      'href',
      '/work?view=sample-blue-hour',
    )
    expect(screen.getByRole('link', { name: 'Open Road — play film' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /less like pictures/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /follow the work as it happens/i })).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Latest posts' }).children).toHaveLength(6)
    // Sample imagery is credited.
    expect(screen.getByText(/sample imagery from unsplash/i)).toBeInTheDocument()
  })

  it('has the full navigation that moves between pages', async () => {
    const user = userEvent.setup()
    renderApp('/')
    const nav = desktopNav()
    expect(within(nav).getAllByRole('link').map((link) => link.textContent).filter(Boolean)).toEqual(['Home', 'About', 'Weddings', 'Work', 'Engagements', 'Contact'])

    await user.click(within(nav).getByRole('link', { name: 'Work' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Work' })).toBeInTheDocument()
    expect(within(desktopNav()).getByRole('link', { name: 'Work' })).toHaveAttribute('aria-current', 'page')
    await waitFor(() => expect(document.title).toMatch(/^Work — /))

    await user.click(within(desktopNav()).getByRole('link', { name: 'Contact' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Contact' })).toBeInTheDocument()
  })

  it('opens the mobile menu as a dialog and closes it after navigating', async () => {
    const user = userEvent.setup()
    renderApp('/')
    await user.click(screen.getByRole('button', { name: 'Open menu' }))
    const dialog = await screen.findByRole('dialog', { name: 'Menu' })
    expect(within(dialog).getByRole('link', { name: /hello@example\.com/ })).toHaveAttribute('href', 'mailto:hello@example.com')

    await user.click(within(dialog).getByRole('link', { name: /contact/i }))
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Menu' })).not.toBeInTheDocument())
    expect(await screen.findByRole('heading', { level: 1, name: 'Contact' })).toBeInTheDocument()
  })

  it('shows a not-found page for unknown routes', async () => {
    renderApp('/does-not-exist')
    expect(await screen.findByRole('heading', { name: /this frame is missing/i })).toBeInTheDocument()
    await waitFor(() => expect(document.title).toMatch(/page not found/i))
    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute('content', 'noindex')
  })

  it('does not request portfolio media on pages that do not show it', async () => {
    renderApp('/contact')
    await screen.findByRole('heading', { level: 1, name: 'Contact' })
    expect(fetch).not.toHaveBeenCalled()
  })
})

describe('new pages', () => {
  it.each([
    ['/about', 'About'],
    ['/weddings', 'Weddings'],
    ['/engagements', 'Engagements'],
    ['/disclaimer', 'Disclaimer'],
  ])('renders %s', async (path, heading) => {
    renderApp(path)
    // Each page's code loads on first visit, which can take more than a second when the machine is busy.
    expect(await screen.findByRole('heading', { level: 1, name: heading }, { timeout: 5000 })).toBeInTheDocument()
  })
})
