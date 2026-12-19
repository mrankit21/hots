import { ArrowRight, Mail, MapPin, Phone } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'

import { getWhatsAppLink } from '../../config/brand'
import { extraSocials, paymentMethods } from '../../config/homeContent'

import { api } from '../lib/api'
import { cx } from '../lib/cx'
import { errorMessage } from '../lib/format'
import { useStore } from '../lib/store'
import { BrandAnimation } from './BrandAnimation'
import { LogoClosing } from './home/LogoClosing'
import { PaymentIcons } from './PaymentIcons'
import { Container, FacebookIcon, InstagramIcon } from './ui'

const shopLinks = [
  ['Lookbook', '/lookbook'],
  ['Book a video call', '/video-call'],
  ['All Sarees', '/collections/sarees'],
  ['Lehengas', '/collections/lehengas'],
  ['Silk Collection', '/collections/silk-collection'],
  ['Festive Wear', '/collections/festive-wear'],
  ['Wedding Collection', '/collections/wedding-collection'],
]

const helpLinks = [
  ['Track Your Order', '/track'],
  ['Shipping Policy', '/shipping-policy'],
  ['Returns & Refunds', '/returns'],
  ['Size Guide', '/size-guide'],
  ['FAQ', '/faq'],
  ['Contact Us', '/contact'],
]

const companyLinks = [
  ['About Us', '/about'],
  ['Privacy Policy', '/privacy'],
  ['Terms & Conditions', '/terms'],
]

const socialBtn =
  'round grid size-10 place-items-center rounded-full border border-ivory/20 text-ivory/80 transition-colors duration-300 hover:border-gold hover:text-gold'

function PinterestIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <circle cx="12" cy="12" r="9" />
      <path d="M10.4 20.6 12 13.5m0 0c-.9-.4-1.5-1.3-1.5-2.4 0-1.6 1.2-2.8 2.8-2.8 1.4 0 2.4 1 2.4 2.3 0 1.8-1 3.2-2.3 3.2-.7 0-1.2-.5-1.4-1.3Z" />
    </svg>
  )
}

function YouTubeIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <rect x="2.5" y="5.5" width="19" height="13" rx="4" />
      <path d="m10 9.5 5 2.5-5 2.5Z" />
    </svg>
  )
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M3.5 20.5 5 16A8.5 8.5 0 1 1 8 19Z" />
      <path d="M9 9c0 3 3 6 6 6l1-1.5-2-1-1 .7c-.8-.4-1.5-1.1-1.9-1.9l.7-1-1-2Z" />
    </svg>
  )
}

