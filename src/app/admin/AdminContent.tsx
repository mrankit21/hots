import { LogoPlaces } from './LogoPlaces'
import { LogoUploader } from './LogoUploader'
import { ImageIcon, Plus, Save, Trash2 } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'

import { HOME_SECTIONS, type Settings, type Testimonial } from '../../shared/types'
import { api } from '../lib/api'
import { errorMessage } from '../lib/format'
import { useStore } from '../lib/store'
import { ProductPlaceholder } from '../components/Placeholder'
import { Button, Field, Spinner } from '../components/ui'
import { StoryEditors } from './Phase6Admin'
import { HeroSlidesEditor } from './HeroSlidesEditor'
import { AdminCard, ImageUploadButton, adminInput, adminTextarea } from './parts'

function ImageField({ label, value, onChange, note }: { label: string; value: string; onChange: (url: string) => void; note?: string }) {
  return (
    <div>
      <p className="mb-1.5 text-[12px] font-medium tracking-wide text-muted">{label}</p>
      <div className="flex items-start gap-4">
        <div className="image-frame relative aspect-[4/3] w-36 shrink-0 overflow-hidden rounded-[10px] sm:w-44">
          {value ? <img src={value} alt={label} className="size-full object-cover" /> : <ProductPlaceholder name={label} color="#b9975b" />}
        </div>
        <div className="flex flex-col gap-2">
          <ImageUploadButton onUploaded={(urls) => urls[0] && onChange(urls[0])} label={value ? 'Replace image' : 'Upload image'} max={1} />
          {value && (
            <Button type="button" variant="ghost" size="sm" onClick={() => onChange('')} className="self-start">
              <Trash2 /> Remove
            </Button>
          )}
          {note && <p className="max-w-xs text-[11.5px] leading-relaxed text-faint">{note}</p>}
        </div>
      </div>
    </div>
  )
}

