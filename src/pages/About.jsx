import CanadaFlag from 'country-flag-icons/react/3x2/CA'
import { BanffSketch } from '@/components/about/BanffSketch'
import { site } from '@/data/site'
import { ContentPage } from './ContentPage'

export default function About() {
  return (
    <ContentPage
      eyebrow="The studio"
      title="About"
      path="/about"
      description={`${site.name}: a Canadian wedding photography and videography studio in Calgary, Alberta, licensed for Banff, Waterton Lakes and Yoho National Parks.`}
      art={<BanffSketch />}
    >
      <p>
        {site.name}, founded by Karl Mendoza, is a Canadian wedding photography and videography studio based in
        Calgary, Alberta{' '}
        <CanadaFlag
          title="Canada"
          role="img"
          className="inline-block h-[0.85em] w-auto -translate-y-px rounded-[2px] align-baseline shadow-[0_0_0_1px_rgb(0_0_0/0.08)]"
        />
        , with over 20 years of photography experience.
      </p>
      <p>
        Established in 2016, we capture authentic, timeless, and cinematic love stories. Licensed and authorized to
        operate in Banff, Waterton Lakes, and Yoho National Parks, we turn your special moments into lasting memories.
      </p>
    </ContentPage>
  )
}
