import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'

import { faqs } from '../../../data/pages'
import { CEREMONIES, SAREE_EDIT, WEAVES, sectionKey, type HomeSectionId, type Product, type SectionGroup } from '../../../shared/types'
import { useStore } from '../../lib/store'
import { Media, useDeviceSrc } from '../Media'
import { EditorialPlaceholder } from '../Placeholder'
import { cx } from '../../lib/cx'
import { ProductCard } from '../ProductCard'
import { SectionCover } from './SectionCover'
import { Container } from '../ui'

const BANDS = [
  { label: 'Under ₹5,000', min: 0, max: 5000 },
  { label: '₹5,000 to ₹10,000', min: 5000, max: 10000 },
  { label: '₹10,000 to ₹15,000', min: 10000, max: 15000 },
  { label: '₹15,000 and above', min: 15000, max: Infinity },
]
const TONES = ['gold', 'rose', 'ivory', 'sage'] as const
const chip = 'inline-flex min-h-11 items-center border border-line px-5 text-[13px] transition-colors hover:border-fg'

function Section({ title, link, cover, children }: { title: string; link?: string; cover?: string; children: ReactNode }) {
  return (
    <>
    {cover && <SectionCover id={cover} />}
    <section className="pt-20 sm:pt-28" aria-label={title}>
      <Container>
        <div className="flex items-end justify-between gap-4">
          <h2 className="font-display text-[28px] leading-[1.05] sm:text-[39px]">{title}</h2>
          {link && <Link to={link} className="shrink-0 py-2 text-[13px] underline underline-offset-4">View all</Link>}
        </div>
        <div className="mt-8">{children}</div>
      </Container>
    </section>
    </>
  )
}

function Rail({ items }: { items: Product[] }) {
  return (
    <div className="flex snap-x gap-4 overflow-x-auto pb-3">
      {items.slice(0, 10).map((p, i) => (
        <div key={p.slug} className="w-[68%] shrink-0 snap-start sm:w-[38%] lg:w-[23.5%]">
          <ProductCard product={p} index={i} />
        </div>
      ))}
    </div>
  )
}

interface TileData { name: string; to: string; key: string; fallback?: string }

function Tile({ t, index }: { t: TileData; index: number }) {
  const { settings } = useStore()
  const entry = settings.sectionImages?.[t.key]
  const own = useDeviceSrc(entry?.image, entry?.imageMobile)
  const src = own || t.fallback
  return (
    <Link to={t.to} className="image-frame relative block aspect-[3/4] overflow-hidden bg-surface-2">
      {src ? <Media src={src} alt={t.name} className="size-full object-cover" /> : <div className="absolute inset-0"><EditorialPlaceholder tone={TONES[index % TONES.length]} compact /></div>}
      <span className="font-display absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-4 pt-12 text-[26px] text-white">{t.name}</span>
    </Link>
  )
}

function Tiles({ tiles }: { tiles: TileData[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tiles.map((t, i) => <Tile key={t.key} t={t} index={i} />)}
    </div>
  )
}

