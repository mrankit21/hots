import { Save } from 'lucide-react'
import { useEffect, useMemo, useState, type ReactNode } from 'react'

import { heroSlides as heroDefaults } from '../../config/heroSlides'
import { CEREMONIES, HOME_SECTIONS, SAREE_EDIT, WEAVES, sectionKey, type Category, type HeroSlideContent, type Product, type SectionGroup, type SectionImage, type Settings } from '../../shared/types'
import { Button, Spinner } from '../components/ui'
import { api } from '../lib/api'
import { errorMessage } from '../lib/format'
import { homeProductLists } from '../lib/homeProducts'
import { useStore } from '../lib/store'
import { MediaPair, MediaSlot } from './MediaPicker'
import { AdminCard, JumpMenu } from './parts'

type SettingsKey = keyof Settings

const DESCRIPTIONS: Record<string, string> = {
  collections: 'The first 5 categories become the big homepage tiles, in this order (change order in Categories → sort).',
  sarees: 'Shown on the homepage as soon as a cover is uploaded, even with no products yet.',
  weaves: 'Weaves with a cover become picture tiles. The rest stay as text buttons.',
}
const NO_COVER: Record<string, string> = {
  arrivals: 'No cover image here. This section shows your products, so upload their photos in Products.',
  festive: 'No cover image here. This section shows your products, so upload their photos in Products.',
  budget: 'No images here. It groups your products by price.',
  ready: 'No cover image here. This section shows your products, so upload their photos in Products.',
  stories: 'Client story videos are uploaded in Website content.',
  bestsellers: 'No cover image here. This section shows your products, so upload their photos in Products.',
  faq: 'Text only. Edit it in Website content.',
}
/** Product sections that can have a cover banner above them on the homepage. */
const COVER_SECTIONS = ['arrivals', 'festive', 'budget', 'ready', 'bestsellers']
/** Sections whose cards are products: each product shown there gets its own photo slot below the banner. */
const PRODUCT_SECTIONS = ['arrivals', 'festive', 'ready', 'bestsellers'] as const
const isVideo = (u: string) => /\.(mp4|webm|mov|m4v)(\?|#|$)/i.test(u)
const slots = (list: string[] | undefined, n: number) => Array.from({ length: n }, (_, i) => list?.[i] ?? '')
const heroOf = (s: Settings): HeroSlideContent[] => (s.heroSlides.length ? s.heroSlides : heroDefaults.map(({ id: _id, ...slide }) => slide))

function Cell({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <div className="rounded-[10px] border border-line p-4">
      <p className="text-[13.5px] font-medium">{title}</p>
      {hint && <p className="mb-3 mt-0.5 text-[11.5px] text-faint">{hint}</p>}
      <div className={hint ? '' : 'mt-3'}>{children}</div>
    </div>
  )
}

/** Admin → Section images: every homepage cover photo in one place. Upload, then press Save once. */
export function AdminSectionImages() {
  const { refresh } = useStore()
  const [s, setS] = useState<Settings | null>(null)
  const [cats, setCats] = useState<Category[]>([])
  const [dirty, setDirty] = useState<Set<SettingsKey>>(new Set())
  const [dirtyCats, setDirtyCats] = useState<Set<string>>(new Set())
  const [products, setProducts] = useState<Product[]>([])
  const [dirtyProducts, setDirtyProducts] = useState<Set<string>>(new Set())
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')
  const [message, setMessage] = useState('')
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    Promise.all([api<{ settings: Settings }>('/api/admin/settings'), api<{ categories: Category[] }>('/api/admin/categories'), api<{ products: Product[] }>('/api/admin/products')])
      .then(([a, b, c]) => {
        setS(a.settings)
        setCats([...b.categories].sort((x, y) => x.sort - y.sort))
        setProducts(c.products)
      })
      .catch((err) => setLoadError(errorMessage(err)))
  }, [])

  const tiles = useMemo(
    () => [
      ...SAREE_EDIT.map((name) => ({ group: 'saree' as SectionGroup, name })),
      ...CEREMONIES.map((name) => ({ group: 'ceremony' as SectionGroup, name })),
      ...WEAVES.map((name) => ({ group: 'weave' as SectionGroup, name })),
    ],
    [],
  )

  if (loadError && !s) return <p className="rounded-control bg-[#f8e7e2] px-4 py-3 text-[13.5px] text-[#8f2f20]">{loadError}</p>
  if (!s) return <div className="flex justify-center py-16"><Spinner /></div>
  const cur = s

  function set<K extends SettingsKey>(key: K, value: Settings[K]) {
    setS((d) => (d ? { ...d, [key]: value } : d))
    setDirty((d) => new Set(d).add(key))
    setState('idle')
  }
  function setPair(a: SettingsKey, b: SettingsKey, m: { laptop: string; phone: string }) {
    setS((d) => (d ? { ...d, [a]: m.laptop, [b]: m.phone } : d))
    setDirty((d) => new Set(d).add(a).add(b))
    setState('idle')
  }
  function setCover(id: string, m: { laptop: string; phone: string }) {
    setCats((list) => list.map((c) => (c.id === id ? { ...c, image: m.laptop, imageMobile: m.phone } : c)))
    setDirtyCats((d) => new Set(d).add(id))
    setState('idle')
  }
  /** The first photo of a product is the one shown on every product card. Saved with Save, like the other covers. */
  function setProductPhoto(id: string, m: { laptop: string; phone: string }) {
    setProducts((list) =>
      list.map((p) => {
        if (p.id !== id) return p
        const images = [...p.images]
        const mobile = images.map((_, i) => p.imagesMobile?.[i] ?? '')
        if (!m.laptop && !m.phone) {
          images.shift()
          mobile.shift()
        } else {
          images[0] = m.laptop || m.phone
          mobile[0] = m.laptop ? m.phone : ''
        }
        return { ...p, images, imagesMobile: mobile }
      }),
    )
    setDirtyProducts((d) => new Set(d).add(id))
    setState('idle')
  }
  function setTile(key: string, m: { laptop: string; phone: string }) {
    const next: Record<string, SectionImage> = { ...(cur.sectionImages ?? {}) }
    if (m.laptop || m.phone) next[key] = { image: m.laptop, imageMobile: m.phone }
    else delete next[key]
    set('sectionImages', next)
  }
  function setList(a: 'gallery' | 'storyPhotos', b: 'galleryMobile' | 'storyPhotosMobile', n: number, i: number, m: { laptop: string; phone: string }) {
    const laptop = slots(cur[a], n)
    const phone = slots(cur[b], n)
    laptop[i] = m.laptop
    phone[i] = m.phone
    setS((d) => (d ? { ...d, [a]: laptop, [b]: phone } : d))
    setDirty((d) => new Set(d).add(a).add(b))
    setState('idle')
  }
  function patchHero(i: number, change: Partial<HeroSlideContent>) {
    set('heroSlides', heroOf(cur).map((h, n) => (n === i ? { ...h, ...change } : h)))
  }

  const hero = heroOf(cur)
  const tileMap = cur.sectionImages ?? {}
  const homeCats = cats.slice(0, 5)
  const lists = homeProductLists(products)
  const filled =
    homeCats.filter((c) => c.image).length +
    tiles.filter((t) => tileMap[sectionKey(t.group, t.name)]?.image).length +
    COVER_SECTIONS.filter((id) => tileMap[sectionKey('section', id)]?.image).length +
    new Set(PRODUCT_SECTIONS.flatMap((id) => lists[id]).filter((p) => (products.find((x) => x.id === p.id) ?? p).images[0]).map((p) => p.id)).size +
    hero.filter((h) => h.poster || h.videoSrc).length +
    [cur.storyImage, cur.bannerImage, cur.popupImage].filter(Boolean).length +
    slots(cur.gallery, 6).filter(Boolean).length +
    slots(cur.storyPhotos, 4).filter(Boolean).length
  const total = homeCats.length + tiles.length + COVER_SECTIONS.length + new Set(PRODUCT_SECTIONS.flatMap((id) => lists[id]).map((p) => p.id)).size + hero.length + 3 + 6 + 4
  const unsaved = dirty.size + dirtyCats.size + dirtyProducts.size > 0

  async function save() {
    setState('saving')
    setMessage('')
    try {
      if (dirty.size) {
        const body: Record<string, unknown> = {}
        for (const k of dirty) body[k] = (cur as unknown as Record<string, unknown>)[k]
        await api('/api/admin/settings', { method: 'PUT', json: body })
      }
      for (const id of dirtyCats) {
        const c = cats.find((x) => x.id === id)
        if (!c) continue
        await api(`/api/admin/categories/${id}`, { method: 'PUT', json: { name: c.name, slug: c.slug, description: c.description, kind: c.kind, sort: c.sort, image: c.image, imageMobile: c.imageMobile ?? '' } })
      }
      for (const id of dirtyProducts) {
        const p = products.find((x) => x.id === id)
        if (!p) continue
        await api(`/api/admin/products/${id}`, {
          method: 'PUT',
          json: {
            name: p.name, slug: p.slug, category: p.category, collections: p.collections, price: p.price, compareAt: p.compareAt ?? null, stock: p.stock,
            badge: p.badge ?? null, fabric: p.fabric, weave: p.weave, readyToShip: p.readyToShip, description: p.description, care: p.care,
            occasions: p.occasions, colors: p.colors, sizes: p.sizes, images: p.images, imagesMobile: p.imagesMobile ?? [],
            featured: p.featured, isNew: p.isNew, bestseller: p.bestseller,
          },
        })
      }
      setDirty(new Set())
      setDirtyCats(new Set())
      setDirtyProducts(new Set())
      await refresh()
      setState('saved')
    } catch (err) {
      setState('error')
      setMessage(errorMessage(err))
    }
  }

  const productPhotos = (id: (typeof PRODUCT_SECTIONS)[number]) => {
    const items = lists[id]
    return (
      <div className="mt-5">
        <p className="text-[13.5px] font-medium">Product photos shown in this section</p>
        <p className="mb-3 mt-0.5 text-[11.5px] text-faint">The first photo of each product. It is the same photo as in Products, so changing it here changes it everywhere.</p>
        {items.length === 0 ? (
          <p className="text-[13px] text-muted">No products show here yet. Add products in Products first.</p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((raw) => {
              const p = products.find((x) => x.id === raw.id) ?? raw
              return (
                <Cell key={p.id} title={p.name}>
                  <MediaPair aspect="aspect-[3/4]" laptop={p.images[0] ?? ''} phone={p.imagesMobile?.[0] ?? ''} onChange={(m) => setProductPhoto(p.id, m)} />
                </Cell>
              )
            })}
          </div>
        )}
      </div>
    )
  }
  const tileGroup = (group: SectionGroup, names: string[]) => (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {names.map((name) => {
        const e = tileMap[sectionKey(group, name)]
        return (
          <Cell key={name} title={name}>
            <MediaPair aspect="aspect-[3/4]" allow={['image']} laptop={e?.image ?? ''} phone={e?.imageMobile ?? ''} onChange={(m) => setTile(sectionKey(group, name), m)} />
          </Cell>
        )
      })}
    </div>
  )

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="font-display text-[30px] leading-none">Section images</h1>
        <p className="mt-1.5 text-[12.5px] text-muted">
          {filled} of {total} homepage covers uploaded. Sections 1–11 have the same numbers and names as Admin → Homepage sections. Upload everything, then press Save all once. Product photos stay in Products.
        </p>
      </div>

      <div className="sticky top-16 z-20 flex items-center gap-2 rounded-card border border-line bg-bg/95 p-2 backdrop-blur">
        <div className="min-w-0 flex-1"><JumpMenu items={HOME_SECTIONS.map((x, n) => ({ id: `sec-${x.id}`, label: `${n + 1}. ${x.label}` }))} /></div>
        <Button type="button" loading={state === 'saving'} disabled={!unsaved} onClick={() => void save()}>
          <Save /> Save{unsaved ? ' *' : ''}
        </Button>
      </div>
      {state === 'saved' && <p className="text-[13px] text-[#3d6b3c]">Saved. Website updated.</p>}
      {state === 'error' && <p role="alert" className="rounded-control bg-[#f8e7e2] px-4 py-3 text-[13px] text-[#8f2f20]">{message}</p>}

      {HOME_SECTIONS.map((sec, i) => (
        <AdminCard
          key={sec.id}
          id={`sec-${sec.id}`}
          title={`${i + 1}. ${sec.label}`}
          description={DESCRIPTIONS[sec.id]}
          action={cur.hiddenSections?.includes(sec.id) ? <span className="rounded-full bg-surface-2 px-2.5 py-1 text-[11px] text-muted">Hidden on website</span> : undefined}
        >
          {sec.id === 'collections' ? (
            <>
<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {homeCats.map((c, i) => (
            <Cell key={c.id} title={`${i + 1}. ${c.name}`}>
              <MediaPair aspect="aspect-[3/4]" laptop={c.image} phone={c.imageMobile ?? ''} onChange={(m) => setCover(c.id, m)} />
            </Cell>
          ))}
        </div>
        {cats.length > 5 && (
          <details className="mt-5">
            <summary className="cursor-pointer text-[13px] text-muted">Other categories (cover shown on their own page): {cats.length - 5}</summary>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {cats.slice(5).map((c) => (
                <Cell key={c.id} title={c.name}>
                  <MediaPair aspect="aspect-[3/4]" laptop={c.image} phone={c.imageMobile ?? ''} onChange={(m) => setCover(c.id, m)} />
                </Cell>
              ))}
            </div>
          </details>
        )}
            </>
          ) : sec.id === 'sarees' ? (
            tileGroup('saree', SAREE_EDIT)
          ) : sec.id === 'ceremonies' ? (
            tileGroup('ceremony', CEREMONIES)
          ) : sec.id === 'weaves' ? (
            tileGroup('weave', WEAVES)
          ) : COVER_SECTIONS.includes(sec.id) ? (
            <>
              <Cell title="Section cover (banner above the products)" hint={`Optional. Wide on laptop (2100 × 900 px), tall on phone (1200 × 1500 px).${sec.id === 'budget' ? '' : ' The product photos are below.'}`}>
                <MediaPair aspect="aspect-[16/9]" allow={['image']} laptop={tileMap[sectionKey('section', sec.id)]?.image ?? ''} phone={tileMap[sectionKey('section', sec.id)]?.imageMobile ?? ''} onChange={(m) => setTile(sectionKey('section', sec.id), m)} />
              </Cell>
              {(PRODUCT_SECTIONS as readonly string[]).includes(sec.id) && productPhotos(sec.id as (typeof PRODUCT_SECTIONS)[number])}
            </>
          ) : (
            <p className="text-[13px] text-muted">{NO_COVER[sec.id]}</p>
          )}
        </AdminCard>
      ))}

      <h2 className="font-display mt-4 text-[24px] leading-none">Other website images</h2>
      <AdminCard noJump title="Hero slides" description="Top of the homepage. Photo or video. Texts and buttons stay in Website content.">
        <div className="flex flex-col gap-4">
          {hero.map((h, i) => (
            <Cell key={i} title={`Slide ${i + 1}${h.title ? ` · ${h.title}` : ''}`}>
              <div className="grid gap-5 sm:grid-cols-2">
                <MediaSlot label="Laptop / desktop" aspect="aspect-[16/9]" value={h.videoSrc || h.poster || ''} onChange={(url) => patchHero(i, isVideo(url) ? { videoSrc: url } : { poster: url, videoSrc: '' })} />
                <MediaSlot label="Phone" aspect="aspect-[9/16]" hint="Optional. Empty = phones show the laptop upload." value={h.mobileVideoSrc || h.mobilePoster || ''} onChange={(url) => patchHero(i, isVideo(url) ? { mobileVideoSrc: url } : { mobilePoster: url, mobileVideoSrc: '' })} />
              </div>
            </Cell>
          ))}
        </div>
      </AdminCard>

      <AdminCard noJump title="Brand story">
        <MediaPair aspect="aspect-[4/5]" laptop={cur.storyImage} phone={cur.storyImageMobile ?? ''} onChange={(m) => setPair('storyImage', 'storyImageMobile', m)} note="Portrait 4:5, e.g. 1200 × 1500 px." />
      </AdminCard>

      <AdminCard noJump title="Signature campaign band" description="Full-width band. A photo or a video. Empty = the built-in HOTS film.">
        <MediaPair aspect="aspect-[16/9]" laptop={cur.bannerImage} phone={cur.bannerImageMobile ?? ''} onChange={(m) => setPair('bannerImage', 'bannerImageMobile', m)} note="Wide on laptop (1920 × 1080), tall on phone (1080 × 1920)." />
      </AdminCard>

      <AdminCard noJump title="Store photos" description="The cream feature band (up to 4 photos).">
        <div className="grid gap-4 sm:grid-cols-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Cell key={i} title={`Photo ${i + 1}`}>
              <MediaPair aspect="aspect-[4/3]" laptop={cur.storyPhotos?.[i] ?? ''} phone={cur.storyPhotosMobile?.[i] ?? ''} onChange={(m) => setList('storyPhotos', 'storyPhotosMobile', 4, i, m)} />
            </Cell>
          ))}
        </div>
      </AdminCard>

      <AdminCard noJump title="Instagram edit" description="6 tiles. Titles and captions stay in Website content.">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Cell key={i} title={`Tile ${i + 1}`}>
              <MediaPair aspect="aspect-square" laptop={cur.gallery?.[i] ?? ''} phone={cur.galleryMobile?.[i] ?? ''} onChange={(m) => setList('gallery', 'galleryMobile', 6, i, m)} />
            </Cell>
          ))}
        </div>
      </AdminCard>

      <AdminCard noJump title="Welcome popup" description="Landscape 16:10, e.g. 1600 × 1000 px.">
        <MediaPair aspect="aspect-[16/10]" laptop={cur.popupImage ?? ''} phone={cur.popupImageMobile ?? ''} onChange={(m) => setPair('popupImage', 'popupImageMobile', m)} />
      </AdminCard>


      <div className="flex justify-end">
        <Button type="button" size="lg" loading={state === 'saving'} disabled={!unsaved} onClick={() => void save()}>
          <Save /> Save all
        </Button>
      </div>
    </div>
  )
}
