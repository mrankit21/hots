import { Link } from 'react-router'

import type { Category } from '../../../shared/types'
import { collectionTileFallback, collectionTileImages } from '../../../config/homeContent'
import { cx } from '../../lib/cx'
import { Media, useDeviceSrc } from '../Media'
import { Container, Reveal } from '../ui'

function Tile({ category, index, large }: { category: Category; index: number; large?: boolean }) {
  const preset = collectionTileImages[category.slug]
  const own = useDeviceSrc(category.image, category.imageMobile)
  const src = own || preset?.image || collectionTileFallback
  const line = preset?.line ?? category.description

  return (
    <Reveal delay={index * 0.07} className={cx('min-h-0', large && 'col-span-2 lg:col-span-1 lg:row-span-2')}>
      <Link to={`/collections/${category.slug}`} className="group relative block size-full overflow-hidden bg-espresso">
        <div className={cx('relative w-full lg:absolute lg:inset-0 lg:aspect-auto lg:h-full', large ? 'aspect-[4/5]' : 'aspect-[3/4]')}>
          <Media
            src={src}
            alt={category.name}
            className="absolute inset-0 size-full object-cover transition-transform duration-[1400ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.06]"
          />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-black/10" />
          <div aria-hidden className="absolute inset-3 border border-white/0 transition-colors duration-700 group-hover:border-white/40 sm:inset-4" />
          <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6">
            <h3 className={cx('font-display text-ivory', large ? 'text-[28px] sm:text-[38px]' : 'text-[26px] sm:text-[32px]')}>{category.name}</h3>
            <p className="mt-1.5 line-clamp-1 font-serif text-[15px] italic text-ivory/80 sm:text-[17px]">{line}</p>
            <span className="mt-3 inline-flex items-center gap-3 text-[10.5px] font-medium uppercase tracking-[0.3em] text-ivory/90">
              Explore
              <span aria-hidden className="h-px w-6 bg-gold transition-all duration-500 group-hover:w-12" />
            </span>
          </div>
        </div>
      </Link>
    </Reveal>
  )
}

/** Asymmetric editorial grid: one tall hero tile + up to four supporting tiles. */
export function FeaturedCollections({ categories }: { categories: Category[] }) {
  const tiles = categories.slice(0, 5)
  if (tiles.length === 0) return null
  const [first, ...rest] = tiles

  return (
    <section className="pt-20 sm:pt-28" aria-labelledby="collections-heading">
      <Container>
        <Reveal>
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow text-bronze">The HOTS Collections</p>
            <h2 id="collections-heading" className="font-display mt-4 text-balance text-[33px] leading-[1.02] sm:text-[48px]">
              Drapes for every chapter
            </h2>
            <p className="mx-auto mt-4 max-w-md font-serif text-[19px] italic leading-snug text-muted sm:text-[21px]">From the first muhurat to the last festival lamp.</p>
          </div>
        </Reveal>

        <div className="mt-12 grid grid-cols-2 gap-2.5 sm:gap-4 lg:h-[820px] lg:grid-cols-[1.15fr_1fr_1fr] lg:grid-rows-2">
          <Tile category={first} index={0} large />
          {rest.map((c, i) => (
            <Tile key={c.id} category={c} index={i + 1} />
          ))}
        </div>
      </Container>
    </section>
  )
}
