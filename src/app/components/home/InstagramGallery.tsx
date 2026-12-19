import { ArrowLeft, ArrowRight, ArrowUpRight, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { brand } from '../../../config/brand'
import { galleryFallbacks, galleryPostFallbacks } from '../../../config/homeContent'
import { cx } from '../../lib/cx'
import { useStore } from '../../lib/store'
import { Media, pickList, ResponsiveMedia, useDeviceSrc, useIsPhone } from '../Media'
import { Container, Reveal } from '../ui'

const PROFILE_FALLBACK = 'https://www.instagram.com/houseofthesarees/'

function handleFrom(url: string): string {
  try {
    const name = new URL(url).pathname.split('/').filter(Boolean)[0]
    return name ? `@${name}` : '@houseofthesarees'
  } catch {
    return '@houseofthesarees'
  }
}

interface Post {
  src: string
  title: string
  caption: string
  date: string
}

/** HOTS Instagram edit: swipeable post carousel + full-screen post viewer. Posts come from Admin → Website content → Instagram gallery. */
export function InstagramGallery() {
  const { settings } = useStore()
  const phone = useIsPhone()
  const profile = settings.instagram || PROFILE_FALLBACK
  const handle = handleFrom(profile)
  const track = useRef<HTMLDivElement>(null)
  const [open, setOpen] = useState<number | null>(null)

  const gallery = pickList(settings.gallery, settings.galleryMobile, phone)
  const count = Math.min(12, Math.max(galleryFallbacks.length, gallery.length))
  const posts: Post[] = Array.from({ length: count }, (_, i) => {
    const meta = settings.galleryPosts?.[i]
    const fallback = galleryPostFallbacks[i]
    return {
      src: gallery[i] || galleryFallbacks[i] || '',
      title: meta ? meta.title : (fallback?.title ?? ''),
      caption: meta ? meta.caption : (fallback?.caption ?? ''),
      date: meta?.date ?? '',
    }
  }).filter((p) => p.src)

  const scrollBy = (dir: 1 | -1) => {
    const el = track.current
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.7, behavior: 'smooth' })
  }

  return (
    <section className="mt-20 bg-surface-2 py-16 sm:mt-32 sm:py-24" aria-labelledby="insta-heading">
      <Container>
        <Reveal>
          <p className="eyebrow text-[#6b1d24]">Follow our journey</p>
          <h2 id="insta-heading" className="font-display mt-4 text-balance text-[40px] uppercase leading-[0.98] tracking-[0.01em] sm:text-[64px]">
            Follow us <br className="sm:hidden" />on Instagram
          </h2>
          <p className="mt-6 max-w-xl font-serif text-[21px] italic leading-snug text-fg/75 sm:text-[25px]">
            New drapes, behind-the-scenes moments and the stories our clients share.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-8 gap-y-5">
            <a href={profile} target="_blank" rel="noreferrer" className="border-b border-fg pb-1.5 text-[12px] font-medium uppercase tracking-[0.32em] text-fg">
              View all →
            </a>
          </div>
          <div className="mt-8">
            <a href={profile} target="_blank" rel="noreferrer" className="inline-flex h-[52px] items-center rounded-full bg-espresso px-8 text-[15px] tracking-[0.06em] text-ivory">
              {handle}
            </a>
          </div>
        </Reveal>
      </Container>

      <div className="relative mt-10">
        <div
          ref={track}
          className="flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-5 pb-2 [scrollbar-width:none] sm:gap-5 sm:px-8 [&::-webkit-scrollbar]:hidden"
          style={{ scrollPaddingLeft: '1.25rem' }}
        >
          {posts.map((p, i) => (
            <figure key={`${p.src}-${i}`} className="w-[78%] shrink-0 snap-start sm:w-[42%] lg:w-[27%] xl:ml-0">
              <button type="button" onClick={() => setOpen(i)} aria-label={`Open HOTS post ${i + 1}`} className="image-frame group block aspect-[2/3] w-full overflow-hidden bg-black/10">
                <Media src={p.src} alt={p.title || `HOTS look ${i + 1}`} className="size-full object-cover transition-transform duration-[1200ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]" />
              </button>
              {(p.title || p.caption) && (
                <figcaption className="mt-4 line-clamp-2 text-[15px] leading-relaxed text-fg/70">
                  {p.title && <em className="font-semibold text-fg/90">{p.title} </em>}
                  {p.caption}
                </figcaption>
              )}
            </figure>
          ))}
        </div>

        <div className="mt-6 hidden justify-end gap-3 px-8 sm:flex">
          <button type="button" onClick={() => scrollBy(-1)} aria-label="Previous posts" className="grid size-11 place-items-center rounded-full border border-fg/40 text-fg transition-colors hover:bg-fg hover:text-ivory">
            <ArrowLeft className="size-4" />
          </button>
          <button type="button" onClick={() => scrollBy(1)} aria-label="Next posts" className="grid size-11 place-items-center rounded-full border border-fg/40 text-fg transition-colors hover:bg-fg hover:text-ivory">
            <ArrowRight className="size-4" />
          </button>
        </div>
      </div>

      {open !== null && posts[open] && <PostViewer posts={posts} index={open} setIndex={setOpen} profile={profile} handle={handle} />}
    </section>
  )
}

