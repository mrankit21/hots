import { Heart, ShoppingBag } from 'lucide-react'
import { motion } from 'motion/react'
import { useState } from 'react'
import { Link } from 'react-router'

import type { Product } from '../../shared/types'
import { cx } from '../lib/cx'
import { discountPct, money } from '../lib/format'
import { useCart } from '../lib/cart'
import { useWishlist } from '../lib/wishlist'
import { ProductImage } from './Placeholder'
import { QuickView } from './QuickView'

export function ProductCard({ product, index = 0, priority }: { product: Product; index?: number; priority?: boolean }) {
  const cart = useCart()
  const wishlist = useWishlist()
  const [quick, setQuick] = useState(false)
  const saved = wishlist.has(product.slug)
  const pct = discountPct(product.price, product.compareAt)
  const out = product.stock <= 0

  return (
    <motion.article
      initial={{ opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -6% 0px' }}
      transition={{ duration: 0.7, delay: (index % 4) * 0.07, ease: [0.22, 1, 0.36, 1] }}
      className="group"
    >
      <div className="image-frame relative aspect-[3/4] rounded-image">
        <Link to={`/product/${product.slug}`} className="block size-full" aria-label={product.name}>
          <ProductImage product={product} eager={priority} imgClassName="transition-transform duration-[1100ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.05]" />
        </Link>
        <div className="pointer-events-none absolute left-3 top-3 flex flex-col items-start gap-1.5">
          {out && <span className="rounded-full bg-ink/85 px-2.5 py-1 text-[10.5px] font-medium uppercase tracking-[0.12em] text-ivory backdrop-blur">Sold out</span>}
          {product.badge && !out && <span className="rounded-full bg-surface/90 px-2.5 py-1 text-[10.5px] font-medium uppercase tracking-[0.12em] text-fg backdrop-blur">{product.badge}</span>}
          {pct > 0 && !out && product.badge !== 'New' && <span className="rounded-full bg-ink/85 px-2.5 py-1 text-[10.5px] font-medium tracking-wide text-ivory backdrop-blur">{pct}% off</span>}
        </div>
        <button
          type="button"
          onClick={() => void wishlist.toggle(product.slug)}
          aria-label={saved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          aria-pressed={saved}
          className="absolute right-3 top-3 grid size-9 place-items-center rounded-full bg-surface/85 text-fg backdrop-blur transition-colors hover:bg-surface"
        >
          <Heart className={cx('size-[17px]', saved ? 'fill-accent text-accent' : '')} strokeWidth={1.6} />
        </button>
        <div className="absolute inset-x-3 bottom-3 flex translate-y-0 gap-2 opacity-100 transition-all duration-300 lg:translate-y-2 lg:opacity-0 lg:group-hover:translate-y-0 lg:group-hover:opacity-100 lg:focus-within:translate-y-0 lg:focus-within:opacity-100">
          <button type="button" onClick={() => setQuick(true)} className="h-11 flex-1 rounded-control bg-surface/95 text-[13px] font-medium text-fg backdrop-blur transition-colors hover:bg-surface">
            Quick view
          </button>
          <button
            type="button"
            aria-label={`Add ${product.name} to bag`}
            disabled={out}
            onClick={() => cart.add(product)}
            className="grid size-11 shrink-0 place-items-center rounded-control bg-ink text-ivory transition-colors hover:bg-[#2c241b] disabled:opacity-50"
          >
            <ShoppingBag className="size-4" strokeWidth={1.7} />
          </button>
        </div>
      </div>
      <div className="mt-4">
        <p className="text-[10.5px] uppercase tracking-[0.18em] text-faint">{product.fabric || 'HOTS'}</p>
        <Link to={`/product/${product.slug}`} className="mt-1 block">
          <h3 className="font-display text-[22px] leading-[1.08] transition-colors group-hover:text-accent">{product.name}</h3>
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <span className="text-[14.5px] font-medium tabular-nums">{money(product.price)}</span>
          {product.compareAt && <span className="text-[13px] text-faint line-through tabular-nums">{money(product.compareAt)}</span>}
          {product.colors.length > 0 && (
            <span className="ml-auto flex items-center gap-1">
              {product.colors.slice(0, 4).map((c) => (
                <span key={c.name} title={c.name} className="size-3 rounded-full border border-black/15" style={{ background: c.hex }} />
              ))}
            </span>
          )}
        </div>
      </div>
      <QuickView product={product} open={quick} onClose={() => setQuick(false)} />
    </motion.article>
  )
}
