/**
 * HOTS — homepage content outside the hero (Phase 2).
 *
 * Images below default to the placeholder posters in /public/images.
 * Replace the paths with real photography whenever you have it — no component edits needed.
 * (Category images set in Admin → Categories still win over the tile images here.)
 */

export interface CollectionTileImage {
  /** Portrait image, ideally 1200×1600 or larger. */
  image: string
  /** Short italic line shown under the collection name. Falls back to the category description. */
  line?: string
}

/** Keyed by category / collection slug. */
export const collectionTileImages: Record<string, CollectionTileImage> = {
  sarees: { image: '/images/hots-draping-poster-mobile.jpg', line: 'The art of the drape' },
  lehengas: { image: '/images/hots-bridal-poster-mobile.jpg', line: 'Made for the mandap' },
  'silk-collection': { image: '/images/hots-silk-poster-mobile.jpg', line: 'Woven in gold and time' },
  'festive-wear': { image: '/images/hots-festive-poster-mobile.jpg', line: 'For every celebration' },
  'wedding-collection': { image: '/images/hots-wedding-poster-mobile.jpg', line: 'The trousseau edit' },
}
/** Used for any category that is not listed above. */
export const collectionTileFallback = '/images/hots-signature-poster-mobile.jpg'

/** Brand story section (text comes from Admin → Website content; this is the image fallback). */
export const storyFallbackImage = '/images/hots-bridal-poster-mobile.jpg'

/** Signature campaign — full-bleed video band. Headline and copy come from Admin → Website content ("banner" fields). */
export const signatureCampaign = {
  videoSrc: '/videos/hots-signature.mp4',
  mobileVideoSrc: '/videos/hots-signature-mobile.mp4',
  poster: '/images/hots-signature-poster.jpg',
  mobilePoster: '/images/hots-signature-poster-mobile.jpg',
  ctaText: 'Shop the edit',
  ctaLink: '/collections/festive-wear',
}

/** Instagram tiles shown until real posts are added in Admin → Website content → Gallery. */
export const galleryFallbacks = [
  '/images/hots-bridal-poster-mobile.jpg',
  '/images/hots-silk-poster-mobile.jpg',
  '/images/hots-draping-poster-mobile.jpg',
  '/images/hots-wedding-poster-mobile.jpg',
  '/images/hots-festive-poster-mobile.jpg',
  '/images/hots-signature-poster-mobile.jpg',
]

/** Default post text for the Instagram edit until Admin → Website content → Instagram gallery is filled in. */
export const galleryPostFallbacks: { title: string; caption: string }[] = [
  { title: 'The Bridal Edit', caption: 'Heirloom drapes for the most important day, finished by hand. #houseofthesarees #HOTS #bridalsarees' },
  { title: 'Pure Silk', caption: 'Light that moves with the drape. Handwoven silk, made to be kept. #houseofthesarees #HOTS #silksarees' },
  { title: 'The Art of Draping', caption: 'Six yards, endless ways to wear them. #houseofthesarees #HOTS #sareedraping' },
  { title: 'Wedding Season', caption: 'Jewel tones and gold borders for every ceremony. #houseofthesarees #HOTS #weddingsarees' },
  { title: 'The Celebration Edit', caption: 'Silks and organzas for the season of lights and long evenings. #houseofthesarees #HOTS #festivewear' },
  { title: 'Quiet Luxury', caption: 'Woven by hand, worn for generations. #houseofthesarees #HOTS #handloom' },
]

/**
 * Footer social links. Instagram and Facebook come from Admin settings.
 * Add Pinterest / YouTube URLs here; empty ones are hidden. WhatsApp uses brand.whatsapp.
 */
export const extraSocials = {
  pinterest: '',
  youtube: '',
}

export type PaymentMethod = 'upi' | 'visa' | 'mastercard' | 'rupay' | 'netbanking' | 'cod'
/** Payment badges in the footer, in order. 'cod' is hidden automatically when COD is off in Admin. */
export const paymentMethods: PaymentMethod[] = ['upi', 'visa', 'mastercard', 'rupay', 'netbanking', 'cod']
