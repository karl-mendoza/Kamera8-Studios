import { site } from '@/data/site'
import { ContentPage } from './ContentPage'

export default function Disclaimer() {
  return (
    <ContentPage
      eyebrow="Legal"
      title="Disclaimer"
      path="/disclaimer"
      description={`Website disclaimer for ${site.name}: copyright, portfolio content and accuracy of information.`}
    >
      <h2 className="font-display text-3xl leading-tight">Website Disclaimer</h2>
      <p>
        All photographs, videos, graphics, and other content displayed on this website are the property of {site.name}{' '}
        unless otherwise stated. They are protected by applicable copyright laws and may not be copied, reproduced,
        distributed, modified, or used without prior written permission.
      </p>
      <p>
        Portfolio images and videos are presented for illustrative and promotional purposes. Actual photography and
        videography results may vary depending on lighting, weather, location, environmental conditions, and other
        circumstances beyond our control.
      </p>
      <p>
        While we make every effort to ensure the accuracy of the information presented on this website, {site.name} does
        not guarantee that all content, pricing, availability, or service details are current or error-free.
      </p>
      <p>
        The natural sounds you can turn on in the Banff scene on our About page (the bald eagle, the stream and the
        splashes) are recordings by the U.S. National Park Service, which are in the public domain. Credit: National Park
        Service.
      </p>
      <p>By accessing this website, you acknowledge and agree to these terms.</p>
    </ContentPage>
  )
}
