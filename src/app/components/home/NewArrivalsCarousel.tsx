import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'

import type { Product } from '../../../shared/types'
import { cx } from '../../lib/cx'
import { ProductCard } from '../ProductCard'
import { Container, Reveal } from '../ui'

/** Horizontal scroll-snap carousel — touch swipe on mobile, arrows + keyboard on desktop. */
export function NewArrivalsCarousel({ products }: { products: Product[] }) {
  const scroller = useRef<HTMLDivElement>(null)
  const [canPrev, setCanPrev] = useState(false)
  const [canNext, setCanNext] = useState(true)

  const measure = useCallback(() => {
    const el = scroller.current
    if (!el) return
    setCanPrev(el.scrollLeft > 4)
    setCanNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4)
  }, [])

  useEffect(() => {
    measure()
    const el = scroller.current
    if (!el) return
    el.addEventListener('scroll', measure, { passive: true })
    window.addEventListener('resize', measure)
    return () => {
      el.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
    }
  }, [measure, products.length])

  function step(dir: 1 | -1) {
    const el = scroller.current
    if (!el) return
    el.scrollBy({ left: dir * el.clientWidth * 0.82, behavior: 'smooth' })
  }

  if (products.length === 0) return null

  const arrow =
    'round grid size-11 place-items-center rounded-full border border-line-strong text-fg transition-colors duration-300 hover:border-fg hover:bg-fg hover:text-ivory disabled:pointer-events-none disabled:opacity-30'

  return (
    <section className="pt-20 sm:pt-32" aria-labelledby="arrivals-heading">
      <Container>
        <Reveal>
          <div className="flex items-end justify-between gap-6">
            <div>
              <p className="eyebrow mb-3 text-bronze">Fresh off the loom</p>
              <h2 id="arrivals-heading" className="font-display text-[31px] leading-[1.02] sm:text-[43px]">
                New Arrivals
              </h2>
            </div>
            <div className="flex items-center gap-5">
              <Link to="/shop?sort=new" className="hidden text-[11px] font-medium uppercase tracking-[0.28em] text-muted transition-colors hover:text-fg sm:inline">
                View all
              </Link>
              <div className="flex gap-2">
                <button type="button" onClick={() => step(-1)} disabled={!canPrev} aria-label="Previous products" className={arrow}>
                  <ArrowLeft className="size-[18px]" strokeWidth={1.5} />
                </button>
                <button type="button" onClick={() => step(1)} disabled={!canNext} aria-label="Next products" className={arrow}>
                  <ArrowRight className="size-[18px]" strokeWidth={1.5} />
                </button>
              </div>
            </div>
          </div>
        </Reveal>

        <div className="-mx-5 mt-10 sm:-mx-8">
          <div
            ref={scroller}
            role="region"
            aria-label="New arrivals"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight') step(1)
              if (e.key === 'ArrowLeft') step(-1)
            }}
            className={cx('scrollbar-none flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-5 pb-2 sm:px-8 lg:gap-6')}
            style={{ scrollPaddingInline: 'clamp(1.25rem, 3vw, 2rem)' }}
          >
            {products.map((p, i) => (
              <div key={p.slug} className="w-[70%] shrink-0 snap-start sm:w-[40%] md:w-[31%] lg:w-[calc((100%-4.5rem)/4)]">
                <ProductCard product={p} index={i} priority={i < 2} />
              </div>
            ))}
          </div>
        </div>
      </Container>
    </section>
  )
}