function BudgetEdit() {
  const { products, categories } = useStore()
  const [tab, setTab] = useState('')
  const tabs = categories.filter((c) => c.kind === 'category' && products.some((p) => p.category === c.slug))
  const wedding = products.filter((p) => p.occasions.includes('Wedding'))
  if (!wedding.length) return null
  const pool = wedding.filter((p) => !tab || p.category === tab)
  const bands = BANDS.map((b) => ({ ...b, items: pool.filter((p) => p.price >= b.min && p.price < b.max) })).filter((b) => b.items.length)
  return (
    <Section title="Wedding guest edit, by budget" cover="budget">
      <div className="flex flex-wrap gap-2">
        {[{ slug: '', name: 'All' }, ...tabs].map((c) => (
          <button key={c.slug} type="button" aria-pressed={tab === c.slug} onClick={() => setTab(c.slug)} className={cx(chip, tab === c.slug && 'border-fg bg-fg text-ivory')}>
            {c.name}
          </button>
        ))}
      </div>
      <ul className="mt-6 grid gap-3 sm:grid-cols-2">
        {bands.map((b) => (
          <li key={b.label}>
            <Link
              to={`/shop?occasion=Wedding&price=${b.min}-${b.max === Infinity ? '' : b.max}${tab ? `&category=${tab}` : ''}`}
              className="flex items-center justify-between border border-line p-5 hover:border-fg"
            >
              <span className="font-display text-[24px]">{b.label}</span>
              <span className="text-[13px] text-muted">{b.items.length} {b.items.length === 1 ? 'piece' : 'pieces'}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  )
}

/** The Phase 5 sections, in order. Each hides itself when it has no products or is switched off in Admin. */
export function HomeSections() {
  const { products, settings } = useStore()
  const on = (id: HomeSectionId) => !settings.hiddenSections?.includes(id)

  const festive = products.filter((p) => p.collections.includes('festive-wear') || p.occasions.includes('Festive'))
  const ready = products.filter((p) => p.readyToShip && p.stock > 0)
  // A tile shows when its cover was uploaded in Admin → Section images, or when products exist for it.
  const hasCover = (g: SectionGroup, n: string) => Boolean(settings.sectionImages?.[sectionKey(g, n)]?.image)
  const sarees: TileData[] = SAREE_EDIT.flatMap((w) => {
    const match = products.filter((p) => p.weave === w)
    return match.length || hasCover('saree', w) ? [{ name: w, to: `/shop?weave=${w}`, key: sectionKey('saree', w), fallback: match.map((p) => p.images[0]).find(Boolean) }] : []
  })
  const ceremonies: TileData[] = CEREMONIES.flatMap((o) => {
    const match = products.filter((p) => p.occasions.includes(o))
    return match.length || hasCover('ceremony', o) ? [{ name: o, to: `/shop?occasion=${encodeURIComponent(o)}`, key: sectionKey('ceremony', o), fallback: match.map((p) => p.images[0]).find(Boolean) }] : []
  })
  const weaveTiles: TileData[] = WEAVES.filter((w) => hasCover('weave', w)).map((w) => ({ name: w, to: `/shop?weave=${encodeURIComponent(w)}`, key: sectionKey('weave', w) }))
  const weaves = WEAVES.filter((w) => !hasCover('weave', w) && products.some((p) => p.weave === w))

  return (
    <>
      {on('festive') && festive.length > 0 && (
        <Section title="The festive edit" link="/shop?occasion=Festive" cover="festive"><Rail items={festive} /></Section>
      )}
      {on('budget') && <BudgetEdit />}
      {on('sarees') && sarees.length > 0 && <Section title="The saree edit"><Tiles tiles={sarees} /></Section>}
      {on('ceremonies') && ceremonies.length > 0 && <Section title="For every ceremony"><Tiles tiles={ceremonies} /></Section>}
      {on('ready') && ready.length > 0 && (
        <Section title="Ready to ship" link="/shop?ready=1" cover="ready"><Rail items={ready} /></Section>
      )}
      {on('weaves') && (weaves.length > 0 || weaveTiles.length > 0) && (
        <Section title="Shop by weave">
          {weaveTiles.length > 0 && <Tiles tiles={weaveTiles} />}
          <div className={cx('flex flex-wrap gap-2', weaveTiles.length > 0 && 'mt-6')}>
            {weaves.map((w) => <Link key={w} to={`/shop?weave=${encodeURIComponent(w)}`} className={chip}>{w}</Link>)}
          </div>
        </Section>
      )}
    </>
  )
}

export function HomeFaq() {
  const { settings } = useStore()
  if (settings.hiddenSections?.includes('faq')) return null
  return (
    <Section title="Questions, answered" link="/faq">
      {faqs.slice(0, 5).map((f) => (
        <details key={f.q} className="border-b border-line">
          <summary className="cursor-pointer py-4 text-[15px]">{f.q}</summary>
          <p className="max-w-2xl pb-5 text-[14px] leading-relaxed text-muted">{f.a}</p>
        </details>
      ))}
      <p className="mt-8 max-w-2xl text-[13.5px] leading-relaxed text-muted">
        HOTS, House of the Sarees, brings together sarees and lehengas for weddings, festivals and everyday occasions. Browse by weave, ceremony or budget, or pick a ready-to-ship piece.
      </p>
    </Section>
  )
}
