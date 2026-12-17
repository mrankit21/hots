import { Check, ChevronUp } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { brand } from '../../config/brand'
import { cx } from '../lib/cx'
import { useCurrency } from '../lib/currency'

export function CurrencySelector() {
  const { currency, setCurrency } = useCurrency()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onPointer)
    window.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={rootRef} className="fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] right-4 z-30 sm:bottom-6 sm:right-6">
      {open && (
        <ul role="listbox" aria-label="Currency" className="absolute bottom-full right-0 mb-2 w-[188px] border border-white/15 bg-ink/95 py-1.5 text-ivory shadow-soft backdrop-blur-xl">
          {brand.currencies.map((c) => {
            const selected = c.code === currency.code
            return (
              <li key={c.code} role="option" aria-selected={selected}>
                <button
                  type="button"
                  onClick={() => {
                    setCurrency(c.code)
                    setOpen(false)
                  }}
                  className={cx('flex w-full items-center gap-3 px-4 py-2.5 text-left text-[12px] tracking-[0.12em] transition-colors hover:bg-white/10', selected ? 'text-gold' : 'text-ivory/85')}
                >
                  <span className="w-9 font-medium">{c.code}</span>
                  <span className="w-5 text-ivory/60">{c.symbol}</span>
                  <span className="flex-1 truncate text-[11px] tracking-[0.04em] text-ivory/50">{c.name}</span>
                  {selected && <Check className="size-3.5 shrink-0" strokeWidth={1.8} />}
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Currency: ${currency.name}`}
        onClick={() => setOpen((v) => !v)}
        className="flex h-10 items-center gap-2 border border-white/20 bg-ink/80 px-3.5 text-[11px] font-medium uppercase tracking-[0.2em] text-ivory shadow-[0_6px_22px_-8px_rgb(0_0_0/0.5)] backdrop-blur-md transition-colors duration-300 hover:border-gold/60 hover:text-gold"
      >
        <span>{currency.code}</span>
        <span className="text-ivory/60 normal-case tracking-normal">{currency.symbol}</span>
        <ChevronUp className={cx('size-3 transition-transform duration-300', open ? 'rotate-0' : 'rotate-180')} strokeWidth={1.8} />
      </button>
    </div>
  )
}
