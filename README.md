# Kamera8 Studios — Photography & Film Portfolio

An editorial portfolio for a photography and videography studio. Its photographs
and films come from the studio's own **Instagram** and **Facebook** accounts through
Meta's official APIs.

- **Home** — full-screen cinematic hero, an asymmetric "Selected work" grid,
  an About section, and the latest social posts.
- **Work** — masonry gallery with category filters, infinite scroll, a
  full-screen lightbox (keyboard and swipe) and a custom video player.
- **Contact** — validated form delivered by email, with an email fallback.

Built with React 19, Vite 8, Tailwind CSS 4, React Router, Motion, Radix UI
(shadcn/ui-style components) and Lucide icons. Instagram and Facebook are
called only from server-side functions; access tokens never reach the browser.

> Until you connect your accounts, the site shows a **sample portfolio** of
> royalty-free Unsplash photos and Mixkit films, so you can see everything working.

---

## Quick start

Requires Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev          # http://localhost:5173 (API routes included)
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Dev server with hot reload; also serves `/api/*` locally |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serves the production build, `/api/*` included |
| `npm test` | Runs the test suite (Vitest + Testing Library) |
| `npm run lint` | Lints with oxlint |
| `npm run meta -- <command>` | Meta token helper (see [Tokens](#tokens-expiry-and-refreshing)) |

---

## How it works

```
Browser (React)                        Server (serverless functions)          Meta
──────────────                         ─────────────────────────────          ────
src/services/instagram.js ──GET──▶ /api/instagram ─┐
src/services/facebook.js  ──GET──▶ /api/facebook  ─┼─ server/handlers.js ──▶ Graph API
src/services/contact.js   ─POST──▶ /api/contact   ─┘   (tokens, cache,        (graph.instagram.com,
                                                          errors)               graph.facebook.com)
src/services/presence.js  ─POST──▶ /api/presence ──── server/presence.js ──▶ Redis (on Vercel)
```

- **Secrets stay on the server.** Variables without a `VITE_` prefix are read only
  by `server/` code. In development `server/devServer.js` mounts the handlers in
  Vite; in production `api/*.js` exposes them as Vercel functions.
- **One media format.** The server normalises Instagram images, videos/reels and
  carousels, and Facebook Page photos and videos, into a single `MediaItem` shape.
  The sample data uses the same shape, so the UI doesn't care where content comes from.
- **Caching.** Responses are cached in memory (`MEDIA_CACHE_TTL_SECONDS`, default
  15 minutes) and at the CDN (`s-maxage`). If Meta is unavailable (expired token,
  rate limit, outage), the last good response keeps being served for up to 24 hours.

What visitors see in each situation:

| Situation | Visitors see |
| --- | --- |
| No account connected | The sample portfolio, with a credit line in the footer |
| Instagram and/or Facebook connected | Your posts, newest first, merged into one timeline |
| One source failing, the other working | The working source plus a short notice |
| Every connected source failing and nothing cached | A clear error with a retry button. Never stock photos presented as your work |
| No API on the host (static hosting) | The sample portfolio; the contact form falls back to email; the live visitor count says it is unavailable |

---

## Connecting Instagram & Facebook

You need a Meta developer account ([developers.facebook.com](https://developers.facebook.com/))
and an Instagram **professional** account (Business or Creator). Personal
Instagram accounts can't be used: the Instagram Basic Display API was retired in
December 2024.

Pick the option that matches your accounts. You can use both.

### Option A — Instagram API with Instagram Login (Instagram only, simplest)

1. Go to [developers.facebook.com/apps](https://developers.facebook.com/apps) and
   create an app with the **Instagram** use case ("API setup with Instagram login").
2. Under **Instagram → API setup with Instagram login**, add your Instagram
   professional account and generate an access token. This needs the
   `instagram_business_basic` permission. Tokens generated in the dashboard are
   long-lived (60 days).
3. Add the token to `.env.local`:

   ```bash
   INSTAGRAM_LOGIN_TYPE=instagram
   INSTAGRAM_ACCESS_TOKEN=IGAA...
   ```

4. Run `npm run meta -- check`. It should print `✔ Instagram: connected as @yourstudio`.

If your token is short-lived (for example from your own OAuth flow), exchange it.
This needs `INSTAGRAM_APP_SECRET`, from the Instagram settings of your app:

```bash
npm run meta -- instagram:exchange <SHORT_LIVED_TOKEN>
```

### Option B — Facebook Page (and Instagram through Facebook Login)

1. Create a **Business** app at [developers.facebook.com/apps](https://developers.facebook.com/apps).
   Copy the **App ID** and **App secret** from *App settings → Basic* into
   `META_APP_ID` and `META_APP_SECRET`.
2. Open the [Graph API Explorer](https://developers.facebook.com/tools/explorer/),
   select your app and generate a **User access token** with these permissions:
   - `pages_show_list`
   - `pages_read_engagement`
   - `pages_read_user_content`
   - to show Instagram this way too: `instagram_basic`, plus `business_management`
     if your Page belongs to a business portfolio.
3. Exchange it for a Page token that doesn't expire:

   ```bash
   npm run meta -- facebook:page-token <USER_TOKEN_FROM_EXPLORER>
   ```

   The command lists every Page you manage, with its `FACEBOOK_PAGE_ID`,
   `FACEBOOK_PAGE_ACCESS_TOKEN` and, if one is linked, its Instagram business
   account ID.
4. Add the values to `.env.local`. To also load Instagram through this Page:

   ```bash
   INSTAGRAM_LOGIN_TYPE=facebook
   INSTAGRAM_USER_ID=1784...        # printed by the command above
   INSTAGRAM_ACCESS_TOKEN=EAAG...   # the same Page token
   ```

5. Run `npm run meta -- check`.

**App Review.** Showing your own account's content doesn't need App Review as
long as the account belongs to someone with a role on the app (admin, developer
or tester). You only need review (Advanced Access) to read accounts you don't manage.

### Tokens: expiry and refreshing

| Token | Lifetime | What to do |
| --- | --- | --- |
| Instagram Login token | 60 days | Run `npm run meta -- instagram:refresh` before it expires. The token must be at least 24 hours old. Update the variable on your host, then redeploy. A calendar reminder or a scheduled job works well. |
| Facebook Page token (from `facebook:page-token`) | No expiry | Becomes invalid if you change your Facebook password, lose your role on the Page or remove the app. Generate a new one the same way. |

When a token stops working:

- the server logs `TOKEN_EXPIRED` or `TOKEN_INVALID` with a hint to renew it;
- visitors keep seeing cached content (up to 24 hours) or a polite error.

Tokens are never logged.

### Permissions, rate limits and errors

The server reads Meta's usage headers (`X-App-Usage`, `X-Page-Usage`,
`X-Business-Use-Case-Usage`). It logs a warning once usage passes 80%. When
limited, it returns `RATE_LIMITED` together with the time Meta says to wait.
Transient errors are retried once, and requests time out after 10 seconds.

| Code returned by `/api/*` | Usual cause |
| --- | --- |
| `TOKEN_EXPIRED` / `TOKEN_INVALID` | Token expired or revoked: refresh it |
| `PERMISSION_DENIED` | A permission is missing (step 2 of the option you chose) |
| `RATE_LIMITED` | Too many calls: raise `MEDIA_CACHE_TTL_SECONDS` |
| `MISCONFIGURED` | Missing companion variable, e.g. a Page ID without its token |
| `UPSTREAM_TIMEOUT` / `UPSTREAM_ERROR` | Meta is slow or down; cached content is used if available |

Some videos have no playable file. Instagram omits it for some reels (for
example ones with licensed music), and Facebook needs extra permissions. These
show their poster with a **Watch on Instagram/Facebook** link.

### Privacy & platform rules

- Only the studio's own accounts are read, through the official APIs. Nothing is
  scraped, and no visitor data is sent to Meta.
- Responses are cached in memory only, so posts you delete disappear from the
  site once the cache expires.
- Captions are shown as published. Each item links back to the original post.
- Follow the [Meta Platform Terms](https://developers.facebook.com/terms/) and
  only publish content you have the rights to.

### Sorting posts into categories

The Work page filters are **All Work, Photography, Videography, Events,
and Events**.

- Photography and Videography come from the media type.
- The others come from **hashtags** in your captions, and from Facebook album
  names. For example, `#wedding` and `#concert` mean Events.
- To change the keywords, edit `CATEGORY_KEYWORDS` in `src/data/categories.js`.
- Add `#featured` to a post to put it in the home page's "Selected work".

---

## Contact form

Set **one** of these server-only options:

- **Resend (email)**: set `RESEND_API_KEY`, `CONTACT_TO_EMAIL` and
  `CONTACT_FROM_EMAIL`. The sender must use a domain you verified in Resend.
  Replies go straight to the visitor, because `reply_to` is set to their address.
- **Webhook**: set `CONTACT_WEBHOOK_URL` to any endpoint that accepts JSON
  (Zapier, Make, n8n or your own). It receives
  `{ name, email, subject, message, text, receivedAt }`.

The same validation rules run in the browser and on the server
(`src/utils/validation.js`). Spam protection is a hidden honeypot field plus a
limit of 5 messages per 10 minutes per IP address, counted per server instance.
If spam becomes a problem, add a CAPTCHA such as Cloudflare Turnstile.

If no delivery option is configured, or the API isn't reachable, the form offers
a pre-filled email to `VITE_CONTACT_EMAIL` instead of failing.

---

## Privacy and consent

- `src/consent/consent.js` holds the visitor's choices and is the only place that
  decides whether an optional technology may run. Nothing optional loads, or is
  kept in the browser, before the visitor allows it.
- The site has two optional categories: **Functional** (remembered scene, weather
  and map settings) and **External media** (YouTube's player, Mapillary's photos).
  Without the second, the home page shows the film's still picture.
- To add an analytics or marketing script, add a category to `OPTIONAL_CATEGORIES`,
  add its `consent.<category>.*` texts, load the script only when
  `useAllowed(category)` is true, and describe it in the policy.
- The policy's text is in `src/i18n/policy/`, one file per language. After an
  important change, set a new `POLICY_VERSION` in `consent.js`: every visitor is
  then asked again.
- Set `VITE_CONTACT_EMAIL`. Until then the policy sends privacy questions to the
  contact form.

## Live visitor count

Each open page tells `/api/presence` every 20 seconds that it is on screen. A
visitor not heard from for a minute no longer counts. Tabs open together count as
one visitor, and nothing is stored in the visitor's browser.

- `npm run dev` and `npm run preview` keep the count in memory: no setup needed.
- **On Vercel it needs a Redis database**, because each request can reach a
  different server. Add Upstash Redis from the project's *Storage* tab. It sets
  `KV_REST_API_URL` and `KV_REST_API_TOKEN` for you (`UPSTASH_REDIS_REST_URL` and
  `UPSTASH_REDIS_REST_TOKEN` work too, with or without a prefix on the names). Then redeploy. Until then the site says
  the count is unavailable; it never shows a made-up number.

## Languages

The texts are in `src/i18n/locales/`, one file per language, all with the same
keys. A text missing in a language shows in English, and in development the
browser console names it.

---

## Making it yours

| What | Where |
| --- | --- |
| Studio name, copy, email, location, social links | `src/data/site.js` (or the `VITE_*` variables) |
| Hero slides or background film, About section images | `src/data/site.js` → `hero`, `about` |
| Colours, fonts, spacing | `src/styles/globals.css` (design tokens at the top) |
| Categories and hashtag keywords | `src/data/categories.js` |
| Sample portfolio | `src/data/sampleMedia.js`, shown only while nothing is connected |

**Replacing the sample imagery.**

- Hero slides and About images are configured in `src/data/site.js`. Either
  import your own files from `src/assets/` (Vite fingerprints and caches them) or
  use URLs from your own CDN, then delete the `isSample` flag.
- **Hero background film:** set `VITE_HERO_VIDEO_URL` in `.env.local` to a
  YouTube link (`https://youtu.be/…`, `youtube.com/watch?v=…` or
  `/shorts/…`). It plays muted and looping, without controls, and the pause
  button stops it. The video's thumbnail shows until it starts; set
  `VITE_HERO_VIDEO_POSTER` to an image URL or another YouTube link to change
  that. Use a landscape video that allows embedding (YouTube Studio → Details →
  "Allow embedding"); if it can't play, the poster stays. A direct MP4 URL works
  too. `VITE_HERO_VIDEO_DELAY` is how many seconds that poster stays up before the
  film starts (default 4, `0` to start at once). Restart `npm run dev` after
  changing any of these.
- The footer's sample-imagery credit disappears once no sample images remain and
  an account is connected.
- When you no longer use Unsplash images, remove the `images.unsplash.com`
  preconnect from `index.html`.

**SEO.**

- Set `VITE_SITE_URL` to enable canonical URLs, `og:url` and `sitemap.xml`.
  `robots.txt` is always generated.
- Page titles and descriptions are set per route.
- The JSON-LD business profile is built from `site.js` at build time by
  `plugins/site-meta.js`, which skips placeholder emails and profile links.

---

## Deployment

### Vercel (recommended)

1. Push the project to GitHub, GitLab or Bitbucket and import it on
   [vercel.com](https://vercel.com). The Vite preset is detected
   automatically: build command `npm run build`, output folder `dist`.
2. Add the environment variables from `.env.example` under
   *Project → Settings → Environment Variables*.
3. Deploy. Each file in `api/` becomes a serverless function. `vercel.json`
   rewrites every other path to the app, so deep links like `/work?view=…`
   work, and caches fingerprinted assets for a year.

Redeploy after changing environment variables.

### Other hosts

The handlers in `server/handlers.js` take a standard `Request` and return a
standard `Response`, so any platform with Web-standard functions can run them.
For example, with Netlify Functions:

```js
// netlify/functions/instagram.js
import { handleInstagram } from '../../server/handlers.js'
export default (request) => handleInstagram(request, process.env)
export const config = { path: '/api/instagram' }
```

Add the same kind of wrapper for `/api/facebook`, `/api/contact` and
`/api/presence`, plus an SPA fallback rule. If the host runs several copies of
the server, the visitor count needs the Redis variables there too.

Pure static hosting also works. It shows the sample portfolio and the email
fallback for the contact form.

---

## Project structure

```
api/                    Vercel functions: instagram.js, facebook.js, contact.js, presence.js
server/
  handlers.js           /api route handlers (config checks, cache, errors, contact)
  meta/                 Graph API client, Instagram & Facebook normalisers, caption helpers
  config.js cache.js    Environment config, in-memory TTL cache with stale fallback
  contact.js            Resend / webhook delivery
  presence.js           Live visitor count, in Redis or in memory
  devServer.js          Serves /api/* inside `vite` and `vite preview`
plugins/site-meta.js    Build-time SEO: tokens in index.html, JSON-LD, robots.txt, sitemap.xml
scripts/meta-token.js   `npm run meta` — exchange, refresh and check tokens
src/
  components/
    layout/             SiteLayout, Footer, ErrorBoundary, PageLoader
    navigation/         Navbar, MobileMenu, LanguageSwitcher, BackToTop, Logo, prefetching links
    privacy/ presence/  Consent card and preferences window, live visitor count
    gallery/            MasonryGallery, PortfolioCard, GalleryFilters, Lightbox, EditorialGrid…
    media/              MediaLibraryProvider, MediaFrame, ResponsiveImage, VideoPlayer…
    sections/           Hero, FeaturedWork, AboutSection, SocialSection
    social/ contact/    SocialLinks + brand icons, ContactForm
    ui/                 shadcn/ui-style primitives: Button, Input, Label, Skeleton, Reveal
  consent/              The visitor's privacy choices and what they allow
  i18n/                 Translations, the language state, the privacy policy's text
  pages/                Home, Work, Contact, PrivacyPolicy, NotFound, route-level code splitting
  services/             API clients (no UI): instagram, facebook, media timeline, contact
  hooks/                useMediaLibrary, useDocumentMeta, useColumnCount, useNavScroll…
  data/                 site settings, categories, navigation, sample portfolio
  utils/                image srcsets, masonry layout, categories, validation, formatting
  styles/globals.css    Tailwind v4 theme and design tokens
```

---

## Performance & accessibility

**Performance**

- Each route is a separate chunk, and links prefetch the next page on
  hover or focus.
- The lightbox and the sample data load only when needed.
- Framework code is split into long-term cached vendor chunks.
- The About and Contact drawings share lazy-loaded Three.js and React
  Three Fiber chunks. About also prefetches them on hover or focus
  over the 3D switch. Both pages restore a saved 3D view on load.
- The production build limits Fiber's JSX catalogue to the exports in
  `src/components/sketch/sceneElements.js`. When adding a native 3D tag
  such as `<mesh>`, export its Three.js constructor there. A `<primitive>`
  already supplies its own object. After upgrading Fiber, check the Canvas
  entry path in `vite.config.js` and try both 3D views in `npm run preview`.
- Images use responsive `srcset`/`sizes` and native lazy loading. Fixed
  aspect-ratio boxes with dominant-colour placeholders prevent layout shift.
- The first hero photo (or the film's poster) is preloaded on the home page.
- Videos load only metadata until played, and hover previews stream only
  while the pointer is over a film.
- Fonts are self-hosted.

**Accessibility**

- Semantic landmarks and a skip link.
- Visible focus styles.
- Radix dialogs (mobile menu, lightbox) with focus trapping, `Esc` to close,
  and arrow keys or swipe to move.
- The hero motion can be paused.
- All animation respects the system "reduce motion" setting.

---

## Testing

`npm test` checks the following parts of the site.

- Routing and navigation
- Gallery filters, infinite scroll, lightbox and video player
- Live, sample and error modes using mocked APIs
- Contact form flows
- Scene geometry, wildlife animation, reduced motion and 3D JSX registration
- Media timeline merging
- Server-side Instagram and Facebook normalisers, error classification,
  appsecret_proof, caching with stale fallback, and contact validation,
  delivery and rate limiting

The tests never touch the real Meta APIs.
