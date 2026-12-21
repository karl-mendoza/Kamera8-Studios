import { describe, expect, it } from 'vitest'
import {
  DEFAULT_RENDERING_SETTINGS,
  RENDERING_STORAGE_KEY,
  clearEffectOverride,
  effectEnabled,
  loadRenderingSettings,
  normalizeRenderingSettings,
  qualityProfile,
  saveRenderingSettings,
  setEffectOverride,
} from './renderingSettings'

describe('map rendering settings', () => {
  it('defaults to Auto (medium) and gives Auto the medium profile', () => {
    expect(normalizeRenderingSettings(null)).toEqual({ preset: 'auto', overrides: {} })
    expect(qualityProfile(DEFAULT_RENDERING_SETTINGS)).toEqual(qualityProfile({ preset: 'medium' }))
  })

  it('gives each preset distinct engine settings and effect defaults', () => {
    const high = qualityProfile({ preset: 'high' })
    const medium = qualityProfile({ preset: 'medium' })
    const low = qualityProfile({ preset: 'low' })
    const lite = qualityProfile({ preset: 'lite' })
    expect(high.screenSpaceError).toBeLessThan(medium.screenSpaceError)
    expect(medium.screenSpaceError).toBeLessThan(low.screenSpaceError)
    expect(low.screenSpaceError).toBeLessThan(lite.screenSpaceError)
    expect(high.tileCacheSize).toBeGreaterThan(medium.tileCacheSize)
    expect(medium.tileCacheSize).toBeGreaterThan(low.tileCacheSize)
    expect(low.tileCacheSize).toBeGreaterThan(lite.tileCacheSize)
    expect(high).toMatchObject({ fxaa: true, softShadows: true, ambientOcclusion: true })
    expect(medium).toMatchObject({ fxaa: true, softShadows: false, ambientOcclusion: false })
    expect(low).toMatchObject({ fxaa: false, targetFrameRate: 45 })
    expect(lite).toMatchObject({ fxaa: false, targetFrameRate: 30, starTwinkle: false })
  })

  it('lets Auto lower supported workload after sustained slow frames', () => {
    const medium = qualityProfile({ preset: 'auto' })
    const adapted = qualityProfile({ preset: 'auto' }, 2)
    expect(adapted.resolutionBudget).toBeLessThan(medium.resolutionBudget)
    expect(adapted.screenSpaceError).toBeGreaterThan(medium.screenSpaceError)
    expect(adapted.targetFrameRate).toBeLessThan(medium.targetFrameRate)
  })

  it('keeps individual visual overrides when the quality preset changes', () => {
    const settings = setEffectOverride({ preset: 'auto', overrides: {} }, 'ambientOcclusion', true)
    const high = normalizeRenderingSettings({ ...settings, preset: 'low' })
    expect(effectEnabled(high, qualityProfile(high), 'ambientOcclusion')).toBe(true)
    expect(effectEnabled(high, qualityProfile(high), 'dynamicShadows')).toBe(false)
    expect(clearEffectOverride(high, 'ambientOcclusion').overrides).toEqual({})
  })

  it('persists and restores presets and visual overrides', () => {
    const storage = {
      value: null,
      getItem(key) {
        expect(key).toBe(RENDERING_STORAGE_KEY)
        return this.value
      },
      setItem(key, value) {
        expect(key).toBe(RENDERING_STORAGE_KEY)
        this.value = value
      },
    }
    const settings = { preset: 'high', overrides: { miniatureFocus: false, ambientOcclusion: true } }
    saveRenderingSettings(settings, storage)
    expect(loadRenderingSettings(storage)).toEqual(settings)
  })

  it('ignores malformed or unavailable stored settings', () => {
    expect(loadRenderingSettings({ getItem: () => '{bad json' })).toEqual({ preset: 'auto', overrides: {} })
    expect(loadRenderingSettings({ getItem: () => { throw new Error('storage blocked') } })).toEqual({ preset: 'auto', overrides: {} })
  })
})
