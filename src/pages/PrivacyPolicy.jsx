import { PrefetchLink } from '@/components/navigation/PrefetchLink'
import { STREET_VIEW } from '@/components/contact/map/streetView'
import { Button } from '@/components/ui/button'
import { Marked } from '@/components/ui/marked'
import { FUNCTIONAL_KEYS, POLICY_VERSION, openPreferences } from '@/consent/consent'
import { isPlaceholderEmail, site } from '@/data/site'
import { languageTag } from '@/i18n/languageTag'
import { policies } from '@/i18n/policy'
import { useI18n } from '@/i18n/useI18n'
import { ContentPage } from './ContentPage'

/** Services named only when this site uses them. */
const USED = {
  youtube: site.hero.video?.type === 'youtube',
  mapillary: STREET_VIEW,
  sample: site.usesSampleImagery,
}

/** What the browser keeps: [text key, category, how long, names]. The names are the real ones, to look up in a browser. */
const STORAGE = [
  ['consent', 'essential', 'browser', ['kamera8:consent']],
  ['language', 'essential', 'browser', ['kamera8:language']],
  ['theme', 'essential', 'browser', ['kamera8-theme']],
  ['entry', 'essential', 'tab', [`kamera8-studios:entry:${import.meta.env.BASE_URL}`]],
  ['sound', 'essential', 'tab', ['banff-scene-sound', 'banff-scene-volume']],
  ['scroll', 'essential', 'tab', ['react-router-scroll-positions']],
  ['functional', 'functional', 'consent', FUNCTIONAL_KEYS],
  ['media', 'media', 'service', []],
]

const LINK = 'underline underline-offset-4 decoration-foreground/40 transition-colors hover:decoration-foreground'
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (match, name) => values[name] ?? match)

function StorageTable({ storage }) {
  const { t } = useI18n()
  const [what, why, howLong] = storage.columns
  return (
    <div role="table" className="border-t border-border text-sm">
      <div role="row" className="label-caps hidden gap-6 border-b border-border py-3 text-muted-foreground sm:grid sm:grid-cols-[1.1fr_1.3fr_1fr]">
        <span role="columnheader">{what}</span>
        <span role="columnheader">{why}</span>
        <span role="columnheader">{howLong}</span>
      </div>
      {STORAGE.map(([key, category, kept, names]) => (
        <div key={key} role="row" className="grid gap-x-6 gap-y-1.5 border-b border-border py-4 sm:grid-cols-[1.1fr_1.3fr_1fr]">
          <div role="cell" className="min-w-0">
            <span className="font-medium">{t(`consent.${category}.name`)}</span>
            {names.map((name) => (
              <code key={name} className="mt-1 block text-xs [overflow-wrap:anywhere] text-muted-foreground">
                {name}
              </code>
            ))}
          </div>
          <span role="cell">{storage.rows[key]}</span>
          <span role="cell" className="text-muted-foreground">
            {storage.kept[kept]}
          </span>
        </div>
      ))}
    </div>
  )
}

function Block({ block, policy }) {
  const { t } = useI18n()
  const values = { studio: site.name, email: site.email }
  if (typeof block === 'string') return <p>{fill(block, values)}</p>
  if (Array.isArray(block)) {
    const items = block.filter((item) => typeof item === 'string' || USED[item.when]).map((item) => item.text ?? item)
    return (
      <ul className="list-disc space-y-2 pl-5 marker:text-muted-foreground">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    )
  }
  if (block.storage) return <StorageTable storage={policy.storage} />
  if (block.preferences) {
    return (
      <Button variant="outline" className="h-auto min-h-11 py-2 whitespace-normal" onClick={openPreferences}>
        {t('footer.preferences')}
      </Button>
    )
  }
  // Until the studio's own address is set, inquiries go through the contact form.
  return isPlaceholderEmail(site.email) ? (
    <p>
      <Marked text={policy.contact.form} render={(words) => <PrefetchLink to="/contact" className={LINK}>{words}</PrefetchLink>} />
    </p>
  ) : (
    <p>
      <Marked text={fill(policy.contact.email, values)} render={(address) => <a href={`mailto:${address}`} className={LINK}>{address}</a>} />
    </p>
  )
}

export default function PrivacyPolicy() {
  const { language, t } = useI18n()
  const policy = policies[language] ?? policies.en
  // Noon, so the day is the same in every time zone.
  const date = new Intl.DateTimeFormat(languageTag(language), { dateStyle: 'long' }).format(new Date(`${POLICY_VERSION}T12:00:00`))

  return (
    <ContentPage eyebrow={t('page.privacyEyebrow')} title={t('page.privacyTitle')} path="/privacy-policy" description={t('page.privacyMeta', { studio: site.name })}>
      <p className="text-sm text-muted-foreground">{fill(policy.updated, { date })}</p>
      {policy.sections.map(({ id, title, blocks }) => (
        <section key={id} id={id} aria-labelledby={`${id}-title`} className="space-y-4 pt-6">
          <h2 id={`${id}-title`} className="font-display text-3xl leading-tight">
            {title}
          </h2>
          {blocks.map((block, index) => (
            <Block key={index} block={block} policy={policy} />
          ))}
        </section>
      ))}
    </ContentPage>
  )
}
