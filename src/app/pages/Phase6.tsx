import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'

import { brand } from '../../config/brand'
import { SLOTS } from '../../shared/types'
import { api } from '../lib/api'
import { cx } from '../lib/cx'
import { errorMessage } from '../lib/format'
import { useSeo } from '../lib/seo'
import { useStore } from '../lib/store'
import { Button, Container } from '../components/ui'
import { Media, pickList, ResponsiveMedia, useIsPhone } from '../components/Media'

const input = 'h-12 w-full border border-line bg-transparent px-4 text-[16px]'

export function ClientStories() {
  const { settings } = useStore()
  const stories = settings.stories ?? []
  const phone = useIsPhone()
  const photos = pickList(settings.storyPhotos, settings.storyPhotosMobile, phone).filter(Boolean)
  // Defaults keep the section looking right until the owner edits it in Admin.
  const feature = {
    eyebrow: settings.featureEyebrow ?? 'A Modern Take on Timeless Sarees',
    script: settings.featureScript ?? 'hots',
    title: settings.featureTitle ?? 'House of the Sarees',
    text: settings.featureText ?? 'Timeless drapes, modern muse — a celebration of you in every saree.',
  }
  return (
    <>
      {(photos.length > 0 || feature.eyebrow || feature.script || feature.title || feature.text) && (
        <section className="-mb-20 flex items-center overflow-x-clip py-10 sm:-mb-32 sm:py-20 lg:py-24" aria-label={feature.title || 'Featured'}>
          <Container className="w-full">
            {/* Image left (enlarged), text right — side by side on every screen size. All text comes from Admin. */}
            <div className={cx('-mx-2 grid items-center gap-3 sm:mx-0 sm:gap-10 lg:gap-16', photos[0] ? 'grid-cols-[1.12fr_1fr]' : 'grid-cols-1')}>
              {photos[0] && <FeatureSwipe photos={photos} alt={feature.title || 'Featured'} />}
              <div className="min-w-0">
                {feature.eyebrow && (
                  <p className="text-[10.5px] font-medium uppercase leading-[1.7] tracking-[0.18em] text-[#6b1d24] sm:text-[14px] sm:tracking-[0.3em] lg:text-[15px]">{feature.eyebrow}</p>
                )}
                {feature.script && (
                  <p className="font-script mt-2 text-[76px] leading-[0.95] text-fg sm:mt-4 sm:text-[130px] lg:text-[170px]">{feature.script}</p>
                )}
                {feature.title && (
                  <h2 className="font-display mt-3 text-[22px] uppercase leading-[1.12] tracking-[0.01em] text-fg sm:mt-6 sm:text-[42px] lg:text-[54px]">{feature.title}</h2>
                )}
                {feature.text && (
                  <p className="mt-3 max-w-[26rem] font-serif text-[17px] italic leading-snug text-fg/80 sm:mt-6 sm:text-[26px] lg:text-[31px]">{feature.text}</p>
                )}
              </div>
            </div>
          </Container>
        </section>
      )}
      {stories.length > 0 && !settings.hiddenSections?.includes('stories') && (
        <section className="pt-20 sm:pt-28">
          <Container>
            <h2 className="font-display text-[28px] sm:text-[39px]">From our customers</h2>
            <div className="mt-8 flex snap-x gap-4 overflow-x-auto pb-3">
              {stories.map((s) => (
                <figure key={s.videoSrc} className="w-[70%] shrink-0 snap-start sm:w-[32%]">
                  <ResponsiveMedia laptop={s.videoSrc} phone={s.mobileVideoSrc} controls alt={s.name} className="aspect-[9/16] w-full bg-black object-cover" />
                  <figcaption className="mt-3 text-[14px]">{s.quote && <p>{s.quote}</p>}<p className="text-muted">{s.name}</p></figcaption>
                </figure>
              ))}
            </div>
          </Container>
        </section>
      )}
    </>
  )
}

