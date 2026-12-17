import { brand } from '../../config/brand'

/** Slim dark marquee under the hero. Two identical halves → seamless -50% loop. */
export function BrandTicker() {
  const half = Array.from({ length: 4 }, () => brand.ticker).flat()

  const Half = ({ hidden }: { hidden?: boolean }) => (
    <ul className="flex shrink-0 items-center" aria-hidden={hidden || undefined}>
      {half.map((text, i) => (
        <li key={i} className="flex items-center whitespace-nowrap">
          <span>{text}</span>
          <span className="mx-8 text-[9px] text-gold sm:mx-12" aria-hidden>
            ◇
          </span>
        </li>
      ))}
    </ul>
  )

  return (
    <div className="overflow-hidden border-y border-white/5 bg-ink py-3.5 text-[10px] font-medium uppercase tracking-[0.38em] text-ivory/80 sm:py-4 sm:text-[11px] sm:tracking-[0.44em]" role="marquee" aria-label={brand.ticker.join(', ')}>
      <div className="flex w-max animate-marquee [animation-duration:70s] motion-reduce:animate-none">
        <Half />
        <Half hidden />
      </div>
    </div>
  )
}
