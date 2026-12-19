import { motion, useInView } from 'motion/react'
import { useRef } from 'react'

import { isVideoSrc } from '../../../shared/media'

import { brand } from '../../../config/brand'
import { usePrefersReducedMotion } from '../../lib/useMediaQuery'
import { useStore } from '../../lib/store'
import { Media, useDeviceSrc } from '../Media'

const ease = [0.22, 1, 0.36, 1] as const

/** The last thing on the homepage: a quiet closing band with the full brand name and tagline. */
export function LogoClosing() {
  const { settings } = useStore()
  const ref = useRef<HTMLElement>(null)
  const inView = useInView(ref, { once: true, margin: '0px 0px -18% 0px' })
  const reduced = usePrefersReducedMotion()
  const name = settings.brandName || brand.name
  const fullName = settings.brandFullName || brand.fullName
  const show = inView || reduced
  const background = useDeviceSrc(settings.closingVideo, settings.closingVideoMobile)

  return (
    <section ref={ref} aria-label={`${name} — ${fullName}`} className="relative overflow-hidden bg-ink px-4 pb-14 pt-16 text-center sm:pb-20 sm:pt-24">
      {background && !(isVideoSrc(background) && reduced) && (
        <Media src={background} className="pointer-events-none absolute inset-0 size-full object-cover" style={{ opacity: Number(settings.closingOpacity || 35) / 100 }} />
      )}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-1/2 h-[70%] -translate-y-1/2 bg-[radial-gradient(ellipse_at_center,rgb(194_163_107/0.16),transparent_65%)]" />

      <div className="relative mx-auto flex max-w-[1480px] flex-col items-center">
        <motion.span aria-hidden className="block h-px w-28 origin-center bg-gold/70" initial={{ scaleX: reduced ? 1 : 0 }} animate={{ scaleX: show ? 1 : 0 }} transition={{ duration: 1.6, ease }} />

        <motion.p
          className="mt-10 text-[10px] font-medium uppercase tracking-[0.62em] text-ivory/70 sm:text-[12px]"
          initial={{ opacity: reduced ? 1 : 0, y: reduced ? 0 : 10 }}
          animate={{ opacity: show ? 1 : 0, y: show ? 0 : 10 }}
          transition={{ duration: 1.4, delay: 0.5, ease }}
        >
          {fullName}
        </motion.p>
        <motion.p
          className="mt-3 font-serif text-[18px] italic text-gold/80 sm:text-[21px]"
          initial={{ opacity: reduced ? 1 : 0 }}
          animate={{ opacity: show ? 1 : 0 }}
          transition={{ duration: 1.6, delay: 0.9, ease }}
        >
          Crafted with elegance. Inspired by tradition.
        </motion.p>

        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' })}
          className="mt-12 text-[10.5px] font-medium uppercase tracking-[0.34em] text-ivory/55 transition-colors hover:text-gold"
        >
          Back to top
        </button>
      </div>
    </section>
  )
}