function PostViewer({ posts, index, setIndex, profile, handle }: { posts: Post[]; index: number; setIndex: (i: number | null) => void; profile: string; handle: string }) {
  const { settings } = useStore()
  const post = posts[index]
  const closeRef = useRef<HTMLButtonElement>(null)
  const avatar = useDeviceSrc(settings.logoHeader || settings.logoImage, settings.logoHeader ? settings.logoHeaderMobile : settings.logoImageMobile) || brand.logo.image || ''

  const go = useCallback((dir: 1 | -1) => setIndex((index + dir + posts.length) % posts.length), [index, posts.length, setIndex])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIndex(null)
      if (e.key === 'ArrowRight') go(1)
      if (e.key === 'ArrowLeft') go(-1)
    }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [go, setIndex])

  const arrow = 'absolute top-[28svh] grid size-12 -translate-y-1/2 place-items-center rounded-full bg-ivory/90 text-fg shadow transition-colors hover:bg-ivory md:top-1/2'

  return (
    <div role="dialog" aria-modal="true" aria-label={post.title || 'HOTS Instagram post'} className="fixed inset-0 z-[70] flex flex-col overflow-y-auto bg-bg md:flex-row md:overflow-hidden">
      <div className="relative shrink-0 bg-black md:flex-1">
        <div className="h-[56svh] md:h-full">
          <ResponsiveMedia laptop={post.src} phone={post.src} controls alt={post.title || 'HOTS post'} className="size-full object-cover md:object-contain" />
        </div>
        <button type="button" onClick={() => go(-1)} aria-label="Previous post" className={cx(arrow, 'left-3 md:left-5')}>
          <ArrowLeft className="size-4" />
        </button>
        <button type="button" onClick={() => go(1)} aria-label="Next post" className={cx(arrow, 'right-3 md:right-5')}>
          <ArrowRight className="size-4" />
        </button>
        <button ref={closeRef} type="button" onClick={() => setIndex(null)} aria-label="Close" className="absolute right-3 top-3 grid size-12 place-items-center rounded-full bg-ivory/95 text-fg shadow md:right-5 md:top-5">
          <X className="size-5" />
        </button>
      </div>

      <div className="bg-bg px-6 pb-10 pt-7 md:w-[400px] md:shrink-0 md:overflow-y-auto md:px-8 md:pt-10">
        <div className="flex items-center gap-4">
          <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-full border border-line bg-white">
            {avatar ? <Media src={avatar} alt="HOTS" className="size-full object-contain p-1.5" /> : <span className="font-display text-[15px] tracking-[0.1em]">HOTS</span>}
          </span>
          <span className="text-[17px] tracking-[0.04em] text-fg">{handle}</span>
        </div>
        {post.date && <p className="mt-4 text-[12px] font-medium uppercase tracking-[0.3em] text-muted">{post.date}</p>}
        <hr className="my-6 border-line-strong" />
        <div className="whitespace-pre-line text-[17px] leading-[1.7] text-fg">
          {post.title && <em className="block font-semibold">{post.title}</em>}
          {post.caption}
        </div>
        <a href={profile} target="_blank" rel="noreferrer" className="mt-8 inline-flex h-14 items-center gap-4 bg-espresso px-8 text-[12px] font-medium uppercase tracking-[0.3em] text-ivory">
          View on Instagram <ArrowUpRight className="size-3.5" />
        </a>
      </div>
    </div>
  )
}
