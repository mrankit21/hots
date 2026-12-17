import { cx } from '../../lib/cx'

interface Props {
  count: number
  active: number
  durationMs: number
  paused: boolean
  /** No auto-advance: the active line is simply shown full. */
  static?: boolean
  titles: string[]
  onSelect: (index: number) => void
  onComplete: () => void
}

const pad = (n: number) => String(n).padStart(2, '0')

export function HeroProgress({ count, active, durationMs, paused, static: isStatic, titles, onSelect, onComplete }: Props) {
  return (
    <div className="flex items-center gap-5 sm:gap-8">
      <div className="flex flex-1 items-center gap-1.5 sm:gap-2.5" role="tablist" aria-label="Campaign slides">
        {Array.from({ length: count }, (_, i) => (
          <button
            key={i}
            type="button"
            role="tab"
            aria-selected={i === active}
            aria-label={`Slide ${i + 1} of ${count}: ${titles[i]}`}
            onClick={() => onSelect(i)}
            className="group flex-1 py-4"
          >
            <span className="relative block h-[2px] overflow-hidden bg-white/25 transition-[height,background-color] duration-300 group-hover:h-[3px] group-hover:bg-white/40">
              {i === active && (
                <span
                  // Re-mounts on every slide change, which restarts the animation.
                  key={active}
                  className={cx('absolute inset-0 origin-left bg-ivory', isStatic ? '' : 'will-change-transform')}
                  style={
                    isStatic
                      ? undefined
                      : {
                          animationName: 'hots-progress',
                          animationDuration: `${durationMs}ms`,
                          animationTimingFunction: 'linear',
                          animationFillMode: 'forwards',
                          animationPlayState: paused ? 'paused' : 'running',
                        }
                  }
                  onAnimationEnd={isStatic ? undefined : onComplete}
                />
              )}
            </span>
          </button>
        ))}
      </div>

      <p className="shrink-0 font-serif text-[15px] tracking-[0.18em] text-ivory/90 lining-nums tabular-nums sm:text-[17px]" aria-hidden>
        {pad(active + 1)} <span className="text-ivory/45">/</span> <span className="text-ivory/60">{pad(count)}</span>
      </p>
    </div>
  )
}
