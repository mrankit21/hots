import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

import type { Testimonial } from '../../../shared/types'
import { cx } from '../../lib/cx'
import { usePrefersReducedMotion } from '../../lib/useMediaQuery'
import { Container, Reveal, Stars } from '../ui'

const AUTO_MS = 8000
const pad = (n: number) => String(n).padStart(2, '0')

/** One large quote at a time. Auto-advances, swipes on touch, arrow keys on desktop; pauses on hover/focus. */
export function TestimonialsSlider({ items }: { items: Testimonial[] }) {
  const [index, setIndex] = useState(0)
  const [dir, setDir] = useState(1)
  const [paused, setPaused] = useState(false)
  const reduced = usePrefersReducedMotion()
  const count = items.length

  const go = useCallback(
    (next: number, d: number) => {
      setDir(d)
      setIndex(((next % count) + count) % count)
    },
    [count],
  )

  useEffect(() => {
    if (paused || reduced || count < 2) return
    const t = window.setTimeout(() => go(index + 1, 1), AUTO_MS)
    return () => window.clearTimeout(t)
  }, [index, paused, reduced, count, go])

  if (count === 0) return null
  const t = items[index % count]

  const arrow = 'round grid size-11 place-items-center rounded-full border border-line-strong text-fg transition-colors duration-300 hover:border-fg hover:bg-fg hover:text-ivory'

  return (
    <section className="mt-20 bg-surface-2/70 sm:mt-32" aria-roledescription="carousel" aria-label="Customer testimonials">
      <Container className="py-20 sm:py-28">
        <Reveal>
          <p className="eyebrow text-center text-bronze">Words from our patrons</p>
        </Reveal>

        <div
          className="relative mx-auto mt-8 max-w-3xl text-center outline-none"
          tabIndex={0}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') go(index + 1, 1)
            if (e.key === 'ArrowLeft') go(index - 1, -1)
          }}
        >
          <span aria-hidden className="font-display pointer-events-none block text-[110px] leading-[0.6] text-gold/70 sm:text-[150px]">
            “
          </span>
          <div className="min-h-[300px] sm:min-h-[280px]" aria-live="polite">
            <AnimatePresence mode="wait" custom={dir} initial={false}>
              <motion.figure
                key={index}
                custom={dir}
                variants={{
                  enter: (d: number) => ({ opacity: 0, x: reduced ? 0 : 36 * d }),
                  center: { opacity: 1, x: 0 },
                  exit: (d: number) => ({ opacity: 0, x: reduced ? 0 : -36 * d }),
                }}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                drag={count > 1 ? 'x' : false}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.18}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -60) go(index + 1, 1)
                  else if (info.offset.x > 60) go(index - 1, -1)
                }}
                className="cursor-grab touch-pan-y active:cursor-grabbing"
              >
                <blockquote className="font-display text-balance text-[27px] font-normal italic leading-[1.3] text-fg sm:text-[38px]">{t.text}</blockquote>
                <figcaption className="mt-8">
                  <Stars value={t.rating} className="justify-center" />
                  <p className="mt-4 text-[12px] font-medium uppercase tracking-[0.26em] text-fg">{t.name}</p>
                  <p className="mt-1.5 font-serif text-[17px] italic text-muted">{t.place}</p>
                </figcaption>
              </motion.figure>
            </AnimatePresence>
          </div>
        </div>

        {count > 1 && (
          <div className="mx-auto mt-10 flex max-w-3xl items-center justify-between gap-6">
            <button type="button" aria-label="Previous testimonial" onClick={() => go(index - 1, -1)} className={arrow}>
              <ArrowLeft className="size-[18px]" strokeWidth={1.5} />
            </button>
            <div className="flex flex-1 items-center justify-center gap-2" role="tablist" aria-label="Choose testimonial">
              {items.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  role="tab"
                  aria-selected={i === index}
                  aria-label={`Testimonial ${i + 1}`}
                  onClick={() => go(i, i > index ? 1 : -1)}
                  className="group flex h-8 w-10 items-center sm:w-14"
                >
                  <span className="relative block h-px w-full bg-line-strong">
                    <span
                      key={`${i}-${i === index ? index : 'idle'}`}
                      className={cx('absolute inset-y-[-0.5px] left-0 block h-[2px] w-full origin-left bg-fg', i === index ? '' : 'scale-x-0')}
                      style={
                        i === index && !reduced && !paused && count > 1
                          ? { animation: `hots-progress ${AUTO_MS}ms linear forwards` }
                          : i === index
                            ? { transform: 'scaleX(1)' }
                            : undefined
                      }
                    />
                  </span>
                </button>
              ))}
            </div>
            <div className="flex items-center gap-4">
              <span className="hidden text-[12px] tabular-nums tracking-[0.2em] text-muted sm:inline">
                {pad(index + 1)} / {pad(count)}
              </span>
              <button type="button" aria-label="Next testimonial" onClick={() => go(index + 1, 1)} className={arrow}>
                <ArrowRight className="size-[18px]" strokeWidth={1.5} />
              </button>
            </div>
          </div>
        )}
      </Container>
    </section>
  )
}
