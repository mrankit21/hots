// Shared types between the storefront and the Worker API.

export interface ProductColor {
  name: string
  hex: string
}

export interface Product {
  id: string
  slug: string
  name: string
  description: string
  fabric: string
  /** Weave or style, e.g. Banarasi, Patola, Pre-draped. */
  weave: string
  readyToShip: boolean
  care: string
  price: number
  compareAt?: number | null
  category: string
  collections: string[]
  occasions: string[]
  colors: ProductColor[]
  sizes: string[]
  /** Laptop photos or videos. */
  images: string[]
  /** Phone versions, same order as `images`. Empty entry = use the laptop one. */
  imagesMobile?: string[]
  stock: number
  badge?: string | null
  featured: boolean
  isNew: boolean
  bestseller: boolean
  createdAt: number
  rating?: number
  reviewCount?: number
}

export type CategoryKind = 'category' | 'collection'

export const WEAVES = ['Banarasi', 'Kanjeevaram', 'Patola', 'Tussar', 'Bandhani', 'Chanderi', 'Linen', 'Organza', 'Pre-draped', 'Ready blouse']

/** Homepage tile groups. Their cover photos are uploaded in Admin → Section images. */
export const SAREE_EDIT = ['Banarasi', 'Kanjeevaram', 'Patola']
export const CEREMONIES = ['Haldi', 'Mehendi', 'Soirée', 'Wedding']
export type SectionGroup = 'saree' | 'ceremony' | 'weave' | 'section'
export interface SectionImage {
  image: string
  /** Phone version. Empty = use `image`. */
  imageMobile?: string
}
/** Storage key for one tile cover, e.g. saree:banarasi, section:arrivals (a whole-section cover), ceremony:soiree, weave:ready-blouse. */
export function sectionKey(group: SectionGroup, name: string): string {
  const slug = name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  return `${group}:${slug}`
}

export interface Category {
  id: string
  slug: string
  name: string
  description: string
  image: string
  /** Phone version of the cover. Empty = use `image`. */
  imageMobile?: string
  kind: CategoryKind
  sort: number
}

export type ReviewStatus = 'pending' | 'approved'

export interface Review {
  id: string
  productSlug: string
  userSub?: string | null
  name: string
  rating: number
  title: string
  body: string
  status: ReviewStatus
  createdAt: number
  productName?: string
}

export type CouponType = 'percent' | 'fixed'

export interface Coupon {
  code: string
  type: CouponType
  value: number
  minSubtotal: number
  active: boolean
  expiresAt?: number | null
  used?: number
  description?: string
}

export interface OrderItem {
  slug: string
  name: string
  image: string
  price: number
  color?: string
  size?: string
  qty: number
}

export type OrderStatus = 'placed' | 'confirmed' | 'packed' | 'shipped' | 'delivered' | 'cancelled'

export interface OrderAddress {
  name: string
  phone: string
  line1: string
  line2: string
  city: string
  state: string
  pincode: string
}

export interface OrderEvent {
  status: OrderStatus
  at: number
}

export interface Order {
  id: string
  userSub?: string | null
  email: string
  phone: string
  name: string
  address: OrderAddress
  items: OrderItem[]
  subtotal: number
  discount: number
  shipping: number
  total: number
  couponCode?: string | null
  paymentMethod: 'cod' | 'razorpay'
  paymentStatus: 'cod' | 'pending' | 'paid' | 'failed'
  status: OrderStatus
  history: OrderEvent[]
  createdAt: number
  updatedAt: number
}

export interface Address {
  id: string
  label: string
  name: string
  phone: string
  line1: string
  line2: string
  city: string
  state: string
  pincode: string
  isDefault: boolean
}

export interface Profile {
  sub: string
  name: string
  email: string
  phone: string
  createdAt: number
}

export interface Testimonial {
  name: string
  place: string
  text: string
  rating: number
}

export interface HeroSlideContent {
  label: string
  title: string
  tagline: string
  ctaText: string
  ctaLink: string
  videoSrc: string
  mobileVideoSrc?: string
  poster: string
  mobilePoster?: string
}

