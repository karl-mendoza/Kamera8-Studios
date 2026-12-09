/**
 * Server-side configuration. Everything here comes from environment variables
 * that are NEVER exposed to the browser bundle (no VITE_ prefix).
 */
export const DEFAULT_GRAPH_VERSION = 'v26.0'

const clamp = (value, min, max) => Math.min(Math.max(value, min), max)

export function getConfig(env = process.env) {
  const version = /^v\d+\.\d+$/.test(env.META_GRAPH_API_VERSION ?? '') ? env.META_GRAPH_API_VERSION : DEFAULT_GRAPH_VERSION
  const ttl = Number.parseInt(env.MEDIA_CACHE_TTL_SECONDS ?? '', 10)

  return {
    graphVersion: version,
    // Facebook app secret: used to sign graph.facebook.com calls with appsecret_proof.
    appSecret: env.META_APP_SECRET || null,
    instagram: {
      accessToken: env.INSTAGRAM_ACCESS_TOKEN || null,
      userId: env.INSTAGRAM_USER_ID || null,
      // 'instagram' = Instagram API with Instagram Login (graph.instagram.com)
      // 'facebook'  = Instagram API with Facebook Login (graph.facebook.com, Page-linked account)
      loginType: env.INSTAGRAM_LOGIN_TYPE === 'facebook' ? 'facebook' : 'instagram',
    },
    facebook: {
      pageId: env.FACEBOOK_PAGE_ID || null,
      accessToken: env.FACEBOOK_PAGE_ACCESS_TOKEN || null,
    },
    cacheTtlSeconds: Number.isFinite(ttl) ? clamp(ttl, 60, 86_400) : 900,
    contact: {
      resendApiKey: env.RESEND_API_KEY || null,
      to: env.CONTACT_TO_EMAIL || null,
      from: env.CONTACT_FROM_EMAIL || null,
      webhookUrl: env.CONTACT_WEBHOOK_URL || null,
    },
  }
}

/** @returns {{ enabled: boolean, problem?: string }} */
export function instagramStatus(config) {
  const { accessToken, userId, loginType } = config.instagram
  if (!accessToken) return { enabled: false }
  if (loginType === 'facebook' && !userId) {
    return { enabled: true, problem: 'INSTAGRAM_USER_ID is required when INSTAGRAM_LOGIN_TYPE=facebook.' }
  }
  return { enabled: true }
}

export function facebookStatus(config) {
  const { pageId, accessToken } = config.facebook
  if (!pageId && !accessToken) return { enabled: false }
  if (!pageId || !accessToken) {
    return { enabled: true, problem: 'Both FACEBOOK_PAGE_ID and FACEBOOK_PAGE_ACCESS_TOKEN must be set.' }
  }
  return { enabled: true }
}

export function contactStatus(config) {
  const { resendApiKey, to, from, webhookUrl } = config.contact
  if (resendApiKey && to && from) return { enabled: true, transport: 'resend' }
  if (webhookUrl) return { enabled: true, transport: 'webhook' }
  return { enabled: false }
}
