import { Loader2 } from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

import type { Category, Product, Settings, StoreData } from '../../shared/types'
import { api } from './api'
import { errorMessage } from './format'

interface StoreValue extends StoreData {
  refresh: () => Promise<void>
  productBySlug: (slug: string) => Product | undefined
  categoryBySlug: (slug: string) => Category | undefined
}

const StoreContext = createContext<StoreValue | null>(null)

function BootScreen({ error, onRetry }: { error: string; onRetry: () => void }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-bg px-6 text-center">
      <p className="font-display text-[44px] leading-none tracking-[0.08em]">HOTS</p>
      <p className="eyebrow mt-2 text-accent">House of the Sarees</p>
      {error ? (
        <div className="mt-8 max-w-sm">
          <p className="text-[14px] leading-relaxed text-muted">We could not load the store right now. {error}</p>
          <button type="button" onClick={onRetry} className="mt-5 inline-flex h-11 items-center rounded-control bg-ink px-6 text-[14px] font-medium text-ivory hover:bg-[#2a231b]">
            Try again
          </button>
        </div>
      ) : (
        <Loader2 className="mt-8 size-5 animate-spin text-accent" aria-label="Loading" />
      )}
    </div>
  )
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<StoreData | null>(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const next = await api<StoreData>('/api/store')
      setData(next)
      // The loading screen runs before React, so remember the logo for the next visit.
      try {
        localStorage.setItem('hots-logo', next.settings.logoImage || '')
      } catch {
        /* storage blocked: the default logo is used */
      }
      setError('')
    } catch (err) {
      setError(errorMessage(err))
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const value = useMemo<StoreValue | null>(() => {
    if (!data) return null
    const productMap = new Map(data.products.map((p) => [p.slug, p]))
    const categoryMap = new Map(data.categories.map((c) => [c.slug, c]))
    return {
      ...data,
      refresh: load,
      productBySlug: (slug: string) => productMap.get(slug),
      categoryBySlug: (slug: string) => categoryMap.get(slug),
    }
  }, [data, load])

  if (!value) return <BootScreen error={error} onRetry={() => void load()} />

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error('useStore must be used inside StoreProvider')
  return ctx
}

export type { Product, Category, Settings }
