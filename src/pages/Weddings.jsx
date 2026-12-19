import { WeddingSceneViewer } from '@/components/weddings/WeddingSceneViewer'
import { site } from '@/data/site'
import { ContentPage } from './ContentPage'

export default function Weddings() {
  return (
    <ContentPage
      eyebrow="Wedding photography & film"
      title="Weddings"
      path="/weddings"
      description={`Wedding photography and films by ${site.name}.`}
      art={<WeddingSceneViewer />}
    >
      <p>Your wedding day, photographed and filmed the way it felt: unhurried, natural and full of the small moments.</p>
      <p>Get in touch with your date and venue to check availability.</p>
    </ContentPage>
  )
}
