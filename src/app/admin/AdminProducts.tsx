import { Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'

import { OCCASIONS } from '../../data/seed'
import { WEAVES, type Category, type Product, type ProductColor } from '../../shared/types'
import { api } from '../lib/api'
import { cx } from '../lib/cx'
import { errorMessage, money, slugify } from '../lib/format'
import { useStore } from '../lib/store'
import { ProductImage } from '../components/Placeholder'
import { Button, Field, Modal, Spinner } from '../components/ui'
import { JumpMenu } from './parts'
import { MediaPair } from './MediaPicker'
import { AdminCard, adminInput, adminTextarea } from './parts'

const BADGES = ['', 'New', 'Bestseller', 'Limited', 'Low stock', 'Festive Edit']

export function AdminProducts() {
  const { categories, refresh } = useStore()
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [editing, setEditing] = useState<Product | 'new' | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await api<{ products: Product[] }>('/api/admin/products')
      setProducts(res.products)
      setError('')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function remove(p: Product) {
    if (!window.confirm(`Delete “${p.name}”? This cannot be undone.`)) return
    try {
      await api(`/api/admin/products/${p.id}`, { method: 'DELETE' })
      await load()
      await refresh()
    } catch (err) {
      window.alert(errorMessage(err))
    }
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return products
    return products.filter((p) => `${p.name} ${p.slug} ${p.fabric} ${p.category}`.toLowerCase().includes(q))
  }, [products, query])

  const categoryName = (slug: string) => categories.find((c) => c.slug === slug)?.name ?? slug

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[34px] leading-none">Products</h1>
          <p className="mt-1.5 text-[13px] text-muted">Add, edit, price and stock your sarees and lehengas. Every change appears on the storefront immediately.</p>
        </div>
        <Button onClick={() => setEditing('new')}>
          <Plus /> Add product
        </Button>
      </div>

      <AdminCard>
        <div className="relative max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" strokeWidth={1.6} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name, fabric or slug" aria-label="Search products" className={cx(adminInput, 'pl-9')} />
        </div>

        {error && <p className="mt-4 rounded-control bg-[#f8e7e2] px-4 py-3 text-[13px] text-[#8f2f20]">{error}</p>}
        {loading ? (
          <div className="flex justify-center py-12">
            <Spinner />
          </div>
        ) : filtered.length === 0 ? (
          <p className="py-10 text-center text-[13.5px] text-muted">No products found. Add your first piece to get started.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-line text-[11px] uppercase tracking-[0.12em] text-muted">
                  <th className="py-2.5 pr-4 font-medium">Product</th>
                  <th className="py-2.5 pr-4 font-medium">Category</th>
                  <th className="py-2.5 pr-4 font-medium">Price</th>
                  <th className="py-2.5 pr-4 font-medium">Stock</th>
                  <th className="py-2.5 pr-4 font-medium">Tags</th>
                  <th className="py-2.5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p.id} className="border-b border-line last:border-0">
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-3">
                        <span className="image-frame block size-12 shrink-0 overflow-hidden rounded-[8px]">
                          <ProductImage product={p} />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{p.name}</span>
                          <span className="block truncate text-[11.5px] text-faint">/product/{p.slug}</span>
                        </span>
                      </div>
                    </td>
                    <td className="py-3 pr-4 text-muted">{categoryName(p.category)}</td>
                    <td className="py-3 pr-4 tabular-nums">
                      {money(p.price)}
                      {p.compareAt ? <span className="ml-1.5 text-faint line-through">{money(p.compareAt)}</span> : null}
                    </td>
                    <td className="py-3 pr-4">
                      <span className={cx('tabular-nums', p.stock === 0 ? 'text-[#a03325]' : p.stock <= 5 ? 'text-accent' : '')}>{p.stock === 0 ? 'Out of stock' : p.stock}</span>
                    </td>
                    <td className="py-3 pr-4">
                      <div className="flex flex-wrap gap-1">
                        {p.featured && <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[10.5px] text-accent">Featured</span>}
                        {p.isNew && <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10.5px] text-muted">New</span>}
                        {p.bestseller && <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10.5px] text-muted">Bestseller</span>}
                        {p.badge && <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10.5px] text-muted">{p.badge}</span>}
                      </div>
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button variant="secondary" size="sm" onClick={() => setEditing(p)}>
                          <Pencil /> Edit
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => void remove(p)} aria-label={`Delete ${p.name}`}>
                          <Trash2 />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>

      {editing && (
        <ProductForm
          product={editing === 'new' ? null : editing}
          categories={categories}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            await load()
            await refresh()
          }}
        />
      )}
    </div>
  )
}

