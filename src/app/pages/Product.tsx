import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, Check, Heart, MapPin, Minus, Plus, ShieldCheck, ShoppingBag, Truck } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'

import { isVideoSrc } from '../../shared/media'
import type { Product as ProductType, Review } from '../../shared/types'
import { api } from '../lib/api'
import { discountPct, errorMessage, formatDate, money } from '../lib/format'
import { cx } from '../lib/cx'
import { useCart } from '../lib/cart'
import { useSeo } from '../lib/seo'
import { useStore } from '../lib/store'
import { useWishlist } from '../lib/wishlist'
import { Media, pickList, useIsPhone } from '../components/Media'
import { ProductImage, ProductPlaceholder } from '../components/Placeholder'
import { ProductCard } from '../components/ProductCard'
import { Button, Container, Field, Modal, Reveal, Stars, Stepper, inputClass, selectClass, textareaClass } from '../components/ui'

const EASE = [0.22, 1, 0.36, 1] as const

function estimateDelivery(pincode: string): string {
  const d = new Date()
  d.setDate(d.getDate() + 4 + (Number(pincode[4] ?? 0) % 3))
  return formatDate(d.getTime())
}

export function Product() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const { productBySlug, products, settings, categoryBySlug } = useStore()
  const cart = useCart()
  const wishlist = useWishlist()
  const product = slug ? productBySlug(slug) : undefined

  const [view, setView] = useState(0)
  const phone = useIsPhone()
  const [color, setColor] = useState<string | undefined>(undefined)
  const [size, setSize] = useState<string | undefined>(undefined)
  const [qty, setQty] = useState(1)
  const [added, setAdded] = useState(false)
  const [open, setOpen] = useState<number | null>(0)
  const [zoomOpen, setZoomOpen] = useState(false)
  const [origin, setOrigin] = useState('50% 50%')
  const [pincode, setPincode] = useState('')
  const [pinResult, setPinResult] = useState<{ ok: boolean; text: string } | null>(null)
  const [reviews, setReviews] = useState<Review[]>([])
  const [reviewsLoading, setReviewsLoading] = useState(false)
  const [reviewRating, setReviewRating] = useState(5)
  const [reviewTitle, setReviewTitle] = useState('')
  const [reviewName, setReviewName] = useState('')
  const [reviewBody, setReviewBody] = useState('')
  const [reviewState, setReviewState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle')
  const [reviewMsg, setReviewMsg] = useState('')

  useSeo(product ? `${product.name} — ${product.fabric}` : 'Product', product?.description.slice(0, 150))

  useEffect(() => {
    setView(0)
    setQty(1)
    setAdded(false)
    setPinResult(null)
    setReviews([])
    setReviewState('idle')
    setReviewRating(5)
    setReviewTitle('')
    setReviewBody('')
    window.scrollTo({ top: 0 })
  }, [slug])

  useEffect(() => {
    setColor(product?.colors[0]?.name)
    setSize(product?.sizes[0])
  }, [product])

  const loadReviews = useCallback(async () => {
    if (!slug) return
    setReviewsLoading(true)
    try {
      const res = await api<{ reviews: Review[] }>(`/api/products/${encodeURIComponent(slug)}/reviews`)
      setReviews(res.reviews)
    } catch {
      setReviews([])
    } finally {
      setReviewsLoading(false)
    }
  }, [slug])

  useEffect(() => {
    void loadReviews()
  }, [loadReviews])

  if (!product) return <Navigate to="/shop" replace />

  const pct = discountPct(product.price, product.compareAt)
  const saved = wishlist.has(product.slug)
  const out = product.stock <= 0
  const isNewView = product.isNew
  const maxQty = Math.max(1, Math.min(10, product.stock))
  const category = categoryBySlug(product.category)
  const gallery = pickList(product.images, product.imagesMobile, phone)
  const viewCount = gallery.length || 3
  const realImage = Boolean(gallery[view])
  const isLehengaLike = product.sizes.length > 0
  const related = products
    .filter((p) => p.slug !== product.slug)
    .sort((a, b) => {
      const score = (p: ProductType) => (p.category === product.category ? 2 : 0) + p.collections.filter((c) => product.collections.includes(c)).length + (p.featured ? 0.5 : 0)
      return score(b) - score(a)
    })
    .slice(0, 4)

  const sections = [
    {
      title: 'Fabric, material & care',
      lines: [product.fabric && `Fabric: ${product.fabric}`, product.care && `Care: ${product.care}`, !product.care && 'Dry clean recommended. Store wrapped in a soft cotton cloth.'].filter(Boolean) as string[],
    },
    {
      title: 'Shipping & delivery',
      lines: [
        `Complimentary shipping on orders above ${money(settings.freeShippingAt)}. Otherwise a flat ${money(settings.shippingFee)} applies.`,
        'Dispatched within 2 working days. Delivery in 3–7 working days across India.',
        settings.codEnabled ? 'Cash on Delivery is available.' : 'Prepaid orders only.',
      ],
    },
    {
      title: 'Returns & exchange',
      lines: ['Easy 7-day returns on unused pieces with original tags and packaging.', 'Custom-stitched or altered pieces are not eligible for return.', 'To start a return, write to us from the Contact page.'],
    },
  ]

  function addToCart(goToCheckout = false) {
    if (out) return
    cart.add(product!, { color, size, qty })
    if (goToCheckout) {
      cart.setOpen(false)
      navigate('/checkout')
      return
    }
    setAdded(true)
    window.setTimeout(() => setAdded(false), 1500)
  }

  async function checkPin(e: FormEvent) {
    e.preventDefault()
    if (!/^[1-9][0-9]{5}$/.test(pincode)) {
      setPinResult({ ok: false, text: 'Enter a valid 6-digit PIN code.' })
      return
    }
    const free = product!.price >= settings.freeShippingAt
    const courier = await fetch(`/api/delivery?pincode=${pincode}`).then((r) => r.json() as Promise<{ etd?: string }>).catch(() => ({ etd: undefined }))
    setPinResult({ ok: true, text: `${courier.etd ? `Expected delivery by ${courier.etd}` : `Estimated delivery by ${estimateDelivery(pincode)}`} · ${free ? 'Free shipping' : `Shipping ${money(settings.shippingFee)}`}${settings.codEnabled ? ' · COD available' : ''}` })
  }

  async function submitReview(e: FormEvent) {
    e.preventDefault()
    setReviewState('sending')
    setReviewMsg('')
    try {
      const res = await api<{ message: string }>('/api/reviews', { method: 'POST', json: { name: reviewName, slug: product!.slug, rating: reviewRating, title: reviewTitle, body: reviewBody } })
      setReviewState('done')
      setReviewMsg(res.message)
      setReviewTitle('')
      setReviewBody('')
    } catch (err) {
      setReviewState('error')
      setReviewMsg(errorMessage(err))
    }
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.description,
    sku: product.slug,
    brand: { '@type': 'Brand', name: settings.brandFullName },
    category: category?.name ?? product.category,
    offers: {
      '@type': 'Offer',
      priceCurrency: 'INR',
      price: product.price,
      availability: out ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock',
    },
    ...(product.reviewCount ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: product.rating, reviewCount: product.reviewCount } } : {}),
  }

  return (
    <Container className="pt-6 sm:pt-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[12.5px] text-muted">
        <Link to="/" className="hover:text-fg">
          Home
        </Link>
        <span className="text-faint">/</span>
        <Link to="/shop" className="hover:text-fg">
          Shop
        </Link>
        {category && (
          <>
            <span className="text-faint">/</span>
            <Link to={`/collections/${category.slug}`} className="hover:text-fg">
              {category.name}
            </Link>
          </>
        )}
        <span className="text-faint">/</span>
        <span className="truncate text-fg">{product.name}</span>
      </nav>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1.08fr_1fr] lg:gap-16">
        {/* Gallery */}
        <div className="grid grid-cols-[64px_1fr] gap-3 sm:gap-4">
          <div className="flex flex-col gap-3">
            {Array.from({ length: viewCount }).map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={`View ${i + 1} of ${viewCount}`}
                onClick={() => setView(i)}
                className={cx('image-frame relative aspect-[3/4] overflow-hidden rounded-[10px] border-2 transition-colors', view === i ? 'border-ink' : 'border-transparent opacity-75 hover:opacity-100')}
              >
                {gallery[i] ? <Media src={gallery[i]} className="size-full object-cover" /> : <ProductPlaceholder color={product.colors[0]?.hex} name={product.name} view={i} />}
              </button>
            ))}
          </div>
          <div className="image-frame relative aspect-[3/4] overflow-hidden rounded-image">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={view} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="absolute inset-0">
                {realImage ? (
                  isVideoSrc(gallery[view]) ? (
                    <Media src={gallery[view]} alt={product.name} eager className="size-full object-cover" />
                  ) : (
                    <button type="button" onClick={() => setZoomOpen(true)} className="block size-full cursor-zoom-in" aria-label="Zoom image">
                      <Media src={gallery[view]} alt={product.name} eager className="size-full object-cover" />
                    </button>
                  )
                ) : (
                  <ProductImage product={product} index={view} eager />
                )}
              </motion.div>
            </AnimatePresence>
            <div className="pointer-events-none absolute left-4 top-4 flex flex-col items-start gap-1.5">
              {out && <span className="rounded-full bg-ink/85 px-3 py-1 text-[10.5px] font-medium uppercase tracking-[0.12em] text-ivory">Sold out</span>}
              {pct > 0 && !out && <span className="rounded-full bg-ink/85 px-3 py-1 text-[10.5px] font-medium tracking-wide text-ivory">{pct}% off</span>}
              {isNewView && !out && <span className="rounded-full bg-surface/90 px-3 py-1 text-[10.5px] font-medium uppercase tracking-[0.12em] text-fg">New</span>}
            </div>
            {realImage && (
              <span className="pointer-events-none absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-full bg-surface/90 px-3 py-1.5 text-[11px] text-fg backdrop-blur">
                <Plus className="size-3" /> Click to zoom
              </span>
            )}
          </div>
        </div>

        {/* Details */}
        <div className="lg:pt-2">
          <p className="eyebrow text-accent">{category?.name ?? product.fabric}</p>
          <h1 className="font-display mt-3 text-balance text-[34px] leading-[0.98] sm:text-[44px]">{product.name}</h1>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            {product.reviewCount ? (
              <a href="#reviews" className="flex items-center gap-2 text-[13px] text-muted hover:text-fg">
                <Stars value={product.rating ?? 0} />
                {product.rating?.toFixed(1)} · {product.reviewCount} {product.reviewCount === 1 ? 'review' : 'reviews'}
              </a>
            ) : (
              <span className="text-[13px] text-muted">No reviews yet — be the first</span>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="text-[28px] font-medium tabular-nums">{money(product.price)}</span>
            {product.compareAt && <span className="text-[17px] text-faint line-through tabular-nums">{money(product.compareAt)}</span>}
            {pct > 0 && <span className="rounded-full bg-accent-soft px-3 py-1 text-[12px] font-medium text-accent">Save {pct}% ({money(product.compareAt! - product.price)})</span>}
          </div>
          <p className="mt-1.5 text-[12px] text-faint">Inclusive of all taxes. Free shipping over {money(settings.freeShippingAt)}.</p>

          <p className="mt-6 text-pretty text-[15px] leading-relaxed text-muted">{product.description}</p>

          {product.fabric && (
            <dl className="mt-6 grid grid-cols-[110px_1fr] gap-y-2 border-t border-line pt-5 text-[13.5px]">
              <dt className="text-muted">Fabric</dt>
              <dd>{product.fabric}</dd>
              {product.occasions.length > 0 && (
                <>
                  <dt className="text-muted">Occasion</dt>
                  <dd>{product.occasions.join(', ')}</dd>
                </>
              )}
              <dt className="text-muted">{isLehengaLike ? 'Fit' : 'Drape'}</dt>
              <dd>{isLehengaLike ? 'Tailored fit — see the size guide for measurements' : 'Free size · 5.5 m saree with unstitched blouse piece'}</dd>
            </dl>
          )}

          {product.colors.length > 0 && (
            <div className="mt-7">
              <p className="text-[12px] font-medium tracking-wide text-muted">
                Colour <span className="ml-1 text-fg">{color}</span>
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {product.colors.map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => setColor(c.name)}
                    aria-pressed={color === c.name}
                    aria-label={c.name}
                    title={c.name}
                    className={cx('grid size-10 place-items-center rounded-full border-2 transition', color === c.name ? 'border-ink' : 'border-transparent hover:border-line-strong')}
                  >
                    <span className="size-7 rounded-full border border-black/10" style={{ background: c.hex }} />
                  </button>
                ))}
              </div>
            </div>
          )}

          {product.sizes.length > 0 && (
            <div className="mt-6">
              <div className="flex items-center justify-between">
                <p className="text-[12px] font-medium tracking-wide text-muted">
                  Size <span className="ml-1 text-fg">{size}</span>
                </p>
                <Link to="/size-guide" className="text-[12px] text-muted underline underline-offset-4 hover:text-fg">
                  Size guide
                </Link>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {product.sizes.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSize(s)}
                    aria-pressed={size === s}
                    className={cx('h-11 min-w-[52px] rounded-control border px-4 text-[13.5px] transition-colors', size === s ? 'border-ink bg-ink text-ivory' : 'border-line-strong hover:border-fg')}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-7 flex items-center gap-3 text-[13px]">
            {out ? (
              <span className="inline-flex items-center gap-2 text-[#a03325]">
                <span className="size-2 rounded-full bg-[#a03325]" /> Sold out
              </span>
            ) : product.stock <= 5 ? (
              <span className="inline-flex items-center gap-2 text-accent">
                <span className="size-2 rounded-full bg-accent" /> Only {product.stock} left — woven in small batches
              </span>
            ) : (
              <span className="inline-flex items-center gap-2 text-[#3d6b3c]">
                <span className="size-2 rounded-full bg-[#3d6b3c]" /> In stock · ready to dispatch
              </span>
            )}
          </div>

          <div className="mt-5 grid grid-cols-[128px_1fr] gap-2.5">
            <Stepper value={qty} onChange={setQty} min={1} max={maxQty} />
            <Button onClick={() => addToCart(false)} disabled={out} className={cx('h-12 w-full', added && 'bg-accent hover:bg-accent')}>
              {added ? (
                <>
                  <Check /> Added to bag
                </>
              ) : (
                <>
                  <ShoppingBag /> {out ? 'Sold out' : 'Add to Bag'}
                </>
              )}
            </Button>
          </div>
          <div className="mt-2.5 grid grid-cols-[1fr_auto] gap-2.5">
            <Button onClick={() => addToCart(true)} disabled={out} variant="secondary" className="w-full">
              Buy Now
            </Button>
            <button
              type="button"
              onClick={() => void wishlist.toggle(product.slug)}
              aria-pressed={saved}
              className={cx('inline-flex h-12 items-center gap-2 rounded-control border px-5 text-[13.5px] transition-colors', saved ? 'border-accent bg-accent-soft text-accent' : 'border-line-strong hover:border-fg')}
            >
              <Heart className={cx('size-4', saved && 'fill-accent')} />
              {saved ? 'Saved' : 'Wishlist'}
            </button>
          </div>

          {/* PIN check */}
          <form onSubmit={checkPin} className="mt-6 rounded-card border border-line bg-surface p-4">
            <label htmlFor="pincode" className="flex items-center gap-2 text-[12.5px] font-medium">
              <MapPin className="size-4 text-accent" strokeWidth={1.6} />
              Check delivery at your PIN code
            </label>
            <div className="mt-2.5 flex gap-2">
              <input
                id="pincode"
                inputMode="numeric"
                maxLength={6}
                value={pincode}
                onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="6-digit PIN code"
                className={cx(inputClass, 'h-11')}
              />
              <Button type="submit" variant="secondary" size="sm" className="h-11 shrink-0">
                Check
              </Button>
            </div>
            {pinResult && (
              <p className={cx('mt-2.5 flex items-start gap-2 text-[12.5px]', pinResult.ok ? 'text-[#3d6b3c]' : 'text-[#a03325]')}>
                {pinResult.ok ? <Truck className="mt-0.5 size-3.5 shrink-0" /> : <ShieldCheck className="mt-0.5 size-3.5 shrink-0" />}
                {pinResult.text}
              </p>
            )}
          </form>

          {/* Accordions */}
          <ul className="mt-8 divide-y divide-line border-y border-line">
            {sections.map((s, i) => {
              const isOpen = open === i
              return (
                <li key={s.title}>
                  <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : i)} className="flex h-14 w-full items-center justify-between text-left text-[14px] font-medium">
                    {s.title}
                    {isOpen ? <Minus className="size-4 text-muted" /> : <Plus className="size-4 text-muted" />}
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: EASE }} className="overflow-hidden">
                        <ul className="flex flex-col gap-2 pb-5 text-[13.5px] leading-relaxed text-muted">
                          {s.lines.map((line) => (
                            <li key={line} className="flex gap-2.5">
                              <span className="mt-[7px] size-1 shrink-0 rounded-full bg-accent" aria-hidden />
                              {line}
                            </li>
                          ))}
                        </ul>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </li>
              )
            })}
          </ul>
        </div>
      </div>

      {/* Reviews */}
      <section id="reviews" className="mt-20 scroll-mt-24 border-t border-line pt-12 sm:mt-24">
        <div className="grid gap-10 lg:grid-cols-[1fr_400px] lg:gap-16">
          <div>
            <p className="eyebrow text-accent">Patron Reviews</p>
            <h2 className="font-display mt-3 text-[30px] leading-none sm:text-[36px]">
              Reviews {product.reviewCount ? <span className="text-muted">({product.reviewCount})</span> : null}
            </h2>
            {reviewsLoading ? (
              <p className="mt-6 text-[14px] text-muted">Loading reviews…</p>
            ) : reviews.length === 0 ? (
              <p className="mt-5 max-w-md text-[14px] leading-relaxed text-muted">No approved reviews for this piece yet. If you own it, share your thoughts — it helps other patrons choose with confidence.</p>
            ) : (
              <ul className="mt-7 flex flex-col gap-4">
                {reviews.map((r) => (
                  <li key={r.id} className="rounded-card border border-line bg-surface p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <Stars value={r.rating} />
                        <span className="text-[13px] font-medium">{r.name}</span>
                      </div>
                      <time className="text-[12px] text-faint" dateTime={new Date(r.createdAt).toISOString()}>
                        {formatDate(r.createdAt)}
                      </time>
                    </div>
                    {r.title && <p className="mt-3 text-[14px] font-medium">{r.title}</p>}
                    <p className="mt-1.5 text-[13.5px] leading-relaxed text-muted">{r.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-card border border-line bg-surface p-6 lg:self-start">
            <h3 className="font-display text-[26px] leading-none">Write a review</h3>
            {reviewState === 'done' ? (
              <p className="mt-4 rounded-control bg-surface-2 px-4 py-3 text-[13.5px] leading-relaxed text-fg">{reviewMsg}</p>
            ) : (
              <form onSubmit={submitReview} className="mt-5 flex flex-col gap-4">
                <Field label="Your name">
                  <input value={reviewName} onChange={(e) => setReviewName(e.target.value)} required maxLength={80} className={selectClass} />
                </Field>
                <Field label="Your rating">
                  <select value={reviewRating} onChange={(e) => setReviewRating(Number(e.target.value))} className={selectClass}>
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} star{n > 1 ? 's' : ''}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Title">
                  <input value={reviewTitle} onChange={(e) => setReviewTitle(e.target.value)} maxLength={120} placeholder="Beautiful weave, true to colour" className={inputClass} />
                </Field>
                <Field label="Your review">
                  <textarea value={reviewBody} onChange={(e) => setReviewBody(e.target.value)} rows={4} maxLength={1500} placeholder="Tell other patrons about the fabric, drape and fit…" className={textareaClass} />
                </Field>
                {reviewState === 'error' && <p className="text-[13px] text-[#a03325]">{reviewMsg}</p>}
                <Button type="submit" loading={reviewState === 'sending'}>
                  Submit review
                </Button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Related */}
      {related.length > 0 && (
        <section className="pt-20 sm:pt-28">
          <Reveal>
            <div className="flex items-end justify-between gap-4">
              <div>
                <p className="eyebrow text-accent">You may also love</p>
                <h2 className="font-display mt-3 text-[30px] leading-none sm:text-[36px]">Complete the trousseau</h2>
              </div>
              <Link to="/shop" className="hidden items-center gap-1.5 text-[13px] text-muted hover:text-fg sm:inline-flex">
                <ArrowLeft className="size-4 rotate-180" /> Back to shop
              </Link>
            </div>
          </Reveal>
          <div className="mt-10 grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4 lg:gap-x-6">
            {related.map((p, i) => (
              <ProductCard key={p.slug} product={p} index={i} />
            ))}
          </div>
        </section>
      )}

      {/* Zoom modal */}
      <Modal open={zoomOpen} onClose={() => setZoomOpen(false)} title={product.name} wide>
        <div
          className="relative aspect-[3/4] w-full cursor-zoom-out overflow-hidden bg-ink sm:aspect-[4/3]"
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect()
            setOrigin(`${((e.clientX - rect.left) / rect.width) * 100}% ${((e.clientY - rect.top) / rect.height) * 100}%`)
          }}
          onClick={() => setZoomOpen(false)}
        >
          {gallery[view] && !isVideoSrc(gallery[view]) && <img src={gallery[view]} alt={product.name} className="size-full object-cover transition-transform duration-200" style={{ transform: 'scale(2.2)', transformOrigin: origin }} />}
        </div>
        <p className="px-6 py-3 text-center text-[12px] text-muted">Move your cursor over the image to zoom. Click to close.</p>
      </Modal>
    </Container>
  )
}
