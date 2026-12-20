import { useEffect, useRef, useState, type ReactNode } from 'react'

export function AdminCard({ title, action, children, description, noJump, group, id }: { title?: string; action?: ReactNode; children: ReactNode; description?: string; noJump?: boolean; group?: string; id?: string }) {
  return (
    <section id={id} data-jump={title && !noJump ? true : undefined} data-group={group} className="scroll-mt-44 rounded-card border border-line bg-surface p-5 sm:p-6">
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

/** Scroll to an element right away (no smooth animation, which phones cancel when images load), keeping it clear of the sticky bars, then correct once more after layout settles. */
function jumpTo(id: string, from: HTMLElement | null) {
  const el = document.getElementById(id)
  if (!el) return
  let bar: HTMLElement | null = from
  while (bar && getComputedStyle(bar).position !== 'sticky') bar = bar.parentElement
  const offset = bar ? (parseFloat(getComputedStyle(bar).top) || 0) + bar.offsetHeight + 12 : 76
  el.style.scrollMarginTop = `${offset}px`
  const go = () => el.scrollIntoView({ behavior: 'auto', block: 'start' })
  go()
  window.setTimeout(go, 400)
}

/**
 * "Jump to section" dropdown. Lists every element marked data-jump (inside the same form if there is one,
 * otherwise on the page). Label = data-label, or the card's heading. Picking one scrolls straight to it.
 */
export function JumpMenu({ items: fixed }: { items?: { id: string; label: string }[] } = {}) {
  const ref = useRef<HTMLSelectElement>(null)
  const [items, setItems] = useState<{ id: string; label: string; group?: string }[]>([])
  useEffect(() => {
    if (fixed) return
    const root: ParentNode = ref.current?.closest('form') ?? document
    const els = [...root.querySelectorAll<HTMLElement>('[data-jump]')]
    setItems(
      els.map((el, i) => {
        if (!el.id) el.id = `jump-${i}-${Math.random().toString(36).slice(2, 6)}`
        return { id: el.id, label: el.dataset.label ?? el.querySelector('h2')?.textContent ?? `Section ${i + 1}`, group: el.dataset.group }
      }),
    )
  }, [])
  const list = fixed ?? items
  return (
    <select
      ref={ref}
      aria-label="Jump to section"
      value=""
      onChange={(e) => jumpTo(e.target.value, ref.current)}
      className={`${adminInput} w-full font-medium`}
    >
      <option value="">Section pe jao ↓</option>
      {list.filter((it) => !('group' in it && it.group)).map((it) => (
        <option key={it.id} value={it.id}>{it.label}</option>
      ))}
      {[...new Set(items.map((it) => it.group).filter(Boolean))].filter(() => !fixed).map((g) => (
        <optgroup key={g} label={g}>
          {items.filter((it) => it.group === g).map((it) => (
            <option key={it.id} value={it.id}>{it.label}</option>
          ))}
        </optgroup>
      ))}
    </select>
  )
}
