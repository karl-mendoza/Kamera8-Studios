import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderApp } from './renderApp'

/** What the stand-in 3D view was asked to do, and whether it should fail to start. */
const stub = vi.hoisted(() => ({ fail: false, calls: [] }))

// The real 3D view needs WebGL; in its place, one that reports ready (or fails) and records what its camera is asked to do.
vi.mock('../components/about/banff3d/Banff3D.jsx', async () => {
  const { createElement, useEffect, useRef } = await import('react')
  return {
    default: function Banff3DStandIn({ api, view, onView, onReady, onError }) {
      const latest = useRef(view)
      useEffect(() => {
        latest.current = view
      }, [view])
      useEffect(() => {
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
        else onReady()
      }, [api, onView, onReady, onError])
      return createElement('div', { 'data-testid': 'scene-3d' })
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
const cameraView = (name) => within(screen.getByRole('group', { name: 'Camera view' })).getByRole('button', { name })

beforeEach(() => {
  stub.fail = false
  stub.calls.length = 0
})
afterEach(() => {
  delete window.WebGL2RenderingContext
})

describe('the About scene’s 2D / 3D switch', () => {
  it('is not offered where the browser cannot draw in 3D, and the drawing stays', async () => {
    await openAbout()
    expect(screen.getByRole('img', { name: /hand-drawn panorama of the canadian rockies/i })).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Scene' })).not.toBeInTheDocument()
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
    expect(await screen.findByRole('group', { name: 'Camera view' })).toBeInTheDocument()
    // It comes in at the drawing's own view, and stays there until asked to move.
    expect(await screen.findByText('Showing the scene in 3D.', {}, { timeout: 3000 })).toBeInTheDocument()
    expect(cameraView(/front/i)).toHaveAttribute('aria-pressed', 'true')
    expect(cameraView(/iso/i)).toHaveAttribute('aria-pressed', 'false')
    expect(stub.calls.filter(([kind]) => kind === 'view')).toEqual([])

    await user.click(cameraView(/iso/i))
    expect(cameraView(/iso/i)).toHaveAttribute('aria-pressed', 'true')
    expect(stub.calls).toContainEqual(['view', 'iso'])

    await user.click(cameraView(/side/i))
    expect(cameraView(/side/i)).toHaveAttribute('aria-pressed', 'true')
    expect(cameraView(/iso/i)).toHaveAttribute('aria-pressed', 'false')
    expect(stub.calls).toContainEqual(['view', 'side'])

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