export interface LookChapter { title: string; text: string; image: string; imageMobile?: string; link: string }
export interface ClientStory { name: string; quote: string; videoSrc: string; mobileVideoSrc?: string; poster: string; consent: boolean }
export const SLOTS = ['11:00', '12:00', '13:00', '15:00', '16:00', '17:00']
export interface Appointment { id: string; name: string; phone: string; date: string; time: string; note: string; status: 'new' | 'confirmed' | 'cancelled' }

/** In the order they appear on the homepage. Each can be switched on or off in Admin → Homepage sections. */
export const HOME_SECTIONS = [
  { id: 'collections', label: 'The HOTS Collections — Drapes for every chapter' },
  { id: 'arrivals', label: 'Fresh off the loom — New arrivals' },
  { id: 'festive', label: 'The festive edit' },
  { id: 'budget', label: 'Wedding guest edit, by budget' },
  { id: 'sarees', label: 'The saree edit' },
  { id: 'ceremonies', label: 'For every ceremony' },
  { id: 'ready', label: 'Ready to ship' },
  { id: 'weaves', label: 'Shop by weave' },
  { id: 'stories', label: 'Client video stories' },
  { id: 'bestsellers', label: 'Best sellers' },
  { id: 'faq', label: 'FAQ and about text' },
] as const
export type HomeSectionId = (typeof HOME_SECTIONS)[number]['id']

export interface ReturnRequest { id: string; orderId: string; type: string; reason: string; status: string }

export interface Settings {
  gaId?: string
  metaPixelId?: string
  lookbook?: LookChapter[]
  stories?: ClientStory[]
  storyPhotos?: string[]
  storyPhotosMobile?: string[]
  /** Cream feature band (first store photo + this text). Edited in Admin → Website content. */
  featureEyebrow?: string
  featureScript?: string
  featureTitle?: string
  featureText?: string
  /** Cover photos for the saree edit, ceremony and weave tiles. Edited in Admin → Section images. */
  sectionImages?: Record<string, SectionImage>
  /** Homepage sections switched off in Admin. */
  hiddenSections?: HomeSectionId[]
  whatsappNumber: string
  /** WhatsApp community group invite link (https://chat.whatsapp.com/...). */
  whatsappGroupLink?: string
  /** Welcome popup (shown a few seconds after the site opens). Edited in Admin → Website content. */
  popupEnabled?: boolean
  popupImage?: string
  popupImageMobile?: string
  popupEyebrow?: string
  popupTitle?: string
  popupText?: string
  popupButton?: string
  /** Empty = use the defaults in src/config/heroSlides.ts. */
  heroSlides: HeroSlideContent[]
  brandName: string
  brandFullName: string
  tagline: string
  announcement: string
  heroEyebrow: string
  heroTitle: string
  heroTitleAccent: string
  heroText: string
  heroImage: string
  storyEyebrow: string
  storyTitle: string
  storyText: string
  storyImage: string
  storyImageMobile?: string
  bannerEyebrow: string
  bannerTitle: string
  bannerText: string
  bannerImage: string
  bannerImageMobile?: string
  logoImage: string
  logoImageMobile?: string
  logoHeader: string
  logoHeaderMobile?: string
  logoFooter: string
  logoFooterMobile?: string
  logoStory: string
  logoStoryMobile?: string
  logoAbout: string
  logoAboutMobile?: string
  /** Closing-section background: a photo or a video (laptop). */
  closingVideo: string
  closingVideoMobile?: string
  closingOpacity: string
  gallery: string[]
  galleryMobile?: string[]
  /** Title, caption and date for each Instagram gallery post (same order as the tiles). */
  galleryPosts?: { title: string; caption: string; date: string }[]
  testimonials: Testimonial[]
  shippingFee: number
  freeShippingAt: number
  codEnabled: boolean
  razorpayEnabled: boolean
  contactEmail: string
  contactPhone: string
  contactAddress: string
  instagram: string
  facebook: string
}

export interface StoreData {
  settings: Settings
  categories: Category[]
  products: Product[]
}

export interface AdminStats {
  revenue: number
  orders: number
  customers: number
  products: number
  pendingOrders: number
  lowStock: { slug: string; name: string; stock: number }[]
  recentOrders: Order[]
  salesByDay: { day: string; revenue: number; orders: number }[]
  topProducts: { slug: string; name: string; qty: number; revenue: number }[]
}

export const ORDER_STATUSES: OrderStatus[] = ['placed', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled']
