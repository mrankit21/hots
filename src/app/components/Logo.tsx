import { Link } from 'react-router'

import { brand } from '../../config/brand'
import { cx } from '../lib/cx'
import { useStore } from '../lib/store'
import { Media, useDeviceSrc } from './Media'

/**
 * HOTS wordmark. Uses the logo image from config/brand.ts when one is set,
 * otherwise the typographic wordmark. Inherits its colour from the parent.
 */
export function Logo({ className, onDark = false, onClick }: { className?: string; onDark?: boolean; onClick?: () => void }) {
  const { settings } = useStore()
  const name = settings.brandName || brand.name
  const fullName = settings.brandFullName || brand.fullName
  const hidden = settings.logoHeader === 'none'
  const own = useDeviceSrc(settings.logoHeader || settings.logoImage, settings.logoHeader ? settings.logoHeaderMobile : settings.logoImageMobile)
  const image = hidden ? null : own || (onDark ? (brand.logo.imageOnDark ?? brand.logo.image) : brand.logo.image)

  return (
    <Link to="/" onClick={onClick} className={cx('flex items-center gap-2 leading-none', className)} aria-label={`${fullName} — home`}>
      {image ? (
        <Media src={image} alt={name} eager className={cx('h-[58px] w-auto max-w-[200px] rounded-control object-contain sm:h-[68px] sm:max-w-[240px]', onDark ? 'logo-bold-dark' : 'logo-bold')} />
      ) : (
        <>
          <span className="flex flex-col items-center">
          <span className="font-display text-[24px] leading-none tracking-[0.16em] sm:text-[30px]">{name}</span>
          <span className="mt-1 whitespace-nowrap text-[7px] uppercase tracking-[0.2em] opacity-75 sm:text-[9px]">{fullName}</span>
          </span>
        </>
      )}
    </Link>
  )
}
