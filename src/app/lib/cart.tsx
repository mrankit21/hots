import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

import type { Coupon, Product } from '../../shared/types'
import { api } from './api'
import { useStore } from './store'

export interface CartLine {
  slug: string
  color?: string
  size?: string
  qty: number
}

export interface AppliedCoupon {
  code: string
  type: Coupon['type']
  value: number
  minSubtotal: number
  description: string
}

export const lineKey = (line: { slug: string; color?: string; size?: string }) => `${line.slug}|${line.color ?? ''}|${line.size ?? ''}`

export function couponDiscountFor(coupon: AppliedCoupon | null, subtotal: number): number {
  if (!coupon) return 0
  if (coupon.type === 'percent') return Math.min(subtotal, Math.round((subtotal * coupon.value) / 100))
  return Math.min(subtotal, coupon.value)
}

export function shippingFor(payable: number, freeShippingAt: number, shippingFee: number): number {
  return payable >= freeShippingAt ? 0 : shippingFee
}

interface CartState {
  lines: CartLine[]
  open: boolean
  add: (product: Product, opts?: { color?: string; size?: string; qty?: number }) => void
  setQty: (line: CartLine, qty: number) => void
  remove: (line: CartLine) => void
  clear: () => void
  setOpen: (open: boolean) => void
  count: number
  items: (CartLine & { product: Product; key: string })[]
  subtotal: number
  coupon: AppliedCoupon | null
  discount: number
  applyCoupon: (code: string) => Promise<{ ok: boolean; error?: string }>
  removeCoupon: () => void
}

const CartContext = createContext<CartState | null>(null)
const STORAGE_KEY = 'hots-cart-v1'

export function CartProvider({ children }: { children: ReactNode }) {
  const { productBySlug } = useStore()
  const [lines, setLines] = useState<CartLine[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      const parsed = raw ? (JSON.parse(raw) as { lines?: CartLine[] }) : null
      return Array.isArray(parsed?.lines) ? parsed.lines.filter((l) => l && typeof l.slug === 'string' && l.qty > 0) : []
    } catch {
      return []
    }
  })
  const [coupon, setCoupon] = useState<AppliedCoupon | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      const parsed = raw ? (JSON.parse(raw) as { coupon?: AppliedCoupon | null }) : null
      return parsed?.coupon && typeof parsed.coupon.code === 'string' ? parsed.coupon : null
    } catch {
      return null
    }
  })
  const [open, setOpen] = useState(false)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ lines, coupon }))
    } catch {
      /* storage may be full or blocked */
    }
  }, [lines, coupon])

  const items = useMemo(
    () =>
      lines
        .map((l) => ({ ...l, key: lineKey(l), product: productBySlug(l.slug) }))
        .filter((l): l is CartLine & { product: Product; key: string } => Boolean(l.product)),
    [lines, productBySlug],
  )

  const subtotal = items.reduce((sum, l) => sum + l.product.price * l.qty, 0)
  const discount = coupon && subtotal >= coupon.minSubtotal ? couponDiscountFor(coupon, subtotal) : 0

  const add = useCallback((product: Product, opts: { color?: string; size?: string; qty?: number } = {}) => {
    const color = opts.color ?? product.colors[0]?.name
    const size = opts.size ?? product.sizes[0]
    const qty = Math.max(1, Math.min(10, opts.qty ?? 1))
    setLines((prev) => {
      const key = lineKey({ slug: product.slug, color, size })
      const existing = prev.find((l) => lineKey(l) === key)
      if (existing) return prev.map((l) => (lineKey(l) === key ? { ...l, qty: Math.min(10, l.qty + qty) } : l))
      return [...prev, { slug: product.slug, color, size, qty }]
    })
    setOpen(true)
  }, [])

  const setQty = useCallback((line: CartLine, qty: number) => {
    const key = lineKey(line)
    setLines((prev) => (qty <= 0 ? prev.filter((l) => lineKey(l) !== key) : prev.map((l) => (lineKey(l) === key ? { ...l, qty: Math.min(10, qty) } : l))))
  }, [])

  const remove = useCallback((line: CartLine) => {
    const key = lineKey(line)
    setLines((prev) => prev.filter((l) => lineKey(l) !== key))
  }, [])

  const clear = useCallback(() => {
    setLines([])
    setCoupon(null)
  }, [])

  const applyCoupon = useCallback(
    async (code: string) => {
      try {
        const res = await api<AppliedCoupon & { discount: number }>('/api/coupons/validate', { method: 'POST', json: { code, subtotal } })
        setCoupon({ code: res.code, type: res.type, value: res.value, minSubtotal: res.minSubtotal, description: res.description })
        return { ok: true }
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Could not apply this coupon.' }
      }
    },
    [subtotal],
  )

  const removeCoupon = useCallback(() => setCoupon(null), [])

  const value = useMemo<CartState>(
    () => ({
      lines,
      open,
      add,
      setQty,
      remove,
      clear,
      setOpen,
      items,
      count: items.reduce((n, l) => n + l.qty, 0),
      subtotal,
      coupon,
      discount,
      applyCoupon,
      removeCoupon,
    }),
    [lines, open, add, setQty, remove, clear, items, subtotal, coupon, discount, applyCoupon, removeCoupon],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart(): CartState {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used inside CartProvider')
  return ctx
}
