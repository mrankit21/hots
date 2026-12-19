import { motion, type Variants } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'

import type { HeroSlideContent } from '../../../shared/types'
import { cx } from '../../lib/cx'

const ease = [0.22, 1, 0.36, 1] as const

interface Props {
  slide: HeroSlideContent
  /** The slide currently shown. */
  active: boolean
  /** The slide that was just replaced; stays underneath while the new one fades in. */
  leaving: boolean
  /** Whether this slide's video should be running right now. */
  playing: boolean
  isMobile: boolean
  reduced: boolean
  /** First slide: load immediately with high priority. */
  priority?: boolean
  onPlaying?: () => void
}

function textVariants(reduced: boolean, delay: number, duration: number, y: number): Variants {
  return {
    out: { opacity: 0, y: reduced ? 0 : y, transition: { opacity: { duration: reduced ? 0 : 0.45 }, y: { duration: 0 } } },
    in: { opacity: 1, y: 0, transition: { duration: reduced ? 0 : duration, delay: reduced ? 0 : delay, ease } },
  }
}

export function HeroSlide({ slide, active, leaving, playing, isMobile, reduced, priority, onPlaying }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [ready, setReady] = useState(false)

  // On phones, a phone upload (photo or video) replaces the laptop one completely.
  const phoneOwn = isMobile && Boolean(slide.mobilePoster || slide.mobileVideoSrc)
  const src = phoneOwn ? slide.mobileVideoSrc || '' : slide.videoSrc
  const poster = phoneOwn ? slide.mobilePoster || slide.poster : slide.poster

  // A different source (viewport switched between mobile/desktop) starts over from the poster.
  useEffect(() => setReady(false), [src])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    video.muted = true

    if (!playing) {
      // Let the cross-fade finish before pausing, so the frame never freezes mid-fade.
      const t = window.setTimeout(() => video.pause(), 1600)
      return () => window.clearTimeout(t)
    }

    const events = ['pointerdown', 'touchstart', 'keydown'] as const
    const retry = () => void video.play().catch(() => {})
    const detach = () => events.forEach((e) => window.removeEventListener(e, retry))

    video.play().catch(() => {
      // Autoplay was blocked (e.g. battery-saver mode). The poster stays on screen;
      // we try again on the visitor's first interaction.
      events.forEach((e) => window.addEventListener(e, retry, { once: true, passive: true }))
    })
    return detach
  }, [playing, src])

  const external = /^https?:\/\//.test(slide.ctaLink)
  const ctaClass =
    'inline-flex h-12 items-center justify-center border border-white/70 px-8 text-[11px] font-medium uppercase tracking-[0.3em] text-ivory transition-colors duration-500 hover:bg-ivory hover:text-ink sm:h-[52px] sm:px-10'
  const state = active ? 'in' : 'out'

  return (
    <div
      className={cx(
        'absolute inset-0 transition-opacity duration-[1400ms] ease-in-out',
        active ? 'z-20 opacity-100' : leaving ? 'z-10 opacity-100' : 'pointer-events-none z-0 opacity-0',
      )}
      aria-hidden={!active}
      role="group"
      aria-roledescription="slide"
      aria-label={slide.title}
    >
      {/* Poster is always underneath: shown while the video loads, and if autoplay fails. */}
      {poster && <img src={poster} alt="" draggable={false} fetchPriority={priority ? 'high' : 'auto'} loading={priority ? 'eager' : 'lazy'} className="absolute inset-0 size-full object-cover" />}

      {src && <video
        key={src}
        ref={videoRef}
        src={src}
        poster={poster || undefined}
        muted
        loop
        playsInline
        autoPlay={playing}
        preload="auto"
        disablePictureInPicture
        disableRemotePlayback
        tabIndex={-1}
        aria-hidden
        onPlaying={() => {
          setReady(true)
          onPlaying?.()
        }}
        className="absolute inset-0 size-full object-cover transition-opacity duration-[1200ms] ease-out"
        style={{ opacity: ready ? 1 : 0 }}
      />}

      {/* Cinematic overlay: even tint + top and bottom falloff for header and text legibility. */}
      <div aria-hidden className="absolute inset-0 bg-black/15" />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-black/40 via-transparent to-transparent" />
      <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />

      <div className="relative z-10 mx-auto flex h-full max-w-[1480px] flex-col items-center justify-end px-6 pb-[172px] text-center sm:px-10 lg:pb-[132px]">
        <motion.p
          initial="out"
          animate={state}
          variants={textVariants(reduced, 0.45, 1.1, 0)}
          className="text-[10.5px] font-medium uppercase tracking-[0.34em] text-ivory/85 sm:text-[11.5px] sm:tracking-[0.42em]"
        >
          {slide.label}
        </motion.p>

        <motion.h2
          initial="out"
          animate={state}
          variants={textVariants(reduced, 0.7, 1.4, 30)}
          className="font-display mt-5 max-w-[16ch] text-balance text-[36px] font-normal uppercase leading-[1.02] tracking-[0.07em] text-ivory [text-shadow:0_2px_30px_rgb(0_0_0/0.35)] sm:mt-6 sm:max-w-[20ch] sm:text-[56px] lg:text-[79px]"
        >
          {slide.title}
        </motion.h2>

        <motion.p
          initial="out"
          animate={state}
          variants={textVariants(reduced, 1.15, 1.2, 16)}
          className="mt-4 font-serif text-[21px] italic leading-snug text-ivory/90 [text-shadow:0_1px_18px_rgb(0_0_0/0.4)] sm:mt-5 sm:text-[27px] lg:text-[31px]"
        >
          {slide.tagline}
        </motion.p>

        <motion.div initial="out" animate={state} variants={textVariants(reduced, 1.6, 1.1, 14)} className="mt-8 sm:mt-10">
          {external ? (
            <a href={slide.ctaLink} target="_blank" rel="noopener noreferrer" tabIndex={active ? 0 : -1} className={ctaClass}>
              {slide.ctaText}
            </a>
          ) : (
            <Link to={slide.ctaLink} tabIndex={active ? 0 : -1} className={ctaClass}>
              {slide.ctaText}
            </Link>
          )}
        </motion.div>
      </div>
    </div>
  )
}
