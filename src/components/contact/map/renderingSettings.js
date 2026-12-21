import { preferenceStorage } from '@/consent/consent'

export const RENDERING_STORAGE_KEY = 'kamera8-contact-rendering-settings'

export const QUALITY_PRESETS = {
  auto: { label: 'Auto (medium)', detail: 'medium' },
  high: { label: 'High', detail: 'high' },
  medium: { label: 'Medium', detail: 'medium' },
  low: { label: 'Low', detail: 'low' },
  lite: { label: 'Lite', detail: 'lite' },
}

export const EFFECTS = [
  { id: 'miniatureFocus', label: 'Miniature Focus' },
  { id: 'dynamicShadows', label: 'Dynamic Shadows' },
  { id: 'ambientOcclusion', label: 'Ambient Occlusion' },
]

export const QUALITY_PROFILES = {
  high: {
    resolutionBudget: 2,
    screenSpaceError: 1.25,
    tileCacheSize: 256,
    loadingDescendantLimit: 32,
    targetFrameRate: 60,
    fxaa: true,
    starTwinkle: true,
    shadowSize: 2048,
    softShadows: true,
    miniatureFocus: true,
    dynamicShadows: true,
    ambientOcclusion: true,
  },
  medium: {
    resolutionBudget: 1.5,
    screenSpaceError: 2,
    tileCacheSize: 128,
    loadingDescendantLimit: 20,
    targetFrameRate: 60,
    fxaa: true,
    starTwinkle: true,
    shadowSize: 1024,
    softShadows: false,
    miniatureFocus: false,
    dynamicShadows: false,
    ambientOcclusion: false,
  },
  low: {
    resolutionBudget: 1,
    screenSpaceError: 4,
    tileCacheSize: 64,
    loadingDescendantLimit: 10,
    targetFrameRate: 45,
    fxaa: false,
    starTwinkle: true,
    shadowSize: 512,
    softShadows: false,
    miniatureFocus: false,
    dynamicShadows: false,
    ambientOcclusion: false,
  },
  lite: {
    resolutionBudget: 0.7,
    screenSpaceError: 8,
    tileCacheSize: 32,
    loadingDescendantLimit: 4,
    targetFrameRate: 30,
    fxaa: false,
    starTwinkle: false,
    shadowSize: 256,
    softShadows: false,
    miniatureFocus: false,
    dynamicShadows: false,
    ambientOcclusion: false,
  },
}

export const DEFAULT_RENDERING_SETTINGS = Object.freeze({ preset: 'auto', overrides: Object.freeze({}) })

export function normalizeRenderingSettings(value) {
  const preset = Object.hasOwn(QUALITY_PRESETS, value?.preset) ? value.preset : DEFAULT_RENDERING_SETTINGS.preset
  const overrides = {}
  for (const { id } of EFFECTS) {
    const enabled = value?.overrides?.[id]
    if (typeof enabled === 'boolean') overrides[id] = enabled
  }
  return { preset, overrides }
}

export function qualityProfile(settings, autoLevel = 0) {
  const normalized = normalizeRenderingSettings(settings)
  const base = QUALITY_PROFILES[QUALITY_PRESETS[normalized.preset].detail]
  if (normalized.preset !== 'auto' || autoLevel <= 0) return { ...base }
  const level = Math.min(2, Math.max(0, Math.floor(autoLevel)))
  const resolutionFactor = level === 1 ? 0.85 : 0.7
  return {
    ...base,
    resolutionBudget: base.resolutionBudget * resolutionFactor,
    screenSpaceError: base.screenSpaceError * (level === 1 ? 1.35 : 1.8),
    targetFrameRate: level === 1 ? 45 : 30,
  }
}

export function effectEnabled(settings, profile, id) {
  const normalized = normalizeRenderingSettings(settings)
  return normalized.overrides[id] ?? profile[id] ?? false
}

export function setEffectOverride(settings, id, enabled) {
  if (!EFFECTS.some((effect) => effect.id === id)) return normalizeRenderingSettings(settings)
  const normalized = normalizeRenderingSettings(settings)
  return { ...normalized, overrides: { ...normalized.overrides, [id]: Boolean(enabled) } }
}

export function clearEffectOverride(settings, id) {
  const normalized = normalizeRenderingSettings(settings)
  const overrides = { ...normalized.overrides }
  delete overrides[id]
  return { ...normalized, overrides }
}

export function loadRenderingSettings(storage = preferenceStorage) {
  try {
    const stored = storage.getItem(RENDERING_STORAGE_KEY)
    return stored ? normalizeRenderingSettings(JSON.parse(stored)) : normalizeRenderingSettings(DEFAULT_RENDERING_SETTINGS)
  } catch {
    return normalizeRenderingSettings(DEFAULT_RENDERING_SETTINGS)
  }
}

export function saveRenderingSettings(settings, storage = preferenceStorage) {
  const normalized = normalizeRenderingSettings(settings)
  try {
    storage.setItem(RENDERING_STORAGE_KEY, JSON.stringify(normalized))
  } catch {
    // Rendering controls still work for this visit when storage is unavailable.
  }
  return normalized
}
