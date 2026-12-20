import type { HomeSectionId, Product } from '../../shared/types'

/**
 * Which products each homepage section shows. The storefront and Admin → Section images both use this,
 * so the photo slots in admin are always for the exact products visitors see.
 */
export function homeProductLists(products: Product[]) {
  const sorted = [...products].sort((a, b) => b.createdAt - a.createdAt)
  const fresh = sorted.filter((p) => p.isNew)
  const arrivals = (fresh.length ? fresh : sorted).slice(0, 8)
  const sellers = products.filter((p) => p.bestseller)
  const bestsellers = (sellers.length ? sellers : products.filter((p) => p.featured)).slice(0, 4)
  const festive = products.filter((p) => p.collections.includes('festive-wear') || p.occasions.includes('Festive')).slice(0, 10)
  const ready = products.filter((p) => p.readyToShip && p.stock > 0).slice(0, 10)
  return { arrivals, bestsellers, festive, ready } satisfies Partial<Record<HomeSectionId, Product[]>>
}
