import { isVideoSrc } from '../../shared/media'
import { cx } from '../lib/cx'
import { useMediaQuery } from '../lib/useMediaQuery'

/** True on phones. Same breakpoint the rest of the storefront uses. */
export function useIsPhone(): boolean {
  return useMediaQuery('(max-width: 767px)')
}

/** Phone gets its own file when one was uploaded, otherwise it shows the laptop one. */
export function useDeviceSrc(laptop: string | undefined, phone: string | undefined): string {
  const isPhone = useIsPhone()
  return (isPhone && phone) || laptop || ''
}

/** Pick the phone or laptop entry out of a list (same index). */
export function pickList(laptop: string[] | undefined, phone: string[] | undefined, isPhone: boolean): string[] {
  const base = laptop ?? []
  return isPhone ? base.map((s, i) => phone?.[i] || s) : base
}

interface MediaProps {
  src: string
  alt?: string
  className?: string
  eager?: boolean
  /** Videos autoplay muted on a loop. Set controls for story-style videos. */
  controls?: boolean
  onError?: () => void
  style?: React.CSSProperties
}

/** Shows a photo or a video, depending on what was uploaded. */
export function Media({ src, alt = '', className, eager, controls, onError, style }: MediaProps) {
  if (!src) return null
  if (isVideoSrc(src)) {
    return controls ? (
      <video key={src} src={src} controls playsInline preload="metadata" onError={onError} className={cx('bg-black', className)} style={style} />
    ) : (
      <video key={src} src={src} aria-hidden={!alt} autoPlay muted loop playsInline preload={eager ? 'auto' : 'metadata'} disablePictureInPicture onError={onError} className={className} style={style} />
    )
  }
  return <img src={src} alt={alt} loading={eager ? 'eager' : 'lazy'} draggable={false} onError={onError} className={className} style={style} />
}

/** Media that swaps between the phone and laptop upload. */
export function ResponsiveMedia({ laptop, phone, ...rest }: Omit<MediaProps, 'src'> & { laptop: string | undefined; phone: string | undefined }) {
  return <Media {...rest} src={useDeviceSrc(laptop, phone)} />
}
