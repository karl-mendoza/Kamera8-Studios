import { site } from '@/data/site'
import { ContentPage } from './ContentPage'

export default function About() {
  return (
    <ContentPage
      eyebrow="The studio"
      title="About"
      path="/about"
      description={`About ${site.name}: photography and videography for weddings, events and portraits.`}
    >
      <p>{site.name} is a photography and videography studio telling real stories with honest, cinematic imagery.</p>
      <p>Tell us a little about yourself and your day, and we’ll take it from there.</p>
      <p>
        Established in 2016, {site.name} is a licensed wedding photography and videography business based in Calgary,
        Alberta, Canada 🇨🇦. Authorized to operate with the required business permits in Banff, Waterton Lakes, and Yoho
        National Parks.
      </p>
    </ContentPage>
  )
}
