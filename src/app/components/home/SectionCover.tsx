import { sectionKey } from '../../../shared/types'
import { useStore } from '../../lib/store'
import { Media, useDeviceSrc } from '../Media'
import { Container, Reveal } from '../ui'

/** Cover banner above a product section. Uploaded in Admin → Section images; shows nothing until then. */
export function SectionCover({ id }: { id: string }) {
  const { settings } = useStore()
  const entry = settings.sectionImages?.[sectionKey('section', id)]
  const src = useDeviceSrc(entry?.image, entry?.imageMobile)
  if (!src) return null
  return (
    <Container className="pt-20 sm:pt-28">
      <Reveal>
        <div className="relative aspect-[4/5] overflow-hidden bg-surface-2 sm:aspect-[21/9]">
          <Media src={src} className="size-full object-cover" />
        </div>
      </Reveal>
    </Container>
  )
}
