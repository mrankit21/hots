import { Link } from 'react-router'

import { brand } from '../../config/brand'
import { cx } from '../lib/cx'
import { useStore } from '../lib/store'

/**
 * HOTS wordmark. Uses the logo image from config/brand.ts when one is set,
 * otherwise the typographic wordmark. Inherits its colour from the parent.
 */
export function Logo({ className, onDark = false, onClick }: { className?: string; onDark?: boolean; onClick?: () => void }) {
  const { settings } = useStore()
  const name = settings.brandName || brand.name
  const fullName = settings.brandFullName || brand.fullName
  const image = onDark ? (brand.logo.imageOnDark ?? brand.logo.image) : brand.logo.image

  return (
    <Link to="/" onClick={onClick} className={cx('flex flex-col items-center leading-none', className)} aria-label={`${fullName} — home`}>
      {image ? (
        <img src={image} alt={name} className="h-8 w-auto sm:h-9" />
      ) : (
        <>
          <span className="font-display text-[30px] leading-none tracking-[0.18em] sm:text-[34px]">{name}</span>
          <span className="mt-1 text-[8px] uppercase tracking-[0.34em] opacity-70 sm:text-[9px]">{fullName}</span>
        </>
      )}
    </Link>
  )
}
