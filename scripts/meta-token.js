#!/usr/bin/env node
/**
 * Meta access-token helper (runs locally — tokens never touch the browser).
 *
 *   npm run meta -- check
 *   npm run meta -- instagram:exchange <SHORT_LIVED_INSTAGRAM_TOKEN>
 *   npm run meta -- instagram:refresh
 *   npm run meta -- facebook:page-token <SHORT_LIVED_USER_TOKEN>
 *
 * Reads .env.local and .env (existing environment variables win).
 * Prints new tokens to your terminal: paste them into .env.local / your host's
 * environment variables, and never commit them.
 */
import process from 'node:process'
import { DEFAULT_GRAPH_VERSION, facebookStatus, getConfig, instagramStatus } from '../server/config.js'
import { getFacebookPage } from '../server/meta/facebook.js'
import { graphRequest } from '../server/meta/graph.js'
import { getInstagramProfile } from '../server/meta/instagram.js'

for (const file of ['.env.local', '.env']) {
  try {
    process.loadEnvFile(file)
  } catch {
    /* file is optional */
  }
}

const config = getConfig(process.env)
const version = config.graphVersion || DEFAULT_GRAPH_VERSION

const log = (...lines) => console.log(lines.join('\n'))
const fail = (message) => {
  console.error(`\n✖ ${message}\n`)
  process.exit(1)
}
const requireEnv = (name) => process.env[name] || fail(`${name} is not set (add it to .env.local).`)
const days = (seconds) => `${Math.round(Number(seconds) / 86_400)} days`

async function getJson(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(15_000) })
  const body = await response.json().catch(() => ({}))
  if (!response.ok || body.error) {
    const error = body.error ?? {}
    fail(`${error.message ?? `HTTP ${response.status}`}${error.code ? ` (code ${error.code})` : ''}`)
  }
  return body
}

/** Instagram API with Instagram Login: short-lived (1 h) → long-lived (60 days). */
async function instagramExchange(shortLived) {
  if (!shortLived) fail('Usage: npm run meta -- instagram:exchange <SHORT_LIVED_INSTAGRAM_TOKEN>')
  const url = new URL('https://graph.instagram.com/access_token')
  url.search = new URLSearchParams({
    grant_type: 'ig_exchange_token',
    client_secret: requireEnv('INSTAGRAM_APP_SECRET'),
    access_token: shortLived,
  })
  const body = await getJson(url)
  log(
    '',
    `✔ Long-lived Instagram token (valid ~${days(body.expires_in)}):`,
    '',
    `INSTAGRAM_ACCESS_TOKEN=${body.access_token}`,
    '',
    'Refresh it at least every 60 days: npm run meta -- instagram:refresh',
  )
}

/** Extends a long-lived Instagram token by another 60 days (token must be ≥ 24 h old and unexpired). */
async function instagramRefresh() {
  const url = new URL('https://graph.instagram.com/refresh_access_token')
  url.search = new URLSearchParams({ grant_type: 'ig_refresh_token', access_token: requireEnv('INSTAGRAM_ACCESS_TOKEN') })
  const body = await getJson(url)
  log('', `✔ Refreshed Instagram token (valid ~${days(body.expires_in)}):`, '', `INSTAGRAM_ACCESS_TOKEN=${body.access_token}`, '')
}

/**
 * Facebook Login: short-lived user token → long-lived user token → Page tokens.
 * Page tokens obtained from a long-lived user token do not expire (until the
 * password changes or the app is removed).
 */
async function facebookPageToken(shortLived) {
  if (!shortLived) fail('Usage: npm run meta -- facebook:page-token <SHORT_LIVED_USER_TOKEN>')
  const exchange = new URL(`https://graph.facebook.com/${version}/oauth/access_token`)
  exchange.search = new URLSearchParams({
    grant_type: 'fb_exchange_token',
    client_id: requireEnv('META_APP_ID'),
    client_secret: requireEnv('META_APP_SECRET'),
    fb_exchange_token: shortLived,
  })
  const { access_token: userToken } = await getJson(exchange)

  const accounts = new URL(`https://graph.facebook.com/${version}/me/accounts`)
  accounts.search = new URLSearchParams({
    fields: 'id,name,access_token,instagram_business_account{id,username}',
    access_token: userToken,
  })
  const { data = [] } = await getJson(accounts)
  if (data.length === 0) fail('No Pages found. Make sure you granted access to your Page when logging in.')

  log('', '✔ Pages you manage (copy the values for the one you want):')
  for (const page of data) {
    log(
      '',
      `# ${page.name}`,
      `FACEBOOK_PAGE_ID=${page.id}`,
      `FACEBOOK_PAGE_ACCESS_TOKEN=${page.access_token}`,
      page.instagram_business_account
        ? `# Linked Instagram @${page.instagram_business_account.username} — for INSTAGRAM_LOGIN_TYPE=facebook:\n# INSTAGRAM_USER_ID=${page.instagram_business_account.id}\n# INSTAGRAM_ACCESS_TOKEN=<the same page token>`
        : '# (no Instagram professional account linked to this Page)',
    )
  }
  log('')
}

/** Calls each configured API once and reports what the website will see. */
async function check() {
  log('', `Graph API version: ${version}`)

  const ig = instagramStatus(config)
  if (!ig.enabled) log('• Instagram: not configured (sample content is used).')
  else if (ig.problem) log(`✖ Instagram: ${ig.problem}`)
  else {
    try {
      const profile = await getInstagramProfile(config)
      log(`✔ Instagram: connected as @${profile?.username ?? 'unknown'} (${config.instagram.loginType} login).`)
    } catch (error) {
      log(`✖ Instagram: ${error.code ?? 'ERROR'} — ${error.message}`)
    }
  }

  const fb = facebookStatus(config)
  if (!fb.enabled) log('• Facebook: not configured.')
  else if (fb.problem) log(`✖ Facebook: ${fb.problem}`)
  else {
    try {
      const page = await getFacebookPage(config)
      log(`✔ Facebook: connected to “${page?.name ?? config.facebook.pageId}”.`)
      if (process.env.META_APP_ID && config.appSecret) {
        const debug = await graphRequest({
          version,
          path: 'debug_token',
          params: { input_token: config.facebook.accessToken },
          accessToken: `${process.env.META_APP_ID}|${config.appSecret}`,
        })
        const expires = debug.data?.expires_at
        log(`  Page token expires: ${expires ? new Date(expires * 1000).toISOString() : 'never'}`)
        if (debug.data?.scopes) log(`  Permissions: ${debug.data.scopes.join(', ')}`)
      }
    } catch (error) {
      log(`✖ Facebook: ${error.code ?? 'ERROR'} — ${error.message}`)
    }
  }
  log('')
}

const commands = {
  check,
  'instagram:exchange': instagramExchange,
  'instagram:refresh': instagramRefresh,
  'facebook:page-token': facebookPageToken,
}

const [command, argument] = process.argv.slice(2)
if (!commands[command]) {
  log(
    'Usage: npm run meta -- <command>',
    '',
    '  check                                 Test the configured Instagram / Facebook credentials',
    '  instagram:exchange <SHORT_LIVED_TOKEN>  Get a 60-day Instagram token (needs INSTAGRAM_APP_SECRET)',
    '  instagram:refresh                     Extend INSTAGRAM_ACCESS_TOKEN by 60 days',
    '  facebook:page-token <USER_TOKEN>      Get a non-expiring Page token (needs META_APP_ID, META_APP_SECRET)',
    '',
  )
  process.exit(command ? 1 : 0)
}
await commands[command](argument)
