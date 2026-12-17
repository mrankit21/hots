import { Check, Tag, X } from 'lucide-react'
import { useState } from 'react'

import { useCart } from '../lib/cart'
import { Button, inputClass } from './ui'
import { cx } from '../lib/cx'

export function CouponBox() {
  const cart = useCart()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function apply() {
    if (!code.trim()) return
    setBusy(true)
    setError('')
    const res = await cart.applyCoupon(code.trim())
    setBusy(false)
    if (res.ok) setCode('')
    else setError(res.error ?? 'Could not apply this coupon.')
  }

  return (
    <div>
      {cart.coupon ? (
        <div className="flex items-center justify-between gap-3 rounded-control border border-accent/40 bg-accent-soft/70 px-4 py-3">
          <span className="flex min-w-0 items-center gap-2.5 text-[13.5px] text-fg">
            <Tag className="size-4 shrink-0 text-accent" />
            <span className="min-w-0">
              <span className="block font-medium tracking-wide text-accent">{cart.coupon.code}</span>
              <span className="block truncate text-[12px] text-muted">{cart.coupon.description || 'Coupon applied'}</span>
            </span>
          </span>
          <button type="button" onClick={cart.removeCoupon} aria-label="Remove coupon" className="grid size-8 shrink-0 place-items-center rounded-full text-muted transition-colors hover:bg-surface hover:text-fg">
            <X className="size-4" />
          </button>
        </div>
      ) : (
        <div>
          <div className="flex gap-2">
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  void apply()
                }
              }}
              placeholder="Coupon code"
              aria-label="Coupon code"
              className={cx(inputClass, 'h-11 uppercase placeholder:normal-case')}
            />
            <Button type="button" variant="secondary" size="sm" loading={busy} className="h-11 shrink-0" onClick={() => void apply()}>
              Apply
            </Button>
          </div>
          {error && <p className="mt-1.5 text-[12.5px] text-[#a03325]">{error}</p>}
          {!error && (
            <p className="mt-1.5 flex items-center gap-1.5 text-[12px] text-faint">
              <Check className="size-3" /> Try WELCOME10 or FESTIVE15
            </p>
          )}
        </div>
      )}
    </div>
  )
}