interface ProductDraft {
  name: string
  slug: string
  category: string
  collections: string[]
  price: string
  compareAt: string
  stock: string
  badge: string
  fabric: string
  weave: string
  readyToShip: boolean
  description: string
  care: string
  occasions: string[]
  colors: ProductColor[]
  sizes: string
  media: { laptop: string; phone: string }[]
  featured: boolean
  isNew: boolean
  bestseller: boolean
}

function ProductForm({ product, categories, onClose, onSaved }: { product: Product | null; categories: Category[]; onClose: () => void; onSaved: () => Promise<void> }) {
  const primary = categories.filter((c) => c.kind === 'category')
  const collections = categories.filter((c) => c.kind === 'collection')
  const [draft, setDraft] = useState<ProductDraft>(() => ({
    name: product?.name ?? '',
    slug: product?.slug ?? '',
    category: product?.category ?? primary[0]?.slug ?? 'sarees',
    collections: product?.collections ?? [],
    price: product ? String(product.price) : '',
    compareAt: product?.compareAt ? String(product.compareAt) : '',
    stock: product ? String(product.stock) : '10',
    badge: product?.badge ?? '',
    fabric: product?.fabric ?? '',
    weave: product?.weave ?? '',
    readyToShip: product?.readyToShip ?? false,
    description: product?.description ?? '',
    care: product?.care ?? '',
    occasions: product?.occasions ?? [],
    colors: product?.colors.length ? product.colors : [{ name: '', hex: '#a67c3d' }],
    sizes: product?.sizes.join(', ') ?? '',
    media: (product?.images ?? []).map((laptop, i) => ({ laptop, phone: product?.imagesMobile?.[i] ?? '' })),
    featured: product?.featured ?? false,
    isNew: product?.isNew ?? true,
    bestseller: product?.bestseller ?? false,
  }))
  const [slugTouched, setSlugTouched] = useState(Boolean(product))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  function set<K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) {
    setDraft((d) => ({ ...d, [key]: value }))
  }

  function toggleIn(key: 'collections' | 'occasions', value: string) {
    setDraft((d) => ({ ...d, [key]: d[key].includes(value) ? d[key].filter((v) => v !== value) : [...d[key], value] }))
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError('')
    const payload = {
      name: draft.name,
      slug: draft.slug,
      category: draft.category,
      collections: draft.collections,
      price: Number(draft.price),
      compareAt: draft.compareAt.trim() ? Number(draft.compareAt) : null,
      stock: Number(draft.stock || 0),
      badge: draft.badge || null,
      fabric: draft.fabric,
      weave: draft.weave,
      readyToShip: draft.readyToShip,
      description: draft.description,
      care: draft.care,
      occasions: draft.occasions,
      colors: draft.colors.filter((c) => c.name.trim()).map((c) => ({ name: c.name.trim(), hex: c.hex })),
      sizes: draft.sizes.split(',').map((s) => s.trim()).filter(Boolean),
      images: draft.media.filter((m) => m.laptop || m.phone).map((m) => m.laptop || m.phone),
      imagesMobile: draft.media.filter((m) => m.laptop || m.phone).map((m) => (m.laptop ? m.phone : '')),
      featured: draft.featured,
      isNew: draft.isNew,
      bestseller: draft.bestseller,
    }
    if (!payload.slug) payload.slug = slugify(draft.name)
    setBusy(true)
    try {
      if (product) await api(`/api/admin/products/${product.id}`, { method: 'PUT', json: payload })
      else await api('/api/admin/products', { method: 'POST', json: payload })
      await onSaved()
      onClose()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const occasionOptions = [...new Set([...OCCASIONS, ...draft.occasions])]

  return (
    <Modal
      open
      onClose={onClose}
      title={product ? 'Edit product' : 'Add product'}
      wide
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="product-form" loading={busy}>
            {product ? 'Save changes' : 'Create product'}
          </Button>
        </>
      }
    >
      <form id="product-form" onSubmit={submit} className="grid gap-4 p-6 sm:grid-cols-2">
        <div className="sticky top-0 z-10 -mx-2 -mt-2 bg-surface px-2 pb-2 pt-2 sm:col-span-2"><JumpMenu /></div>
        <div data-jump data-label="1. Basics" className="-mb-4 h-0 scroll-mt-20 sm:col-span-2" />
        <Field label="Product name" className="sm:col-span-2">
          <input
            required
            value={draft.name}
            onChange={(e) => {
              const name = e.target.value
              setDraft((d) => ({ ...d, name, slug: slugTouched ? d.slug : slugify(name) }))
            }}
            placeholder="Meera Kanjivaram Silk Saree"
            className={adminInput}
          />
        </Field>
        <Field label="Slug (product URL)" hint={`/product/${draft.slug || 'your-product'}`} className="sm:col-span-2">
          <input
            required
            value={draft.slug}
            onChange={(e) => {
              setSlugTouched(true)
              set('slug', slugify(e.target.value))
            }}
            className={adminInput}
          />
        </Field>

        <Field label="Category">
          <select value={draft.category} onChange={(e) => set('category', e.target.value)} className={adminInput}>
            {primary.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Badge (optional)">
          <select value={draft.badge} onChange={(e) => set('badge', e.target.value)} className={adminInput}>
            {BADGES.map((b) => (
              <option key={b || 'none'} value={b}>
                {b || 'No badge'}
              </option>
            ))}
          </select>
        </Field>

        {collections.length > 0 && (
          <div data-jump data-label="2. Collections" className="scroll-mt-20 sm:col-span-2">
            <p className="mb-1.5 text-[12px] font-medium tracking-wide text-muted">Collections</p>
            <div className="flex flex-wrap gap-2">
              {collections.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => toggleIn('collections', c.slug)}
                  aria-pressed={draft.collections.includes(c.slug)}
                  className={cx('h-9 rounded-full border px-4 text-[12.5px] transition-colors', draft.collections.includes(c.slug) ? 'border-ink bg-ink text-ivory' : 'border-line-strong text-muted hover:border-fg hover:text-fg')}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <div data-jump data-label="3. Price & stock" className="-mb-4 h-0 scroll-mt-20 sm:col-span-2" />
        <Field label="Selling price (₹)">
          <input required type="number" min={1} value={draft.price} onChange={(e) => set('price', e.target.value)} placeholder="12800" className={adminInput} />
        </Field>
        <Field label="Compare-at price (₹, optional)" hint="Shown struck through. Must be higher than the selling price.">
          <input type="number" min={1} value={draft.compareAt} onChange={(e) => set('compareAt', e.target.value)} placeholder="15900" className={adminInput} />
        </Field>

        <Field label="Stock quantity">
          <input required type="number" min={0} value={draft.stock} onChange={(e) => set('stock', e.target.value)} className={adminInput} />
        </Field>
        <Field label="Sizes" hint="Comma separated, e.g. XS, S, M, L, XL. Leave empty for free-size sarees.">
          <input value={draft.sizes} onChange={(e) => set('sizes', e.target.value)} placeholder="XS, S, M, L, XL" className={adminInput} />
        </Field>

        <div data-jump data-label="4. Weave, fabric, occasions" className="-mb-4 h-0 scroll-mt-20 sm:col-span-2" />
        <Field label="Weave / style" hint="Pick from the list or type your own." className="sm:col-span-2">
          <input list="weave-options" value={draft.weave} onChange={(e) => set('weave', e.target.value)} placeholder="Banarasi" className={adminInput} />
          <datalist id="weave-options">
            {WEAVES.map((w) => (
              <option key={w} value={w} />
            ))}
          </datalist>
        </Field>

        <Field label="Fabric" className="sm:col-span-2">
          <input value={draft.fabric} onChange={(e) => set('fabric', e.target.value)} placeholder="Pure Kanjivaram silk, zari woven" className={adminInput} />
        </Field>

        <div className="sm:col-span-2">
          <p className="mb-1.5 text-[12px] font-medium tracking-wide text-muted">Occasions</p>
          <div className="flex flex-wrap gap-2">
            {occasionOptions.map((o) => (
              <button
                key={o}
                type="button"
                onClick={() => toggleIn('occasions', o)}
                aria-pressed={draft.occasions.includes(o)}
                className={cx('h-9 rounded-full border px-4 text-[12.5px] transition-colors', draft.occasions.includes(o) ? 'border-ink bg-ink text-ivory' : 'border-line-strong text-muted hover:border-fg hover:text-fg')}
              >
                {o}
              </button>
            ))}
          </div>
        </div>

        <div data-jump data-label="5. Description & care" className="-mb-4 h-0 scroll-mt-20 sm:col-span-2" />
        <Field label="Description" className="sm:col-span-2">
          <textarea required rows={4} value={draft.description} onChange={(e) => set('description', e.target.value)} placeholder="Describe the weave, colour, border and pallu…" className={adminTextarea} />
        </Field>
        <Field label="Fabric care instructions" className="sm:col-span-2">
          <textarea rows={2} value={draft.care} onChange={(e) => set('care', e.target.value)} placeholder="Dry clean only. Store wrapped in a soft cotton cloth." className={adminTextarea} />
        </Field>

        {/* Colours */}
        <div data-jump data-label="6. Colours" className="scroll-mt-20 sm:col-span-2">
          <p className="mb-1.5 text-[12px] font-medium tracking-wide text-muted">Colours available</p>
          <div className="flex flex-col gap-2">
            {draft.colors.map((c, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  value={c.name}
                  onChange={(e) => set('colors', draft.colors.map((col, idx) => (idx === i ? { ...col, name: e.target.value } : col)))}
                  placeholder="Colour name, e.g. Peacock Blue"
                  className={adminInput}
                />
                <input
                  type="color"
                  aria-label="Colour swatch"
                  value={/^#[0-9a-fA-F]{6}$/.test(c.hex) ? c.hex : '#a67c3d'}
                  onChange={(e) => set('colors', draft.colors.map((col, idx) => (idx === i ? { ...col, hex: e.target.value } : col)))}
                  className="h-10 w-12 shrink-0 cursor-pointer rounded-control border border-line-strong bg-bg p-1"
                />
                <button
                  type="button"
                  aria-label="Remove colour"
                  onClick={() => set('colors', draft.colors.length > 1 ? draft.colors.filter((_, idx) => idx !== i) : [{ name: '', hex: '#a67c3d' }])}
                  className="grid size-10 shrink-0 place-items-center rounded-control text-muted hover:bg-surface-2 hover:text-fg"
                >
                  <X className="size-4" />
                </button>
              </div>
            ))}
          </div>
          <Button type="button" variant="secondary" size="sm" className="mt-2.5" onClick={() => set('colors', [...draft.colors, { name: '', hex: '#a67c3d' }])}>
            <Plus /> Add colour
          </Button>
        </div>

        {/* Photos and videos: each one has a laptop upload and a phone upload */}
        <div data-jump data-label="7. Photos & videos" className="scroll-mt-20 sm:col-span-2">
          <p className="mb-1.5 text-[12px] font-medium tracking-wide text-muted">Product photos or videos (up to 8)</p>
          {draft.media.length === 0 && (
            <p className="mb-3 rounded-control bg-surface-2/70 px-3.5 py-2.5 text-[12px] text-muted">Nothing uploaded yet — the storefront shows an art placeholder in the product’s first colour. Add a photo or video to replace it.</p>
          )}
          <div className="flex flex-col gap-4">
            {draft.media.map((m, i) => (
              <div key={i} className="rounded-[10px] border border-line p-4">
                <MediaPair
                  title={`Item ${i + 1}${i === 0 ? ' (main)' : ''}`}
                  aspect="aspect-[3/4]"
                  laptop={m.laptop}
                  phone={m.phone}
                  onChange={(next) => set('media', draft.media.map((x, idx) => (idx === i ? next : x)))}
                />
                <Button type="button" variant="ghost" size="sm" className="mt-3" onClick={() => set('media', draft.media.filter((_, idx) => idx !== i))}>
                  <X /> Remove this item
                </Button>
              </div>
            ))}
          </div>
          {draft.media.length < 8 && (
            <Button type="button" variant="secondary" size="sm" className="mt-3" onClick={() => set('media', [...draft.media, { laptop: '', phone: '' }])}>
              <Plus /> Add photo or video
            </Button>
          )}
        </div>

        <div data-jump data-label="8. Badges (New, Bestseller…)" className="flex scroll-mt-20 flex-wrap gap-x-6 gap-y-2 sm:col-span-2">
          {(
            [
              ['featured', 'Show in Featured / homepage pick'],
              ['isNew', 'New arrival'],
              ['readyToShip', 'Ready to ship'],
              ['bestseller', 'Bestseller'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex items-center gap-2 text-[13px]">
              <input type="checkbox" checked={draft[key]} onChange={(e) => set(key, e.target.checked)} className="size-4 accent-[#1b1712]" />
              {label}
            </label>
          ))}
        </div>

        {error && <p className="rounded-control bg-[#f8e7e2] px-4 py-3 text-[13px] text-[#8f2f20] sm:col-span-2">{error}</p>}
      </form>
    </Modal>
  )
}
