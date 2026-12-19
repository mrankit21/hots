import { useEffect, useId, useState } from 'react'

import type { Category, Product } from '../../shared/types'
import { shade } from '../lib/format'
import { cx } from '../lib/cx'
import { Media, pickList, useDeviceSrc, useIsPhone } from './Media'

/**
 * Editorial image placeholders. No stock photos are used: until the owner
 * uploads real photography in the admin dashboard, products and banners show
 * these zari-inspired art panels in the product's own colour.
 */

interface ProductArtProps {
  color?: string
  name: string
  view?: number
  className?: string
}

export function ProductPlaceholder({ color = '#a67c3d', name, view = 0, className }: ProductArtProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const base = /^#[0-9a-fA-F]{6}$/.test(color) ? color : '#a67c3d'
  const light = shade(base, 52)
  const dark = shade(base, -58)
  const tilt = [-8, 6, 14, -14][view % 4]
  return (
    <svg viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice" role="img" aria-label={`${name} — product photo placeholder`} className={cx('size-full', className)}>
      <defs>
        <linearGradient id={`g${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={light} />
          <stop offset="0.48" stopColor={base} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
        <pattern id={`p${uid}`} width="26" height="26" patternUnits="userSpaceOnUse" patternTransform={`rotate(${tilt})`}>
          <path d="M13 2 L24 13 L13 24 L2 13 Z" fill="none" stroke="#f0d59f" strokeOpacity="0.3" strokeWidth="0.9" />
          <circle cx="13" cy="13" r="1.5" fill="#f0d59f" fillOpacity="0.5" />
        </pattern>
        <linearGradient id={`s${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.42" />
        </linearGradient>
      </defs>
      <rect width="300" height="400" fill={`url(#g${uid})`} />
      <rect width="300" height="400" fill={`url(#p${uid})`} />
      {[0, 1, 2, 3].map((i) => (
        <path
          key={i}
          d={`M${-40 + i * 70 + view * 14} 420 C ${50 + i * 62} ${250 + view * 14}, ${-20 + i * 98} ${120 + view * 10}, ${84 + i * 58} -20`}
          fill="none"
          stroke="#f7e6c2"
          strokeOpacity="0.26"
          strokeWidth="1.3"
        />
      ))}
      <rect x="16" y="16" width="268" height="368" fill="none" stroke="#f2dcb0" strokeOpacity="0.55" strokeWidth="1" />
      <rect x="22" y="22" width="256" height="356" fill="none" stroke="#f2dcb0" strokeOpacity="0.3" strokeWidth="0.8" strokeDasharray="2 5" />
      {/* Temple border at the pallu */}
      <rect x="0" y="342" width="300" height="58" fill="#120f0b" fillOpacity="0.26" />
      <path d="M0 344 H300" stroke="#f2dcb0" strokeOpacity="0.9" strokeWidth="2" />
      {Array.from({ length: 12 }).map((_, i) => (
        <path key={i} d={`M${i * 26} 344 l13 -15 l13 15`} fill="none" stroke="#f2dcb0" strokeOpacity="0.8" strokeWidth="1.2" />
      ))}
      <g textAnchor="middle" fill="#fbf3e4">
        <text x="150" y="192" fontFamily="'Cormorant Garamond', Georgia, serif" fontSize="42" letterSpacing="8">
          HOTS
        </text>
        <text x="150" y="215" fontFamily="Inter, sans-serif" fontSize="7.5" letterSpacing="4" fillOpacity="0.85">
          HOUSE OF THE SAREES
        </text>
        <rect x="104" y="228" width="92" height="1" fill="#f2dcb0" fillOpacity="0.7" />
        <text x="150" y="248" fontFamily="Inter, sans-serif" fontSize="7.5" letterSpacing="1.6" fillOpacity="0.82">
          PRODUCT PHOTO
        </text>
      </g>
      <rect y="0" width="300" height="330" fill={`url(#s${uid})`} opacity="0.3" />
    </svg>
  )
}

interface EditorialProps {
  title?: string
  note?: string
  tone?: 'ivory' | 'gold' | 'rose' | 'sage' | 'ink'
  className?: string
  compact?: boolean
}

const TONES: Record<NonNullable<EditorialProps['tone']>, { a: string; b: string; c: string; line: string; text: string }> = {
  ivory: { a: '#f5eede', b: '#eadbc1', c: '#d6bd94', line: '#b9975b', text: '#3a3024' },
  gold: { a: '#f0e3c8', b: '#dcc193', c: '#b9975b', line: '#fbf3e4', text: '#2b2116' },
  rose: { a: '#f3e4dc', b: '#e3c3b6', c: '#c08e7d', line: '#b9975b', text: '#3a2a24' },
  sage: { a: '#e9eadf', b: '#cdd3bf', c: '#9faa8d', line: '#b9975b', text: '#263023' },
  ink: { a: '#2d251c', b: '#1f1912', c: '#120e0a', line: '#c2a36b', text: '#f5ecd9' },
}

export function EditorialPlaceholder({ title, note, tone = 'ivory', className, compact }: EditorialProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const t = TONES[tone]
  return (
    <div className={cx('relative size-full overflow-hidden', className)}>
      <svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice" role="img" aria-label={title ? `${title} — editorial visual placeholder` : 'Editorial visual placeholder'} className="absolute inset-0 size-full">
        <defs>
          <linearGradient id={`eg${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={t.a} />
            <stop offset="0.55" stopColor={t.b} />
            <stop offset="1" stopColor={t.c} />
          </linearGradient>
          <radialGradient id={`er${uid}`} cx="0.72" cy="0.24" r="0.7">
            <stop offset="0" stopColor="#fff" stopOpacity="0.45" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <pattern id={`ep${uid}`} width="30" height="30" patternUnits="userSpaceOnUse">
            <circle cx="15" cy="15" r="1.2" fill={t.line} fillOpacity="0.35" />
            <path d="M0 15 H30 M15 0 V30" stroke={t.line} strokeOpacity="0.1" strokeWidth="0.6" />
          </pattern>
        </defs>
        <rect width="800" height="600" fill={`url(#eg${uid})`} />
        <rect width="800" height="600" fill={`url(#ep${uid})`} />
        <rect width="800" height="600" fill={`url(#er${uid})`} />
        {/* Arch niche */}
        <path d="M250 600 V300 A150 150 0 0 1 550 300 V600 Z" fill={tone === 'ink' ? '#000' : '#fffdf8'} fillOpacity={tone === 'ink' ? 0.3 : 0.5} stroke={t.line} strokeOpacity="0.8" strokeWidth="1.6" />
        <path d="M272 600 V304 A128 128 0 0 1 528 304 V600" fill="none" stroke={t.line} strokeOpacity="0.5" strokeWidth="1" strokeDasharray="3 6" />
        <circle cx="400" cy="212" r="58" fill="none" stroke={t.line} strokeOpacity="0.6" strokeWidth="1.4" />
        <circle cx="400" cy="212" r="44" fill={t.line} fillOpacity="0.12" />
        {Array.from({ length: 14 }).map((_, i) => {
          const angle = (i / 14) * Math.PI * 2
          return <circle key={i} cx={400 + Math.cos(angle) * 78} cy={300 + Math.sin(angle) * 0} r="0" />
        })}
        {/* Drape curves */}
        <path d="M90 600 C 140 430, 60 300, 150 120" fill="none" stroke={t.line} strokeOpacity="0.35" strokeWidth="1.3" />
        <path d="M120 600 C 190 440, 96 300, 200 90" fill="none" stroke={t.line} strokeOpacity="0.22" strokeWidth="1.1" />
        <path d="M710 600 C 660 430, 740 300, 650 120" fill="none" stroke={t.line} strokeOpacity="0.35" strokeWidth="1.3" />
        <path d="M680 600 C 610 440, 704 300, 600 90" fill="none" stroke={t.line} strokeOpacity="0.22" strokeWidth="1.1" />
        {/* Paisley pair */}
        <path d="M118 420 c 26 -34 66 -10 50 22 c -14 28 -52 20 -46 -6" fill="none" stroke={t.line} strokeOpacity="0.55" strokeWidth="1.4" />
        <path d="M682 420 c -26 -34 -66 -10 -50 22 c 14 28 52 20 46 -6" fill="none" stroke={t.line} strokeOpacity="0.55" strokeWidth="1.4" />
        <g textAnchor="middle" fill={t.text}>
          <text x="400" y="330" fontFamily="'Cormorant Garamond', Georgia, serif" fontSize="68" letterSpacing="12">
            HOTS
          </text>
          <text x="400" y="358" fontFamily="Inter, sans-serif" fontSize="11" letterSpacing="9" fillOpacity="0.75">
            HOUSE OF THE SAREES
          </text>
          {title && (
            <text x="400" y="404" fontFamily="'Cormorant Garamond', Georgia, serif" fontStyle="italic" fontSize="26" fillOpacity="0.85">
              {title}
            </text>
          )}
        </g>
        <rect x="26" y="26" width="748" height="548" fill="none" stroke={t.line} strokeOpacity="0.45" strokeWidth="1" />
        <rect x="34" y="34" width="732" height="532" fill="none" stroke={t.line} strokeOpacity="0.22" strokeWidth="0.8" strokeDasharray="2 6" />
      </svg>
      {note && !compact && (
        <span className="absolute bottom-4 left-4 max-w-[85%] rounded-full bg-ink/70 px-3 py-1.5 text-[11px] tracking-wide text-ivory/90 backdrop-blur">{note}</span>
      )}
    </div>
  )
}

/** Product photo if uploaded, otherwise an art placeholder in the product colour. */
export function ProductImage({ product, index = 0, className, imgClassName, eager }: { product: Product; index?: number; className?: string; imgClassName?: string; eager?: boolean }) {
  const phone = useIsPhone()
  const list = pickList(product.images, product.imagesMobile, phone)
  const src = list[index]
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [src])
  if (src && !failed) {
    return <Media src={src} alt={list.length > 1 ? `${product.name} — view ${index + 1}` : product.name} eager={eager} onError={() => setFailed(true)} className={cx('size-full object-cover', imgClassName, className)} />
  }
  return <ProductPlaceholder color={product.colors[0]?.hex} name={product.name} view={index} className={className} />
}

const CATEGORY_TONES: NonNullable<EditorialProps['tone']>[] = ['ivory', 'rose', 'gold', 'sage', 'ink']

export function CategoryImage({ category, index = 0, className }: { category: Category; index?: number; className?: string }) {
  const src = useDeviceSrc(category.image, category.imageMobile)
  if (src) return <Media src={src} alt={category.name} className={cx('size-full object-cover', className)} />
  return <EditorialPlaceholder title={category.name} tone={CATEGORY_TONES[index % CATEGORY_TONES.length]} className={className} />
}