/** Left side of the cream feature band: one photo, or a swipeable row when more are added. The text beside it never moves. */
function FeatureSwipe({ photos, alt }: { photos: string[]; alt: string }) {
  const track = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)
  const many = photos.length > 1

  useEffect(() => {
    setActive(0)
    track.current?.scrollTo({ left: 0 })
  }, [photos.length])

  const go = (i: number) => {
    const el = track.current
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' })
  }

  return (
    <div className="relative min-w-0">
      <div
        ref={track}
        onScroll={(e) => {
          const el = e.currentTarget
          setActive(Math.round(el.scrollLeft / el.clientWidth))
        }}
        className="flex snap-x snap-mandatory overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {photos.map((src, i) => (
          <div key={`${src}-${i}`} className="aspect-[3/4] w-full shrink-0 snap-center sm:aspect-[4/5] lg:aspect-[5/6]">
            <Media src={src} alt={alt} className="size-full object-cover object-[50%_72%] sm:object-[50%_65%]" />
          </div>
        ))}
      </div>

      {many && (
        <>
          <div className="mt-3 flex justify-center gap-2" role="tablist" aria-label="Photos">
            {photos.map((_, i) => (
              <button
                key={i}
                type="button"
                role="tab"
                aria-selected={i === active}
                aria-label={`Photo ${i + 1}`}
                onClick={() => go(i)}
                className={cx('h-1.5 rounded-full transition-all duration-300', i === active ? 'w-6 bg-fg' : 'w-1.5 bg-fg/30')}
              />
            ))}
          </div>
          <button type="button" onClick={() => go(Math.max(0, active - 1))} aria-label="Previous photo" className="absolute left-2 top-[calc(50%-1rem)] hidden size-10 -translate-y-1/2 place-items-center rounded-full bg-ivory/90 text-fg shadow sm:grid">
            ←
          </button>
          <button type="button" onClick={() => go(Math.min(photos.length - 1, active + 1))} aria-label="Next photo" className="absolute right-2 top-[calc(50%-1rem)] hidden size-10 -translate-y-1/2 place-items-center rounded-full bg-ivory/90 text-fg shadow sm:grid">
            →
          </button>
        </>
      )}
    </div>
  )
}

export function Lookbook() {
  const chapters = useStore().settings.lookbook ?? []
  useSeo('Lookbook')
  return (
    <Container className="py-12">
      <h1 className="font-display text-[36px]">Inside the collection</h1>
      {chapters.length === 0 && <p className="mt-6 text-muted">The lookbook is coming soon. <Link to="/shop" className="underline">Shop all pieces</Link></p>}
      {chapters.map((ch) => (
        <section key={ch.title} className="mt-14 grid gap-6 md:grid-cols-2 md:items-center">
          <ResponsiveMedia laptop={ch.image} phone={ch.imageMobile} alt={ch.title} className="aspect-[3/4] w-full object-cover" />
          <div>
            <h2 className="font-display text-[28px]">{ch.title}</h2>
            <p className="mt-3 max-w-md text-[15px] leading-relaxed text-muted">{ch.text}</p>
            {ch.link && <a href={ch.link} className="mt-5 inline-block underline underline-offset-4">Shop this chapter</a>}
          </div>
        </section>
      ))}
    </Container>
  )
}

export function VideoCall() {
  const { settings } = useStore()
  const [f, setF] = useState({ name: '', phone: '', date: '', time: SLOTS[0], note: '' })
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle')
  const [error, setError] = useState('')
  useSeo('Book a video shopping call')
  const day = (n: number) => new Date(Date.now() + 19_800_000 + n * 86_400_000).toISOString().slice(0, 10)
  const field = (k: keyof typeof f) => ({ value: f[k], className: input, onChange: (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value }) })

  async function submit(e: FormEvent) {
    e.preventDefault()
    setState('busy')
    setError('')
    try {
      await api('/api/appointments', { method: 'POST', json: f })
      setState('done')
    } catch (err) {
      setError(errorMessage(err))
      setState('idle')
    }
  }

  const message = encodeURIComponent(`Hi, I requested a video call on ${f.date} at ${f.time} IST. Name: ${f.name}`)
  return (
    <Container className="max-w-xl py-12">
      <h1 className="font-display text-[33px]">Shop with us on video</h1>
      {state === 'done' ? (
        <div className="mt-6" role="status">
          <p>Your request for {f.date} at {f.time} IST is saved. We will confirm it on WhatsApp.</p>
          {(settings.whatsappNumber || brand.whatsappNumber) && (
            <a href={`https://wa.me/${settings.whatsappNumber || brand.whatsappNumber}?text=${message}`} target="_blank" rel="noreferrer" className="mt-5 inline-flex h-12 items-center bg-fg px-6 text-ivory">
              Send us this on WhatsApp
            </a>
          )}
        </div>
      ) : (
        <form onSubmit={submit} className="mt-6 grid gap-3">
          <input {...field('name')} required placeholder="Your name" aria-label="Your name" />
          <input {...field('phone')} required type="tel" placeholder="WhatsApp number" aria-label="WhatsApp number" />
          <input {...field('date')} required type="date" min={day(1)} max={day(30)} aria-label="Date" />
          <select {...field('time')} aria-label="Time in IST">{SLOTS.map((s) => <option key={s} value={s}>{s} IST</option>)}</select>
          <input {...field('note')} placeholder="What would you like to see? (optional)" aria-label="Note" />
          {error && <p role="alert" className="text-[13px] text-[#a03325]">{error}</p>}
          <Button type="submit" loading={state === 'busy'}>Request video call</Button>
        </form>
      )}
    </Container>
  )
}
