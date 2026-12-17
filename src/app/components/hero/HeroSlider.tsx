import { useCallback, useEffect, useRef, useState, type TouchEvent } from 'react'

import { HERO_SLIDE_DURATION_MS, heroSlides } from '../../../config/heroSlides'
import { useStore } from '../../lib/store'
import { useMediaQuery, usePrefersReducedMotion } from '../../lib/useMediaQuery'
import { HeroProgress } from './HeroProgress'
import { HeroSlide } from './HeroSlide'

const FADE_MS = 1500

export function HeroSlider() {
  const { settings } = useStore()
  const slides = settings.heroSlides?.length ? settings.heroSlides : heroSlides
  const count = slides.length
  const sectionRef = useRef<HTMLElement>(null)
  const touch = useRef<{ x: number; y: number } | null>(null)

  const [active, setActive] = useState(0)
  const [leaving, setLeaving] = useState<number | null>(null)
  const [loaded, setLoaded] = useState<ReadonlySet<number>>(() => new Set([0]))
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [inView, setInView] = useState(true)
  const [tabVisible, setTabVisible] = useState(() => !document.hidden)

  const isMobile = useMediaQuery('(max-width: 767px)')
  const reduced = usePrefersReducedMotion()
  const paused = hovered || focused || !inView || !tabVisible

  // ── Navigation ────────────────────────────────────────────────────────────
  const goTo = useCallback((target: number) => setActive(((target % count) + count) % count), [count])
  const next = useCallback(() => setActive((c) => (c + 1) % count), [count])
  const prev = useCallback(() => setActive((c) => (c - 1 + count) % count), [count])

  // The slide that was just replaced stays underneath until the new one is fully opaque.
  const previousActive = useRef(0)
  useEffect(() => {
    if (previousActive.current === active) return
    setLeaving(previousActive.current)
    previousActive.current = active
    const t = window.setTimeout(() => setLeaving(null), FADE_MS)
    return () => window.clearTimeout(t)
  }, [active])

  // ── Lazy loading: current slide first, the next one once the current is playing ─
  const preloadNext = useCallback(() => {
    const upcoming = (active + 1) % count
    setLoaded((prevSet) => (prevSet.has(upcoming) ? prevSet : new Set(prevSet).add(upcoming)))
  }, [active, count])

  useEffect(() => {
    setLoaded((prevSet) => (prevSet.has(active) ? prevSet : new Set(prevSet).add(active)))
    // Fallback if the current video never reports "playing" (autoplay blocked).
    const t = window.setTimeout(preloadNext, 3000)
    return () => window.clearTimeout(t)
  }, [active, preloadNext])

  // ── Pause conditions ──────────────────────────────────────────────────────
  useEffect(() => {
    const el = sectionRef.current
    if (!el) return
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.25 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  useEffect(() => {
    const onVisibility = () => setTabVisible(!document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  // ── Keyboard (desktop) ────────────────────────────────────────────────────
  useEffect(() => {
    if (!inView) return
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return
      if (e.key === 'ArrowRight') next()
      else if (e.key === 'ArrowLeft') prev()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [inView, next, prev])

  // ── Swipe (mobile) ────────────────────────────────────────────────────────
  const onTouchStart = (e: TouchEvent) => {
    const t = e.touches[0]
    touch.current = { x: t.clientX, y: t.clientY }
  }
  const onTouchEnd = (e: TouchEvent) => {
    const start = touch.current
    touch.current = null
    if (!start) return
    const t = e.changedTouches[0]
    const dx = t.clientX - start.x
    const dy = t.clientY - start.y
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.3) (dx < 0 ? next : prev)()
  }

  return (
    <section
      id="hero"
      ref={sectionRef}
      aria-roledescription="carousel"
      aria-label="HOTS campaigns"
      className="relative h-svh min-h-[560px] w-full touch-pan-y select-none overflow-hidden bg-[#120b07] text-ivory"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false)
      }}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div aria-live="off">
        {slides.map((slide, i) => {
          if (!loaded.has(i) && i !== active) return null
          return (
            <HeroSlide
              key={i}
              slide={slide}
              active={i === active}
              leaving={i === leaving}
              playing={i === active && inView && !reduced}
              isMobile={isMobile}
              reduced={reduced}
              priority={i === 0}
              onPlaying={i === active ? preloadNext : undefined}
            />
          )
        })}
      </div>

      <div className="absolute inset-x-0 bottom-[88px] z-30 px-5 sm:px-8 lg:bottom-9 lg:px-[136px]">
        <HeroProgress
          count={count}
          active={active}
          durationMs={HERO_SLIDE_DURATION_MS}
          paused={paused}
          static={reduced}
          titles={slides.map((s) => s.title)}
          onSelect={goTo}
          onComplete={next}
        />
      </div>
    </section>
  )
}
