import { cx } from '../lib/cx'
import { useStore } from '../lib/store'

/** The animated HOTS logo. One URL everywhere, so the browser downloads it once. */
export function BrandAnimation({ className }: { className?: string }) {
  const custom = useStore().settings.logoImage
  const classes = cx('h-auto w-full rounded-card', className)
  if (custom) return <img src={custom} alt="House of the Sarees — HOTS" loading="lazy" className={classes} />
  return (
    <picture>
      <source srcSet="/images/hots-logo-still.webp" media="(prefers-reduced-motion: reduce)" />
      <img src="/images/hots-logo.webp" alt="House of the Sarees — HOTS" width={437} height={387} loading="lazy" className={classes} />
    </picture>
  )
}
