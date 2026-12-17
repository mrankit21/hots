import { Heart } from 'lucide-react'

import { useSeo } from '../lib/seo'
import { useStore } from '../lib/store'
import { useWishlist } from '../lib/wishlist'
import { ProductCard } from '../components/ProductCard'
import { ButtonLink, Container, EmptyState, Spinner } from '../components/ui'

export function Wishlist() {
  const { products } = useStore()
  const wishlist = useWishlist()
  useSeo('Your Wishlist')

  const saved = wishlist.slugs.map((slug) => products.find((p) => p.slug === slug)).filter((p): p is NonNullable<typeof p> => Boolean(p))

  return (
    <Container className="pt-8 sm:pt-12">
      <p className="eyebrow text-accent">Saved for later</p>
      <h1 className="font-display mt-3 text-[44px] leading-none sm:text-[58px]">
        Your Wishlist <span className="text-[26px] text-faint">{saved.length > 0 && saved.length}</span>
      </h1>
      <p className="mt-4 max-w-xl text-[13.5px] leading-relaxed text-muted">Your wishlist is saved on this device.</p>

      <div className="mt-8">
        {wishlist.syncing && saved.length === 0 ? (
          <div className="flex justify-center py-20">
            <Spinner />
          </div>
        ) : saved.length === 0 ? (
          <EmptyState
            icon={<Heart className="size-7" strokeWidth={1.4} />}
            title="Nothing saved yet"
            text="Tap the heart on any piece you love and it will wait for you here."
            action={
              <ButtonLink to="/shop" variant="secondary">
                Explore the collection
              </ButtonLink>
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-x-4 gap-y-10 lg:grid-cols-4 lg:gap-x-6">
            {saved.map((p, i) => (
              <ProductCard key={p.slug} product={p} index={i} priority={i < 4} />
            ))}
          </div>
        )}
      </div>
    </Container>
  )
}
