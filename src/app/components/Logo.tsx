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
  const image = settings.logoImage || (onDark ? (brand.logo.imageOnDark ?? brand.logo.image) : brand.logo.image)

  return (
    <Link to="/" onClick={onClick} className={cx('flex items-center gap-2 leading-none', className)} aria-label={`${fullName} — home`}>
      {image ? (
        <img src={image} alt={name} className="h-12 w-auto max-w-[150px] rounded-control object-contain sm:h-14" />
      ) : (
        <>
          <img src="/images/hots-emblem.png" alt="" className="size-9 rounded-full sm:size-11" />
          <span className="flex flex-col items-center">
          <span className="font-display text-[24px] leading-none tracking-[0.16em] sm:text-[30px]">{name}</span>
          <span className="mt-1 whitespace-nowrap text-[7px] uppercase tracking-[0.2em] opacity-75 sm:text-[9px]">{fullName}</span>
          </span>
        </>
      )}
    </Link>
  )
}
