import { X } from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'

import { brand } from '../../config/brand'
import { api } from '../lib/api'
import { errorMessage } from '../lib/format'
import { useStore } from '../lib/store'
import { ResponsiveMedia } from './Media'

const DELAY_MS = 3500
const COUNTRIES = [
  { code: '+91', name: 'India' },
  { code: '+971', name: 'UAE' },
  { code: '+1', name: 'USA / Canada' },
  { code: '+44', name: 'UK' },
  { code: '+65', name: 'Singapore' },
]
const DEFAULT_IMAGE = '/images/hots-bridal-poster.jpg'
const DEFAULT_IMAGE_MOBILE = '/images/hots-bridal-poster-mobile.jpg'

const label = 'block text-[11px] font-medium uppercase tracking-[0.3em] text-fg/65'
const line = 'h-12 w-full border-0 border-b border-fg/60 bg-transparent px-0 text-[16px] text-fg outline-none placeholder:text-fg/35 focus:border-fg'

/** Welcome popup: opens a few seconds after the site loads. "Join the circle" saves the visitor and opens the WhatsApp group. */
export function WelcomePopup() {
  const { settings } = useStore()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({ name: '', code: '+91', phone: '', email: '', agree: true })
  const closeRef = useRef<HTMLButtonElement>(null)
  const pathRef = useRef(pathname)
  pathRef.current = pathname

  const enabled = settings.popupEnabled !== false
  const title = settings.popupTitle || 'Welcome to the House of the Sarees'
  const text = settings.popupText || 'Be the first to see new arrivals, festive edits and bridal appointments.'
  const eyebrow = settings.popupEyebrow || 'The HOTS Circle'
  const button = settings.popupButton || 'Join the circle'
  const image = settings.popupImage || DEFAULT_IMAGE
  const imageMobile = settings.popupImageMobile || (settings.popupImage ? '' : DEFAULT_IMAGE_MOBILE)
  const groupLink = settings.whatsappGroupLink || brand.whatsappGroupLink
  // A new week's photo or words count as a new popup, so people who already joined see it again.
  const version = `${image}|${title}|${text}`

  useEffect(() => {
    if (!enabled) return
    try {
      if (sessionStorage.getItem('hots_popup_closed') === version) return
      if (localStorage.getItem('hots_circle_joined') === version) return
    } catch {
      /* storage blocked: still show once per page load */
    }
    const timer = window.setTimeout(() => {
      if (/^\/(admin|checkout|order|cart)/.test(pathRef.current)) return
      setOpen(true)
    }, DELAY_MS)
    return () => window.clearTimeout(timer)
  }, [enabled, version])

  function close() {
    setOpen(false)
    try {
      sessionStorage.setItem('hots_popup_closed', version)
    } catch {
      /* ignore */
    }
  }

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  function submit(e: FormEvent) {
    e.preventDefault()
    if (busy) return
    const digits = form.phone.replace(/\D/g, '')
    if (form.name.trim().length < 2) return setError('Please enter your name.')
    if (digits.length < 8 || digits.length > 12) return setError('Enter a valid mobile number.')
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return setError('Enter a valid email address.')
    if (!form.agree) return setError('Please tick the box to join.')
    setError('')
    setBusy(true)
    // Open WhatsApp right away (inside the tap) so phones don't block it, then save the details.
    const win = window.open(groupLink, '_blank')
    if (win) win.opener = null
    api('/api/circle', { method: 'POST', json: { name: form.name.trim(), phone: `${form.code} ${digits}`, email: form.email.trim() } })
      .catch((err) => console.warn('Circle sign-up not saved:', errorMessage(err)))
      .finally(() => {
        try {
          localStorage.setItem('hots_circle_joined', version)
        } catch {
          /* ignore */
        }
        if (!win) window.location.href = groupLink
        setBusy(false)
        setDone(true)
      })
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/60 sm:items-center sm:p-6" onClick={close}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[94svh] w-full overflow-x-hidden overflow-y-auto bg-surface-2 sm:max-w-[460px]"
      >
        <button ref={closeRef} type="button" onClick={close} aria-label="Close" className="absolute right-3 top-3 z-10 grid size-11 place-items-center rounded-full bg-ivory/95 text-fg shadow">
          <X className="size-5" />
        </button>
        <div className="aspect-[16/10] w-full bg-black/10">
          <ResponsiveMedia laptop={image} phone={imageMobile} alt="" className="size-full object-cover object-[50%_30%]" />
        </div>

        <div className="px-6 pb-8 pt-7 sm:px-8">
          <p className="eyebrow text-[#6b1d24]">{eyebrow}</p>
          <h2 className="font-display mt-3 text-balance text-[30px] uppercase leading-[1.02] tracking-[0.01em] sm:text-[36px]">{title}</h2>
          <p className="mt-4 font-serif text-[19px] italic leading-snug text-fg/75">{text}</p>

          {done ? (
            <div className="mt-8">
              <p className="font-serif text-[22px] leading-snug">Thank you, you’re in the circle. ✨</p>
              <p className="mt-2 text-[14.5px] leading-relaxed text-fg/70">Your WhatsApp group should have opened. If it didn’t, tap below.</p>
              <a href={groupLink} target="_blank" rel="noopener noreferrer" className="mt-6 flex h-14 w-full items-center justify-center bg-espresso text-[12px] font-medium uppercase tracking-[0.3em] text-ivory">
                Open WhatsApp group
              </a>
            </div>
          ) : (
            <form onSubmit={submit} className="mt-7 grid gap-6" noValidate>
              <div>
                <label htmlFor="wp-name" className={label}>Full name</label>
                <input id="wp-name" autoComplete="name" className={line} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </div>
              <div>
                <label htmlFor="wp-phone" className={label}>Mobile number</label>
                <div className="flex gap-4">
                  <select aria-label="Country code" className="h-12 w-[132px] shrink-0 appearance-none border-0 border-b border-fg/60 bg-transparent px-0 text-[16px] text-fg outline-none focus:border-fg" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })}>
                    {COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>{c.code} {c.name}</option>
                    ))}
                  </select>
                  <input id="wp-phone" type="tel" inputMode="numeric" autoComplete="tel-national" className={`${line} min-w-0 flex-1`} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                </div>
              </div>
              <div>
                <label htmlFor="wp-email" className={label}>Email address <span className="normal-case tracking-normal text-fg/45">(optional)</span></label>
                <input id="wp-email" type="email" autoComplete="email" className={line} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              </div>
              <label className="flex items-start gap-3 text-[14.5px] leading-relaxed text-fg/75">
                <input type="checkbox" checked={form.agree} onChange={(e) => setForm({ ...form, agree: e.target.checked })} className="mt-1 size-5 shrink-0 accent-[#1f150e]" />
                <span>
                  I agree to hear from House of the Sarees on WhatsApp, SMS and email. See our{' '}
                  <Link to="/privacy" onClick={close} className="underline">privacy policy</Link>.
                </span>
              </label>
              {error && <p role="alert" className="text-[13.5px] text-[#8f2f20]">{error}</p>}
              <button type="submit" disabled={busy} className="h-14 w-full bg-espresso text-[12px] font-medium uppercase tracking-[0.3em] text-ivory transition-colors hover:bg-[#33261b] disabled:opacity-60">
                {busy ? 'Please wait…' : button}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
