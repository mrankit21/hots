import { cx } from '../lib/cx'
import { useStore } from '../lib/store'
import { Media, useDeviceSrc } from './Media'

/** The logo uploaded in admin. Nothing is shown until one is uploaded. */
export function BrandAnimation({ className, place }: { className?: string; place: 'logoFooter' | 'logoStory' | 'logoAbout' }) {
  const { settings } = useStore()
  const src = useDeviceSrc(settings[place] || settings.logoImage, settings[place] ? settings[`${place}Mobile`] : settings.logoImageMobile)
  if (!src || settings[place] === 'none') return null
  return <Media src={src} alt="House of the Sarees — HOTS" className={cx('h-auto w-full rounded-card', className)} />
}
