import { useState } from 'react'
import { Link } from 'react-router'
import { ShoppingBag, Heart } from 'lucide-react'

import type { Product } from '../../shared/types'
import { money, discountPct } from '../lib/format'
import { cx } from '../lib/cx'
import { useCart } from '../lib/cart'
import { useWishlist } from '../lib/wishlist'
import { ProductImage } from './Placeholder'
import { Button, Modal, Stars, Stepper } from './ui'

function QuickViewContent({ product, onClose }: { product: Product; onClose: () => void }) {
  const cart = useCart()
  const wishlist = useWishlist()
  const [color, setColor] = useState(product.colors[0]?.name)
  const [size, setSize] = useState(product.sizes[0])
  const [qty, setQty] = useState(1)
  const pct = discountPct(product.price, product.compareAt)
  const saved = wishlist.has(product.slug)
  const out = product.stock <= 0

  return (
    <div className="grid md:grid-cols-[1fr_1.05fr]">
      <div className="image-frame relative aspect-[4/3] md:aspect-auto md:min-h-[520px]">
        <ProductImage product={product} eager />
      </div>
      <div className="flex flex-col p-6 sm:p-8">
        <p className="eyebrow text-accent">{product.fabric || 'HOTS'}</p>
        <h3 className="font-display mt-2 text-[30px] leading-[1]">{product.name}</h3>
        {product.reviewCount ? (
          <div className="mt-3 flex items-center gap-2 text-[13px] text-muted">
            <Stars value={product.rating ?? 0} />
            <span>
              {product.rating?.toFixed(1)} · {product.reviewCount} {product.reviewCount === 1 ? 'review' : 'reviews'}
            </span>
          </div>
        ) : null}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <span className="text-[22px] font-medium tabular-nums">{money(product.price)}</span>
          {product.compareAt && <span className="text-[15px] text-faint line-through tabular-nums">{money(product.compareAt)}</span>}
          {pct > 0 && <span className="rounded-full bg-accent-soft px-2.5 py-1 text-[11px] font-medium text-accent">{pct}% off</span>}
        </div>
        <p className="mt-4 line-clamp-4 text-[14px] leading-relaxed text-muted">{product.description}</p>

        {product.colors.length > 0 && (
          <div className="mt-6">
            <p className="text-[12px] font-medium tracking-wide text-muted">
              Colour <span className="ml-1 text-fg">{color}</span>
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {product.colors.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => setColor(c.name)}
                  aria-pressed={color === c.name}
                  aria-label={c.name}
                  className={cx('grid size-9 place-items-center rounded-full border-2 transition', color === c.name ? 'border-fg' : 'border-transparent hover:border-line-strong')}
                >
                  <span className="size-6 rounded-full border border-black/10" style={{ background: c.hex }} />
                </button>
              ))}
            </div>
          </div>
        )}

        {product.sizes.length > 0 && (
          <div className="mt-5">
            <p className="text-[12px] font-medium tracking-wide text-muted">
              Size <span className="ml-1 text-fg">{size}</span>
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {product.sizes.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSize(s)}
                  aria-pressed={size === s}
                  className={cx('h-9 min-w-11 rounded-control border px-3 text-[13px] transition', size === s ? 'border-ink bg-ink text-ivory' : 'border-line-strong hover:border-fg')}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="mt-6 grid grid-cols-[120px_1fr] gap-2">
          <Stepper value={qty} onChange={setQty} min={1} max={Math.max(1, Math.min(10, product.stock))} />
          <Button
            onClick={() => {
              cart.add(product, { color, size, qty })
              onClose()
            }}
            disabled={out}
            className="w-full"
          >
            <ShoppingBag />
            {out ? 'Sold out' : 'Add to bag'}
          </Button>
        </div>
        <div className="mt-3 flex items-center justify-between gap-3">
          <Link to={`/product/${product.slug}`} onClick={onClose} className="text-[13px] text-muted underline-offset-4 hover:text-fg hover:underline">
            View full details
          </Link>
          <button type="button" onClick={() => void wishlist.toggle(product.slug)} className="inline-flex items-center gap-1.5 text-[13px] text-muted transition-colors hover:text-fg">
            <Heart className={cx('size-4', saved && 'fill-accent text-accent')} />
            {saved ? 'Saved' : 'Wishlist'}
          </button>
        </div>
      </div>
    </div>
  )
}

export function QuickView({ product, open, onClose }: { product: Product; open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} wide>
      {open && <QuickViewContent key={product.slug} product={product} onClose={onClose} />}
    </Modal>
  )
}
