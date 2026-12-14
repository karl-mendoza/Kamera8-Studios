import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/utils/cn'
import { ContactSketch } from './sketch/ContactSketch'

/** The Contact page's scene: the drawing of the lake. */
export function ContactSceneViewer({ className }) {
  const wide = useMediaQuery('(min-width: 1024px)')
  return (
    <div className={cn('absolute inset-0', className)}>
      <div className="contact-scene-fade absolute inset-0">
        <ContactSketch skyAbove={wide} />
      </div>
    </div>
  )
}
