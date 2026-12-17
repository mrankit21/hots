import { AnimatePresence, motion } from 'motion/react'
import { Loader2, Star, X } from 'lucide-react'
import { useEffect, type ComponentPropsWithoutRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router'

import { cx } from '../lib/cx'

type Variant = 'primary' | 'secondary' | 'ghost' | 'gold'
type Size = 'md' | 'lg' | 'sm'

const base =
  'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-medium transition-[background-color,color,transform,border-color] duration-200 active:scale-[0.985] disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0'
const variants: Record<Variant, string> = {
  primary: 'bg-ink text-ivory hover:bg-[#2c241b]',
  secondary: 'border border-line-strong bg-transparent text-fg hover:border-fg',
  ghost: 'text-muted hover:text-fg',
  gold: 'bg-accent text-ivory hover:bg-[#8f682f]',
}
// Heights pair with inputs: sm 40, md 48, lg 56.
const sizes: Record<Size, string> = {
  sm: 'h-10 rounded-control px-4 text-[13px]',
  md: 'h-12 rounded-control px-6 text-[14px]',
  lg: 'h-14 rounded-control px-8 text-[15px]',
}

type Props = { variant?: Variant; size?: Size; className?: string; children: ReactNode; loading?: boolean }

export function Button({ variant = 'primary', size = 'md', className, children, loading, ...rest }: Props & ComponentPropsWithoutRef<'button'>) {
  return (
    <button type="button" className={cx(base, variants[variant], sizes[size], className)} disabled={loading || rest.disabled} {...rest}>
      {loading ? <Loader2 className="animate-spin" /> : children}
    </button>
  )
}

export function ButtonLink({ variant = 'primary', size = 'md', className, children, to, ...rest }: Props & { to: string } & Omit<ComponentPropsWithoutRef<typeof Link>, 'to'>) {
  return (
    <Link to={to} className={cx(base, variants[variant], sizes[size], className)} {...rest}>
      {children}
    </Link>
  )
}

export const inputClass =
  'h-12 w-full min-w-0 rounded-control border border-line-strong bg-surface px-4 text-[14px] text-fg placeholder:text-faint transition-colors focus:border-fg focus:outline-none disabled:opacity-60'

export const selectClass = cx(inputClass, 'appearance-none bg-[length:16px] bg-[right_14px_center] bg-no-repeat pr-10')

export const textareaClass =
  'w-full min-w-0 rounded-control border border-line-strong bg-surface px-4 py-3 text-[14px] leading-relaxed text-fg placeholder:text-faint transition-colors focus:border-fg focus:outline-none disabled:opacity-60'

export function Field({ label, hint, children, className, error }: { label: string; hint?: string; children: ReactNode; className?: string; error?: string }) {
  return (
    <label className={cx('block', className)}>
      <span className="mb-1.5 block text-[12px] font-medium tracking-wide text-muted">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-[12px] text-faint">{hint}</span>}
      {error && <span className="mt-1 block text-[12px] text-[#a03325]">{error}</span>}
    </label>
  )
}

export function Container({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx('mx-auto w-full max-w-[1320px] px-5 sm:px-8', className)}>{children}</div>
}

export function Reveal({ children, delay = 0, className, y = 22 }: { children: ReactNode; delay?: number; className?: string; y?: number }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '0px 0px -8% 0px' }}
      transition={{ duration: 0.8, delay, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  )
}

export function SectionTitle({ eyebrow, title, action, className, align = 'left' }: { eyebrow?: string; title: string; action?: ReactNode; className?: string; align?: 'left' | 'center' }) {
  return (
    <div className={cx('flex gap-6', align === 'center' ? 'flex-col items-center text-center' : 'items-end justify-between', className)}>
      <div>
        {eyebrow && <p className="eyebrow mb-3 text-accent">{eyebrow}</p>}
        <h2 className="font-display text-balance text-[31px] leading-[1.02] sm:text-[39px]">{title}</h2>
      </div>
      {action}
    </div>
  )
}

