import { Banknote, Landmark } from 'lucide-react'
import type { ReactNode } from 'react'

import type { PaymentMethod } from '../../config/homeContent'

const badge = 'grid h-[30px] w-[48px] place-items-center rounded-[5px] border border-ivory/20 text-ivory/80'

const marks: Record<PaymentMethod, { label: string; node: ReactNode }> = {
  upi: { label: 'UPI', node: <span className="text-[11px] font-semibold tracking-[0.14em]">UPI</span> },
  visa: { label: 'Visa', node: <span className="font-serif text-[16px] font-semibold italic tracking-wide">VISA</span> },
  mastercard: {
    label: 'Mastercard',
    node: (
      <svg viewBox="0 0 32 20" className="h-[18px] w-auto" aria-hidden>
        <circle cx="12" cy="10" r="7" fill="none" stroke="currentColor" strokeWidth="1.4" />
        <circle cx="20" cy="10" r="7" fill="none" stroke="currentColor" strokeWidth="1.4" />
      </svg>
    ),
  },
  rupay: { label: 'RuPay', node: <span className="text-[10.5px] font-semibold tracking-[0.06em]">RuPay</span> },
  netbanking: { label: 'Net Banking', node: <Landmark className="size-[16px]" strokeWidth={1.5} /> },
  cod: { label: 'Cash on Delivery', node: <Banknote className="size-[17px]" strokeWidth={1.5} /> },
}

/** Outlined payment badges for the dark footer. Simple marks, not official logo artwork. */
export function PaymentIcons({ methods, className }: { methods: PaymentMethod[]; className?: string }) {
  return (
    <ul className={className ?? 'flex flex-wrap items-center gap-2'} aria-label="Accepted payment methods">
      {methods.map((m) => (
        <li key={m} className={badge} title={marks[m].label}>
          <span className="sr-only">{marks[m].label}</span>
          <span aria-hidden className="grid place-items-center">
            {marks[m].node}
          </span>
        </li>
      ))}
    </ul>
  )
}