export function Footer() {
  const { settings } = useStore()
  const isHome = useLocation().pathname === '/'
  const whatsapp = getWhatsAppLink(settings.whatsappNumber)
  const methods = paymentMethods.filter((m) => m !== 'cod' || settings.codEnabled)
  const [email, setEmail] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle')
  const [message, setMessage] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setState('sending')
    try {
      await api('/api/newsletter', { method: 'POST', json: { email } })
      setState('done')
      setEmail('')
    } catch (err) {
      setState('error')
      setMessage(errorMessage(err))
    }
  }

  return (
    <footer className={cx(isHome ? '' : 'mt-24', 'bg-ink text-ivory/85')}>
      <Container className="py-16 sm:py-20">
        <div className="grid gap-12 lg:grid-cols-[1.25fr_1.6fr]">
          <div className="max-w-md">
            <Link to="/" aria-label="House of the Sarees — home" className="block w-44 sm:w-52"><BrandAnimation place="logoFooter" /></Link>
            <p className="mt-5 text-[14px] leading-relaxed text-ivory/65">
              Handwoven sarees and lehengas from India’s finest weaving clusters. Made in small batches, finished by hand, and made to be kept.
            </p>
            <ul className="mt-7 flex flex-col gap-3 text-[13.5px] text-ivory/75">
              <li className="flex items-start gap-3">
                <MapPin className="mt-0.5 size-4 shrink-0 text-gold" strokeWidth={1.6} />
                <span>{settings.contactAddress}</span>
              </li>
              <li>
                <a href={`mailto:${settings.contactEmail}`} className="flex items-center gap-3 transition-colors hover:text-ivory">
                  <Mail className="size-4 shrink-0 text-gold" strokeWidth={1.6} />
                  {settings.contactEmail}
                </a>
              </li>
              <li>
                <a href={`tel:${settings.contactPhone.replace(/\s/g, '')}`} className="flex items-center gap-3 transition-colors hover:text-ivory">
                  <Phone className="size-4 shrink-0 text-gold" strokeWidth={1.6} />
                  {settings.contactPhone}
                </a>
              </li>
            </ul>
            <div className="mt-7 flex flex-wrap items-center gap-2">
              <a href={settings.instagram || '#'} target="_blank" rel="noreferrer" aria-label="Instagram" className={socialBtn}>
                <InstagramIcon className="size-[17px]" />
              </a>
              <a href={settings.facebook || '#'} target="_blank" rel="noreferrer" aria-label="Facebook" className={socialBtn}>
                <FacebookIcon className="size-[17px]" />
              </a>
              {extraSocials.pinterest && (
                <a href={extraSocials.pinterest} target="_blank" rel="noreferrer" aria-label="Pinterest" className={socialBtn}>
                  <PinterestIcon className="size-[17px]" />
                </a>
              )}
              {extraSocials.youtube && (
                <a href={extraSocials.youtube} target="_blank" rel="noreferrer" aria-label="YouTube" className={socialBtn}>
                  <YouTubeIcon className="size-[17px]" />
                </a>
              )}
              {whatsapp && (
                <a href={whatsapp} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" className={socialBtn}>
                  <WhatsAppIcon className="size-[17px]" />
                </a>
              )}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            {[
              { title: 'Shop', links: shopLinks },
              { title: 'Help', links: helpLinks },
              { title: 'Company', links: companyLinks },
            ].map((col) => (
              <div key={col.title}>
                <p className="eyebrow text-gold">{col.title}</p>
                <ul className="mt-5 flex flex-col gap-3">
                  {col.links.map(([label, to]) => (
                    <li key={label}>
                      <Link to={to} className="text-[13.5px] text-ivory/70 transition-colors hover:text-ivory">
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-6 border-t border-ivory/15 pt-8 sm:flex-row sm:items-center sm:justify-between">
          {!isHome && (
            <div className="w-full max-w-md">
              {state === 'done' ? (
                <p className="text-[13.5px] text-ivory">Thank you for joining the HOTS circle. You are on the list.</p>
              ) : (
                <form onSubmit={submit} className="flex items-center gap-2 border-b border-ivory/25 pb-2">
                  <label className="sr-only" htmlFor="footer-newsletter">
                    Email address
                  </label>
                  <input
                    id="footer-newsletter"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Your email for early access to new collections"
                    className="h-10 min-w-0 flex-1 bg-transparent text-[13.5px] text-ivory outline-none placeholder:text-ivory/45"
                  />
                  <button type="submit" disabled={state === 'sending'} aria-label="Subscribe to the newsletter" className="grid size-9 shrink-0 place-items-center rounded-full bg-gold text-ink transition-colors hover:bg-ivory disabled:opacity-50">
                    <ArrowRight className="size-4" />
                  </button>
                </form>
              )}
              {state === 'error' && <p className="mt-2 text-[12.5px] text-[#e8a79a]">{message}</p>}
            </div>
          )}
          <div className={cx('flex flex-col gap-3', isHome ? 'sm:flex-row sm:items-center sm:justify-between sm:w-full' : 'sm:items-end')}>
            <p className="text-[11px] font-medium uppercase tracking-[0.26em] text-ivory/55">{settings.codEnabled ? 'Pay securely · COD available' : 'Pay securely'}</p>
            <PaymentIcons methods={methods} />
          </div>
        </div>
      </Container>
      <div className="border-t border-ivory/12 py-5">
        <Container className="flex flex-col items-center justify-between gap-2 text-[12px] text-ivory/50 sm:flex-row">
          <p>
            © {new Date().getFullYear()} {settings.brandFullName}. All rights reserved.
          </p>
          <p className="tracking-[0.08em]">Handcrafted in India</p>
        </Container>
      </div>
      {isHome && <LogoClosing />}
    </footer>
  )
}

export function NewsletterBand() {
  const { settings } = useStore()
  const [email, setEmail] = useState('')
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle')
  const [message, setMessage] = useState('')

  async function submit(e: FormEvent) {
    e.preventDefault()
    setState('sending')
    try {
      await api('/api/newsletter', { method: 'POST', json: { email } })
      setState('done')
      setEmail('')
    } catch (err) {
      setState('error')
      setMessage(errorMessage(err))
    }
  }

  return (
    <section className="mt-20 bg-espresso text-ivory sm:mt-32" aria-labelledby="newsletter-heading">
      <Container className="py-20 sm:py-28">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow text-gold">The HOTS Circle</p>
          <h2 id="newsletter-heading" className="font-display mt-5 text-balance text-[34px] leading-[1.02] sm:text-[51px]">
            Be first to see each new weave
          </h2>
          <p className="mx-auto mt-5 max-w-md font-serif text-[20px] italic leading-snug text-ivory/70 sm:text-[22px]">
            Private previews, styling notes and early access from the {settings.brandFullName} studio.
          </p>
          {state === 'done' ? (
            <p className="mt-10 font-serif text-[22px] italic text-champagne">Welcome to the circle. Look out for our next letter.</p>
          ) : (
            <form onSubmit={submit} className="mx-auto mt-10 flex max-w-lg flex-col gap-4 sm:flex-row sm:items-end sm:gap-6">
              <label className="sr-only" htmlFor="newsletter-band">
                Email address
              </label>
              <input
                id="newsletter-band"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Your email address"
                className="h-12 min-w-0 flex-1 border-0 border-b border-ivory/35 bg-transparent px-1 text-center text-[15px] text-ivory outline-none transition-colors placeholder:text-ivory/45 focus:border-gold sm:text-left"
              />
              <button
                type="submit"
                disabled={state === 'sending'}
                className="inline-flex h-12 shrink-0 items-center justify-center gap-3 border border-gold/80 px-8 text-[11px] font-medium uppercase tracking-[0.3em] text-ivory transition-colors duration-500 hover:bg-gold hover:text-ink disabled:opacity-60"
              >
                {state === 'sending' ? 'Joining' : 'Subscribe'}
              </button>
            </form>
          )}
          {state === 'error' && <p className="mt-4 text-[13px] text-[#e8a79a]">{message}</p>}
          <p className="mt-6 text-[12px] text-ivory/40">No spam. Unsubscribe whenever you like.</p>
        </div>
      </Container>
    </section>
  )
}
