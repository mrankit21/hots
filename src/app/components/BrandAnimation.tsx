import { cx } from '../lib/cx'
import { useStore } from '../lib/store'

/** The logo uploaded in admin. Nothing is shown until one is uploaded. */
export function BrandAnimation({ className, place }: { className?: string; place: 'logoFooter' | 'logoStory' | 'logoAbout' }) {
  const { settings } = useStore()
  const src = settings[place] || settings.logoImage
  if (!src || settings[place] === 'none') return null
  return <img src={src} alt="House of the Sarees — HOTS" loading="lazy" className={cx('h-auto w-full rounded-card', className)} />
}
