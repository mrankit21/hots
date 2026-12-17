import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'


interface WishlistValue {
  slugs: string[]
  has: (slug: string) => boolean
  toggle: (slug: string) => Promise<void>
  count: number
  syncing: boolean
}

const WishlistContext = createContext<WishlistValue | null>(null)
const STORAGE_KEY = 'hots-wishlist-v1'

function readLocal(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? (JSON.parse(raw) as unknown) : []
    return Array.isArray(parsed) ? parsed.filter((s): s is string => typeof s === 'string') : []
  } catch {
    return []
  }
}

export function WishlistProvider({ children }: { children: ReactNode }) {
  const [slugs, setSlugs] = useState<string[]>(() => readLocal())
  const syncing = false

  // The wishlist lives in this browser only.
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(slugs))
    } catch {
      /* ignore */
    }
  }, [slugs])

  const toggle = useCallback(async (slug: string) => {
    setSlugs((prev) => (prev.includes(slug) ? prev.filter((s) => s !== slug) : [slug, ...prev]))
  }, [])

  const value = useMemo<WishlistValue>(
    () => ({ slugs, has: (slug: string) => slugs.includes(slug), toggle, count: slugs.length, syncing }),
    [slugs, toggle, syncing],
  )

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>
}

export function useWishlist(): WishlistValue {
  const ctx = useContext(WishlistContext)
  if (!ctx) throw new Error('useWishlist must be used inside WishlistProvider')
  return ctx
}