export function AdminContent() {
  const { refresh } = useStore()
  const [draft, setDraft] = useState<Settings | null>(null)
  const [error, setError] = useState('')
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [message, setMessage] = useState('')

  useEffect(() => {
    api<{ settings: Settings }>('/api/admin/settings')
      .then((res) => setDraft(res.settings))
      .catch((err) => setError(errorMessage(err)))
  }, [])

  if (error && !draft) return <p className="rounded-control bg-[#f8e7e2] px-4 py-3 text-[13.5px] text-[#8f2f20]">{error}</p>
  if (!draft) {
    return (
      <div className="flex justify-center py-16">
        <Spinner />
      </div>
    )
  }

  function set<K extends keyof Settings>(key: K, value: Settings[K]) {
    setDraft((d) => (d ? { ...d, [key]: value } : d))
    setState('idle')
  }

  function setText(key: keyof Settings) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(key, e.target.value as never)
  }

  function updateTestimonial(i: number, patch: Partial<Testimonial>) {
    set('testimonials', draft!.testimonials.map((t, idx) => (idx === i ? { ...t, ...patch } : t)))
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    setState('saving')
    setMessage('')
    try {
      const res = await api<{ settings: Settings }>('/api/admin/settings', { method: 'PUT', json: draft })
      setDraft(res.settings)
      await refresh()
      setState('saved')
    } catch (err) {
      setState('error')
      setMessage(errorMessage(err))
    }
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-[34px] leading-none">Website content</h1>
          <p className="mt-1.5 text-[13px] text-muted">Edit the brand story, banners, contact details, shipping rules and testimonials. Changes go live on the storefront as soon as you save.</p>
        </div>
        <div className="flex items-center gap-3">
          {state === 'saved' && <span className="text-[13px] text-[#3d6b3c]">Saved — storefront updated.</span>}
          {state === 'error' && <span className="text-[13px] text-[#a03325]">{message}</span>}
          <Button type="submit" loading={state === 'saving'}>
            <Save /> Save changes
          </Button>
        </div>
      </div>

      <AdminCard title="Brand & announcement">
        <div className="mb-4"><LogoUploader value={draft.logoImage} onChange={(url) => set('logoImage', url)} /><LogoPlaces draft={draft} set={set} /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Short brand name (logo)">
            <input className={adminInput} value={draft.brandName} onChange={setText('brandName')} />
          </Field>
          <Field label="Full brand name">
            <input className={adminInput} value={draft.brandFullName} onChange={setText('brandFullName')} />
          </Field>
          <Field label="Tagline" className="sm:col-span-2">
            <input className={adminInput} value={draft.tagline} onChange={setText('tagline')} />
          </Field>
          <Field label="Announcement bar" hint="Shown at the very top of every page. Leave a single space to hide it." className="sm:col-span-2">
            <input className={adminInput} value={draft.announcement} onChange={setText('announcement')} />
          </Field>
        </div>
      </AdminCard>

      <AdminCard title="Homepage sections">
        <div className="grid gap-3 sm:grid-cols-2">
          {HOME_SECTIONS.map((s) => (
            <label key={s.id} className="flex items-center gap-3 text-[13.5px]">
              <input
                type="checkbox"
                checked={!draft.hiddenSections?.includes(s.id)}
                onChange={(e) => {
                  const rest = (draft.hiddenSections ?? []).filter((id) => id !== s.id)
                  set('hiddenSections', e.target.checked ? rest : [...rest, s.id])
                }}
              />
              {s.label}
            </label>
          ))}
        </div>
      </AdminCard>

      <StoryEditors draft={draft} set={set} />

      <HeroSlidesEditor slides={draft.heroSlides} onChange={(slides) => set('heroSlides', slides)} />

      <AdminCard title="Promotional banner">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Eyebrow">
            <input className={adminInput} value={draft.bannerEyebrow} onChange={setText('bannerEyebrow')} />
          </Field>
          <Field label="Banner title">
            <input className={adminInput} value={draft.bannerTitle} onChange={setText('bannerTitle')} />
          </Field>
          <Field label="Banner text" className="sm:col-span-2">
            <textarea rows={2} className={adminTextarea} value={draft.bannerText} onChange={setText('bannerText')} />
          </Field>
          <div className="sm:col-span-2">
            <ImageField label="Banner image" value={draft.bannerImage} onChange={(url) => set('bannerImage', url)} note="A wide, moody campaign photo works best." />
          </div>
        </div>
      </AdminCard>

      <AdminCard title="Brand story">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Eyebrow">
            <input className={adminInput} value={draft.storyEyebrow} onChange={setText('storyEyebrow')} />
          </Field>
          <Field label="Story title">
            <input className={adminInput} value={draft.storyTitle} onChange={setText('storyTitle')} />
          </Field>
          <Field label="Story text" className="sm:col-span-2">
            <textarea rows={4} className={adminTextarea} value={draft.storyText} onChange={setText('storyText')} />
          </Field>
          <div className="sm:col-span-2">
            <ImageField label="Story image" value={draft.storyImage} onChange={(url) => set('storyImage', url)} />
          </div>
        </div>
      </AdminCard>

      <AdminCard title="Contact & social">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Email">
            <input type="email" className={adminInput} value={draft.contactEmail} onChange={setText('contactEmail')} />
          </Field>
          <Field label="Phone">
            <input className={adminInput} value={draft.contactPhone} onChange={setText('contactPhone')} />
          </Field>
          <Field label="Studio address" className="sm:col-span-2">
            <input className={adminInput} value={draft.contactAddress} onChange={setText('contactAddress')} />
          </Field>
          <Field label="WhatsApp number" hint="With country code, e.g. 91XXXXXXXXXX. Leave empty to hide the button.">
            <input type="tel" className={adminInput} value={draft.whatsappNumber} onChange={setText('whatsappNumber')} />
          </Field>
          <Field label="Instagram link">
            <input className={adminInput} value={draft.instagram} onChange={setText('instagram')} />
          </Field>
          <Field label="Facebook link">
            <input className={adminInput} value={draft.facebook} onChange={setText('facebook')} />
          </Field>
        </div>
      </AdminCard>

      <AdminCard title="Shipping & payments">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Shipping fee (₹)">
            <input type="number" min={0} className={adminInput} value={draft.shippingFee} onChange={(e) => set('shippingFee', Number(e.target.value))} />
          </Field>
          <Field label="Free shipping above (₹)" hint="Orders at or above this amount after discounts ship free.">
            <input type="number" min={0} className={adminInput} value={draft.freeShippingAt} onChange={(e) => set('freeShippingAt', Number(e.target.value))} />
          </Field>
          <label className="flex items-start gap-3 rounded-control border border-line p-3.5">
            <input type="checkbox" checked={draft.codEnabled} onChange={(e) => set('codEnabled', e.target.checked)} className="mt-0.5 size-4 accent-[#1b1712]" />
            <span>
              <span className="block text-[13px] font-medium">Cash on Delivery</span>
              <span className="mt-0.5 block text-[12px] text-muted">Show COD as a payment option at checkout.</span>
            </span>
          </label>
          <label className="flex items-start gap-3 rounded-control border border-line p-3.5">
            <input type="checkbox" checked={draft.razorpayEnabled} onChange={(e) => set('razorpayEnabled', e.target.checked)} className="mt-0.5 size-4 accent-[#1b1712]" />
            <span>
              <span className="block text-[13px] font-medium">Online payments (Razorpay)</span>
              <span className="mt-0.5 block text-[12px] text-muted">Also add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Sites → Secrets (or .dev.vars locally). Online payment only appears when both the keys and this switch are on.</span>
            </span>
          </label>
        </div>
      </AdminCard>

      <AdminCard
        title="Customer testimonials"
        action={
          <Button type="button" variant="secondary" size="sm" onClick={() => set('testimonials', [...draft.testimonials, { name: '', place: '', text: '', rating: 5 }])}>
            <Plus /> Add testimonial
          </Button>
        }
      >
        {draft.testimonials.length === 0 ? (
          <p className="text-[13px] text-muted">No testimonials yet. Add one and it will appear on the homepage.</p>
        ) : (
          <div className="flex flex-col gap-4">
            {draft.testimonials.map((t, i) => (
              <div key={i} className="grid gap-3 rounded-control border border-line p-4 sm:grid-cols-[1fr_1fr_110px_auto]">
                <Field label="Name">
                  <input className={adminInput} value={t.name} onChange={(e) => updateTestimonial(i, { name: e.target.value })} />
                </Field>
                <Field label="City / place">
                  <input className={adminInput} value={t.place} onChange={(e) => updateTestimonial(i, { place: e.target.value })} />
                </Field>
                <Field label="Rating">
                  <select className={adminInput} value={t.rating} onChange={(e) => updateTestimonial(i, { rating: Number(e.target.value) })}>
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} ★
                      </option>
                    ))}
                  </select>
                </Field>
                <div className="flex items-end">
                  <Button type="button" variant="ghost" size="sm" onClick={() => set('testimonials', draft.testimonials.filter((_, idx) => idx !== i))} aria-label="Remove testimonial">
                    <Trash2 />
                  </Button>
                </div>
                <Field label="Testimonial text" className="sm:col-span-4">
                  <textarea rows={2} className={adminTextarea} value={t.text} onChange={(e) => updateTestimonial(i, { text: e.target.value })} />
                </Field>
              </div>
            ))}
          </div>
        )}
      </AdminCard>

      <AdminCard
        title="Instagram gallery"
        description="Up to 12 images shown in the homepage gallery grid. Leave empty to show art placeholders."
      >
        <div className="flex flex-wrap items-start gap-4">
          {draft.gallery.map((src, i) => (
            <div key={`${src}-${i}`} className="relative aspect-square w-24 overflow-hidden rounded-[10px] border border-line">
              <img src={src} alt={`Gallery ${i + 1}`} className="size-full object-cover" />
              <button
                type="button"
                aria-label="Remove gallery image"
                onClick={() => set('gallery', draft.gallery.filter((_, idx) => idx !== i))}
                className="absolute right-1 top-1 grid size-7 place-items-center rounded-full bg-ink/80 text-ivory hover:bg-ink"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          ))}
          {draft.gallery.length < 12 && (
            <div className="flex aspect-square w-24 items-center justify-center rounded-[10px] border border-dashed border-line-strong text-faint">
              <ImageIcon className="size-5" strokeWidth={1.5} />
            </div>
          )}
        </div>
        <div className="mt-4">
          <ImageUploadButton
            multiple
            label="Upload gallery images"
            max={Math.max(1, 12 - draft.gallery.length)}
            onUploaded={(urls) => set('gallery', [...draft.gallery, ...urls].slice(0, 12))}
          />
        </div>
      </AdminCard>

      <div className="flex justify-end">
        <Button type="submit" size="lg" loading={state === 'saving'}>
          <Save /> Save changes
        </Button>
      </div>
    </form>
  )
}
