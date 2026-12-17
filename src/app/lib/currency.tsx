import { createContext, useContext, useMemo, useState, type ReactNode } from 'react'

import { brand, type CurrencyOption } from '../../config/brand'

const STORAGE_KEY = 'hots.currency'

interface CurrencyValue {
  currency: CurrencyOption
  setCurrency: (code: string) => void
}

const CurrencyContext = createContext<CurrencyValue | null>(null)

function find(code: string | null | undefined): CurrencyOption {
  return brand.currencies.find((c) => c.code === code) ?? brand.currencies.find((c) => c.code === brand.defaultCurrency) ?? brand.currencies[0]
}

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const [code, setCode] = useState<string>(() => {
    try {
      return find(localStorage.getItem(STORAGE_KEY)).code
    } catch {
      return find(null).code
    }
  })

  const value = useMemo<CurrencyValue>(
    () => ({
      currency: find(code),
      setCurrency: (next) => {
        const chosen = find(next).code
        setCode(chosen)
        try {
          localStorage.setItem(STORAGE_KEY, chosen)
        } catch {
          /* storage unavailable — selection lasts for this visit only */
        }
      },
    }),
    [code],
  )

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>
}

export function useCurrency(): CurrencyValue {
  const ctx = useContext(CurrencyContext)
  if (!ctx) throw new Error('useCurrency must be used inside <CurrencyProvider>')
  return ctx
}
