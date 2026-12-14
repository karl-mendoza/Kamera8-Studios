import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mockReducedMotion } from './reducedMotion'
import { renderApp } from './renderApp'

/** What the stand-in 3D view was asked to do, and whether it should fail to start. */
const stub = vi.hoisted(() => ({ fail: false, calls: [] }))

// The real 3D view needs WebGL; in its place, one that reports ready (or fails) and records what its camera is asked to do.
vi.mock('../components/about/banff3d/Banff3D.jsx', async () => {
  const { createElement, useEffect, useRef } = await import('react')
  return {
    default: function Banff3DStandIn({ api, view, onView, onReady, onError, still, link }) {
      stub.link = link
      const latest = useRef(view)
      useEffect(() => {
        latest.current = view
      }, [view])
      useEffect(() => {
        stub.onError = onError
        const record = (...call) => stub.calls.push(call)
        api.current = {
          setView: (name) => {
            record('view', name)
            onView(name)
          },
          recenter: () => record('recenter'),
          zoom: (factor) => record('zoom', factor),
          turn: (degrees) => record('turn', degrees),
          tilt: (degrees) => record('tilt', degrees),
          toFront: () => {
            record('front')
            onView('front')
          },
          atFront: () => latest.current === 'front',
        }
        if (stub.fail) onError(new Error('No WebGL here'))
        else if (stub.defer) stub.ready = onReady
        else onReady()
      }, [api, onView, onReady, onError])
      return createElement('div', { 'data-testid': 'scene-3d', 'data-still': still })
    },
  }
})

vi.mock('../components/contact/scene3d/Contact3D.jsx', async () => {
  const { createElement, useEffect } = await import('react')
  return {
    default: function Contact3DStandIn({ onReady, onError }) {
      useEffect(() => {
        stub.onError = onError
        if (stub.fail) onError(new Error('Unable to create a WebGL context'))
        else onReady()
      }, [onReady, onError])
      return createElement('canvas', { 'data-testid': 'lake-3d' })
    },
  }
})

const openAbout = async () => {
  const utils = renderApp('/about')
  await screen.findByRole('heading', { level: 1, name: 'About' }, { timeout: 5000 })
  return utils
}
const sceneSwitch = () => screen.getByRole('group', { name: 'Scene' })
const button = (name) => within(sceneSwitch()).getByRole('button', { name })
const viewOptions = () => screen.getByRole('button', { name: 'Camera view options' })
const cameraView = (name) => within(screen.getByRole('group', { name: 'Camera view' })).getByRole('button', { name })

beforeEach(() => {
  stub.fail = false
  stub.defer = false
  stub.ready = null
  stub.calls.length = 0
})
afterEach(() => {
  delete window.WebGL2RenderingContext
  localStorage.removeItem('kamera8-scene-mode')
  localStorage.removeItem('kamera8-camera-view')
  localStorage.removeItem('kamera8-contact-lake-mode')
  stub.link = null
  stub.onError = null
})

