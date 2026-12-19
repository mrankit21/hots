import { AnimatePresence, motion } from 'motion/react'
import { Columns2, Search, SlidersHorizontal, Square, X } from 'lucide-react'
import { useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useParams, useSearchParams } from 'react-router'

import { useSeo } from '../lib/seo'
import { useStore } from '../lib/store'
import { cx } from '../lib/cx'
import { Media, useIsPhone } from '../components/Media'
import { ProductCard } from '../components/ProductCard'
import { Button, Container, EmptyState, inputClass } from '../components/ui'

const priceOptions = [
  { key: '', label: 'Any price' },
  { key: '0-3000', label: 'Under ₹3,000' },
  { key: '3000-7000', label: '₹3,000 – ₹7,000' },
  { key: '7000-12000', label: '₹7,000 – ₹12,000' },
  { key: '12000-', label: 'Above ₹12,000' },
]

const sortOptions = [
  { key: 'featured', label: 'Featured' },
  { key: 'new', label: 'Newest first' },
  { key: 'popular', label: 'Most popular' },
  { key: 'price-asc', label: 'Price: low to high' },
  { key: 'price-desc', label: 'Price: high to low' },
]

export function Shop() {
  const { products, categories } = useStore()
  const phone = useIsPhone()
  const [params, setParams] = useSearchParams()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [search, setSearch] = useState(params.get('q') ?? '')

  // Set on /collections/:slug, where the collection is fixed and gets an editorial header.
  const { slug } = useParams()
  const [wide, setWide] = useState(false)
  const [expanded, setExpanded] = useState(false)

  const q = params.get('q') ?? ''
  const category = slug ?? params.get('category') ?? ''
  const weaves = (params.get('weave') ?? '').split(',').filter(Boolean)
  const ready = params.get('ready') === '1'
  const price = params.get('price') ?? ''
  const sort = params.get('sort') ?? 'featured'
  const inStock = params.get('stock') === 'in'
  const list = (key: string) => (params.get(key) ?? '').split(',').filter(Boolean)
  const fabrics = list('fabric')
  const colors = list('color')
  const occasions = list('occasion')

  const activeCategory = categories.find((c) => c.slug === category)
  useSeo(activeCategory ? `${activeCategory.name} — Shop` : q ? `Search: ${q}` : 'Shop All', activeCategory?.description ?? 'Explore handwoven sarees and lehengas from HOTS — House of the Sarees.')

  function update(next: Record<string, string>) {
    const merged = new URLSearchParams(params)
    for (const [k, v] of Object.entries(next)) {
      if (v) merged.set(k, v)
      else merged.delete(k)
    }
    setParams(merged, { replace: true })
  }

  function toggleList(key: string, value: string) {
    const current = list(key)
    const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value]
    update({ [key]: next.join(',') })
  }

  function submitSearch(e: FormEvent) {
    e.preventDefault()
    update({ q: search.trim() })
  }

  function clearAll() {
    setSearch('')
    setParams(new URLSearchParams(), { replace: true })
  }

  const fabricOptions = useMemo(() => {
    const map = new Map<string, number>()
    for (const p of products) if (p.fabric) map.set(p.fabric, (map.get(p.fabric) ?? 0) + 1)
    return [...map.entries()].sort((a, b) => b[1] - a[1])
  }, [products])

  const weaveOptions = [...new Set(products.map((p) => p.weave).filter(Boolean))].sort()

  const colorOptions = useMemo(() => {
    const map = new Map<string, { hex: string; count: number }>()
    for (const p of products) for (const c of p.colors) map.set(c.name, { hex: c.hex, count: (map.get(c.name)?.count ?? 0) + 1 })
    return [...map.entries()].sort((a, b) => b[1].count - a[1].count)
  }, [products])

  const occasionOptions = useMemo(() => {
    const map = new Map<string, number>()
    for (const p of products) for (const o of p.occasions) map.set(o, (map.get(o) ?? 0) + 1)
    return [...map.entries()].sort((a, b) => b[1] - a[1])
  }, [products])

  const filtered = useMemo(() => {
    let items = [...products]
    const needle = q.trim().toLowerCase()
    if (needle) {
      items = items.filter((p) =>
        [p.name, p.description, p.fabric, p.category, ...p.collections, ...p.colors.map((c) => c.name), ...p.occasions].join(' ').toLowerCase().includes(needle),
      )
    }
    if (category) items = items.filter((p) => p.category === category || p.collections.includes(category))
    if (price) {
      const [min, max] = price.split('-').map((v) => (v === '' ? undefined : Number(v)))
      items = items.filter((p) => (min === undefined || p.price >= min) && (max === undefined || p.price < max))
    }
    if (fabrics.length) items = items.filter((p) => fabrics.includes(p.fabric))
    if (colors.length) items = items.filter((p) => p.colors.some((c) => colors.includes(c.name)))
    if (occasions.length) items = items.filter((p) => p.occasions.some((o) => occasions.includes(o)))
    if (inStock) items = items.filter((p) => p.stock > 0)
    if (weaves.length) items = items.filter((p) => weaves.includes(p.weave))
    if (ready) items = items.filter((p) => p.readyToShip && p.stock > 0)
    if (sort === 'price-asc') items.sort((a, b) => a.price - b.price)
    else if (sort === 'price-desc') items.sort((a, b) => b.price - a.price)
    else if (sort === 'new') items.sort((a, b) => b.createdAt - a.createdAt)
    else if (sort === 'popular') items.sort((a, b) => Number(b.bestseller) - Number(a.bestseller) || (b.rating ?? 0) - (a.rating ?? 0) || (b.reviewCount ?? 0) - (a.reviewCount ?? 0))
    else items.sort((a, b) => Number(b.featured) - Number(a.featured) || Number(b.bestseller) - Number(a.bestseller))
    return items
  }, [products, q, category, price, fabrics, colors, occasions, inStock, sort, params])

  const title = activeCategory?.name ?? (q ? `Results for “${q}”` : 'All Collections')
  const activeCount = (category && !slug ? 1 : 0) + weaves.length + (ready ? 1 : 0) + (price ? 1 : 0) + fabrics.length + colors.length + occasions.length + (inStock ? 1 : 0) + (q ? 1 : 0)

  const chips: { label: string; clear: () => void }[] = [
    ...(q ? [{ label: `“${q}”`, clear: () => { setSearch(''); update({ q: '' }) } }] : []),
    ...(activeCategory && !slug ? [{ label: activeCategory.name, clear: () => update({ category: '' }) }] : []),
    ...(price ? [{ label: priceOptions.find((p) => p.key === price)?.label ?? 'Price', clear: () => update({ price: '' }) }] : []),
    ...fabrics.map((f) => ({ label: f, clear: () => toggleList('fabric', f) })),
    ...colors.map((c) => ({ label: c, clear: () => toggleList('color', c) })),
    ...occasions.map((o) => ({ label: o, clear: () => toggleList('occasion', o) })),
    ...weaves.map((w) => ({ label: w, clear: () => toggleList('weave', w) })),
    ...(ready ? [{ label: 'Ready to ship', clear: () => update({ ready: '' }) }] : []),
    ...(inStock ? [{ label: 'In stock only', clear: () => update({ stock: '' }) }] : []),
  ]

  const filters = (
    <div className="flex flex-col gap-8">
      {!slug && <FilterGroup label="Category & Collections">
        <FilterOption active={!category} onClick={() => update({ category: '' })} count={products.length}>
          Everything
        </FilterOption>
        {categories.map((c) => {
          const count = products.filter((p) => p.category === c.slug || p.collections.includes(c.slug)).length
          return (
            <FilterOption key={c.id} active={category === c.slug} onClick={() => update({ category: category === c.slug ? '' : c.slug })} count={count}>
              {c.name}
            </FilterOption>
          )
        })}
      </FilterGroup>}
      {weaveOptions.length > 0 && (
        <FilterGroup label="Weave & style">
          {weaveOptions.map((w) => (
            <FilterOption key={w} active={weaves.includes(w)} onClick={() => toggleList('weave', w)}>
              {w}
            </FilterOption>
          ))}
        </FilterGroup>
      )}
      <FilterGroup label="Price">
        {priceOptions.map((p) => (
          <FilterOption key={p.key} active={price === p.key} onClick={() => update({ price: price === p.key ? '' : p.key })}>
            {p.label}
          </FilterOption>
        ))}
      </FilterGroup>
      {fabricOptions.length > 0 && (
        <FilterGroup label="Fabric">
          {fabricOptions.map(([name, count]) => (
            <FilterOption key={name} active={fabrics.includes(name)} onClick={() => toggleList('fabric', name)} count={count}>
              {name}
            </FilterOption>
          ))}
        </FilterGroup>
      )}
      {colorOptions.length > 0 && (
        <FilterGroup label="Colour">
          <div className="mt-1 flex flex-wrap gap-2">
            {colorOptions.map(([name, meta]) => (
              <button
                key={name}
                type="button"
                onClick={() => toggleList('color', name)}
                aria-pressed={colors.includes(name)}
                title={`${name} (${meta.count})`}
                className={cx('flex h-9 items-center gap-2 rounded-full border pl-1.5 pr-3 text-[12px] transition-colors', colors.includes(name) ? 'border-fg bg-surface-2 text-fg' : 'border-line-strong text-muted hover:border-fg hover:text-fg')}
              >
                <span className="size-5 rounded-full border border-black/10" style={{ background: meta.hex }} />
                {name}
              </button>
            ))}
          </div>
        </FilterGroup>
      )}
      {occasionOptions.length > 0 && (
        <FilterGroup label="Occasion">
          {occasionOptions.map(([name, count]) => (
            <FilterOption key={name} active={occasions.includes(name)} onClick={() => toggleList('occasion', name)} count={count}>
              {name}
            </FilterOption>
          ))}
        </FilterGroup>
      )}
      <FilterGroup label="Availability">
        <FilterOption active={inStock} onClick={() => update({ stock: inStock ? '' : 'in' })}>
          In stock only
        </FilterOption>
        <FilterOption active={ready} onClick={() => update({ ready: ready ? '' : '1' })}>
          Ready to ship
        </FilterOption>
      </FilterGroup>
    </div>
  )

  if (slug && !activeCategory) return <Navigate to="/shop" replace />

  const inCollection = slug ? products.filter((p) => p.category === slug || p.collections.includes(slug)) : []
  const heroPiece = inCollection.find((p) => p.featured && p.images.length) ?? inCollection.find((p) => p.images.length)
  const heroImage = slug ? (phone && activeCategory?.imageMobile) || activeCategory?.image || (phone && heroPiece?.imagesMobile?.[0]) || heroPiece?.images[0] : undefined
  const description = slug ? activeCategory?.description : ''

  return (
    <Container className="pt-8 sm:pt-12">
      {heroImage && (
        <figure className="relative mb-6 overflow-hidden bg-surface-2">
          <Media src={heroImage} alt={activeCategory?.name ?? ''} eager className="aspect-[4/5] w-full object-cover sm:aspect-[21/9]" />
          {/* Caption only when the photo really is that piece. */}
          {!activeCategory?.image && heroPiece && (
            <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 p-5 text-ivory">
              <Link to={`/product/${heroPiece.slug}`}>
                <span className="block font-serif text-[18px] italic">The statement piece</span>
                <span className="eyebrow">{heroPiece.name}</span>
              </Link>
            </figcaption>
          )}
        </figure>
      )}
      <div className="border-b border-line pb-8">
        {slug ? (
          <nav aria-label="Breadcrumb" className="eyebrow text-muted">
            <Link to="/" className="hover:text-fg">Home</Link> / {activeCategory?.name}
          </nav>
        ) : (
          <p className="eyebrow text-accent">The Collection</p>
        )}
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-[36px] leading-none sm:text-[48px]">{title}</h1>
            <p className="mt-2 text-[13px] text-muted">
              {filtered.length} {filtered.length === 1 ? 'piece' : 'pieces'}
            </p>
          </div>
          {!slug && <form onSubmit={submitSearch} className="flex w-full items-center gap-2 sm:w-auto">
            <div className="relative min-w-0 flex-1 sm:w-64">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" strokeWidth={1.6} />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search the collection" aria-label="Search products" className={cx(inputClass, 'h-11 pl-10')} />
            </div>
            <Button type="submit" size="sm" variant="secondary" className="h-11">
              Search
            </Button>
          </form>}
        </div>
        {description && (
          <div className="mt-4 max-w-2xl">
            <p className={cx('font-serif text-[18px] italic leading-relaxed text-muted', !expanded && 'line-clamp-3')}>{description}</p>
            {description.length > 140 && (
              <button type="button" onClick={() => setExpanded((v) => !v)} aria-expanded={expanded} className="mt-2 text-[11px] uppercase tracking-[0.25em] underline underline-offset-4">
                {expanded ? 'Read less' : 'Read more'}
              </button>
            )}
          </div>
        )}
        {chips.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {chips.map((chip, i) => (
              <button key={`${chip.label}-${i}`} type="button" onClick={chip.clear} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-surface-2 px-3 text-[12px] text-fg transition-colors hover:bg-line">
                {chip.label}
                <X className="size-3.5 text-muted" />
              </button>
            ))}
            <button type="button" onClick={clearAll} className="ml-1 text-[12px] text-muted underline underline-offset-4 hover:text-fg">
              Clear all
            </button>
          </div>
        )}
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-[240px_1fr] lg:gap-14">
        <aside className="hidden lg:block">
          <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pb-8 pr-2 scrollbar-none">{filters}</div>
        </aside>

        <div className="min-w-0">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <Button variant="secondary" size="sm" className="lg:hidden" onClick={() => setMobileOpen(true)}>
              <SlidersHorizontal />
              Filters{activeCount > 0 ? ` (${activeCount})` : ''}
            </Button>
            <div className="ml-auto flex" role="group" aria-label="Grid size">
              {([[true, Square, 'Large view'], [false, Columns2, 'Compact view']] as const).map(([value, Icon, label]) => (
                <button key={label} type="button" aria-label={label} aria-pressed={wide === value} onClick={() => setWide(value)} className={cx('grid size-9 place-items-center rounded-control', wide === value ? 'bg-surface-2 text-fg' : 'text-muted')}>
                  <Icon className="size-4" />
                </button>
              ))}
            </div>
            <label className="relative">
              <span className="sr-only">Sort by</span>
              <select value={sort} onChange={(e) => update({ sort: e.target.value === 'featured' ? '' : e.target.value })} className="h-10 max-w-[170px] appearance-none rounded-control border border-line-strong bg-transparent pl-3 pr-8 text-[13px] focus:border-fg focus:outline-none">
                {sortOptions.map((s) => (
                  <option key={s.key} value={s.key}>
                    Sort: {s.label}
                  </option>
                ))}
              </select>
              <svg className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m6 9 6 6 6-6" />
              </svg>
            </label>
          </div>

          {filtered.length === 0 ? (
            <EmptyState
              title="No pieces match these filters"
              text="Try removing a filter or searching for a different weave, colour or occasion."
              action={
                <Button variant="secondary" onClick={clearAll}>
                  Clear all filters
                </Button>
              }
            />
          ) : (
            <motion.div layout className={cx('grid gap-x-4 gap-y-10 xl:gap-x-6', wide ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-2 xl:grid-cols-3')}>
              <AnimatePresence mode="popLayout">
                {filtered.map((p, i) => (
                  <motion.div key={p.slug} className="min-w-0" layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
                    <ProductCard product={p} index={i} priority={i < 3} />
                  </motion.div>
                ))}
              </AnimatePresence>
            </motion.div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-[2px] lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobileOpen(false)}>
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
              className="absolute inset-x-2 bottom-2 flex max-h-[85vh] flex-col rounded-dialog bg-bg p-6 shadow-drawer"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <p className="font-display text-[28px]">Filters</p>
                <button type="button" aria-label="Close filters" onClick={() => setMobileOpen(false)} className="grid size-10 place-items-center rounded-control hover:bg-surface-2">
                  <X className="size-5" />
                </button>
              </div>
              <div className="mt-5 min-h-0 flex-1 overflow-y-auto pr-1">{filters}</div>
              <Button className="mt-5 w-full" onClick={() => setMobileOpen(false)}>
                Show {filtered.length} {filtered.length === 1 ? 'piece' : 'pieces'}
              </Button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </Container>
  )
}

function FilterGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="eyebrow text-muted">{label}</p>
      <div className="mt-3 flex flex-col gap-0.5">{children}</div>
    </div>
  )
}

function FilterOption({ active, onClick, children, count }: { active: boolean; onClick: () => void; children: ReactNode; count?: number }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cx('flex h-9 w-full items-center gap-2 rounded-control px-2.5 text-left text-[13.5px] transition-colors', active ? 'bg-surface-2 text-fg' : 'text-muted hover:text-fg')}
    >
      <span className={cx('grid size-4 shrink-0 place-items-center rounded-[4px] border', active ? 'border-ink bg-ink text-ivory' : 'border-line-strong')}>{active && <span className="block size-1.5 rounded-full bg-ivory" />}</span>
      <span className="min-w-0 flex-1 truncate">{children}</span>
      {count !== undefined && <span className="text-[11.5px] tabular-nums text-faint">{count}</span>}
    </button>
  )
}
