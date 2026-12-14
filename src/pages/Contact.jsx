import { ContactForm } from '@/components/contact/ContactForm'
import { SocialLinks } from '@/components/social/SocialLinks'
import { Reveal } from '@/components/ui/reveal'
import { site } from '@/data/site'
import { useDocumentMeta } from '@/hooks/useDocumentMeta'

export default function Contact() {
  useDocumentMeta({
    title: 'Contact',
    description: `Get in touch with ${site.name} about weddings, events, portrait sessions and brand films.`,
    path: '/contact',
  })

  return (
    <div className="pt-(--nav-height)">
      <section className="shell pt-(--page-title-space) pb-24 md:pb-36">
        <Reveal>
          <p className="label-caps mb-5 text-muted-foreground">Get in touch</p>
          <h1 className="font-display text-[clamp(4.25rem,16.5vw,15rem)] leading-[0.8] tracking-[-0.035em] uppercase">Contact</h1>
        </Reveal>

        <div className="mt-(--title-gap) grid gap-16 border-t border-border pt-10 lg:grid-cols-12 lg:gap-6">
          <Reveal delay={0.05} className="lg:col-span-4">
            <p className="font-display text-[1.75rem] leading-snug md:text-[2rem]">{site.contact.intro}</p>
            <dl className="mt-12 space-y-7">
              <div>
                <dt className="label-caps text-muted-foreground">Email</dt>
                <dd className="mt-2">
                  <a href={`mailto:${site.email}`} className="link-underline text-lg">
                    {site.email}
                  </a>
                </dd>
              </div>
              <div>
                <dt className="label-caps text-muted-foreground">Studio</dt>
                <dd className="mt-2">{site.location}</dd>
              </div>
              <div>
                <dt className="label-caps text-muted-foreground">Response time</dt>
                <dd className="mt-2">{site.responseTime}</dd>
              </div>
            </dl>
            <SocialLinks variant="list" className="mt-12 max-w-sm" />
          </Reveal>

          <Reveal delay={0.12} className="lg:col-span-7 lg:col-start-6">
            <ContactForm />
          </Reveal>
        </div>
      </section>
    </div>
  )
}
