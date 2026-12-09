import { site } from '@/data/site'
import { ContentPage } from './ContentPage'

export default function Engagements() {
  return (
    <ContentPage
      eyebrow="Engagement sessions"
      title="Engagements"
      path="/engagements"
      description={`Engagement photography sessions by ${site.name}.`}
    >
      <p>A relaxed session to celebrate your engagement, and a chance to get comfortable in front of the camera before the big day.</p>
      <p>Get in touch to plan a location and time that suits you both.</p>
    </ContentPage>
  )
}
