import { motion, useInView, useScroll, useTransform } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'

import { signatureCampaign as cfg } from '../../../config/homeContent'
import { cx } from '../../lib/cx'
import { money } from '../../lib/format'
import { useMediaQuery, usePrefersReducedMotion } from '../../lib/useMediaQuery'
import { useStore } from '../../lib/store'
import { isVideoSrc } from '../../../shared/media'
import { ProductImage } from '../Placeholder'

/**
 * Full-bleed signature film. The video only downloads when the band nears the viewport
 * and pauses again when it scrolls away. Copy comes from Admin → Website content (banner fields).
 */
export function SignatureCampaign() {
  const { settings, products } = useStore()
  const sectionRef = useRef<HTMLElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const reduced = usePrefersReducedMotion()
  const mobile = useMediaQuery('(max-width: 767px)')
  const near = useInView(sectionRef, { margin: '300px 0px' })
  const visible = useInView(sectionRef, { margin: '0px' })
  const [armed, setArmed] = useState(false)
  const [ready, setReady] = useState(false)

  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start end', 'end start'] })
  const shift = useTransform(scrollYProgress, [0, 1], ['-6%', '6%'])

  useEffect(() => {
    if (near && !reduced) setArmed(true)
  }, [near, reduced])

  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    if (visible && !reduced) void v.play().catch(() => undefined)
    else v.pause()
  }, [visible, armed, reduced])

  // An upload from Admin (photo or video, laptop or phone) replaces the built-in film.
  const uploaded = (mobile && settings.bannerImageMobile) || settings.bannerImage || ''
  const uploadedVideo = isVideoSrc(uploaded)
  const src = uploaded ? (uploadedVideo ? uploaded : '') : mobile ? cfg.mobileVideoSrc : cfg.videoSrc
  const poster = uploaded ? (uploadedVideo ? (mobile ? cfg.mobilePoster : cfg.poster) : uploaded) : mobile ? cfg.mobilePoster : cfg.poster
  const picks = (products.filter((p) => p.featured).length ? products.filter((p) => p.featured) : products).slice(0, 2)
  const external = /^https?:\/\//.test(cfg.ctaLink)
  const ctaClass =
    'inline-flex h-12 items-center justify-center border border-white/70 px-8 text-[11px] font-medium uppercase tracking-[0.3em] text-ivory transition-colors duration-500 hover:bg-ivory hover:text-ink sm:h-[52px] sm:px-10'

  return (
    <section ref={sectionRef} className="relative mt-20 h-[88svh] min-h-[560px] overflow-hidden bg-ink sm:mt-32 lg:h-[92vh]" aria-labelledby="signature-heading">
      <motion.div className="absolute inset-x-0 -inset-y-[8%]" style={reduced ? undefined : { y: shift }}>
        <img src={poster} alt="" draggable={false} loading="lazy" className="absolute inset-0 size-full object-cover" />
        {armed && src && (
          <video
            key={src}
            ref={videoRef}
            src={src}
            muted
            loop
            playsInline
            preload="metadata"
            disablePictureInPicture
            disableRemotePlayback
            aria-hidden
            tabIndex={-1}
            onPlaying={() => setReady(true)}
            className={cx('absolute inset-0 size-full object-cover transition-opacity duration-[1400ms]', ready ? 'opacity-100' : 'opacity-0')}
          />
        )}
      </motion.div>

      <div aria-hidden className="absolute inset-0 bg-black/20" />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-black/30" />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-black/45 via-transparent to-transparent" />

      <div className="relative z-10 mx-auto flex h-full max-w-[1320px] flex-col justify-end gap-10 px-5 pb-14 sm:px-8 sm:pb-20 lg:flex-row lg:items-end lg:justify-between">
        <motion.div
          className="max-w-2xl"
          initial={{ opacity: 0, y: 28 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '0px 0px -10% 0px' }}
          transition={{ duration: 1.3, ease: [0.22, 1, 0.36, 1] }}
        >
          <p className="text-[10.5px] font-medium uppercase tracking-[0.36em] text-ivory/85 sm:text-[11.5px]">{settings.bannerEyebrow}</p>
          <h2 id="signature-heading" className="font-display mt-5 text-balance text-[38px] leading-[1] text-ivory [text-shadow:0_2px_30px_rgb(0_0_0/0.35)] sm:text-[64px]">
            {settings.bannerTitle}
          </h2>
          <p className="mt-5 max-w-md font-serif text-[20px] italic leading-snug text-ivory/90 sm:text-[25px]">{settings.bannerText}</p>
          <div className="mt-8">
            {external ? (
              <a href={cfg.ctaLink} target="_blank" rel="noopener noreferrer" className={ctaClass}>
                {cfg.ctaText}
              </a>
            ) : (
              <Link to={cfg.ctaLink} className={ctaClass}>
                {cfg.ctaText}
              </Link>
            )}
          </div>
        </motion.div>

        {picks.length > 0 && (
          <motion.div
            className="flex w-full max-w-[420px] flex-col gap-3 border border-white/20 bg-black/25 p-3 backdrop-blur-md sm:p-4 lg:w-[360px]"
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 1.1, delay: 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            <p className="px-1 text-[10px] font-medium uppercase tracking-[0.32em] text-ivory/70">Shop the look</p>
            {picks.map((p) => (
              <Link key={p.slug} to={`/product/${p.slug}`} className="group flex items-center gap-4">
                <span className="image-frame block h-[72px] w-[56px] shrink-0">
                  <ProductImage product={p} imgClassName="transition-transform duration-700 group-hover:scale-[1.08]" />
                </span>
                <span className="min-w-0">
                  <span className="font-display block truncate text-[19px] leading-tight text-ivory">{p.name}</span>
                  <span className="mt-1 block text-[13px] tabular-nums text-ivory/75">{money(p.price)}</span>
                </span>
              </Link>
            ))}
          </motion.div>
        )}
      </div>
    </section>
  )
}
