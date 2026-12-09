import { AboutSection } from '@/components/sections/AboutSection'
import { FeaturedWork } from '@/components/sections/FeaturedWork'
import { Hero } from '@/components/sections/Hero'
import { SocialSection } from '@/components/sections/SocialSection'
import { useDocumentMeta } from '@/hooks/useDocumentMeta'

export default function Home() {
  useDocumentMeta({ path: '/' })
  return (
    <>
      <Hero />
      <FeaturedWork />
      <AboutSection />
      <SocialSection />
    </>
  )
}
