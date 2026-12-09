import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { igItem, jsonResponse, routeFetch } from './fetchMock'
import { renderApp } from './renderApp'

const titlesIn = (list) => within(list).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)

describe('work page — sample portfolio', () => {
  it('shows a masonry gallery with working category filters', async () => {
    const user = userEvent.setup()
    const { router } = renderApp('/work')

    const gallery = await screen.findByRole('list', { name: 'All Work — portfolio' })
    // Infinite scroll keeps revealing pages while the sentinel is in view (always, in jsdom).
    await waitFor(() => expect(within(gallery).getAllByRole('listitem')).toHaveLength(37))

    const filters = screen.getByRole('group', { name: /filter work by category/i })
    expect(within(filters).getAllByRole('button').map((button) => button.firstChild.textContent)).toEqual([
      'All Work',
      'Photography',
      'Videography',
      'Events',
      'Portraits',
      'Lifestyle',
    ])

    await user.click(within(filters).getByRole('button', { name: /portraits/i }))
    expect(router.state.location.search).toBe('?category=portraits')
    expect(within(filters).getByRole('button', { name: /portraits/i })).toHaveAttribute('aria-pressed', 'true')
    const portraits = await screen.findByRole('list', { name: 'Portraits — portfolio' })
    const titles = titlesIn(portraits)
    expect(titles.some((title) => title.startsWith('Blue Hour'))).toBe(true)
    expect(titles.some((title) => title.startsWith('Time Pieces'))).toBe(false)

    await user.click(within(filters).getByRole('button', { name: /videography/i }))
    const films = await screen.findByRole('list', { name: 'Videography — portfolio' })
    expect(within(films).getAllByRole('listitem')).toHaveLength(5)
  })

  it('opens a photo full screen, navigates with the keyboard and closes', async () => {
    const user = userEvent.setup()
    const { router } = renderApp('/work')

    await user.click(await screen.findByRole('button', { name: 'Blue Hour — view photo' }))
    const dialog = await screen.findByRole('dialog', { name: 'Blue Hour' })
    expect(router.state.location.search).toBe('?view=sample-blue-hour')
    expect(within(dialog).getByRole('img', { name: /blue-violet backdrop/i })).toHaveAttribute('srcset')

    await user.keyboard('{ArrowRight}')
    expect(await screen.findByRole('dialog', { name: 'Something Borrowed' })).toBeInTheDocument()
    expect(router.state.location.search).toBe('?view=sample-something-borrowed')

    await user.click(within(screen.getByRole('dialog')).getAllByRole('button', { name: 'Previous' })[0])
    expect(await screen.findByRole('dialog', { name: 'Blue Hour' })).toBeInTheDocument()

    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(router.state.location.search).toBe('')
  })

  it('plays films in the custom video player', async () => {
    const user = userEvent.setup()
    renderApp('/work?category=videography')

    await user.click(await screen.findByRole('button', { name: 'Open Road — play film' }))
    const dialog = await screen.findByRole('dialog', { name: 'Open Road' })
    const video = dialog.querySelector('video')
    expect(video.getAttribute('src')).toContain('41576-720.mp4')
    expect(video).toHaveAttribute('playsinline')
    await waitFor(() => expect(HTMLMediaElement.prototype.play).toHaveBeenCalled())

    await user.click(await within(dialog).findByRole('button', { name: /^pause/i }))
    expect(video.paused).toBe(true)
    expect(within(dialog).getByRole('button', { name: /^play/i })).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: /^mute/i }))
    expect(video.muted).toBe(true)
    expect(within(dialog).getByRole('slider', { name: 'Seek' })).toBeInTheDocument()
  })

  it('opens the viewer from a shared link', async () => {
    const user = userEvent.setup()
    const { router } = renderApp('/work?view=sample-rose')
    expect(await screen.findByRole('dialog', { name: 'Rose' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Close viewer' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(router.state.location.pathname).toBe('/work')
    expect(router.state.location.search).toBe('')
  })

  it('uses the sample portfolio when the API is not deployed (static hosting)', async () => {
    fetch.mockImplementation(() =>
      Promise.resolve(new Response('<!doctype html><title>SPA</title>', { headers: { 'Content-Type': 'text/html' } })),
    )
    renderApp('/work')
    expect(await screen.findByRole('button', { name: 'Blue Hour — view photo' })).toBeInTheDocument()
  })
})

describe('work page — connected accounts', () => {
  const page1 = Array.from({ length: 24 }, (_, index) => igItem(index + 1))
  const page2 = Array.from({ length: 5 }, (_, index) => igItem(index + 25, { tags: ['portrait'] }))

  it('shows Instagram posts instead of samples, pages through them and filters by hashtag', async () => {
    const user = userEvent.setup()
    fetch.mockImplementation(
      routeFetch({
        '/api/instagram': (url) =>
          url.searchParams.get('after') === 'CURSOR_2'
            ? jsonResponse({ source: 'instagram', configured: true, items: page2, paging: { after: null } })
            : jsonResponse({
                source: 'instagram',
                configured: true,
                items: page1,
                paging: { after: 'CURSOR_2' },
                profile: { username: 'studio', name: 'Studio', url: 'https://www.instagram.com/studio/' },
              }),
      }),
    )
    renderApp('/work')

    expect(await screen.findByRole('button', { name: 'Instagram post 1 — view photo' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /blue hour/i })).not.toBeInTheDocument()

    // Infinite scroll: reveals loaded posts, then requests the next API page.
    expect(await screen.findByRole('button', { name: 'Instagram post 29 — view photo' })).toBeInTheDocument()
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining('after=CURSOR_2'), expect.anything())
    expect(await screen.findByText('You’ve reached the end')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /portraits/i }))
    const portraits = await screen.findByRole('list', { name: 'Portraits — portfolio' })
    expect(titlesIn(portraits).map((title) => title.replace(/ — .*/, ''))).toEqual([
      'Instagram post 25',
      'Instagram post 26',
      'Instagram post 27',
      'Instagram post 28',
      'Instagram post 29',
    ])

    await user.click(within(portraits).getByRole('button', { name: 'Instagram post 25 — view photo' }))
    const dialog = await screen.findByRole('dialog', { name: 'Instagram post 25' })
    expect(within(dialog).getByRole('link', { name: /view on instagram/i })).toHaveAttribute(
      'href',
      'https://www.instagram.com/p/25/',
    )
  })

  it('shows an error with retry — never sample work — when a connected account fails', async () => {
    const user = userEvent.setup()
    let failing = true
    fetch.mockImplementation(
      routeFetch({
        '/api/instagram': () =>
          failing
            ? jsonResponse(
                { error: { code: 'TOKEN_EXPIRED', message: 'The connection to this account has expired and needs to be renewed.' } },
                503,
              )
            : jsonResponse({ source: 'instagram', configured: true, items: [igItem(1)], paging: { after: null } }),
      }),
    )
    renderApp('/work')

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent(/expired/i)
    expect(screen.queryByRole('button', { name: /blue hour/i })).not.toBeInTheDocument()

    failing = false
    await user.click(within(alert).getByRole('button', { name: /try again/i }))
    expect(await screen.findByRole('button', { name: 'Instagram post 1 — view photo' })).toBeInTheDocument()
  })

  it('keeps showing one source when the other fails', async () => {
    fetch.mockImplementation(
      routeFetch({
        '/api/instagram': () => jsonResponse({ source: 'instagram', configured: true, items: [igItem(1)], paging: { after: null } }),
        '/api/facebook': () =>
          jsonResponse({ error: { code: 'PERMISSION_DENIED', message: 'Missing permission.' } }, 503),
      }),
    )
    renderApp('/work')
    expect(await screen.findByRole('button', { name: 'Instagram post 1 — view photo' })).toBeInTheDocument()
    expect(screen.getByText(/facebook posts are temporarily unavailable/i)).toBeInTheDocument()
  })
})
