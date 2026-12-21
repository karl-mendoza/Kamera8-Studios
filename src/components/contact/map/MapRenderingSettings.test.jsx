import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DEFAULT_RENDERING_SETTINGS } from './renderingSettings'
import { I18nProvider } from '@/i18n/I18nProvider'
import { RenderingSettings } from './MapRenderingSettings'

const info = {
  renderer: 'Test GPU · Test Renderer',
  backend: 'WebGL 2',
  quality: 'Auto (medium)',
  fps: 60,
  active: true,
  autoLevel: 0,
  resolution: { cssWidth: 800, cssHeight: 450, width: 1200, height: 675 },
  supported: { miniatureFocus: true, dynamicShadows: true, ambientOcclusion: false },
  effects: { miniatureFocus: false, dynamicShadows: false, ambientOcclusion: false },
}

function setup(settings = DEFAULT_RENDERING_SETTINGS) {
  const map = {
    getRenderingInfo: () => info,
    watchRenderingInfo: (listener) => {
      listener(info)
      return vi.fn()
    },
  }
  const onChange = vi.fn()
  const view = render(
    <RenderingSettings map={map} settings={settings} onChange={onChange} open onOpenChange={vi.fn()} />,
    { wrapper: I18nProvider },
  )
  return { ...view, onChange }
}

describe('map rendering settings panel', () => {
  it('shows the live renderer, resolution, backend and performance', () => {
    setup()
    expect(screen.getByText('Test GPU · Test Renderer')).toBeInTheDocument()
    expect(screen.getByText('Resolution: 800 × 450 → 1200 × 675')).toBeInTheDocument()
    expect(screen.getByText('Performance: 60 FPS')).toBeInTheDocument()
    expect(screen.getByText('Backend: WebGL 2')).toBeInTheDocument()
  })

  it('changes the preset without discarding effect overrides', async () => {
    const user = userEvent.setup()
    const { onChange } = setup({ preset: 'auto', overrides: { dynamicShadows: true } })
    await user.click(screen.getByRole('button', { name: 'High' }))
    expect(onChange).toHaveBeenCalledWith({ preset: 'high', overrides: { dynamicShadows: true } })
  })

  it('overrides one effect at a time', async () => {
    const user = userEvent.setup()
    const { onChange } = setup()
    await user.click(screen.getByRole('switch', { name: 'Dynamic Shadows' }))
    expect(onChange).toHaveBeenLastCalledWith({ preset: 'auto', overrides: { dynamicShadows: true } })
  })

  it('can return an effect to its preset value', async () => {
    const user = userEvent.setup()
    const { onChange } = setup({ preset: 'high', overrides: { dynamicShadows: false } })
    await user.click(screen.getByRole('button', { name: 'Use preset setting for Dynamic Shadows' }))
    expect(onChange).toHaveBeenLastCalledWith({ preset: 'high', overrides: {} })
  })

  it('disables effects that the current graphics context does not support', () => {
    setup()
    expect(screen.getByRole('switch', { name: 'Ambient Occlusion' })).toBeDisabled()
    expect(screen.getByText('Unavailable')).toBeInTheDocument()
  })
})