export function Stepper({ value, onChange, min = 1, max = 10, className }: { value: number; onChange: (v: number) => void; min?: number; max?: number; className?: string }) {
  return (
    <div className={cx('grid h-12 grid-cols-[44px_1fr_44px] items-center rounded-control border border-line-strong text-[14px]', className)}>
      <button type="button" aria-label="Decrease quantity" onClick={() => onChange(Math.max(min, value - 1))} className="h-full rounded-l-control text-muted transition-colors hover:text-fg disabled:opacity-40" disabled={value <= min}>
        −
      </button>
      <span className="text-center tabular-nums">{value}</span>
      <button type="button" aria-label="Increase quantity" onClick={() => onChange(Math.min(max, value + 1))} className="h-full rounded-r-control text-muted transition-colors hover:text-fg disabled:opacity-40" disabled={value >= max}>
        +
      </button>
    </div>
  )
}

export function Stars({ value, size = 14, className }: { value: number; size?: number; className?: string }) {
  return (
    <span className={cx('inline-flex items-center gap-0.5', className)} aria-label={`Rated ${value.toFixed(1)} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} style={{ width: size, height: size }} className={i <= Math.round(value) ? 'fill-accent text-accent' : 'text-line-strong'} strokeWidth={1.5} aria-hidden />
      ))}
    </span>
  )
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cx('size-5 animate-spin text-accent', className)} aria-label="Loading" />
}

export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
  footer,
}: {
  open: boolean
  onClose: () => void
  title?: string
  children: ReactNode
  wide?: boolean
  footer?: ReactNode
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])

  if (!open) return null
  return createPortal(
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-[70] flex items-end justify-center bg-ink/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-6"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      >
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          initial={{ y: 24, opacity: 0, scale: 0.98 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: 16, opacity: 0 }}
          transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          className={cx('flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-dialog bg-bg shadow-drawer sm:rounded-dialog', wide ? 'sm:max-w-4xl' : 'sm:max-w-lg')}
        >
          {title && (
            <header className="flex shrink-0 items-center justify-between gap-4 border-b border-line px-6 py-4">
              <h2 className="font-display text-[26px] leading-none">{title}</h2>
              <button type="button" aria-label="Close" onClick={onClose} className="grid size-9 shrink-0 place-items-center rounded-control transition-colors hover:bg-surface-2">
                <X className="size-5" />
              </button>
            </header>
          )}
          <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
          {footer && <footer className="flex shrink-0 flex-wrap items-center justify-end gap-3 border-t border-line px-6 py-4">{footer}</footer>}
        </motion.div>
      </motion.div>
    </AnimatePresence>,
    document.body,
  )
}

export function EmptyState({ icon, title, text, action }: { icon?: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-card border border-dashed border-line-strong px-6 py-16 text-center">
      {icon && <span className="mb-4 text-accent">{icon}</span>}
      <p className="font-display text-[30px] leading-none">{title}</p>
      {text && <p className="mt-2 max-w-sm text-[14px] leading-relaxed text-muted">{text}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}

export function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="0.8" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function FacebookIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M15 3h-2.5A4.5 4.5 0 0 0 8 7.5V10H5.5v4H8v7h4v-7h3l.5-4H12V8a1 1 0 0 1 1-1h2z" />
    </svg>
  )
}

export function StatusPill({ status }: { status: string }) {
  const styles: Record<string, string> = {
    placed: 'bg-accent-soft text-accent',
    confirmed: 'bg-[#e7efe4] text-[#3d6b3c]',
    packed: 'bg-[#e8eef5] text-[#3d5a7a]',
    shipped: 'bg-[#f1eadf] text-[#7a5c2e]',
    delivered: 'bg-[#dfeee2] text-[#2f6a41]',
    cancelled: 'bg-[#f5e3df] text-[#9a3a2b]',
    pending: 'bg-accent-soft text-accent',
    approved: 'bg-[#dfeee2] text-[#2f6a41]',
  }
  return <span className={cx('inline-flex h-6 items-center rounded-full px-2.5 text-[11px] font-medium capitalize', styles[status] ?? 'bg-surface-2 text-muted')}>{status}</span>
}
