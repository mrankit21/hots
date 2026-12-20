import { useEffect, useRef, useState, type ReactNode } from 'react'

export function AdminCard({ title, action, children, description }: { title?: string; action?: ReactNode; children: ReactNode; description?: string }) {
  return (
    <section data-jump={title ? true : undefined} className="scroll-mt-44 rounded-card border border-line bg-surface p-5 sm:p-6">
      {(title || action) && (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            {title && <h2 className="font-display text-[26px] leading-none">{title}</h2>}
            {description && <p className="mt-1.5 text-[12.5px] text-muted">{description}</p>}
          </div>
          {action}
        </div>
      )}
      {children}
    </section>
  )
}

export const adminInput = 'h-10 w-full min-w-0 rounded-control border border-line-strong bg-bg px-3 text-[13.5px] text-fg placeholder:text-faint transition-colors focus:border-fg focus:outline-none disabled:opacity-60'
export const adminTextarea = 'w-full min-w-0 rounded-control border border-line-strong bg-bg px-3 py-2.5 text-[13.5px] leading-relaxed text-fg placeholder:text-faint transition-colors focus:border-fg focus:outline-none disabled:opacity-60'

/**
 * "Jump to section" dropdown. Lists every element marked data-jump (inside the same form if there is one,
 * otherwise on the page). Label = data-label, or the card's heading. Picking one scrolls straight to it.
 */
export function JumpMenu() {
  const ref = useRef<HTMLSelectElement>(null)
  const [items, setItems] = useState<{ id: string; label: string }[]>([])
  useEffect(() => {
    const root: ParentNode = ref.current?.closest('form') ?? document
    const els = [...root.querySelectorAll<HTMLElement>('[data-jump]')]
    setItems(
      els.map((el, i) => {
        if (!el.id) el.id = `jump-${i}-${Math.random().toString(36).slice(2, 6)}`
        return { id: el.id, label: el.dataset.label ?? el.querySelector('h2')?.textContent ?? `Section ${i + 1}` }
      }),
    )
  }, [])
  return (
    <select
      ref={ref}
      aria-label="Jump to section"
      value=""
      onChange={(e) => document.getElementById(e.target.value)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
      className={`${adminInput} w-full font-medium`}
    >
      <option value="">Section pe jao ↓</option>
      {items.map((it) => (
        <option key={it.id} value={it.id}>{it.label}</option>
      ))}
    </select>
  )
}