describe('the About scene’s 2D / 3D switch', () => {
  it('hands keyboard focus to the camera and leaves browser shortcuts alone', async () => {
    window.WebGL2RenderingContext = function WebGL2RenderingContext() {}
    const user = userEvent.setup()
    await openAbout()
    button(/3D/).focus()
    await user.keyboard('{Enter}')
    const camera = await screen.findByRole('application', { name: /banff scene/i }, { timeout: 5000 })
    expect(camera).toHaveFocus()
    expect(fireEvent.keyDown(camera, { key: '=', ctrlKey: true })).toBe(true)
    expect(fireEvent.keyDown(camera, { key: '-', metaKey: true })).toBe(true)
    expect(fireEvent.keyDown(camera, { key: 'ArrowLeft', altKey: true })).toBe(true)
    expect(stub.calls).toEqual([])
    await user.keyboard('{ArrowLeft}+')
    expect(stub.calls).toEqual([['turn', 6], ['zoom', 1.25]])
  })

  it('keeps focus where the visitor moved it while 3D was loading', async () => {
    window.WebGL2RenderingContext = function WebGL2RenderingContext() {}
    stub.defer = true
    await openAbout()
    button(/3D/).focus()
    await userEvent.setup().keyboard('{Enter}')
    await screen.findByTestId('scene-3d')
    expect(screen.queryByRole('application')).toBeNull()
    const link = screen.getAllByRole('link')[0]
    link.focus()
    act(() => stub.ready())
    expect(screen.getByRole('application')).toBeInTheDocument()
    expect(link).toHaveFocus()
  })

  it('is not offered where the browser cannot draw in 3D, and the drawing stays', async () => {
    await openAbout()
    expect(screen.getByRole('img', { name: /hand-drawn panorama of the canadian rockies/i })).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Scene' })).not.toBeInTheDocument()
  })

  it('keeps both views in sync when motion is turned off and back on', async ({ onTestFinished }) => {
    window.WebGL2RenderingContext = function WebGL2RenderingContext() {}
    const reduce = mockReducedMotion(onTestFinished)
    const user = userEvent.setup()
    await openAbout()
    const sketch = screen.getByRole('img', { name: /hand-drawn panorama/i })
    await waitFor(() => expect(sketch).toHaveAttribute('data-play', 'on'))
    await user.click(button(/3D/))
    const solid = await screen.findByTestId('scene-3d')
    const life = stub.link.current.life
    expect(life).toBeTruthy()
    stub.link.current.raise(42)

    reduce(true)
    expect(sketch).toHaveAttribute('data-play', 'static')
    expect(solid).toHaveAttribute('data-still', 'true')
    expect(stub.link.current.raised).toBe(0)
    expect(stub.link.current.life).toBeNull()
    expect(sketch.querySelector('.sk-fall')).toBeNull()

    reduce(false)
    expect(sketch).toHaveAttribute('data-play', 'on')
    expect(sketch).toHaveAttribute('data-drawn')
    expect(solid).toHaveAttribute('data-still', 'false')
    expect(stub.link.current.life).toBe(life)
  })

  it('starts on the drawing, opens the scene in 3D with its camera views, and goes back', async () => {
    window.WebGL2RenderingContext = function WebGL2RenderingContext() {}
    const user = userEvent.setup()
    await openAbout()
    expect(button(/2D/)).toHaveAttribute('aria-pressed', 'true')
    expect(button(/3D/)).toHaveAttribute('aria-pressed', 'false')
    expect(screen.queryByRole('group', { name: 'Camera view' })).not.toBeInTheDocument()

    await user.click(button(/3D/))
    expect(button(/3D/)).toHaveAttribute('aria-pressed', 'true')
    expect(await screen.findByTestId('scene-3d')).toBeInTheDocument()
    expect(viewOptions()).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('group', { name: 'Camera view' })).not.toBeInTheDocument()
    // It comes in at the drawing's own view, and stays there until asked to move.
    expect(await screen.findByText('Showing the scene in 3D.', {}, { timeout: 3000 })).toBeInTheDocument()
    await user.click(viewOptions())
    expect(cameraView(/front/i)).toHaveAttribute('aria-pressed', 'true')
    expect(cameraView(/iso/i)).toHaveAttribute('aria-pressed', 'false')
    expect(stub.calls.filter(([kind]) => kind === 'view')).toEqual([])

    await user.click(cameraView(/iso/i))
    expect(viewOptions()).toHaveAttribute('aria-expanded', 'false')
    await user.click(viewOptions())
    expect(cameraView(/iso/i)).toHaveAttribute('aria-pressed', 'true')
    expect(stub.calls).toContainEqual(['view', 'iso'])

    await user.click(cameraView(/side/i))
    expect(viewOptions()).toHaveAttribute('aria-expanded', 'false')
    await user.click(viewOptions())
    expect(cameraView(/side/i)).toHaveAttribute('aria-pressed', 'true')
    expect(cameraView(/iso/i)).toHaveAttribute('aria-pressed', 'false')
    expect(stub.calls).toContainEqual(['view', 'side'])
    await user.keyboard('{Escape}')
    expect(viewOptions()).toHaveAttribute('aria-expanded', 'false')

    await user.click(screen.getByRole('button', { name: 'Zoom in' }))
    expect(stub.calls).toContainEqual(['zoom', 1.35])
    await user.click(screen.getByRole('button', { name: 'Return to the view' }))
    expect(stub.calls).toContainEqual(['recenter'])

    // From the keyboard too.
    screen.getByRole('application', { name: /banff scene in 3d/i }).focus()
    await user.keyboard('{ArrowLeft}')
    expect(stub.calls).toContainEqual(['turn', 6])

    // Back to the drawing: the camera returns to its view first, then the drawing fades back in.
    await user.click(button(/2D/))
    expect(button(/2D/)).toHaveAttribute('aria-pressed', 'true')
    expect(stub.calls).toContainEqual(['front'])
    await waitFor(() => expect(screen.queryByTestId('scene-3d')).not.toBeInTheDocument(), { timeout: 4000 })
    expect(screen.queryByRole('group', { name: 'Camera view' })).not.toBeInTheDocument()
    expect(screen.getByText('Showing the drawing.')).toBeInTheDocument()
  })

  it.each(['front', 'side'])('respects a switch back to 3D while leaving the saved %s view', async (view) => {
    window.WebGL2RenderingContext = function WebGL2RenderingContext() {}
    localStorage.setItem('kamera8-scene-mode', '3d')
    localStorage.setItem('kamera8-camera-view', view)
    await openAbout()
    const scene = await screen.findByTestId('scene-3d', {}, { timeout: 5000 })
    expect(viewOptions()).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(viewOptions())
    expect(cameraView(view === 'front' ? /front/i : /side/i)).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(button(/2D/))
    expect(button(/2D/)).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(button(/3D/))
    expect(button(/3D/)).toHaveAttribute('aria-pressed', 'true')
    await screen.findByText('Showing the scene in 3D.', {}, { timeout: 3000 })
    expect(screen.getByTestId('scene-3d')).toBe(scene)
    expect(localStorage.getItem('kamera8-scene-mode')).toBe('3d')
  })

  it('leaves native fullscreen and allows a fresh 3D view after graphics loss', async ({ onTestFinished }) => {
    window.WebGL2RenderingContext = function WebGL2RenderingContext() {}
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    onTestFinished(() => {
      warn.mockRestore()
      delete document.fullscreenElement
      delete document.exitFullscreen
    })
    const user = userEvent.setup()
    await openAbout()
    await user.click(button(/3D/))
    const first = await screen.findByTestId('scene-3d')
    const root = first.closest('[data-view]')
    root.requestFullscreen = async () => { document.fullscreenElement = root }
    document.exitFullscreen = vi.fn(async () => { document.fullscreenElement = null })
    await user.click(await screen.findByRole('button', { name: 'Full screen' }))
    expect(document.fullscreenElement).toBe(root)
    expect(screen.getByRole('button', { name: 'Exit full screen' })).toHaveFocus()

    act(() => stub.onError(new Event('webglcontextlost')))
    expect(document.exitFullscreen).toHaveBeenCalledOnce()
    expect(document.fullscreenElement).toBeNull()
    expect(localStorage.getItem('kamera8-scene-mode')).toBe('2d')
    expect(button(/2D/)).toHaveFocus()
    expect(button(/2D/)).toHaveAttribute('aria-pressed', 'true')
    await user.click(button(/3D/))
    expect(await screen.findByTestId('scene-3d')).not.toBe(first)
  })

  it('falls back to the drawing, and says so, when the 3D view cannot start', async () => {
    window.WebGL2RenderingContext = function WebGL2RenderingContext() {}
    stub.fail = true
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const user = userEvent.setup()
    await openAbout()
    await user.click(button(/3D/))
    expect(await screen.findByRole('status')).toHaveTextContent('The 3D view isn’t available on this device.')
    expect(button(/2D/)).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByTestId('scene-3d')).not.toBeInTheDocument()
    warn.mockRestore()
  })
})

