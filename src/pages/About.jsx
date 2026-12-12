import CanadaFlag from 'country-flag-icons/react/3x2/CA'
import { BanffSceneViewer } from '@/components/about/BanffSceneViewer'
import { site } from '@/data/site'
import { ContentPage } from './ContentPage'

export default function About() {
  return (
    <ContentPage
      eyebrow="The studio"
      title="About"
      path="/about"
      description={`${site.name}: a Canadian wedding photography and videography studio in Calgary, Alberta, licensed for Banff, Waterton Lakes and Yoho National Parks.`}
      art={<BanffSceneViewer />}
    >
      <p>
        {site.name}, founded by Karl Mendoza in 2016, is a Calgary, Alberta-based{' '}
        <CanadaFlag
          title="Canada"
          role="img"
          className="inline-block h-[0.85em] w-auto -translate-y-px rounded-[2px] align-baseline shadow-[0_0_0_1px_--alpha(var(--foreground)/8%)]"
        />{' '}
        wedding photography and videography studio with over 20 years of photography experience.
      </p>
      <p>
        Inspired by the eagle’s vision, we bring a distinctive perspective, unwavering focus, and creative precision to
        capturing authentic, timeless, and cinematic love stories. Licensed and authorized to operate in Banff, Waterton
        Lakes, and Yoho National Parks, we look beyond the ordinary to preserve life’s most meaningful moments.
      </p>
      <p className="font-display text-2xl leading-snug">See Beyond. Focus Deeper. Capture Forever.</p>
    </ContentPage>
  )
}
