import { galleryFallbacks } from '../../../config/homeContent'
import { useStore } from '../../lib/store'
import { ResponsiveMedia } from '../Media'
import { Container, InstagramIcon, Reveal } from '../ui'

function handleFrom(url: string): string {
  try {
    const name = new URL(url).pathname.split('/').filter(Boolean)[0]
    return name ? `@${name}` : '@houseofthesarees'
  } catch {
    return '@houseofthesarees'
  }
}

/** Six-tile Instagram wall. Real posts come from Admin → Website content → Gallery. */
export function InstagramGallery() {
  const { settings } = useStore()
  const link = settings.instagram || '#'
  const handle = handleFrom(settings.instagram)

  return (
    <section className="mt-20 sm:mt-32" aria-labelledby="insta-heading">
      <Container>
        <Reveal>
          <div className="mx-auto max-w-xl text-center">
            <p className="eyebrow text-bronze">Follow our journey</p>
            <h2 id="insta-heading" className="font-display mt-4 text-[31px] leading-[1.02] sm:text-[43px]">
              <a href={link} target="_blank" rel="noreferrer" className="transition-colors hover:text-accent">
                {handle}
              </a>
            </h2>
          </div>
        </Reveal>

        <div className="mt-10 grid grid-cols-3 gap-1.5 sm:gap-3 lg:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => {
            const src = settings.gallery[i] || galleryFallbacks[i]
            const phoneSrc = settings.galleryMobile?.[i]
            return (
              <Reveal key={i} delay={(i % 6) * 0.05} className={i % 2 === 1 ? 'lg:mt-10' : undefined}>
                <a href={link} target="_blank" rel="noreferrer" aria-label={`HOTS on Instagram — post ${i + 1}`} className="image-frame group relative block aspect-square overflow-hidden">
                  <ResponsiveMedia laptop={src} phone={phoneSrc} alt={`HOTS look ${i + 1}`} className="size-full object-cover transition-transform duration-[1200ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.07]" />
                  <span className="absolute inset-0 grid place-items-center bg-espresso/45 opacity-0 transition-opacity duration-500 group-hover:opacity-100 group-focus-visible:opacity-100">
                    <InstagramIcon className="size-7 text-ivory" />
                  </span>
                </a>
              </Reveal>
            )
          })}
        </div>

        {settings.instagram && (
          <div className="mt-14 flex justify-center lg:mt-20">
            <a href={link} target="_blank" rel="noreferrer" className="inline-flex h-12 items-center border border-fg/70 px-8 text-[11px] font-medium uppercase tracking-[0.3em] text-fg transition-colors duration-500 hover:bg-fg hover:text-ivory">
              Follow on Instagram
            </a>
          </div>
        )}
      </Container>
    </section>
  )
}