describe('the Contact scene’s 2D / 3D switch', () => {
  it('keeps the drawing when the browser exposes WebGL but cannot start it', async () => {
    window.WebGL2RenderingContext = function WebGL2RenderingContext() {}
    stub.fail = true
    localStorage.setItem('kamera8-contact-lake-mode', '3d')
    renderApp('/contact')
    await screen.findByText('3D is unavailable. Showing the illustrated lake.', {}, { timeout: 5000 })
    expect(screen.getByRole('img', { name: /two kayakers/i })).not.toHaveAttribute('data-solid')
    expect(screen.queryByRole('group', { name: 'Scene' })).not.toBeInTheDocument()
    expect(localStorage.getItem('kamera8-contact-lake-mode')).toBe('2d')
  })

  it('keeps the form and drawing when the graphics context is lost and lets the visitor retry', async () => {
    window.WebGL2RenderingContext = function WebGL2RenderingContext() {}
    localStorage.setItem('kamera8-contact-lake-mode', '3d')
    renderApp('/contact')
    const first = await screen.findByTestId('lake-3d', {}, { timeout: 5000 })
    const drawing = screen.getByRole('img', { name: /two kayakers/i })
    const name = screen.getByLabelText('Name')
    fireEvent.change(name, { target: { value: 'Ada' } })
    expect(drawing).toHaveAttribute('data-solid')

    act(() => stub.onError(new Event('webglcontextlost')))
    expect(drawing).not.toHaveAttribute('data-solid')
    expect(localStorage.getItem('kamera8-contact-lake-mode')).toBe('2d')
    expect(button(/2D/)).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(button(/3D/))
    expect(await screen.findByTestId('lake-3d')).not.toBe(first)
    expect(drawing).toHaveAttribute('data-solid')
    expect(screen.getByLabelText('Name')).toHaveValue('Ada')
    expect(localStorage.getItem('kamera8-contact-lake-mode')).toBe('3d')
  })
})
