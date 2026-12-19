/**
 * HOTS — central brand configuration.
 * Everything brand-level that is NOT a hero slide lives here.
 */

export interface NavLink {
  label: string
  to: string
}

export interface CurrencyOption {
  code: string
  symbol: string
  name: string
}

export const brand = {
  name: 'HOTS',
  fullName: 'House of the Sarees',

  /**
   * Logo image. Leave both `null` to use the typographic HOTS wordmark.
   * Drop your files in /public/images and set e.g. '/images/hots-logo-dark.svg'.
   *  - image       → used on light backgrounds (ivory header, pages)
   *  - imageOnDark → used on dark backgrounds (hero overlay, footer, menu)
   */
  logo: {
    image: null as string | null,
    imageOnDark: null as string | null,
  },

  /** Full-screen menu + header navigation. */
  navLinks: [
    { label: 'Home', to: '/' },
    { label: 'Shop All', to: '/shop' },
    { label: 'Sarees', to: '/collections/sarees' },
    { label: 'Lehengas', to: '/collections/lehengas' },
    { label: 'Collections', to: '/collections/silk-collection' },
    { label: 'About HOTS', to: '/about' },
    { label: 'Contact', to: '/contact' },
  ] satisfies NavLink[],

  /** Scrolling ticker under the hero. Separators are added automatically. */
  ticker: ['Crafted with elegance', 'Inspired by tradition', 'The beauty of Indian fashion'],

  /** Owner's WhatsApp / phone number, used across the site (floating button, footer, contact page). */
  whatsappNumber: '917665555033',
  phoneDisplay: '+91 76655 55033',
  /** WhatsApp community group shown in the "Follow us on WhatsApp" section. */
  whatsappGroupLink: 'https://chat.whatsapp.com/ES0BZ4dEDzA388Bjal43ZU?s=sh&p=a&iam=2',

  /** Pre-filled WhatsApp text. The number is set in Admin → Website content. */
  whatsappMessage: 'Hello HOTS, I would like to know more about your collection.',

  /** Off until prices are really converted (and you sell outside India). */
  showCurrencySelector: false,

  currencies: [
    { code: 'INR', symbol: '₹', name: 'Indian Rupee' },
    { code: 'USD', symbol: '$', name: 'US Dollar' },
    { code: 'EUR', symbol: '€', name: 'Euro' },
    { code: 'GBP', symbol: '£', name: 'British Pound' },
    { code: 'AED', symbol: 'AED', name: 'UAE Dirham' },
  ] satisfies CurrencyOption[],
  defaultCurrency: 'INR',
}

/** wa.me link, or null until a number is saved in Admin. */
export function getWhatsAppLink(number: string | undefined): string | null {
  const digits = (number || brand.whatsappNumber || '').replace(/[\s+-]/g, '')
  if (!/^\d{8,15}$/.test(digits)) return null
  return `https://wa.me/${digits}?text=${encodeURIComponent(brand.whatsappMessage)}`
}
