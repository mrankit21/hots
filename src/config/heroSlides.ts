/**
 * HOTS — hero campaign slides.
 *
 * Replace videos, posters, text and links here — no need to touch the slider.
 *
 * VIDEOS: the files currently in /public/videos are generated PLACEHOLDERS
 * (abstract warm-light loops), not real footage. To swap in real bridal films
 * keep the same file names, or change the paths below.
 *  - videoSrc        landscape, 1920×1080 (or 1280×720), H.264 MP4, ~6–10 s seamless loop, no audio, < 4 MB
 *  - mobileVideoSrc  portrait 9:16, 720×1280, H.264 MP4, < 2 MB   (optional; falls back to videoSrc)
 *  - poster          JPG of the first frame (shown while the video loads / if autoplay fails)
 *  - mobilePoster    portrait JPG (optional; falls back to poster)
 */

export interface HeroSlideData {
  id: number
  videoSrc: string
  mobileVideoSrc?: string
  poster: string
  mobilePoster?: string
  label: string
  title: string
  tagline: string
  ctaText: string
  /** Internal route ("/shop?...") or full https:// URL. */
  ctaLink: string
}

/** How long each slide stays on screen (ms). Keep between 6000 and 8000. */
export const HERO_SLIDE_DURATION_MS = 7000

export const heroSlides: HeroSlideData[] = [
  {
    id: 1,
    videoSrc: '/videos/hots-bridal.mp4',
    mobileVideoSrc: '/videos/hots-bridal-mobile.mp4',
    poster: '/images/hots-bridal-poster.jpg',
    mobilePoster: '/images/hots-bridal-poster-mobile.jpg',
    label: 'HOTS · THE BRIDAL EDIT 2026',
    title: 'THE BRIDAL REVERIE',
    tagline: 'For the bride who dreams in elegance.',
    ctaText: 'DISCOVER THE COLLECTION',
    ctaLink: '/collections/wedding-collection',
  },
  {
    id: 2,
    videoSrc: '/videos/hots-draping.mp4',
    mobileVideoSrc: '/videos/hots-draping-mobile.mp4',
    poster: '/images/hots-draping-poster.jpg',
    mobilePoster: '/images/hots-draping-poster-mobile.jpg',
    label: 'HOTS · THE SIGNATURE EDIT',
    title: 'THE ART OF DRAPING',
    tagline: 'Every drape tells a beautiful story.',
    ctaText: 'EXPLORE THE COLLECTION',
    ctaLink: '/collections/sarees',
  },
  {
    id: 3,
    videoSrc: '/videos/hots-silk.mp4',
    mobileVideoSrc: '/videos/hots-silk-mobile.mp4',
    poster: '/images/hots-silk-poster.jpg',
    mobilePoster: '/images/hots-silk-poster-mobile.jpg',
    label: 'HOTS · THE SILK EDIT',
    title: 'TIMELESS GRACE',
    tagline: 'Woven with tradition, worn with elegance.',
    ctaText: 'EXPLORE SILK',
    ctaLink: '/collections/silk-collection',
  },
  {
    id: 4,
    videoSrc: '/videos/hots-festive.mp4',
    mobileVideoSrc: '/videos/hots-festive-mobile.mp4',
    poster: '/images/hots-festive-poster.jpg',
    mobilePoster: '/images/hots-festive-poster-mobile.jpg',
    label: 'HOTS · FESTIVE COLLECTION',
    title: 'THE FESTIVE AFFAIR',
    tagline: 'Make every celebration unforgettable.',
    ctaText: 'DISCOVER MORE',
    ctaLink: '/collections/festive-wear',
  },
  {
    id: 5,
    videoSrc: '/videos/hots-wedding.mp4',
    mobileVideoSrc: '/videos/hots-wedding-mobile.mp4',
    poster: '/images/hots-wedding-poster.jpg',
    mobilePoster: '/images/hots-wedding-poster-mobile.jpg',
    label: 'HOTS · THE WEDDING EDIT',
    title: 'DRESSED IN TRADITION',
    tagline: 'A celebration of timeless Indian beauty.',
    ctaText: 'SHOP THE COLLECTION',
    ctaLink: '/collections/lehengas',
  },
  {
    id: 6,
    videoSrc: '/videos/hots-signature.mp4',
    mobileVideoSrc: '/videos/hots-signature-mobile.mp4',
    poster: '/images/hots-signature-poster.jpg',
    mobilePoster: '/images/hots-signature-poster-mobile.jpg',
    label: 'HOTS · THE SIGNATURE COLLECTION',
    title: 'ELEGANCE REDEFINED',
    tagline: 'Tradition meets contemporary grace.',
    ctaText: 'EXPLORE HOTS',
    ctaLink: '/about',
  },
]
