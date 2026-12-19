import { Link } from 'react-router'

import { storyFallbackImage } from '../../../config/homeContent'
import { useStore } from '../../lib/store'
import { ResponsiveMedia } from '../Media'
import { Container, Reveal } from '../ui'

const stats: [string, string][] = [
  ['4', 'Weaving clusters'],
  ['100%', 'Handloom first'],
  ['7-day', 'Easy returns'],
]

/** Dark, editorial brand story. Copy is edited in Admin → Website content. */
import { BrandAnimation } from '../BrandAnimation'

export function BrandStory() {
  const { settings } = useStore()
  const image = settings.storyImage || storyFallbackImage

  return (
    <section className="mt-20 overflow-hidden bg-espresso text-ivory sm:mt-32" aria-labelledby="story-heading">
      <Container className="py-20 sm:py-28 lg:py-32">
        <div className="grid items-center gap-14 lg:grid-cols-[0.9fr_1fr] lg:gap-24">
          <Reveal className="relative mx-auto w-full max-w-[460px] lg:mx-0">
            {/* Offset hairline frame */}
            <div aria-hidden className="absolute -bottom-3 -right-3 left-3 top-3 border border-gold/45 sm:-bottom-6 sm:-right-6 sm:left-6 sm:top-6" />
            <div className="relative aspect-[4/5] overflow-hidden bg-black/30">
              <ResponsiveMedia laptop={image} phone={settings.storyImageMobile} alt={settings.storyTitle} className="size-full object-cover" />
              <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/35 to-transparent" />
            </div>
          </Reveal>

          <Reveal delay={0.1} className="lg:pr-6">
            <BrandAnimation place="logoStory" className="mb-6 max-w-[220px]" />
          <p className="eyebrow text-gold">{settings.storyEyebrow}</p>
            <h2 id="story-heading" className="font-display mt-5 text-balance text-[34px] leading-[1.02] sm:text-[49px]">
              {settings.storyTitle}
            </h2>
            <p className="mt-6 max-w-xl text-pretty font-serif text-[20px] leading-[1.6] text-ivory/75 sm:text-[22px]">{settings.storyText}</p>

            <dl className="mt-10 grid max-w-xl grid-cols-3 gap-4 border-t border-ivory/15 pt-8">
              {stats.map(([value, label]) => (
                <div key={label}>
                  <dt className="sr-only">{label}</dt>
                  <dd className="font-display text-[30px] leading-none text-champagne sm:text-[36px]">{value}</dd>
                  <p className="mt-2 text-[11.5px] tracking-wide text-ivory/55" aria-hidden>
                    {label}
                  </p>
                </div>
              ))}
            </dl>

            <Link to="/about" className="group mt-10 inline-flex items-center gap-4 text-[11px] font-medium uppercase tracking-[0.3em] text-ivory">
              Read our story
              <span aria-hidden className="h-px w-10 bg-gold transition-all duration-500 group-hover:w-16" />
            </Link>
          </Reveal>
        </div>
      </Container>
    </section>
  )
}
